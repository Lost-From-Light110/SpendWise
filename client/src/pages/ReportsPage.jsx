import { useCallback, useEffect, useState } from 'react';
import {
  Download,
  FileText,
  FileSpreadsheet,
  Calendar,
  Loader2,
  BarChart3,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import {
  getMonthlyReport,
  getCategoriesReport,
  getComparisonReport,
  downloadReportExport,
} from '../services/reportService';
import { formatMinorCurrency } from '../utils/currency';
import {
  IncomeExpenseBarChart,
  CategoryBreakdownChart,
  AuroraChartTooltip,
} from '../components/dashboard/DashboardCharts';

const PERIODS = [
  { key: 'current_month', label: 'Current Month' },
  { key: 'previous_month', label: 'Previous Month' },
  { key: 'last_3_months', label: 'Last 3 Months' },
  { key: 'last_6_months', label: 'Last 6 Months' },
  { key: 'last_12_months', label: 'Last 12 Months' },
  { key: 'custom', label: 'Custom Range' },
];

export default function ReportsPage() {
  const { user } = useAuth();
  const preferredCurrency = user?.preferredCurrency || 'INR';

  const [selectedCurrency, setSelectedCurrency] = useState(preferredCurrency);
  const [period, setPeriod] = useState('last_6_months');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [appliedCustom, setAppliedCustom] = useState({ startDate: '', endDate: '' });

  const [monthly, setMonthly] = useState(null);
  const [categories, setCategories] = useState(null);
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setSelectedCurrency(preferredCurrency);
  }, [preferredCurrency]);

  const currency = categories?.currency || selectedCurrency;
  const availableCurrencies = categories?.availableCurrencies || [currency];

  const getQueryParams = useCallback(() => {
    if (period === 'custom') {
      return {
        period: 'custom',
        currency: selectedCurrency,
        startDate: appliedCustom.startDate,
        endDate: appliedCustom.endDate,
      };
    }
    return { period, currency: selectedCurrency };
  }, [period, selectedCurrency, appliedCustom]);

  const loadReports = useCallback(async () => {
    if (period === 'custom' && (!appliedCustom.startDate || !appliedCustom.endDate)) {
      return;
    }

    setLoading(true);
    setError('');
    const params = getQueryParams();

    try {
      const [mRes, cRes, cmpRes] = await Promise.all([
        getMonthlyReport(params),
        getCategoriesReport(params),
        getComparisonReport(params),
      ]);
      setMonthly(mRes.data);
      setCategories(cRes.data);
      setComparison(cmpRes.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load financial reports.');
    } finally {
      setLoading(false);
    }
  }, [period, appliedCustom, getQueryParams]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  async function handleExport(format, type) {
    const key = `${format}-${type}`;
    setExporting(key);
    setError('');
    try {
      await downloadReportExport({ format, type, ...getQueryParams() });
    } catch {
      setError('Failed to download report export. Please try again.');
    } finally {
      setExporting('');
    }
  }

  const savingsTrendData = (monthly?.months || []).map((m) => ({
    label: m.label,
    'Net Savings': m.netSavingsMinor / 100,
    'Savings Rate %': m.savingsRate,
  }));

  const comparisonChartData = (comparison?.categoryComparison || []).slice(0, 8).map((c) => ({
    category: c.category,
    Current: c.currentMinor / 100,
    Previous: c.previousMinor / 100,
  }));

  const hasSavingsTrend = savingsTrendData.some((d) => d['Net Savings'] !== 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-aurora-primary">
            Reports &amp; Analytics
          </h2>
          <p className="mt-0.5 text-sm text-aurora-muted">
            Detailed monthly performance, category comparisons, and CSV/PDF exports ({currency}).
          </p>
        </div>

        <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-2.5">
          {availableCurrencies.length > 1 && (
            <select
              aria-label="Report currency"
              value={selectedCurrency}
              onChange={(e) => setSelectedCurrency(e.target.value)}
              className="aurora-input w-full px-3 py-2 text-sm font-medium sm:w-auto"
            >
              {availableCurrencies.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          )}

          <div className="relative flex items-center">
            <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-violet-500" />
            <select
              aria-label="Report period"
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
        </div>
      </div>

      {period === 'custom' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!customStart || !customEnd) {
              setError('Select both start and end dates.');
              return;
            }
            setAppliedCustom({ startDate: customStart, endDate: customEnd });
          }}
          className="aurora-card flex flex-wrap items-end gap-3 p-4"
        >
          <div>
            <label className="block text-xs font-semibold text-aurora-secondary">Start date</label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="aurora-input mt-1 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-aurora-secondary">End date</label>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="aurora-input mt-1 px-3 py-1.5 text-sm"
            />
          </div>
          <button type="submit" className="aurora-btn-primary rounded-xl px-4 py-2 text-sm font-semibold">
            Apply Range
          </button>
        </form>
      )}

      {/* Export Action Strip */}
      <section className="aurora-card flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
        <div className="flex items-center gap-2.5 text-sm font-semibold text-aurora-primary">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-500/14 text-violet-600 dark:text-violet-300">
            <Download className="h-4 w-4" />
          </span>
          <span>Export Financial Data ({monthly?.period?.label || 'Selected Period'})</span>
        </div>
        <div className="grid w-full grid-cols-1 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handleExport('csv', 'transactions')}
            className="aurora-btn-secondary inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-50 sm:w-auto"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-teal-500" />
            <span>{exporting === 'csv-transactions' ? 'Exporting...' : 'Transactions CSV'}</span>
          </button>

          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handleExport('csv', 'summary')}
            className="aurora-btn-secondary inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-50 sm:w-auto"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-cyan-500" />
            <span>{exporting === 'csv-summary' ? 'Exporting...' : 'Summary CSV'}</span>
          </button>

          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handleExport('pdf', 'summary')}
            className="aurora-btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50 sm:w-auto"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>{exporting === 'pdf-summary' ? 'Generating PDF...' : 'Download PDF Report'}</span>
          </button>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-400/40 bg-rose-500/12 px-4 py-3 text-sm text-rose-700 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      {loading && !monthly ? (
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-aurora-muted">
          <Loader2 className="h-5 w-5 animate-spin text-violet-500" />
          <span>Compiling financial reports...</span>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="aurora-card aurora-card-interactive stagger-1 p-5">
              <p className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
                Period Income
              </p>
              <p className="font-display tabular-nums mt-2 text-2xl font-bold text-teal-600 dark:text-teal-300">
                {formatMinorCurrency(comparison?.currentTotals?.totalIncomeMinor || 0, currency)}
              </p>
              {comparison?.deltas?.incomeChangePct !== null &&
                comparison?.deltas?.incomeChangePct !== undefined && (
                  <p className="mt-1 text-xs text-aurora-muted">
                    {comparison.deltas.incomeChangePct > 0 ? '+' : ''}
                    {comparison.deltas.incomeChangePct}% vs prior period
                  </p>
                )}
            </div>

            <div className="aurora-card aurora-card-interactive stagger-2 p-5">
              <p className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
                Period Expenses
              </p>
              <p className="font-display tabular-nums mt-2 text-2xl font-bold text-rose-600 dark:text-rose-400">
                {formatMinorCurrency(comparison?.currentTotals?.totalExpenseMinor || 0, currency)}
              </p>
              {comparison?.deltas?.expenseChangePct !== null &&
                comparison?.deltas?.expenseChangePct !== undefined && (
                  <p className="mt-1 text-xs text-aurora-muted">
                    {comparison.deltas.expenseChangePct > 0 ? '+' : ''}
                    {comparison.deltas.expenseChangePct}% vs prior period
                  </p>
                )}
            </div>

            <div className="aurora-card aurora-card-interactive stagger-3 p-5">
              <p className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
                Net Savings
              </p>
              <p className="font-display tabular-nums mt-2 text-2xl font-bold text-violet-600 dark:text-violet-300">
                {formatMinorCurrency(comparison?.currentTotals?.netSavingsMinor || 0, currency)}
              </p>
              <p className="mt-1 text-xs text-aurora-muted">
                Savings rate: {comparison?.currentTotals?.savingsRate || 0}%
              </p>
            </div>

            <div className="aurora-card aurora-card-interactive stagger-4 p-5">
              <p className="text-xs font-semibold tracking-wider text-aurora-muted uppercase">
                Monthly Recurring
              </p>
              <p className="font-display tabular-nums mt-2 text-2xl font-bold text-aurora-primary">
                {formatMinorCurrency(
                  categories?.recurringSummary?.estimatedMonthlyMinor || 0,
                  currency
                )}
              </p>
              <p className="mt-1 text-xs text-aurora-muted">
                {categories?.recurringSummary?.activeCount || 0} active commitment(s)
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <IncomeExpenseBarChart trends={monthly?.months || []} currency={currency} />
            </div>
            <div>
              <CategoryBreakdownChart
                categories={categories?.expenseCategories || []}
                currency={currency}
              />
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="aurora-card p-5 sm:p-6">
              <h3 className="font-display text-base font-bold text-aurora-primary">
                Savings Trend
              </h3>
              <p className="mb-4 text-xs text-aurora-muted">Monthly net savings trajectory</p>
              {!hasSavingsTrend ? (
                <div className="flex h-60 flex-col items-center justify-center text-center text-xs text-aurora-muted">
                  <TrendingUp className="mb-2 h-6 w-6 text-violet-500" />
                  No savings trend data for this period.
                </div>
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={savingsTrendData}
                      margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#8b5cf6" strokeOpacity={0.14} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 12, fill: '#9b95bd' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 12, fill: '#9b95bd' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip content={<AuroraChartTooltip currency={currency} />} />
                      <Line
                        type="monotone"
                        dataKey="Net Savings"
                        stroke="#8b5cf6"
                        strokeWidth={3}
                        dot={{ r: 4, fill: '#06b6d4', strokeWidth: 2, stroke: '#8b5cf6' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="aurora-card p-5 sm:p-6">
              <h3 className="font-display text-base font-bold text-aurora-primary">
                Period-over-Period Category Comparison
              </h3>
              <p className="mb-4 text-xs text-aurora-muted">
                Current period vs immediately preceding period
              </p>
              {comparisonChartData.length === 0 ? (
                <div className="flex h-60 flex-col items-center justify-center text-center text-xs text-aurora-muted">
                  <BarChart3 className="mb-2 h-6 w-6 text-violet-500" />
                  Not enough category data to compare yet.
                </div>
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={comparisonChartData}
                      margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#8b5cf6" strokeOpacity={0.14} />
                      <XAxis
                        dataKey="category"
                        tick={{ fontSize: 11, fill: '#9b95bd' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 12, fill: '#9b95bd' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip content={<AuroraChartTooltip currency={currency} />} />
                      <Bar dataKey="Previous" fill="#9b95bd" radius={[6, 6, 0, 0]} maxBarSize={24} />
                      <Bar dataKey="Current" fill="#7c3aed" radius={[6, 6, 0, 0]} maxBarSize={24} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <section className="aurora-card overflow-hidden">
            <div className="border-b px-5 py-4" style={{ borderColor: 'var(--border-subtle)' }}>
              <h3 className="font-display text-base font-bold text-aurora-primary">
                Budget Performance
              </h3>
            </div>
            {!categories?.budgetPerformance?.items?.length ? (
              <p className="px-5 py-8 text-center text-sm text-aurora-muted">
                No monthly budgets set for this period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead
                    className="border-b text-xs font-bold tracking-wider text-aurora-muted uppercase"
                    style={{
                      background: 'var(--bg-inset-soft)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <tr>
                      <th className="px-5 py-3.5">Category</th>
                      <th className="px-5 py-3.5 text-right">Allocated</th>
                      <th className="px-5 py-3.5 text-right">Spent</th>
                      <th className="px-5 py-3.5 text-right">Remaining</th>
                      <th className="px-5 py-3.5 text-right">Used</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {categories.budgetPerformance.items.map((b) => (
                      <tr
                        key={b._id}
                        className="transition-colors hover:bg-violet-500/6"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <td className="px-5 py-3.5 font-semibold text-aurora-primary">
                          {b.category}
                        </td>
                        <td className="tabular-nums px-5 py-3.5 text-right text-aurora-secondary">
                          {formatMinorCurrency(b.monthlyLimitMinor, currency)}
                        </td>
                        <td className="tabular-nums px-5 py-3.5 text-right font-semibold text-aurora-primary">
                          {formatMinorCurrency(b.spentMinor, currency)}
                        </td>
                        <td
                          className={`tabular-nums px-5 py-3.5 text-right font-semibold ${
                            b.remainingMinor >= 0
                              ? 'text-teal-600 dark:text-teal-300'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatMinorCurrency(b.remainingMinor, currency)}
                        </td>
                        <td className="font-display tabular-nums px-5 py-3.5 text-right font-bold text-violet-600 dark:text-violet-300">
                          {b.percentage}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
