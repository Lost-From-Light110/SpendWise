import { z } from 'zod';
import AIInsight from '../models/AIInsight.js';
import { getUserCategories } from '../utils/categories.js';
import { categoriseByRules } from '../services/categorisationService.js';
import { categoriseAmbiguousWithAI } from '../services/aiService.js';
import {
  buildAuthoritativeFinancialContext,
  generateFinancialInsights,
  answerFinanceQuestion,
} from '../services/aiInsightsService.js';

const categorizeSchema = z
  .object({
    transactions: z
      .array(
        z.object({
          description: z.string().trim().min(1).max(200),
          type: z.enum(['income', 'expense']).optional().default('expense'),
        })
      )
      .min(1)
      .max(40),
    useAI: z.boolean().optional().default(false),
  })
  .strict();

const insightsSchema = z
  .object({
    period: z
      .enum(['current_month', 'previous_month', 'last_3_months', 'last_6_months'])
      .optional()
      .default('current_month'),
    currency: z.string().trim().optional(),
  })
  .strict();

const askSchema = z
  .object({
    question: z
      .string({ required_error: 'Please enter a question.' })
      .trim()
      .min(3, 'Question must be at least 3 characters')
      .max(300, 'Question cannot exceed 300 characters'),
    period: z
      .enum(['current_month', 'previous_month', 'last_3_months', 'last_6_months'])
      .optional()
      .default('current_month'),
    currency: z.string().trim().optional(),
  })
  .strict();

export async function categorizeTransactions(req, res, next) {
  try {
    const parsed = categorizeSchema.parse(req.body);
    const userCats = getUserCategories(req.user);

    const results = parsed.transactions.map((item, index) => {
      const allowed = item.type === 'income' ? userCats.income : userCats.expense;
      const ruleMatch = categoriseByRules({
        description: item.description,
        type: item.type,
        allowedCategories: allowed,
      });
      return {
        index,
        description: item.description,
        type: item.type,
        ...ruleMatch,
      };
    });

    const aiAllowed =
      parsed.useAI || Boolean(req.user.aiPrivacyConsent?.allowTransactionDescriptions);
    let aiMeta = { usedAI: false, fallbackReason: null };

    if (aiAllowed) {
      const ambiguous = results
        .filter((r) => r.method === 'default')
        .map((r) => ({ index: r.index, type: r.type, description: r.description }));

      if (ambiguous.length > 0) {
        const aiOut = await categoriseAmbiguousWithAI(ambiguous, {
          expenseCategories: userCats.expense,
          incomeCategories: userCats.income,
        });
        for (const [idx, suggestion] of aiOut.results.entries()) {
          results[idx].category = suggestion.category;
          results[idx].confidence = suggestion.confidence;
          results[idx].method = suggestion.method;
        }
        aiMeta = { usedAI: aiOut.usedAI, fallbackReason: aiOut.fallbackReason };
      }
    }

    res.status(200).json({
      success: true,
      data: {
        results,
        aiMeta,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function generateInsights(req, res, next) {
  try {
    const parsed = insightsSchema.parse(req.body || {});
    const currency = (parsed.currency || req.user.preferredCurrency || 'INR').toUpperCase();

    const ctx = await buildAuthoritativeFinancialContext(req.user._id, currency, parsed.period);
    const insight = await generateFinancialInsights(ctx);

    // Persist anonymised insight summary (never raw LLM prompts)
    const saved = await AIInsight.create({
      userId: req.user._id,
      period: ctx.period.label,
      insightType: 'monthly_summary',
      summary: insight.summary,
      observations: insight.observations,
      recommendations: insight.recommendations,
      source: insight.source,
    });

    res.status(200).json({
      success: true,
      data: {
        id: saved._id,
        period: ctx.period,
        currency,
        summary: insight.summary,
        observations: insight.observations,
        recommendations: insight.recommendations,
        source: insight.source,
        createdAt: saved.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getInsightsHistory(req, res, next) {
  try {
    const history = await AIInsight.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(8)
      .lean();

    res.status(200).json({
      success: true,
      data: { history },
    });
  } catch (error) {
    next(error);
  }
}

export async function askAssistant(req, res, next) {
  try {
    const parsed = askSchema.parse(req.body);
    const currency = (parsed.currency || req.user.preferredCurrency || 'INR').toUpperCase();

    const ctx = await buildAuthoritativeFinancialContext(req.user._id, currency, parsed.period);
    const response = await answerFinanceQuestion(parsed.question, ctx);

    res.status(200).json({
      success: true,
      data: {
        question: parsed.question,
        period: ctx.period,
        currency,
        answer: response.answer,
        supportingFacts: response.supportingFacts,
        source: response.source,
      },
    });
  } catch (error) {
    next(error);
  }
}
