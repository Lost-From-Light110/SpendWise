import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import Budget from '../models/Budget.js';
import SavingsGoal from '../models/SavingsGoal.js';
import RecurringExpense from '../models/RecurringExpense.js';

const testPrefix = `test_${Date.now()}`;
const userAEmail = `${testPrefix}_a@spendwise.test`;
const userBEmail = `${testPrefix}_b@spendwise.test`;
const createdUserIds = [];

describe('Milestone 2: Authentication, Models & User Data Isolation', () => {
  before(async () => {
    const connected = await connectDB();
    assert.equal(connected, true, 'MongoDB Atlas must be connected for Milestone 2 tests');
    await Promise.all([
      User.init(),
      Transaction.init(),
      Budget.init(),
      SavingsGoal.init(),
      RecurringExpense.init(),
    ]);
  });

  after(async () => {
    if (createdUserIds.length > 0) {
      await Promise.all([
        Transaction.deleteMany({ userId: { $in: createdUserIds } }),
        Budget.deleteMany({ userId: { $in: createdUserIds } }),
        SavingsGoal.deleteMany({ userId: { $in: createdUserIds } }),
        RecurringExpense.deleteMany({ userId: { $in: createdUserIds } }),
        User.deleteMany({ _id: { $in: createdUserIds } }),
      ]);
    }
    await disconnectDB();
  });

  it('registers a new user, sets an HttpOnly cookie, and hides passwordHash', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Test User A',
      email: userAEmail,
      password: 'Password123',
      confirmPassword: 'Password123',
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.email, userAEmail);
    assert.equal(res.body.data.user.passwordHash, undefined);
    assert.equal(res.body.data.user.preferredCurrency, 'INR');

    const cookies = res.headers['set-cookie'] || [];
    assert.ok(
      cookies.some((c) => c.includes('spendwise_token=') && c.includes('HttpOnly')),
      'Expected HttpOnly spendwise_token cookie'
    );

    createdUserIds.push(res.body.data.user._id);
  });

  it('rejects duplicate email registration with 409', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Duplicate User',
      email: userAEmail,
      password: 'Password123',
      confirmPassword: 'Password123',
    });

    assert.equal(res.status, 409);
    assert.equal(res.body.success, false);
  });

  it('rejects invalid login credentials with 401', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: userAEmail,
      password: 'WrongPassword99',
    });

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  it('denies protected route access without a session cookie', async () => {
    const res = await request(app).get('/api/auth/me');
    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  it('logs in, persists session on /api/auth/me, updates profile, and logs out cleanly', async () => {
    const agent = request.agent(app);

    const loginRes = await agent.post('/api/auth/login').send({
      email: userAEmail,
      password: 'Password123',
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.data.user.email, userAEmail);

    const meRes = await agent.get('/api/auth/me');
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.email, userAEmail);

    // Mass-assignment check: unexpected fields rejected by strict Zod schema
    const badProfileRes = await agent.patch('/api/auth/profile').send({
      passwordHash: 'hacked',
    });
    assert.equal(badProfileRes.status, 400);

    const profileRes = await agent.patch('/api/auth/profile').send({
      preferredCurrency: 'USD',
      timezone: 'UTC',
    });
    assert.equal(profileRes.status, 200);
    assert.equal(profileRes.body.data.user.preferredCurrency, 'USD');
    assert.equal(profileRes.body.data.user.timezone, 'UTC');

    const logoutRes = await agent.post('/api/auth/logout');
    assert.equal(logoutRes.status, 200);

    const afterLogoutRes = await agent.get('/api/auth/me');
    assert.equal(afterLogoutRes.status, 401);
  });

  it('enforces user data isolation and database model constraints', async () => {
    const regB = await request(app).post('/api/auth/register').send({
      name: 'Test User B',
      email: userBEmail,
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    assert.equal(regB.status, 201);
    const userAId = createdUserIds[0];
    const userBId = regB.body.data.user._id;
    createdUserIds.push(userBId);

    // Reject floating-point monetary amount
    await assert.rejects(
      () =>
        Transaction.create({
          userId: userAId,
          title: 'Float Test',
          amountMinor: 100.5,
          type: 'expense',
          category: 'Food & Dining',
          transactionDate: new Date(),
        }),
      /integer minor units/i
    );

    // Create records owned by User A
    await Transaction.create({
      userId: userAId,
      title: 'Swiggy Dinner',
      amountMinor: 45000,
      type: 'expense',
      category: 'Food & Dining',
      transactionDate: new Date(),
    });

    await Budget.create({
      userId: userAId,
      category: 'Food & Dining',
      monthlyLimitMinor: 500000,
      month: 12,
      year: 2026,
    });

    // Reject duplicate budget for same user + category + month + year
    await assert.rejects(
      () =>
        Budget.create({
          userId: userAId,
          category: 'Food & Dining',
          monthlyLimitMinor: 600000,
          month: 12,
          year: 2026,
        }),
      (err) => err.code === 11000
    );

    await SavingsGoal.create({
      userId: userAId,
      name: 'Emergency Fund',
      targetAmountMinor: 10000000,
      currentAmountMinor: 2500000,
      targetDate: new Date('2027-06-01'),
    });

    await RecurringExpense.create({
      userId: userAId,
      title: 'Netflix',
      amountMinor: 64900,
      category: 'Subscriptions',
      frequency: 'monthly',
      nextExpectedDate: new Date('2027-01-01'),
    });

    // Verify ownership-scoped queries isolate User B from User A's records
    const [bTx, bBudgets, bGoals, bRecurring] = await Promise.all([
      Transaction.find({ userId: userBId }),
      Budget.find({ userId: userBId }),
      SavingsGoal.find({ userId: userBId }),
      RecurringExpense.find({ userId: userBId }),
    ]);

    assert.equal(bTx.length, 0);
    assert.equal(bBudgets.length, 0);
    assert.equal(bGoals.length, 0);
    assert.equal(bRecurring.length, 0);
  });
});
