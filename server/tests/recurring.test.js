import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import RecurringExpense from '../models/RecurringExpense.js';
import { advanceDate } from '../services/recurringDetectionService.js';

const prefix = `rec_${Date.now()}`;
const emailA = `${prefix}_a@spendwise.test`;
const emailB = `${prefix}_b@spendwise.test`;
const createdUserIds = [];

describe('Milestone 7: Recurring Expenses & Pattern Detection', () => {
  let agentA;
  let agentB;
  let userAId;

  before(async () => {
    const connected = await connectDB();
    assert.equal(connected, true, 'MongoDB Atlas must be connected');

    agentA = request.agent(app);
    agentB = request.agent(app);

    const regA = await agentA.post('/api/auth/register').send({
      name: 'Rec User A',
      email: emailA,
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    userAId = regA.body.data.user._id;
    createdUserIds.push(userAId);

    const regB = await agentB.post('/api/auth/register').send({
      name: 'Rec User B',
      email: emailB,
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    createdUserIds.push(regB.body.data.user._id);
  });

  after(async () => {
    if (createdUserIds.length > 0) {
      await Promise.all([
        Transaction.deleteMany({ userId: { $in: createdUserIds } }),
        RecurringExpense.deleteMany({ userId: { $in: createdUserIds } }),
        User.deleteMany({ _id: { $in: createdUserIds } }),
      ]);
    }
    await disconnectDB();
  });

  it('creates, updates, pauses, and deletes recurring expenses with accurate monthly totals', async () => {
    const monthly = await agentA.post('/api/recurring').send({
      title: 'House Rent',
      amount: '18000',
      category: 'Rent & Housing',
      frequency: 'monthly',
      nextExpectedDate: '2027-01-01',
    });
    assert.equal(monthly.status, 201);
    const rentId = monthly.body.data.recurring._id;

    const yearly = await agentA.post('/api/recurring').send({
      title: 'Amazon Prime',
      amount: '1499',
      category: 'Subscriptions',
      frequency: 'yearly',
      nextExpectedDate: '2027-06-01',
    });
    assert.equal(yearly.status, 201);
    const primeId = yearly.body.data.recurring._id;

    let listRes = await agentA.get('/api/recurring');
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.summary.activeCount, 2);
    // 1800000 + round(149900 / 12) = 1800000 + 12492 = 1812492
    assert.equal(listRes.body.data.summary.estimatedMonthlyMinor, 1812492);

    // Pause Amazon Prime -> excluded from active monthly total
    const pauseRes = await agentA.put(`/api/recurring/${primeId}`).send({ isActive: false });
    assert.equal(pauseRes.status, 200);

    listRes = await agentA.get('/api/recurring');
    assert.equal(listRes.body.data.summary.activeCount, 1);
    assert.equal(listRes.body.data.summary.inactiveCount, 1);
    assert.equal(listRes.body.data.summary.estimatedMonthlyMinor, 1800000);

    // Cross-user isolation
    const crossDel = await agentB.delete(`/api/recurring/${rentId}`);
    assert.equal(crossDel.status, 404);

    await agentA.delete(`/api/recurring/${rentId}`);
    await agentA.delete(`/api/recurring/${primeId}`);
  });

  it('detects recurring patterns from transaction history without auto-creating duplicate transactions', async () => {
    await Transaction.insertMany([
      {
        userId: userAId,
        title: 'Netflix Plan',
        amountMinor: 64900,
        currency: 'INR',
        type: 'expense',
        category: 'Subscriptions',
        transactionDate: new Date('2026-09-05T12:00:00Z'),
      },
      {
        userId: userAId,
        title: 'Netflix Plan',
        amountMinor: 64900,
        currency: 'INR',
        type: 'expense',
        category: 'Subscriptions',
        transactionDate: new Date('2026-10-05T12:00:00Z'),
      },
      {
        userId: userAId,
        title: 'Netflix Plan',
        amountMinor: 64900,
        currency: 'INR',
        type: 'expense',
        category: 'Subscriptions',
        transactionDate: new Date('2026-11-05T12:00:00Z'),
      },
    ]);

    const txCountBefore = await Transaction.countDocuments({ userId: userAId });

    const listRes = await agentA.get('/api/recurring');
    assert.equal(listRes.status, 200);
    const candidates = listRes.body.data.detectedCandidates;
    assert.equal(candidates.length, 1);
    assert.equal(candidates[0].title, 'Netflix Plan');
    assert.equal(candidates[0].frequency, 'monthly');
    assert.equal(candidates[0].occurrenceCount, 3);

    // Confirm detected candidate
    const confirmRes = await agentA.post('/api/recurring').send({
      title: candidates[0].title,
      amountMinor: candidates[0].amountMinor,
      category: candidates[0].category,
      frequency: candidates[0].frequency,
      nextExpectedDate: candidates[0].nextExpectedDate,
    });
    assert.equal(confirmRes.status, 201);

    // Confirmed item no longer appears in detectedCandidates, and no duplicate transactions created
    const afterList = await agentA.get('/api/recurring');
    assert.equal(afterList.body.data.detectedCandidates.length, 0);
    const txCountAfter = await Transaction.countDocuments({ userId: userAId });
    assert.equal(txCountAfter, txCountBefore);
  });

  it('clamps month-end dates safely when advancing monthly, quarterly, or yearly schedules', () => {
    // Jan 31 + 1 month -> Feb 28 (non-leap) / Feb 29 (leap year 2028), never March
    assert.equal(
      advanceDate(new Date('2026-01-31T12:00:00Z'), 'monthly').toISOString().slice(0, 10),
      '2026-02-28'
    );
    assert.equal(
      advanceDate(new Date('2028-01-31T12:00:00Z'), 'monthly').toISOString().slice(0, 10),
      '2028-02-29'
    );
    // Nov 30 + 3 months -> Feb 28
    assert.equal(
      advanceDate(new Date('2026-11-30T12:00:00Z'), 'quarterly').toISOString().slice(0, 10),
      '2027-02-28'
    );
    // Leap day + 1 year -> Feb 28
    assert.equal(
      advanceDate(new Date('2028-02-29T12:00:00Z'), 'yearly').toISOString().slice(0, 10),
      '2029-02-28'
    );
  });
});
