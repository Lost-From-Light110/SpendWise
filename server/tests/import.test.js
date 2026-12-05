import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import { categoriseAmbiguousWithAI } from '../services/aiService.js';
import { PREDEFINED_EXPENSE_CATEGORIES, PREDEFINED_INCOME_CATEGORIES } from '../utils/categories.js';

const prefix = `csv_${Date.now()}`;
const email = `${prefix}@spendwise.test`;
const createdUserIds = [];

describe('Milestone 5: CSV Bank Statement Import & Categorisation', () => {
  let agent;

  before(async () => {
    const connected = await connectDB();
    assert.equal(connected, true, 'MongoDB Atlas must be connected');

    agent = request.agent(app);
    const reg = await agent.post('/api/auth/register').send({
      name: 'CSV Test User',
      email,
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    assert.equal(reg.status, 201);
    createdUserIds.push(reg.body.data.user._id);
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

  it('parses Debit/Credit CSV, applies rule-based categorisation, flags invalid rows & duplicates, and confirms import', async () => {
    const csvContent = [
      'Date,Description,Debit,Credit',
      '01/12/2026,Swiggy Order Biryani,450.50,',
      '01/12/2026,Swiggy Order Biryani,450.50,', // in-file duplicate
      '02/12/2026,Uber Airport Ride,620.00,',
      '03/12/2026,Monthly Salary NEFT,,85000.00',
      'invalid-date,Broken Date Row,100.00,', // invalid date
      '04/12/2026,,250.00,', // empty description
      '04/12/2026,Bad Amount Row,not-a-number,', // invalid amount
    ].join('\n');

    const previewRes = await agent
      .post('/api/import/preview')
      .attach('file', Buffer.from(csvContent, 'utf8'), 'statement.csv');

    assert.equal(previewRes.status, 200);
    const { rows, invalidRows, summary } = previewRes.body.data;

    assert.equal(summary.totalRows, 7);
    assert.equal(summary.validCount, 4);
    assert.equal(summary.duplicateCount, 1);
    assert.equal(summary.rejectedCount, 3);
    assert.equal(invalidRows.length, 3);

    assert.equal(rows[0].category, 'Food & Dining');
    assert.equal(rows[0].amountMinor, 45050);
    assert.equal(rows[0].selected, true);

    assert.equal(rows[1].isDuplicate, true);
    assert.equal(rows[1].selected, false);

    assert.equal(rows[2].category, 'Transportation');
    assert.equal(rows[3].type, 'income');
    assert.equal(rows[3].category, 'Salary');

    // Confirm selected (non-duplicate) rows
    const selectedPayload = rows
      .filter((r) => r.selected)
      .map((r) => ({
        title: r.title,
        description: r.description,
        amountMinor: r.amountMinor,
        currency: r.currency,
        type: r.type,
        category: r.category,
        transactionDate: r.transactionDate,
        paymentMethod: r.paymentMethod,
        importReference: r.importReference,
      }));

    const confirmRes = await agent.post('/api/import/confirm').send({
      transactions: selectedPayload,
      skipDuplicates: true,
    });
    assert.equal(confirmRes.status, 201);
    assert.equal(confirmRes.body.data.importedCount, 3);
    assert.equal(confirmRes.body.data.skippedDuplicates, 0);

    // Re-previewing the same CSV now flags all 4 valid rows as existing duplicates
    const secondPreview = await agent
      .post('/api/import/preview')
      .attach('file', Buffer.from(csvContent, 'utf8'), 'statement.csv');
    assert.equal(secondPreview.status, 200);
    assert.equal(secondPreview.body.data.summary.duplicateCount, 4);
  });

  it('supports custom column mapping for single-Amount + Type CSV formats', async () => {
    const csvContent = [
      'TxnDt,Narration,Val,DrCr',
      '2026-11-15,Netflix Monthly Plan,649.00,DR',
      '2026-11-16,Freelance Client Payment,12000,CR',
    ].join('\n');

    const res = await agent
      .post('/api/import/preview')
      .field(
        'columnMapping',
        JSON.stringify({
          date: 'TxnDt',
          description: 'Narration',
          amount: 'Val',
          type: 'DrCr',
        })
      )
      .attach('file', Buffer.from(csvContent, 'utf8'), 'custom.csv');

    assert.equal(res.status, 200);
    assert.equal(res.body.data.rows.length, 2);
    assert.equal(res.body.data.rows[0].category, 'Subscriptions');
    assert.equal(res.body.data.rows[0].type, 'expense');
    assert.equal(res.body.data.rows[1].category, 'Freelance');
    assert.equal(res.body.data.rows[1].type, 'income');
  });

  it('rejects binary or invalid non-CSV file content', async () => {
    const fakePdf = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj', 'utf8');
    const res = await agent
      .post('/api/import/preview')
      .attach('file', fakePdf, 'spoofed.csv');

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  it('handles valid AI categorisation, malformed AI responses, and AI failures gracefully', async () => {
    const ambiguous = [
      { index: 0, type: 'expense', description: 'ABC DIGITAL SERVICES 499' },
    ];
    const catSets = {
      expenseCategories: PREDEFINED_EXPENSE_CATEGORIES,
      incomeCategories: PREDEFINED_INCOME_CATEGORIES,
    };

    // 1. Valid structured AI response
    const validProvider = {
      isAvailable: () => true,
      async generateStructuredJson() {
        return {
          suggestions: [{ index: 0, category: 'Subscriptions', confidence: 0.89 }],
        };
      },
    };
    const validOut = await categoriseAmbiguousWithAI(ambiguous, catSets, validProvider);
    assert.equal(validOut.usedAI, true);
    assert.equal(validOut.results.get(0).category, 'Subscriptions');
    assert.equal(validOut.results.get(0).confidence, 0.89);

    // 2. Malformed AI response
    const malformedProvider = {
      isAvailable: () => true,
      async generateStructuredJson() {
        return { unexpected: 'shape' };
      },
    };
    const malformedOut = await categoriseAmbiguousWithAI(ambiguous, catSets, malformedProvider);
    assert.equal(malformedOut.usedAI, false);
    assert.equal(malformedOut.results.size, 0);

    // 3. AI API failure
    const failingProvider = {
      isAvailable: () => true,
      async generateStructuredJson() {
        throw new Error('Service temporarily unavailable');
      },
    };
    const failedOut = await categoriseAmbiguousWithAI(ambiguous, catSets, failingProvider);
    assert.equal(failedOut.usedAI, false);
    assert.match(failedOut.fallbackReason, /unavailable/i);
  });
});
