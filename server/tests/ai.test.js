import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import RecurringExpense from '../models/RecurringExpense.js';
import AIInsight from '../models/AIInsight.js';
import {
  buildAuthoritativeFinancialContext,
  generateFinancialInsights,
  answerFinanceQuestion,
} from '../services/aiInsightsService.js';

const prefix = `ai_${Date.now()}`;
const email = `${prefix}@spendwise.test`;
const createdUserIds = [];

describe('Milestone 8: AI Insights, NL Q&A & Rule-Based Fallbacks', () => {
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
      name: 'AI Test User',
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
        amountMinor: 10000000,
        currency: 'INR',
        type: 'income',
        category: 'Salary',
        transactionDate: new Date(Date.UTC(curY, curM, 2)),
      },
      {
        userId,
        title: 'Swiggy Orders',
        amountMinor: 450000, // ₹4,500 (50% jump over last month's ₹3,000)
        currency: 'INR',
        type: 'expense',
        category: 'Food & Dining',
        transactionDate: new Date(Date.UTC(curY, curM, 4)),
      },
      {
        userId,
        title: 'Last Month Swiggy',
        amountMinor: 300000, // ₹3,000
        currency: 'INR',
        type: 'expense',
        category: 'Food & Dining',
        transactionDate: new Date(Date.UTC(curY, curM - 1, 5)),
      },
    ]);

    await RecurringExpense.create({
      userId,
      title: 'Netflix',
      amountMinor: 64900,
      currency: 'INR',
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
        RecurringExpense.deleteMany({ userId: { $in: createdUserIds } }),
        AIInsight.deleteMany({ userId: { $in: createdUserIds } }),
        User.deleteMany({ _id: { $in: createdUserIds } }),
      ]);
    }
    await disconnectDB();
  });

  it('handles valid Gemini insights, malformed responses, and API failures with rule-based fallback', async () => {
    const ctx = await buildAuthoritativeFinancialContext(userId, 'INR', 'current_month');
    assert.equal(ctx.anomalies.length, 1);
    assert.equal(ctx.anomalies[0].category, 'Food & Dining');
    assert.equal(ctx.anomalies[0].changePercentage, 50);

    // 1. Valid Gemini provider — also verifies backend grounds/overrides hallucinated changePercentage
    const validProvider = {
      isAvailable: () => true,
      async generateStructuredJson() {
        return {
          summary: 'Your food expenses increased by 50% this month.',
          observations: [
            {
              category: 'Food & Dining',
              changePercentage: 999, // Hallucinated by LLM — backend must override with verified 50
              description: 'Food spending rose from ₹3,000 to ₹4,500.',
            },
          ],
          recommendations: ['Review food delivery orders.'],
        };
      },
    };
    const validRes = await generateFinancialInsights(ctx, validProvider);
    assert.equal(validRes.source, 'gemini');
    assert.equal(validRes.observations[0].changePercentage, 50);

    // 2. Hallucinated free-text numbers in summary or Q&A answer must be rejected -> rule-based fallback
    const hallucinatingSummaryProvider = {
      isAvailable: () => true,
      async generateStructuredJson() {
        return {
          summary: 'You spent ₹99,999 this month, which is 77% higher!',
          observations: [
            {
              category: 'Food & Dining',
              changePercentage: 50,
              description: 'Food cost ₹88,888 this month.',
            },
          ],
          recommendations: ['Cut spending by ₹50,000.'],
        };
      },
    };
    const rejectedSummary = await generateFinancialInsights(ctx, hallucinatingSummaryProvider);
    assert.equal(rejectedSummary.source, 'rule_based');

    const hallucinatingQaProvider = {
      isAvailable: () => true,
      async generateStructuredJson() {
        return {
          answer: 'You spent ₹12,345 on food this month.',
        };
      },
    };
    const rejectedQa = await answerFinanceQuestion(
      'How much did I spend on food?',
      ctx,
      hallucinatingQaProvider
    );
    assert.equal(rejectedQa.source, 'rule_based');
    assert.ok(rejectedQa.answer.includes('4,500'));

    // Near-miss off-by-1 currency (₹4,501 vs ₹4,500) and off-by-0.4% (50.4% vs 50%) must also be rejected
    const nearMissProvider = {
      isAvailable: () => true,
      async generateStructuredJson() {
        return {
          answer: 'You spent ₹4,501 on food, up 50.4% from last month.',
        };
      },
    };
    const rejectedNearMiss = await answerFinanceQuestion(
      'How much did I spend on food?',
      ctx,
      nearMissProvider
    );
    assert.equal(rejectedNearMiss.source, 'rule_based');

    // 3. Privacy & grounding check on Q&A: recurring titles must NEVER appear in LLM prompt,
    // and supportingFacts must come strictly from backend DB aggregates
    let capturedPrompt = '';
    const qaSpyProvider = {
      isAvailable: () => true,
      async generateStructuredJson({ prompt }) {
        capturedPrompt = prompt;
        return {
          answer: 'Your recurring expenses total ₹649.00 per month.',
        };
      },
    };
    const qaOut = await answerFinanceQuestion(
      'What are my recurring expenses?',
      ctx,
      qaSpyProvider
    );
    assert.equal(qaOut.source, 'gemini');
    assert.equal(capturedPrompt.includes('Netflix'), false, 'Recurring title must not be sent to LLM');
    assert.ok(qaOut.supportingFacts.some((f) => f.includes('649.00')));

    // 2. Malformed Gemini response -> rule-based fallback
    const malformedProvider = {
      isAvailable: () => true,
      async generateStructuredJson() {
        return { broken: true };
      },
    };
    const malformedRes = await generateFinancialInsights(ctx, malformedProvider);
    assert.equal(malformedRes.source, 'rule_based');
    assert.ok(malformedRes.summary.includes('₹1,00,000.00'));

    // 3. Failing Gemini provider -> rule-based fallback
    const failingProvider = {
      isAvailable: () => true,
      async generateStructuredJson() {
        throw new Error('Quota exceeded');
      },
    };
    const failedRes = await generateFinancialInsights(ctx, failingProvider);
    assert.equal(failedRes.source, 'rule_based');
    assert.ok(failedRes.observations.some((o) => o.category === 'Food & Dining'));
  });

  it('answers natural-language questions accurately using rule-based fallback when AI fails', async () => {
    const ctx = await buildAuthoritativeFinancialContext(userId, 'INR', 'current_month');
    const failingProvider = {
      isAvailable: () => true,
      async generateStructuredJson() {
        throw new Error('Timeout');
      },
    };

    const foodAns = await answerFinanceQuestion('How much did I spend on food?', ctx, failingProvider);
    assert.equal(foodAns.source, 'rule_based');
    assert.ok(foodAns.answer.includes('4,500'));

    const recAns = await answerFinanceQuestion(
      'What are my largest recurring expenses?',
      ctx,
      failingProvider
    );
    assert.equal(recAns.source, 'rule_based');
    assert.ok(recAns.answer.includes('649'));

    const saveAns = await answerFinanceQuestion('How much do I save on average?', ctx, failingProvider);
    assert.equal(saveAns.source, 'rule_based');
    assert.ok(saveAns.answer.includes('95.5%'));
  });

  it('serves /api/ai/categorize, /api/ai/insights, /api/ai/insights/history, and /api/ai/ask with auth', async () => {
    const unauth = await request(app).post('/api/ai/ask').send({ question: 'How much on food?' });
    assert.equal(unauth.status, 401);

    const catRes = await agent.post('/api/ai/categorize').send({
      transactions: [{ description: 'Swiggy Dinner', type: 'expense' }],
      useAI: false,
    });
    assert.equal(catRes.status, 200);
    assert.equal(catRes.body.data.results[0].category, 'Food & Dining');

    const insRes = await agent.post('/api/ai/insights').send({ period: 'current_month' });
    assert.equal(insRes.status, 200);
    assert.ok(insRes.body.data.summary.length > 10);
    assert.ok(['gemini', 'rule_based'].includes(insRes.body.data.source));

    const histRes = await agent.get('/api/ai/insights/history');
    assert.equal(histRes.status, 200);
    assert.equal(histRes.body.data.history.length, 1);

    const askRes = await agent
      .post('/api/ai/ask')
      .send({ question: 'Where did most of my money go this month?', period: 'current_month' });
    assert.equal(askRes.status, 200);
    assert.ok(askRes.body.data.answer.length > 5);
  });
});
