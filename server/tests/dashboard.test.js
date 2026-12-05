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

const prefix = `dash_${Date.now()}`;
const emailA = `${prefix}_a@spendwise.test`;
const emailB = `${prefix}_b@spendwise.test`;
const createdUserIds = [];

describe('Milestone 4: Financial Dashboard Analytics', () => {
  let agentA;
  let agentB;
  let userAId;

  const now = new Date();
  const curY = now.getUTCFullYear();
  const curM = now.getUTCMonth(); // 0-indexed
  const currentMonthDate = new Date(Date.UTC(curY, curM, 5));
  const prevMonthDate = new Date(Date.UTC(curY, curM - 1, 10));

  before(async () => {
    const connected = await connectDB();
    assert.equal(connected, true, 'MongoDB Atlas must be connected');

    agentA = request.agent(app);
    agentB = request.agent(app);

    const regA = await agentA.post('/api/auth/register').send({
      name: 'Dash User A',
      email: emailA,
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    userAId = regA.body.data.user._id;
    createdUserIds.push(userAId);

    const regB = await agentB.post('/api/auth/register').send({
      name: 'Dash User B',
      email: emailB,
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    createdUserIds.push(regB.body.data.user._id);

    // Seed current month & previous month transactions for User A
    await Transaction.insertMany([
      {
        userId: userAId,
        title: 'Monthly Salary',
        amountMinor: 10000000, // ₹1,00,000
        type: 'income',
        category: 'Salary',
        transactionDate: currentMonthDate,
      },
      {
        userId: userAId,
        title: 'Swiggy Orders',
        amountMinor: 1500000, // ₹15,000
        type: 'expense',
        category: 'Food & Dining',
        transactionDate: currentMonthDate,
      },
      {
        userId: userAId,
        title: 'Metro & Uber',
        amountMinor: 500000, // ₹5,000
        type: 'expense',
        category: 'Transportation',
        transactionDate: currentMonthDate,
      },
      {
        userId: userAId,
        title: 'Last Month Food',
        amountMinor: 1000000, // ₹10,000 (50% increase this month!)
        type: 'expense',
        category: 'Food & Dining',
        transactionDate: prevMonthDate,
      },
    ]);

    await Budget.create({
      userId: userAId,
      category: 'Food & Dining',
      monthlyLimitMinor: 2000000, // ₹20,000 -> 75% utilised
      month: curM + 1,
      year: curY,
    });

    await SavingsGoal.create({
      userId: userAId,
      name: 'New Laptop',
      targetAmountMinor: 10000000,
      currentAmountMinor: 4000000,
      targetDate: new Date(Date.UTC(curY + 1, 0, 1)),
    });

    await RecurringExpense.create({
      userId: userAId,
      title: 'Spotify',
      amountMinor: 11900,
      category: 'Subscriptions',
      frequency: 'monthly',
      nextExpectedDate: new Date(Date.UTC(curY, curM + 1, 1)),
      isActive: true,
    });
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

  it('rejects unauthenticated dashboard requests with 401', async () => {
    const res = await request(app).get('/api/dashboard/summary');
    assert.equal(res.status, 401);
  });

  it('computes accurate summary, budget utilisation, savings, recurring totals, and data-backed insights', async () => {
    const res = await agentA.get('/api/dashboard/summary?period=current_month');
    assert.equal(res.status, 200);

    const { totals, budgetUtilisation, savingsOverview, recurringSummary, insights } =
      res.body.data;

    assert.equal(totals.totalIncomeMinor, 10000000);
    assert.equal(totals.totalExpenseMinor, 2000000);
    assert.equal(totals.netSavingsMinor, 8000000);
    assert.equal(totals.savingsRate, 80);

    assert.equal(budgetUtilisation.budgetCount, 1);
    assert.equal(budgetUtilisation.items[0].percentage, 75);

    assert.equal(savingsOverview.goalCount, 1);
    assert.equal(savingsOverview.overallPercentage, 40);

    assert.equal(recurringSummary.activeCount, 1);
    assert.equal(recurringSummary.estimatedMonthlyMinor, 11900);

    assert.ok(insights.some((i) => i.text.includes('Food & Dining') && i.text.includes('75%')));
    assert.ok(insights.some((i) => i.text.includes('50% more on Food & Dining')));
  });

  it('returns accurate category breakdown, monthly trends, recent transactions, and custom period', async () => {
    const catRes = await agentA.get('/api/dashboard/category-breakdown?period=current_month');
    assert.equal(catRes.status, 200);
    assert.equal(catRes.body.data.totalExpenseMinor, 2000000);
    assert.equal(catRes.body.data.categories[0].category, 'Food & Dining');
    assert.equal(catRes.body.data.categories[0].percentage, 75);
    assert.equal(catRes.body.data.categories[1].category, 'Transportation');
    assert.equal(catRes.body.data.categories[1].percentage, 25);

    const trendRes = await agentA.get('/api/dashboard/trends?period=current_month');
    assert.equal(trendRes.status, 200);
    assert.equal(trendRes.body.data.trends.length, 6);

    const recentRes = await agentA.get('/api/dashboard/recent-transactions?limit=2');
    assert.equal(recentRes.status, 200);
    assert.equal(recentRes.body.data.transactions.length, 2);

    const prevRes = await agentA.get('/api/dashboard/summary?period=previous_month');
    assert.equal(prevRes.status, 200);
    assert.equal(prevRes.body.data.totals.totalExpenseMinor, 1000000);
    assert.equal(prevRes.body.data.totals.savingsRate, 0);

    const badCustom = await agentA.get('/api/dashboard/summary?period=custom');
    assert.equal(badCustom.status, 400);
  });

  it('isolates dashboard analytics strictly per user', async () => {
    const resB = await agentB.get('/api/dashboard/summary?period=current_month');
    assert.equal(resB.status, 200);
    assert.equal(resB.body.data.totals.totalIncomeMinor, 0);
    assert.equal(resB.body.data.totals.totalExpenseMinor, 0);
    assert.equal(resB.body.data.insights.length, 0);
  });
});
