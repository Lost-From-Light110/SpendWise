import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import Budget from '../models/Budget.js';
import { escapeCsvCell } from '../services/reportService.js';

const prefix = `rep_${Date.now()}`;
const email = `${prefix}@spendwise.test`;
const createdUserIds = [];

describe('Milestone 9: Reports, Analytics & CSV/PDF Exports', () => {
  let agent;
  let userId;

  const now = new Date();
  const curY = now.getUTCFullYear();
  const curM = now.getUTCMonth();

  before(async () => {
    const connected = await connectDB();
    assert.equal(connected, true, 'MongoDB Atlas must be connected');

    agent = request.agent(app);
    const reg = await agent.post('/api/auth/register').send({
      name: 'Report Test User',
      email,
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    assert.equal(reg.status, 201);
    userId = reg.body.data.user._id;
    createdUserIds.push(userId);

    await Transaction.insertMany([
      {
        userId,
        title: 'Monthly Salary',
        amountMinor: 9000000,
        currency: 'INR',
        type: 'income',
        category: 'Salary',
        transactionDate: new Date(Date.UTC(curY, curM, 1)),
      },
      {
        userId,
        title: '=HYPERLINK("evil")', // formula-injection test
        amountMinor: 300000,
        currency: 'INR',
        type: 'expense',
        category: 'Food & Dining',
        transactionDate: new Date(Date.UTC(curY, curM, 3)),
      },
      {
        userId,
        title: 'Prior Month Food',
        amountMinor: 200000,
        currency: 'INR',
        type: 'expense',
        category: 'Food & Dining',
        transactionDate: new Date(Date.UTC(curY, curM - 1, 5)),
      },
    ]);

    await Budget.create({
      userId,
      category: 'Food & Dining',
      monthlyLimitMinor: 500000,
      currency: 'INR',
      month: curM + 1,
      year: curY,
    });
  });

  after(async () => {
    if (createdUserIds.length > 0) {
      await Promise.all([
        Transaction.deleteMany({ userId: { $in: createdUserIds } }),
        Budget.deleteMany({ userId: { $in: createdUserIds } }),
        User.deleteMany({ _id: { $in: createdUserIds } }),
      ]);
    }
    await disconnectDB();
  });

  it('neutralizes CSV formula injection (including leading whitespace) and escapes quotes/commas properly', () => {
    assert.equal(escapeCsvCell('=SUM(A1:A2)'), "'=SUM(A1:A2)");
    assert.equal(escapeCsvCell('+1234'), "'+1234");
    assert.equal(escapeCsvCell('  =SUM(A1:A2)'), "'  =SUM(A1:A2)");
    assert.equal(escapeCsvCell(' -100'), "' -100");
    assert.equal(escapeCsvCell(' @cmd'), "' @cmd");
    assert.equal(escapeCsvCell('Food, "Dining"'), '"Food, ""Dining"""');
  });

  it('serves accurate monthly, categories, and comparison reports', async () => {
    const unauth = await request(app).get('/api/reports/monthly');
    assert.equal(unauth.status, 401);

    const monthlyRes = await agent.get('/api/reports/monthly?period=last_6_months');
    assert.equal(monthlyRes.status, 200);
    assert.equal(monthlyRes.body.data.months.length, 6);
    assert.equal(monthlyRes.body.data.totals.totalIncomeMinor, 9000000);
    assert.equal(monthlyRes.body.data.totals.totalExpenseMinor, 500000);

    const catRes = await agent.get('/api/reports/categories?period=current_month');
    assert.equal(catRes.status, 200);
    assert.equal(catRes.body.data.expenseCategories[0].category, 'Food & Dining');
    assert.equal(catRes.body.data.expenseCategories[0].amountMinor, 300000);
    assert.equal(catRes.body.data.budgetPerformance.items[0].percentage, 60);

    const cmpRes = await agent.get('/api/reports/comparison?period=current_month');
    assert.equal(cmpRes.status, 200);
    assert.equal(cmpRes.body.data.deltas.expenseChangePct, 50);

    // Create 5 budgets in previous month — report must return ALL 5 (no 4-item dashboard cap)
    const prevDate = new Date(Date.UTC(curY, curM - 1, 1));
    const prevYear = prevDate.getUTCFullYear();
    const prevMonth = prevDate.getUTCMonth() + 1;
    const prevCats = ['Food & Dining', 'Groceries', 'Transportation', 'Shopping', 'Utilities'];
    await Budget.insertMany(
      prevCats.map((cat) => ({
        userId,
        category: cat,
        monthlyLimitMinor: 400000,
        currency: 'INR',
        month: prevMonth,
        year: prevYear,
      }))
    );

    const prevCatRes = await agent.get('/api/reports/categories?period=previous_month');
    assert.equal(prevCatRes.status, 200);
    assert.equal(prevCatRes.body.data.budgetPerformance.budgetCount, 5);
    assert.equal(prevCatRes.body.data.budgetPerformance.items.length, 5);
    const prevFoodBudget = prevCatRes.body.data.budgetPerformance.items.find(
      (b) => b.category === 'Food & Dining'
    );
    assert.equal(prevFoodBudget.spentMinor, 200000);
    assert.equal(prevFoodBudget.percentage, 50);
  });

  it('exports transactions CSV, summary CSV, and valid PDF report', async () => {
    const csvTx = await agent.get('/api/reports/export?format=csv&type=transactions&period=current_month');
    assert.equal(csvTx.status, 200);
    assert.match(csvTx.headers['content-type'], /text\/csv/);
    assert.ok(csvTx.text.includes('Date,Title,Type,Category'));
    // Formula-injection cell must be prefixed with apostrophe
    assert.ok(csvTx.text.includes('"\'=HYPERLINK(""evil"")"'));

    const csvSum = await agent.get('/api/reports/export?format=csv&type=summary&period=current_month');
    assert.equal(csvSum.status, 200);
    assert.ok(csvSum.text.includes('SpendWise Financial Summary Report'));
    assert.ok(csvSum.text.includes('Food & Dining'));

    const pdfRes = await agent
      .get('/api/reports/export?format=pdf&period=current_month')
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    assert.equal(pdfRes.status, 200);
    assert.match(pdfRes.headers['content-type'], /application\/pdf/);
    assert.equal(pdfRes.body.subarray(0, 5).toString('utf8'), '%PDF-');
    assert.ok(pdfRes.body.length > 500);
  });
});
