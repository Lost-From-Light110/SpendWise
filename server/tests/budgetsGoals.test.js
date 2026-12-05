import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import Budget from '../models/Budget.js';
import SavingsGoal from '../models/SavingsGoal.js';

const prefix = `bg_${Date.now()}`;
const emailA = `${prefix}_a@spendwise.test`;
const emailB = `${prefix}_b@spendwise.test`;
const createdUserIds = [];

describe('Milestone 6: Monthly Budgets & Savings Goals', () => {
  let agentA;
  let agentB;
  let budgetId;
  let goalId;

  before(async () => {
    const connected = await connectDB();
    assert.equal(connected, true, 'MongoDB Atlas must be connected');
    await Budget.syncIndexes();

    agentA = request.agent(app);
    agentB = request.agent(app);

    const regA = await agentA.post('/api/auth/register').send({
      name: 'BG User A',
      email: emailA,
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    createdUserIds.push(regA.body.data.user._id);

    const regB = await agentB.post('/api/auth/register').send({
      name: 'BG User B',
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
        Budget.deleteMany({ userId: { $in: createdUserIds } }),
        SavingsGoal.deleteMany({ userId: { $in: createdUserIds } }),
        User.deleteMany({ _id: { $in: createdUserIds } }),
      ]);
    }
    await disconnectDB();
  });

  it('creates budgets, rejects duplicate monthly category budgets, and computes utilisation & alerts', async () => {
    const createRes = await agentA.post('/api/budgets').send({
      category: 'Food & Dining',
      monthlyLimit: '5000',
      month: 12,
      year: 2026,
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.budget.monthlyLimitMinor, 500000);
    budgetId = createRes.body.data.budget._id;

    // Duplicate same user + category + currency + month + year -> 409
    const dupRes = await agentA.post('/api/budgets').send({
      category: 'Food & Dining',
      monthlyLimit: '6000',
      month: 12,
      year: 2026,
    });
    assert.equal(dupRes.status, 409);

    // Same category + month in a DIFFERENT currency (USD) succeeds
    const usdBudgetRes = await agentA.post('/api/budgets').send({
      category: 'Food & Dining',
      monthlyLimit: '300',
      currency: 'USD',
      month: 12,
      year: 2026,
    });
    assert.equal(usdBudgetRes.status, 201);
    assert.equal(usdBudgetRes.body.data.budget.currency, 'USD');
    await agentA.delete(`/api/budgets/${usdBudgetRes.body.data.budget._id}`);

    // Add ₹4,000 expense -> 80% (approaching)
    const txRes = await agentA.post('/api/transactions').send({
      title: 'Swiggy Week 1',
      amount: '4000',
      type: 'expense',
      category: 'Food & Dining',
      transactionDate: '2026-12-05',
    });
    assert.equal(txRes.status, 201);
    const txId = txRes.body.data.transaction._id;

    let listRes = await agentA.get('/api/budgets?month=12&year=2026');
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.data.budgets[0].spentMinor, 400000);
    assert.equal(listRes.body.data.budgets[0].percentage, 80);
    assert.equal(listRes.body.data.budgets[0].status, 'approaching');
    assert.equal(listRes.body.data.alerts.length, 1);

    // Edit expense to ₹5,500 -> 110% (exceeded)
    await agentA.put(`/api/transactions/${txId}`).send({ amount: '5500' });
    listRes = await agentA.get('/api/budgets?month=12&year=2026');
    assert.equal(listRes.body.data.budgets[0].percentage, 110);
    assert.equal(listRes.body.data.budgets[0].status, 'exceeded');
    assert.equal(listRes.body.data.budgets[0].remainingMinor, -50000);

    // Delete expense -> 0% (normal)
    await agentA.delete(`/api/transactions/${txId}`);
    listRes = await agentA.get('/api/budgets?month=12&year=2026');
    assert.equal(listRes.body.data.budgets[0].spentMinor, 0);
    assert.equal(listRes.body.data.budgets[0].status, 'normal');

    // Ownership check
    const crossUpdate = await agentB.put(`/api/budgets/${budgetId}`).send({ monthlyLimit: '100' });
    assert.equal(crossUpdate.status, 404);

    const delRes = await agentA.delete(`/api/budgets/${budgetId}`);
    assert.equal(delRes.status, 200);
  });

  it('creates savings goals, updates manual progress, detects completion, and enforces ownership', async () => {
    const createRes = await agentA.post('/api/goals').send({
      name: 'New Laptop',
      targetAmount: '80000',
      currentAmount: '20000',
      targetDate: '2027-06-01',
      description: 'Development workstation',
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data.goal.progressPercentage, 25);
    assert.equal(createRes.body.data.goal.isCompleted, false);
    goalId = createRes.body.data.goal._id;

    // Concurrent atomic contributions (₹25,000 + ₹35,000 = ₹60,000) -> reaches ₹80,000 (100%, completed)
    const [inc1, inc2] = await Promise.all([
      agentA.put(`/api/goals/${goalId}`).send({ addAmount: '25000' }),
      agentA.put(`/api/goals/${goalId}`).send({ addAmount: '35000' }),
    ]);
    assert.equal(inc1.status, 200);
    assert.equal(inc2.status, 200);

    const afterConc = await agentA.get('/api/goals');
    const goalAfter = afterConc.body.data.goals.find((g) => g._id === goalId);
    assert.equal(goalAfter.currentAmountMinor, 8000000);
    assert.equal(goalAfter.progressPercentage, 100);
    assert.equal(goalAfter.isCompleted, true);
    assert.equal(goalAfter.remainingMinor, 0);

    // Cross-user isolation
    const crossDel = await agentB.delete(`/api/goals/${goalId}`);
    assert.equal(crossDel.status, 404);

    const listB = await agentB.get('/api/goals');
    assert.equal(listB.body.data.goals.length, 0);

    const delRes = await agentA.delete(`/api/goals/${goalId}`);
    assert.equal(delRes.status, 200);
  });
});
