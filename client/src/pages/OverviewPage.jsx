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
  if (pct === 0) return 'No change vs prev period';
  return `${pct > 0 ? '+' : ''}${pct}% vs prev period`;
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

  return (
    <div className="space-y-6">
      {/* Header & Period Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Financial Overview
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            {summaryData?.period?.label
              ? `Showing live analytics for ${summaryData.period.label}`
              : `Welcome back, ${user?.name || 'there'}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {availableCurrencies.length > 1 && (
            <select
              aria-label="Reporting currency"
              value={selectedCurrency}
              onChange={(e) => setSelectedCurrency(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {availableCurrencies.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          )}

          <div className="relative flex items-center">
            <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
            <select
              aria-label="Reporting period"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm font-medium text-slate-700 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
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
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            <span>Add Transaction</span>
          </Link>
        </div>
      </div>

      {/* Custom Date Range Picker */}
      {period === 'custom' && (
        <form
          onSubmit={handleApplyCustomRange}
          className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div>
            <label
              htmlFor="dash-start"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Start date
            </label>
            <input
              id="dash-start"
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label
              htmlFor="dash-end"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              End date
            </label>
            <input
              id="dash-end"
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
          >
            Apply Range
          </button>
        </form>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {loading && !summaryData ? (
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          <span>Loading financial dashboard...</span>
        </div>
      ) : (
        <>
          {/* 4 Core Summary Cards */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                  Total Income
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                  <ArrowDownLeft className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {formatMinorCurrency(totals.totalIncomeMinor, currency)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {computeDeltaText(totals.totalIncomeMinor, prevTotals.totalIncomeMinor) ||
                  'Recorded income in period'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                  Total Expenses
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400">
                  <ArrowUpRight className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {formatMinorCurrency(totals.totalExpenseMinor, currency)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {computeDeltaText(totals.totalExpenseMinor, prevTotals.totalExpenseMinor) ||
                  'Recorded expenses in period'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                  Net Savings
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                  <Wallet className="h-4 w-4" />
                </div>
              </div>
              <p
                className={`mt-3 text-2xl font-bold tracking-tight ${
                  totals.netSavingsMinor >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {formatMinorCurrency(totals.netSavingsMinor, currency)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Income minus expenses ({totals.transactionCount} transactions)
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                  Savings Rate
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
                  <Percent className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {totals.totalIncomeMinor > 0 ? `${totals.savingsRate}%` : '—'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {totals.totalIncomeMinor > 0
                  ? 'Percentage of income saved'
                  : 'Add income to calculate savings rate'}
              </p>
            </div>
          </section>

          {/* Data-Backed Insights */}
          {insights.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-500" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Key Observations
                </h3>
              </div>
              <div className="grid gap-2.5 md:grid-cols-2">
                {insights.map((ins, idx) => (
                  <div
                    key={idx}
                    className={`rounded-lg border px-3.5 py-2.5 text-sm ${
                      ins.tone === 'danger'
                        ? 'border-rose-200 bg-rose-50/70 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-200'
                        : ins.tone === 'warning'
                          ? 'border-amber-200 bg-amber-50/70 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200'
                          : ins.tone === 'positive'
                            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200'
                            : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-200'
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
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Receipt className="h-4.5 w-4.5 text-slate-400" />
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Recent Transactions
                  </h3>
                </div>
                <Link
                  to="/transactions"
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
                >
                  <span>View all</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {recentTx.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No transactions recorded yet.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recentTx.map((tx) => {
                    const isIncome = tx.type === 'income';
                    return (
                      <li key={tx._id} className="flex items-center justify-between py-2.5 text-sm">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-900 dark:text-white">
                            {tx.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {tx.category} · {formatTransactionDate(tx.transactionDate, timezone)}
                          </p>
                        </div>
                        <span
                          className={`ml-3 shrink-0 font-semibold ${
                            isIncome
                              ? 'text-emerald-600 dark:text-emerald-400'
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
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PieChart className="h-4.5 w-4.5 text-slate-400" />
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Budget Utilisation
                  </h3>
                </div>
                <Link
                  to="/budgets"
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
                >
                  <span>Manage</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {budgets.items.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No monthly budgets configured for this month yet.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {budgets.items.map((item) => {
                    const barColor =
                      item.percentage >= 100
                        ? 'bg-rose-500'
                        : item.percentage >= 90
                          ? 'bg-orange-500'
                          : item.percentage >= 70
                            ? 'bg-amber-500'
                            : 'bg-emerald-500';
                    return (
                      <div key={item._id}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {item.category}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {formatMinorCurrency(item.spentMinor, currency)} /{' '}
                            {formatMinorCurrency(item.monthlyLimitMinor, currency)} (
                            {item.percentage}%)
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full ${barColor}`}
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
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Target className="h-4.5 w-4.5 text-slate-400" />
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Savings Progress
                  </h3>
                </div>
                <Link
                  to="/goals"
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
                >
                  <span>View goals</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {savings.goals.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  No savings goals created yet.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {savings.goals.map((goal) => (
                    <div key={goal._id}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {goal.name}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {formatMinorCurrency(goal.currentAmountMinor, currency)} /{' '}
                          {formatMinorCurrency(goal.targetAmountMinor, currency)} (
                          {goal.percentage}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${goal.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recurring Expense Summary */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Repeat className="h-4.5 w-4.5 text-slate-400" />
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Recurring Expenses
                  </h3>
                </div>
                <Link
                  to="/recurring"
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:text-emerald-700 dark:text-emerald-400"
                >
                  <span>Manage</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mb-3 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs dark:bg-slate-800/60">
                <span className="text-slate-500 dark:text-slate-400">
                  Estimated monthly commitment ({recurring.activeCount} active):{' '}
                </span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {formatMinorCurrency(recurring.estimatedMonthlyMinor, currency)}
                </span>
              </div>

              {recurring.upcoming.length === 0 ? (
                <p className="py-5 text-center text-sm text-slate-500 dark:text-slate-400">
                  No recurring expenses tracked yet.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recurring.upcoming.map((item) => (
                    <li
                      key={item._id}
                      className="flex items-center justify-between py-2 text-sm"
                    >
                      <div>
                        <p className="font-medium text-slate-900 dark:text-white">{item.title}</p>
                        <p className="text-xs capitalize text-slate-500 dark:text-slate-400">
                          {item.frequency} · Next:{' '}
                          {formatTransactionDate(item.nextExpectedDate, timezone)}
                        </p>
                      </div>
                      <span className="font-semibold text-slate-900 dark:text-white">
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
