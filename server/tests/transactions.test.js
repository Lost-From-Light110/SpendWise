import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import { majorToMinor, minorToMajor, calculateSummaryFromTotals } from '../utils/money.js';

const prefix = `txtest_${Date.now()}`;
const emailA = `${prefix}_a@spendwise.test`;
const emailB = `${prefix}_b@spendwise.test`;
const createdUserIds = [];

describe('Milestone 3: Transaction Management & Financial Calculations', () => {
  let agentA;
  let agentB;
  let createdTxId;

  before(async () => {
    const connected = await connectDB();
    assert.equal(connected, true, 'MongoDB Atlas must be connected');

    agentA = request.agent(app);
    agentB = request.agent(app);

    const resA = await agentA.post('/api/auth/register').send({
      name: 'Tx User A',
      email: emailA,
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    assert.equal(resA.status, 201);
    createdUserIds.push(resA.body.data.user._id);

    const resB = await agentB.post('/api/auth/register').send({
      name: 'Tx User B',
      email: emailB,
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    assert.equal(resB.status, 201);
    createdUserIds.push(resB.body.data.user._id);
  });

  after(async () => {
    if (createdUserIds.length > 0) {
      await Promise.all([
        Transaction.deleteMany({ userId: { $in: createdUserIds } }),
        User.deleteMany({ _id: { $in: createdUserIds } }),
      ]);
    }
    await disconnectDB();
  });

  it('converts major units to integer minor units with zero floating-point drift', () => {
    assert.equal(majorToMinor('100.50'), 10050);
    assert.equal(majorToMinor('19.99'), 1999);
    assert.equal(majorToMinor('0'), 0);
    assert.equal(majorToMinor('1,250.05'), 125005);

    assert.throws(() => majorToMinor('-50'), /valid non-negative/i);
    assert.throws(() => majorToMinor('10.123'), /up to 2 decimal/i);
    assert.throws(() => majorToMinor('abc'), /valid non-negative/i);
    assert.throws(() => minorToMajor(9007199254740992), /safe integer/i);
  });

  it('calculates net savings and savings rate accurately, including zero-income edge cases', () => {
    const normal = calculateSummaryFromTotals(10000000, 6500000);
    assert.equal(normal.netSavingsMinor, 3500000);
    assert.equal(normal.savingsRate, 35);

    const zeroIncome = calculateSummaryFromTotals(0, 45000);
    assert.equal(zeroIncome.netSavingsMinor, -45000);
    assert.equal(zeroIncome.savingsRate, 0);
  });

  it('creates transactions and rejects invalid payloads', async () => {
    const badRes = await agentA.post('/api/transactions').send({
      title: 'Negative Expense',
      amount: '-200',
      type: 'expense',
      category: 'Food & Dining',
      transactionDate: '2026-12-01',
    });
    assert.equal(badRes.status, 400);

    const unsafeIntRes = await agentA.post('/api/transactions').send({
      title: 'Unsafe Integer Expense',
      amountMinor: 9007199254740992,
      type: 'expense',
      category: 'Food & Dining',
      transactionDate: '2026-12-01',
    });
    assert.equal(unsafeIntRes.status, 400);

    await assert.rejects(
      () =>
        Transaction.create({
          userId: createdUserIds[0],
          title: 'Unsafe Model Amount',
          amountMinor: 9007199254740992,
          type: 'expense',
          category: 'Food & Dining',
          transactionDate: new Date(),
        }),
      /safe integer minor units/i
    );

    const incomeRes = await agentA.post('/api/transactions').send({
      title: 'December Salary',
      amount: '80000.00',
      type: 'income',
      category: 'Salary',
      transactionDate: '2026-12-01',
      paymentMethod: 'Bank Transfer',
    });
    assert.equal(incomeRes.status, 201);
    assert.equal(incomeRes.body.data.transaction.amountMinor, 8000000);

    const expenseRes = await agentA.post('/api/transactions').send({
      title: 'Swiggy Dinner',
      amount: '450.50',
      type: 'expense',
      category: 'Food & Dining',
      description: 'Biryani order',
      transactionDate: '2026-12-02',
      paymentMethod: 'UPI',
    });
    assert.equal(expenseRes.status, 201);
    assert.equal(expenseRes.body.data.transaction.amountMinor, 45050);
    createdTxId = expenseRes.body.data.transaction._id;

    const expense2Res = await agentA.post('/api/transactions').send({
      title: 'Uber Airport',
      amount: '1200',
      type: 'expense',
      category: 'Transportation',
      transactionDate: '2026-12-03',
      paymentMethod: 'UPI',
    });
    assert.equal(expense2Res.status, 201);
  });

  it('supports search, type/category/date filters, sorting, pagination, and exact totals', async () => {
    const allRes = await agentA.get('/api/transactions');
    assert.equal(allRes.status, 200);
    assert.equal(allRes.body.data.pagination.total, 3);
    assert.equal(allRes.body.data.summary.totalIncomeMinor, 8000000);
    assert.equal(allRes.body.data.summary.totalExpenseMinor, 165050);
    assert.equal(allRes.body.data.summary.netSavingsMinor, 7834950);

    const searchRes = await agentA.get('/api/transactions?search=biryani');
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.data.transactions.length, 1);
    assert.equal(searchRes.body.data.transactions[0].title, 'Swiggy Dinner');

    const filterRes = await agentA.get(
      '/api/transactions?type=expense&category=Transportation&startDate=2026-12-03&endDate=2026-12-03'
    );
    assert.equal(filterRes.status, 200);
    assert.equal(filterRes.body.data.transactions.length, 1);
    assert.equal(filterRes.body.data.transactions[0].title, 'Uber Airport');

    const pagedRes = await agentA.get(
      '/api/transactions?sortBy=amountMinor&sortOrder=asc&page=1&limit=2'
    );
    assert.equal(pagedRes.status, 200);
    assert.equal(pagedRes.body.data.transactions.length, 2);
    assert.equal(pagedRes.body.data.pagination.totalPages, 2);
    assert.equal(pagedRes.body.data.transactions[0].amountMinor, 45050);
  });

  it('enforces user ownership on single get, update, and delete', async () => {
    const getByB = await agentB.get(`/api/transactions/${createdTxId}`);
    assert.equal(getByB.status, 404);

    const putByB = await agentB
      .put(`/api/transactions/${createdTxId}`)
      .send({ title: 'Hacked Title' });
    assert.equal(putByB.status, 404);

    const delByB = await agentB.delete(`/api/transactions/${createdTxId}`);
    assert.equal(delByB.status, 404);

    // Owner updates and deletes cleanly
    const updateRes = await agentA
      .put(`/api/transactions/${createdTxId}`)
      .send({ amount: '500.00', title: 'Swiggy Dinner Updated' });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.data.transaction.amountMinor, 50000);

    const deleteRes = await agentA.delete(`/api/transactions/${createdTxId}`);
    assert.equal(deleteRes.status, 200);

    const afterDelete = await agentA.get('/api/transactions');
    assert.equal(afterDelete.body.data.pagination.total, 2);
    assert.equal(afterDelete.body.data.summary.totalExpenseMinor, 120000);
  });

  it('supports predefined and custom user categories', async () => {
    const initial = await agentA.get('/api/categories');
    assert.equal(initial.status, 200);
    assert.ok(initial.body.data.expense.includes('Food & Dining'));
    assert.ok(initial.body.data.income.includes('Salary'));

    const addRes = await agentA.post('/api/categories').send({
      type: 'expense',
      name: 'Pet Care',
    });
    assert.equal(addRes.status, 201);
    assert.ok(addRes.body.data.expense.includes('Pet Care'));

    const dupRes = await agentA.post('/api/categories').send({
      type: 'expense',
      name: 'pet care',
    });
    assert.equal(dupRes.status, 409);

    const delRes = await agentA.delete('/api/categories').send({
      type: 'expense',
      name: 'Pet Care',
    });
    assert.equal(delRes.status, 200);
    assert.ok(!delRes.body.data.expense.includes('Pet Care'));
  });
});
