import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Percent,
  Sparkles,
  Plus,
  ArrowRight,
  Loader2,
  Calendar,
  PieChart,
  Target,
  Repeat,
  Receipt,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  getDashboardSummary,
  getDashboardTrends,
  getDashboardCategoryBreakdown,
  getRecentTransactions,
} from '../services/dashboardService';
import { formatMinorCurrency, formatTransactionDate } from '../utils/currency';
import {
  IncomeExpenseBarChart,
  CategoryBreakdownChart,
  SpendingTrendChart,
} from '../components/dashboard/DashboardCharts';

const PERIOD_OPTIONS = [
  { key: 'current_month', label: 'Current Month' },
  { key: 'previous_month', label: 'Previous Month' },
  { key: 'last_3_months', label: 'Last 3 Months' },
  { key: 'last_6_months', label: 'Last 6 Months' },
  { key: 'last_12_months', label: 'Last 12 Months' },
  { key: 'custom', label: 'Custom Range' },
];

function computeDeltaText(current, previous) {
  if (!previous || previous <= 0) return null;
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return 'Unchanged vs prior period';
  return `${pct > 0 ? '+' : ''}${pct}% vs prior period`;
}

export default function OverviewPage() {
  const { user } = useAuth();
  const preferredCurrency = user?.preferredCurrency || 'INR';
  const timezone = user?.timezone || 'Asia/Kolkata';

  const [selectedCurrency, setSelectedCurrency] = useState(preferredCurrency);
  const [period, setPeriod] = useState('current_month');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [appliedCustom, setAppliedCustom] = useState({ startDate: '', endDate: '' });

  const [summaryData, setSummaryData] = useState(null);
  const [trends, setTrends] = useState([]);
  const [breakdown, setBreakdown] = useState([]);
  const [recentTx, setRecentTx] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setSelectedCurrency(preferredCurrency);
  }, [preferredCurrency]);

  const currency = summaryData?.currency || selectedCurrency;
  const availableCurrencies = summaryData?.availableCurrencies || [currency];

  const loadDashboard = useCallback(async () => {
    if (period === 'custom' && (!appliedCustom.startDate || !appliedCustom.endDate)) {
      return;
    }

    setLoading(true);
    setError('');
    const params =
      period === 'custom'
        ? {
            period: 'custom',
            currency: selectedCurrency,
            startDate: appliedCustom.startDate,
            endDate: appliedCustom.endDate,
          }
        : { period, currency: selectedCurrency };

    try {
      const [sumRes, trendRes, catRes, recentRes] = await Promise.all([
        getDashboardSummary(params),
        getDashboardTrends(params),
        getDashboardCategoryBreakdown(params),
        getRecentTransactions(6, selectedCurrency),
      ]);

      setSummaryData(sumRes.data || null);
      setTrends(trendRes.data?.trends || []);
      setBreakdown(catRes.data?.categories || []);
      setRecentTx(recentRes.data?.transactions || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard analytics.');
    } finally {
      setLoading(false);
    }
  }, [period, appliedCustom, selectedCurrency]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  function handleApplyCustomRange(e) {
    e.preventDefault();
    if (!customStart || !customEnd) {
      setError('Please select both start and end dates.');
      return;
    }
    setError('');
    setAppliedCustom({ startDate: customStart, endDate: customEnd });
  }

  const totals = summaryData?.totals || {
    totalIncomeMinor: 0,
    totalExpenseMinor: 0,
    netSavingsMinor: 0,
    savingsRate: 0,
    transactionCount: 0,
  };
  const prevTotals = summaryData?.previousTotals || {};
  const budgets = summaryData?.budgetUtilisation || { items: [], budgetCount: 0 };
  const savings = summaryData?.savingsOverview || { goals: [], goalCount: 0 };
  const recurring = summaryData?.recurringSummary || {
    upcoming: [],
    activeCount: 0,
    estimatedMonthlyMinor: 0,
  };
  const insights = summaryData?.insights || [];

  const firstName = (user?.name || 'there').split(' ')[0];

  return (
    <div className="space-y-6">
      {/* Aurora Hero Balance Banner */}
      <section className="aurora-hero rounded-2xl p-4 text-white sm:rounded-3xl sm:p-7">
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-cyan-200 ring-1 ring-white/25 backdrop-blur-md">
                <Sparkles className="h-3.5 w-3.5" />
                {summaryData?.period?.label || 'Current Month'}
              </span>
              <span className="rounded-full bg-white/12 px-2.5 py-1 text-xs font-medium text-violet-100">
                {totals.transactionCount} txns · {currency}
              </span>
            </div>

            <p className="mt-3.5 text-xs font-medium text-violet-100/85 sm:mt-4 sm:text-sm">
              Good to see you, {firstName} — Net Savings
            </p>
            <h2 className="font-display tabular-nums mt-1 break-words text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
              {formatMinorCurrency(totals.netSavingsMinor, currency)}
            </h2>

            <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs sm:flex sm:flex-wrap sm:items-center sm:gap-3">
              <div className="flex min-w-0 items-center gap-2 rounded-xl bg-white/12 px-2.5 py-2 ring-1 ring-white/15 backdrop-blur-md sm:px-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-teal-400/25 text-teal-200">
                  <ArrowDownLeft className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <span className="block text-[10px] text-violet-200">Income</span>
                  <span className="font-display tabular-nums block truncate font-semibold text-white">
                    {formatMinorCurrency(totals.totalIncomeMinor, currency)}
                  </span>
                </div>
              </div>

              <div className="flex min-w-0 items-center gap-2 rounded-xl bg-white/12 px-2.5 py-2 ring-1 ring-white/15 backdrop-blur-md sm:px-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-rose-400/25 text-rose-200">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <span className="block text-[10px] text-violet-200">Expenses</span>
                  <span className="font-display tabular-nums block truncate font-semibold text-white">
                    {formatMinorCurrency(totals.totalExpenseMinor, currency)}
                  </span>
                </div>
              </div>

              <div className="col-span-2 flex items-center gap-2 rounded-xl bg-white/12 px-3 py-2 ring-1 ring-white/15 backdrop-blur-md sm:col-span-1">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-cyan-400/25 text-cyan-200">
                  <Percent className="h-3.5 w-3.5" />
                </span>
                <div>
                  <span className="block text-[10px] text-violet-200">Savings Rate</span>
                  <span className="font-display tabular-nums font-semibold text-white">
                    {totals.totalIncomeMinor > 0 ? `${totals.savingsRate}%` : '—'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Controls inside Hero */}
          <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
            {availableCurrencies.length > 1 && (
              <select
                aria-label="Reporting currency"
                value={selectedCurrency}
                onChange={(e) => setSelectedCurrency(e.target.value)}
                className="w-full rounded-xl border border-white/25 bg-white/15 px-3 py-2.5 text-xs font-semibold text-white backdrop-blur-md focus:outline-none sm:w-auto [&>option]:text-slate-900"
              >
                {availableCurrencies.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            )}

            <div className="relative flex items-center">
              <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-violet-200" />
              <select
                aria-label="Reporting period"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="w-full rounded-xl border border-white/25 bg-white/15 py-2.5 pr-3 pl-9 text-xs font-semibold text-white backdrop-blur-md focus:outline-none sm:w-auto [&>option]:text-slate-900"
              >
                {PERIOD_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <Link
              to="/transactions"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-violet-900 shadow-lg transition-transform hover:-translate-y-0.5 hover:bg-violet-50 active:scale-95 sm:w-auto"
            >
              <Plus className="h-4 w-4" />
              <span>Add Transaction</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Custom Date Range Picker */}
      {period === 'custom' && (
        <form
          onSubmit={handleApplyCustomRange}
          className="aurora-card flex flex-wrap items-end gap-3 p-4"
        >
          <div>
            <label htmlFor="dash-start" className="block text-xs font-semibold text-aurora-secondary">
              Start date
            </label>
            <input
              id="dash-start"
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="aurora-input mt-1 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="dash-end" className="block text-xs font-semibold text-aurora-secondary">
              End date
            </label>
            <input
              id="dash-end"
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="aurora-input mt-1 px-3 py-1.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="aurora-btn-primary rounded-xl px-4 py-2 text-sm font-semibold"
          >
            Apply Range
          </button>
        </form>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-400/40 bg-rose-500/12 px-4 py-3 text-sm text-rose-700 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      {loading && !summaryData ? (
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-aurora-muted">
          <Loader2 className="h-5 w-5 animate-spin text-violet-500" />
          <span>Loading financial dashboard...</span>
        </div>
      ) : (
        <>
          {/* 4 Staggered KPI Cards */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="aurora-card aurora-card-interactive stagger-1 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
                  Total Income
                </span>
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-emerald-600 text-white shadow-md shadow-teal-500/25">
                  <ArrowDownLeft className="h-4.5 w-4.5" />
                </div>
              </div>
              <p className="font-display tabular-nums mt-3.5 text-2xl font-bold text-aurora-primary">
                {formatMinorCurrency(totals.totalIncomeMinor, currency)}
              </p>
              <p className="mt-1 text-xs text-aurora-muted">
                {computeDeltaText(totals.totalIncomeMinor, prevTotals.totalIncomeMinor) ||
                  'Recorded income in period'}
              </p>
            </div>

            <div className="aurora-card aurora-card-interactive stagger-2 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
                  Total Expenses
                </span>
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-400 to-pink-600 text-white shadow-md shadow-rose-500/25">
                  <ArrowUpRight className="h-4.5 w-4.5" />
                </div>
              </div>
              <p className="font-display tabular-nums mt-3.5 text-2xl font-bold text-aurora-primary">
                {formatMinorCurrency(totals.totalExpenseMinor, currency)}
              </p>
              <p className="mt-1 text-xs text-aurora-muted">
                {computeDeltaText(totals.totalExpenseMinor, prevTotals.totalExpenseMinor) ||
                  'Recorded expenses in period'}
              </p>
            </div>

            <div className="aurora-card aurora-card-interactive stagger-3 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
                  Net Savings
                </span>
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-violet-500/25">
                  <Wallet className="h-4.5 w-4.5" />
                </div>
              </div>
              <p
                className={`font-display tabular-nums mt-3.5 text-2xl font-bold ${
                  totals.netSavingsMinor >= 0
                    ? 'text-teal-600 dark:text-teal-300'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {formatMinorCurrency(totals.netSavingsMinor, currency)}
              </p>
              <p className="mt-1 text-xs text-aurora-muted">
                Across {totals.transactionCount} recorded entries
              </p>
            </div>

            <div className="aurora-card aurora-card-interactive stagger-4 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
                  Savings Rate
                </span>
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md shadow-amber-500/25">
                  <Percent className="h-4.5 w-4.5" />
                </div>
              </div>
              <p className="font-display tabular-nums mt-3.5 text-2xl font-bold text-aurora-primary">
                {totals.totalIncomeMinor > 0 ? `${totals.savingsRate}%` : '—'}
              </p>
              <p className="mt-1 text-xs text-aurora-muted">
                {totals.totalIncomeMinor > 0
                  ? 'Share of recorded income saved'
                  : 'Add income to calculate rate'}
              </p>
            </div>
          </section>

          {/* Data-Backed Key Observations */}
          {insights.length > 0 && (
            <section className="aurora-card p-5">
              <div className="mb-3.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <h3 className="font-display text-sm font-bold text-aurora-primary">
                    Key Observations
                  </h3>
                </div>
                <Link
                  to="/insights"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-fuchsia-600 dark:text-violet-300"
                >
                  <span>Ask AI</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {insights.map((ins, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl border-l-4 px-4 py-3 text-sm font-medium ${
                      ins.tone === 'danger'
                        ? 'border-l-rose-500 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                        : ins.tone === 'warning'
                          ? 'border-l-amber-500 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                          : ins.tone === 'positive'
                            ? 'border-l-teal-500 bg-teal-500/10 text-teal-800 dark:text-teal-200'
                            : 'border-l-violet-500 bg-violet-500/10 text-aurora-primary'
                    }`}
                  >
                    {ins.text}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Charts Grid */}
          <section className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <IncomeExpenseBarChart trends={trends} currency={currency} />
            </div>
            <div>
              <CategoryBreakdownChart categories={breakdown} currency={currency} />
            </div>
          </section>

          <section>
            <SpendingTrendChart trends={trends} currency={currency} />
          </section>

          {/* Lower Detail Widgets */}
          <section className="grid gap-6 lg:grid-cols-2">
            {/* Recent Transactions */}
            <div className="aurora-card p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-500/14 text-violet-600 dark:text-violet-300">
                    <Receipt className="h-4 w-4" />
                  </span>
                  <h3 className="font-display text-base font-bold text-aurora-primary">
                    Recent Activity
                  </h3>
                </div>
                <Link
                  to="/transactions"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-fuchsia-600 dark:text-violet-300"
                >
                  <span>View all</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {recentTx.length === 0 ? (
                <p className="py-8 text-center text-sm text-aurora-muted">
                  No transactions recorded yet.
                </p>
              ) : (
                <ul className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {recentTx.map((tx) => {
                    const isIncome = tx.type === 'income';
                    return (
                      <li
                        key={tx._id}
                        className="flex items-center justify-between py-3 text-sm"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-aurora-primary">{tx.title}</p>
                          <p className="text-xs text-aurora-muted">
                            {tx.category} · {formatTransactionDate(tx.transactionDate, timezone)}
                          </p>
                        </div>
                        <span
                          className={`font-display tabular-nums ml-3 shrink-0 font-bold ${
                            isIncome
                              ? 'text-teal-600 dark:text-teal-300'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isIncome ? '+' : '-'}
                          {formatMinorCurrency(tx.amountMinor, tx.currency || currency)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Budget Utilisation */}
            <div className="aurora-card p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-fuchsia-500/14 text-fuchsia-600 dark:text-fuchsia-300">
                    <PieChart className="h-4 w-4" />
                  </span>
                  <h3 className="font-display text-base font-bold text-aurora-primary">
                    Budget Utilisation
                  </h3>
                </div>
                <Link
                  to="/budgets"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-fuchsia-600 dark:text-violet-300"
                >
                  <span>Manage</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {budgets.items.length === 0 ? (
                <p className="py-8 text-center text-sm text-aurora-muted">
                  No monthly budgets configured for this month yet.
                </p>
              ) : (
                <div className="space-y-4">
                  {budgets.items.map((item) => {
                    const barGrad =
                      item.percentage >= 100
                        ? 'from-rose-500 to-pink-600'
                        : item.percentage >= 90
                          ? 'from-orange-500 to-rose-500'
                          : item.percentage >= 70
                            ? 'from-amber-400 to-orange-500'
                            : 'from-indigo-500 via-violet-500 to-cyan-400';
                    return (
                      <div key={item._id}>
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs">
                          <span className="font-semibold text-aurora-primary">{item.category}</span>
                          <span className="tabular-nums text-aurora-muted">
                            {formatMinorCurrency(item.spentMinor, currency)} /{' '}
                            {formatMinorCurrency(item.monthlyLimitMinor, currency)} (
                            <strong className="text-aurora-primary">{item.percentage}%</strong>)
                          </span>
                        </div>
                        <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-violet-500/12">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${barGrad}`}
                            style={{ width: `${Math.min(100, item.percentage)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Savings Goals */}
            <div className="aurora-card p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-500/14 text-cyan-600 dark:text-cyan-300">
                    <Target className="h-4 w-4" />
                  </span>
                  <h3 className="font-display text-base font-bold text-aurora-primary">
                    Savings Progress
                  </h3>
                </div>
                <Link
                  to="/goals"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-fuchsia-600 dark:text-violet-300"
                >
                  <span>View goals</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {savings.goals.length === 0 ? (
                <p className="py-8 text-center text-sm text-aurora-muted">
                  No savings goals created yet.
                </p>
              ) : (
                <div className="space-y-4">
                  {savings.goals.map((goal) => (
                    <div key={goal._id}>
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs">
                        <span className="font-semibold text-aurora-primary">{goal.name}</span>
                        <span className="tabular-nums text-aurora-muted">
                          {formatMinorCurrency(goal.currentAmountMinor, currency)} /{' '}
                          {formatMinorCurrency(goal.targetAmountMinor, currency)} (
                          <strong className="text-teal-600 dark:text-teal-300">
                            {goal.percentage}%
                          </strong>
                          )
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-violet-500/12">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-teal-400 via-cyan-500 to-indigo-500 transition-all duration-500"
                          style={{ width: `${goal.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recurring Expense Summary */}
            <div className="aurora-card p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/14 text-amber-600 dark:text-amber-300">
                    <Repeat className="h-4 w-4" />
                  </span>
                  <h3 className="font-display text-base font-bold text-aurora-primary">
                    Recurring Commitments
                  </h3>
                </div>
                <Link
                  to="/recurring"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-violet-600 hover:text-fuchsia-600 dark:text-violet-300"
                >
                  <span>Manage</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="aurora-panel mb-3.5 flex items-center justify-between px-4 py-2.5 text-xs">
                <span className="text-aurora-secondary">
                  Est. monthly ({recurring.activeCount} active)
                </span>
                <span className="font-display tabular-nums text-sm font-bold text-aurora-primary">
                  {formatMinorCurrency(recurring.estimatedMonthlyMinor, currency)}
                </span>
              </div>

              {recurring.upcoming.length === 0 ? (
                <p className="py-5 text-center text-sm text-aurora-muted">
                  No recurring expenses tracked yet.
                </p>
              ) : (
                <ul className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {recurring.upcoming.map((item) => (
                    <li
                      key={item._id}
                      className="flex items-center justify-between py-2.5 text-sm"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div>
                        <p className="font-semibold text-aurora-primary">{item.title}</p>
                        <p className="text-xs capitalize text-aurora-muted">
                          {item.frequency} · Next:{' '}
                          {formatTransactionDate(item.nextExpectedDate, timezone)}
                        </p>
                      </div>
                      <span className="font-display tabular-nums font-bold text-aurora-primary">
                        {formatMinorCurrency(item.amountMinor, currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
