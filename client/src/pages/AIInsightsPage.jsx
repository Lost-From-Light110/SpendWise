import { useEffect, useState } from 'react';
import {
  Sparkles,
  Send,
  Loader2,
  ShieldCheck,
  TrendingUp,
  Lightbulb,
  MessageSquare,
  Calendar,
  Info,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  generateAIInsights,
  getAIInsightsHistory,
  askFinanceAssistant,
} from '../services/aiService';

const PERIODS = [
  { key: 'current_month', label: 'Current Month' },
  { key: 'previous_month', label: 'Previous Month' },
  { key: 'last_3_months', label: 'Last 3 Months' },
  { key: 'last_6_months', label: 'Last 6 Months' },
];

const SUGGESTED_QUESTIONS = [
  'Where did most of my money go this month?',
  'How much did I spend on food?',
  'Compare my expenses with last month',
  'Which category increased the most?',
  'How much do I save on average?',
  'What are my largest recurring expenses?',
];

export default function AIInsightsPage() {
  const { user } = useAuth();
  const currency = user?.preferredCurrency || 'INR';

  const [period, setPeriod] = useState('current_month');
  const [insight, setInsight] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  // Q&A assistant state
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [conversation, setConversation] = useState([]);

  useEffect(() => {
    let active = true;
    getAIInsightsHistory()
      .then((res) => {
        if (active && res.data?.history?.length > 0) {
          setInsight(res.data.history[0]);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleGenerateInsights() {
    setGenerating(true);
    setError('');
    try {
      const res = await generateAIInsights({ period, currency });
      setInsight(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to generate insights right now.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleAsk(promptText) {
    const q = (promptText ?? question).trim();
    if (q.length < 3 || asking) return;

    setAsking(true);
    setError('');
    setQuestion('');

    try {
      const res = await askFinanceAssistant({ question: q, period, currency });
      setConversation((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${prev.length}`,
          question: q,
          answer: res.data.answer,
          supportingFacts: res.data.supportingFacts || [],
          source: res.data.source,
          periodLabel: res.data.period?.label,
        },
      ]);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not answer your question right now.');
    } finally {
      setAsking(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            AI Financial Insights
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            Plain-English summaries, anomaly detection, and Q&amp;A grounded in your verified{' '}
            {currency} records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex items-center">
            <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
            <select
              aria-label="Analysis period"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {PERIODS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={generating}
            onClick={handleGenerateInsights}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 dark:bg-emerald-500 dark:text-slate-950"
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>{generating ? 'Analysing...' : 'Generate Insights'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {/* Structured Financial Summary Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {!insight ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <Sparkles className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
              Generate your financial summary
            </h3>
            <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
              Click <strong>Generate Insights</strong> to analyse spending patterns, category shifts,
              budget usage, and recurring commitments for the selected period.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4.5 w-4.5 text-emerald-500" />
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Summary — {typeof insight.period === 'string' ? insight.period : insight.period?.label}
                </h3>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {insight.source === 'gemini' ? 'Powered by Gemini AI' : 'Rule-Based Analysis'}
              </span>
            </div>

            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {insight.summary}
            </p>

            {insight.observations?.length > 0 && (
              <div>
                <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                  <TrendingUp className="h-3.5 w-3.5" />
                  <span>Key Observations</span>
                </h4>
                <div className="grid gap-3 md:grid-cols-2">
                  {insight.observations.map((obs, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                          {obs.category}
                        </span>
                        {obs.changePercentage !== 0 && obs.changePercentage !== undefined && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              obs.changePercentage > 0
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                            }`}
                          >
                            {obs.changePercentage > 0 ? '+' : ''}
                            {obs.changePercentage}%
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {obs.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {insight.recommendations?.length > 0 && (
              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span>Suggestions</span>
                </h4>
                <ul className="space-y-1.5">
                  {insight.recommendations.map((rec, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Natural-Language Finance Assistant */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4.5 w-4.5 text-emerald-500" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Ask SpendWise About Your Spending
          </h3>
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Every figure is computed by the backend directly from your database records before the AI
          explains it.
        </p>

        {/* Quick prompts */}
        <div className="mt-4 flex flex-wrap gap-2">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={asking}
              onClick={() => handleAsk(q)}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-emerald-500 dark:hover:text-emerald-300"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Conversation Thread */}
        {conversation.length > 0 && (
          <div className="mt-5 space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800">
            {conversation.map((turn) => (
              <div key={turn.id} className="space-y-2">
                <div className="flex justify-end">
                  <div className="max-w-lg rounded-2xl rounded-br-sm bg-slate-900 px-4 py-2.5 text-sm text-white dark:bg-emerald-600 dark:text-slate-950">
                    {turn.question}
                  </div>
                </div>
                <div className="flex justify-start">
                  <div className="max-w-2xl rounded-2xl rounded-bl-sm border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-200">
                    <p className="leading-relaxed">{turn.answer}</p>
                    {turn.supportingFacts.length > 0 && (
                      <ul className="mt-2.5 flex flex-wrap gap-1.5">
                        {turn.supportingFacts.map((fact, idx) => (
                          <li
                            key={idx}
                            className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700"
                          >
                            {fact}
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-2 text-[11px] text-slate-400">
                      {turn.periodLabel} ·{' '}
                      {turn.source === 'gemini' ? 'Gemini AI' : 'Rule-based fallback'}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk();
          }}
          className="mt-5 flex gap-2.5"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a question like: How much did I spend on food?"
            className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <button
            type="submit"
            disabled={asking || question.trim().length < 3}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 dark:bg-emerald-500 dark:text-slate-950"
          >
            {asking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>Ask</span>
          </button>
        </form>
      </section>

      {/* Privacy & Disclaimer Notice */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
          <ShieldCheck className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-500" />
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-200">AI Privacy Controls</p>
            <p className="mt-0.5">
              SpendWise sends only aggregated, anonymised category totals to Gemini with server-side
              storage disabled. Passwords, tokens, and raw bank statements are never shared.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
          <Info className="mt-0.5 h-4.5 w-4.5 shrink-0 text-slate-400" />
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              Informational Disclaimer
            </p>
            <p className="mt-0.5">
              SpendWise is a personal finance tracking and informational tool. It does not provide
              professional investment, tax, or financial advice.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
