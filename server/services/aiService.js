import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';

const LEGACY_MODEL_PREFIXES = ['gemini-2.5-', 'gemini-2.0-', 'gemini-1.5-'];
const DEFAULT_FAST_MODEL = 'gemini-3.5-flash-lite';
const AI_REQUEST_TIMEOUT_MS = 12000;

function resolveModelName() {
  const configured = env.geminiModel || DEFAULT_FAST_MODEL;
  if (LEGACY_MODEL_PREFIXES.some((prefix) => configured.startsWith(prefix))) {
    return DEFAULT_FAST_MODEL;
  }
  return configured;
}

/**
 * Provider-independent Gemini adapter using the official @google/genai Interactions API.
 * Uses `store: false` to avoid retaining sensitive financial payloads server-side.
 */
export class GeminiProvider {
  constructor(apiKey = env.geminiApiKey, model = resolveModelName()) {
    this.apiKey = apiKey;
    this.model = model;
    this.client = apiKey ? new GoogleGenAI({ apiKey }) : null;
  }

  isAvailable() {
    return Boolean(this.client);
  }

  async generateStructuredJson({ prompt, schema, systemInstruction, timeoutMs = AI_REQUEST_TIMEOUT_MS }) {
    if (!this.client) {
      throw new Error('GEMINI_API_KEY is not configured');
    }

    let timer;
    const timeoutPromise = new Promise((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error(`Gemini API timed out after ${timeoutMs}ms`));
      }, timeoutMs);
    });

    try {
      const interaction = await Promise.race([
        this.client.interactions.create({
          model: this.model,
          input: prompt,
          system_instruction: systemInstruction,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema,
          },
        }),
        timeoutPromise,
      ]);

      const rawText = interaction?.output_text;
      if (!rawText || typeof rawText !== 'string') {
        throw new Error('Empty response from Gemini API');
      }

      return JSON.parse(rawText);
    } finally {
      clearTimeout(timer);
    }
  }
}

let defaultProvider = null;

export function getAIProvider() {
  if (!defaultProvider) {
    defaultProvider = new GeminiProvider();
  }
  return defaultProvider;
}

/**
 * Layer 2: Opt-in AI categorisation for ambiguous transactions.
 * Only receives minimal { index, description, type } items — never full bank statements or secrets.
 * Always falls back gracefully if the provider is unavailable or returns malformed data.
 */
export async function categoriseAmbiguousWithAI(
  items,
  { expenseCategories = [], incomeCategories = [] },
  providerOverride = null
) {
  const provider = providerOverride || getAIProvider();

  if (!items || items.length === 0) {
    return { results: new Map(), usedAI: false, fallbackReason: null };
  }

  if (!provider || !provider.isAvailable()) {
    return {
      results: new Map(),
      usedAI: false,
      fallbackReason: 'AI service not configured; using rule-based categorisation.',
    };
  }

  // Cap batch size to keep latency & token usage bounded
  const batch = items.slice(0, 40).map((item) => ({
    index: item.index,
    type: item.type,
    description: String(item.description || '').slice(0, 140),
  }));

  const schema = {
    type: 'object',
    properties: {
      suggestions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            index: { type: 'integer' },
            category: { type: 'string' },
            confidence: { type: 'number' },
          },
          required: ['index', 'category', 'confidence'],
        },
      },
    },
    required: ['suggestions'],
  };

  const prompt = [
    'Classify each ambiguous financial transaction description into the best matching category.',
    `Allowed expense categories: ${expenseCategories.join(', ')}`,
    `Allowed income categories: ${incomeCategories.join(', ')}`,
    'If unsure, choose "Other" with low confidence (<= 0.5).',
    `Transactions: ${JSON.stringify(batch)}`,
  ].join('\n');

  try {
    const parsed = await provider.generateStructuredJson({
      prompt,
      schema,
      systemInstruction:
        'You are a precise personal finance transaction categoriser. Return strictly valid JSON matching the requested schema.',
    });

    const suggestions = Array.isArray(parsed?.suggestions) ? parsed.suggestions : null;
    if (!suggestions) {
      return {
        results: new Map(),
        usedAI: false,
        fallbackReason: 'AI returned an unexpected format; kept rule-based defaults.',
      };
    }

    const itemByIndex = new Map(batch.map((b) => [b.index, b]));
    const results = new Map();

    for (const s of suggestions) {
      const original = itemByIndex.get(s?.index);
      if (!original || typeof s?.category !== 'string') continue;

      const allowed = original.type === 'income' ? incomeCategories : expenseCategories;
      const matched = allowed.find((c) => c.toLowerCase() === s.category.trim().toLowerCase());
      const rawConf = Number(s.confidence);
      const confidence = Number.isFinite(rawConf)
        ? Math.min(1, Math.max(0, Number(rawConf.toFixed(2))))
        : 0.5;

      if (matched) {
        results.set(original.index, {
          category: matched,
          confidence,
          method: 'ai',
        });
      }
    }

    return { results, usedAI: true, fallbackReason: null };
  } catch (error) {
    return {
      results: new Map(),
      usedAI: false,
      fallbackReason: `AI categorisation unavailable (${error.message}); fell back to rule-based categorisation.`,
    };
  }
}
