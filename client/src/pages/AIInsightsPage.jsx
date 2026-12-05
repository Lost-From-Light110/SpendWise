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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-aurora-primary">
            AI Financial Insights
          </h2>
          <p className="mt-0.5 text-sm text-aurora-muted">
            Plain-English summaries, anomaly detection, and Q&amp;A grounded in your verified{' '}
            {currency} records.
          </p>
        </div>

        <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-2.5">
          <div className="relative flex items-center">
            <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-violet-500" />
            <select
              aria-label="Analysis period"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="aurora-input w-full py-2 pr-3 pl-9 text-sm font-medium sm:w-auto"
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
            className="aurora-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60 sm:w-auto"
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
          className="rounded-2xl border border-rose-400/40 bg-rose-500/12 px-4 py-3 text-sm text-rose-700 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      {/* Structured Financial Summary Card */}
      <section className="aurora-card p-6">
        {!insight ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-lg shadow-violet-500/35">
              <Sparkles className="h-6 w-6" />
            </div>
            <h3 className="font-display mt-4 text-base font-bold text-aurora-primary">
              Generate your financial summary
            </h3>
            <p className="mt-1 max-w-md text-sm text-aurora-muted">
              Click <strong>Generate Insights</strong> to analyse spending patterns, category shifts,
              budget usage, and recurring commitments for the selected period.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-white">
                  <Sparkles className="h-4 w-4" />
                </span>
                <h3 className="font-display text-base font-bold text-aurora-primary">
                  Summary —{' '}
                  {typeof insight.period === 'string' ? insight.period : insight.period?.label}
                </h3>
              </div>
              <span className="rounded-full bg-violet-500/14 px-3 py-1 text-xs font-bold text-violet-700 dark:text-violet-300">
                {insight.source === 'gemini' ? 'Powered by Gemini AI' : 'Rule-Based Analysis'}
              </span>
            </div>

            <p className="text-sm leading-relaxed text-aurora-secondary">{insight.summary}</p>

            {insight.observations?.length > 0 && (
              <div>
                <h4 className="mb-3 flex items-center gap-1.5 text-xs font-bold tracking-wider text-aurora-muted uppercase">
                  <TrendingUp className="h-3.5 w-3.5 text-violet-500" />
                  <span>Key Observations</span>
                </h4>
                <div className="grid gap-3 md:grid-cols-2">
                  {insight.observations.map((obs, idx) => (
                    <div key={idx} className="aurora-panel p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-bold text-aurora-primary">
                          {obs.category}
                        </span>
                        {obs.changePercentage !== 0 && obs.changePercentage !== undefined && (
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              obs.changePercentage > 0
                                ? 'bg-amber-500/16 text-amber-700 dark:text-amber-300'
                                : 'bg-teal-500/16 text-teal-700 dark:text-teal-300'
                            }`}
                          >
                            {obs.changePercentage > 0 ? '+' : ''}
                            {obs.changePercentage}%
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-aurora-secondary">
                        {obs.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {insight.recommendations?.length > 0 && (
              <div>
                <h4 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold tracking-wider text-aurora-muted uppercase">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                  <span>Suggestions</span>
                </h4>
                <ul className="space-y-2">
                  {insight.recommendations.map((rec, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-sm text-aurora-secondary"
                    >
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500" />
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
      <section className="aurora-card p-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 text-white">
            <MessageSquare className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-display text-base font-bold text-aurora-primary">
              Ask SpendWise About Your Spending
            </h3>
            <p className="text-xs text-aurora-muted">
              Every figure is computed by the backend from MongoDB before Gemini explains it.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={asking}
              onClick={() => handleAsk(q)}
              className="aurora-btn-secondary rounded-full px-3.5 py-1.5 text-xs font-semibold hover:border-violet-500 hover:text-violet-600 disabled:opacity-50 dark:hover:text-violet-300"
            >
              {q}
            </button>
          ))}
        </div>

        {conversation.length > 0 && (
          <div
            className="mt-5 space-y-4 border-t pt-5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {conversation.map((turn) => (
              <div key={turn.id} className="animate-page-enter space-y-2.5">
                <div className="flex justify-end">
                  <div className="max-w-lg rounded-2xl rounded-br-sm bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-violet-600/25">
                    {turn.question}
                  </div>
                </div>
                <div className="flex justify-start">
                  <div className="aurora-panel max-w-2xl rounded-2xl rounded-bl-sm px-4 py-3.5 text-sm text-aurora-primary">
                    <p className="leading-relaxed">{turn.answer}</p>
                    {turn.supportingFacts.length > 0 && (
                      <ul className="mt-3 flex flex-wrap gap-1.5">
                        {turn.supportingFacts.map((fact, idx) => (
                          <li
                            key={idx}
                            className="rounded-lg bg-violet-500/12 px-2.5 py-1 text-[11px] font-semibold text-violet-800 dark:text-violet-200"
                          >
                            {fact}
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-2 text-[11px] text-aurora-muted">
                      {turn.periodLabel} ·{' '}
                      {turn.source === 'gemini' ? 'Gemini AI' : 'Rule-based fallback'}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk();
          }}
          className="mt-5 flex flex-col gap-2.5 sm:flex-row"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a question like: How much did I spend on food?"
            className="aurora-input min-w-0 flex-1 px-4 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={asking || question.trim().length < 3}
            className="aurora-btn-primary inline-flex w-full shrink-0 items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-50 sm:w-auto"
          >
            {asking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>Ask</span>
          </button>
        </form>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="aurora-card flex items-start gap-3 p-4 text-xs text-aurora-muted">
          <ShieldCheck className="mt-0.5 h-4.5 w-4.5 shrink-0 text-teal-500" />
          <div>
            <p className="font-semibold text-aurora-primary">AI Privacy Controls</p>
            <p className="mt-0.5">
              SpendWise sends only aggregated, anonymised category totals to Gemini with server-side
              storage disabled. Passwords, tokens, and raw bank statements are never shared.
            </p>
          </div>
        </div>
        <div className="aurora-card flex items-start gap-3 p-4 text-xs text-aurora-muted">
          <Info className="mt-0.5 h-4.5 w-4.5 shrink-0 text-violet-500" />
          <div>
            <p className="font-semibold text-aurora-primary">Informational Disclaimer</p>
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
