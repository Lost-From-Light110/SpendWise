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
      {/* Header & Export Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Reports &amp; Analytics
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            Detailed monthly performance, category comparisons, and CSV/PDF exports ({currency}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {availableCurrencies.length > 1 && (
            <select
              aria-label="Report currency"
              value={selectedCurrency}
              onChange={(e) => setSelectedCurrency(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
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
              aria-label="Report period"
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
        </div>
      </div>

      {/* Custom Range Picker */}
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
          className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Start date
            </label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              End date
            </label>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            Apply Range
          </button>
        </form>
      )}

      {/* Export Action Strip */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
          <Download className="h-4 w-4 text-emerald-500" />
          <span>Export Financial Data ({monthly?.period?.label || 'Selected Period'})</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handleExport('csv', 'transactions')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            <span>{exporting === 'csv-transactions' ? 'Exporting...' : 'Transactions CSV'}</span>
          </button>

          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handleExport('csv', 'summary')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-blue-600" />
            <span>{exporting === 'csv-summary' ? 'Exporting...' : 'Summary CSV'}</span>
          </button>

          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handleExport('pdf', 'summary')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 dark:bg-emerald-500 dark:text-slate-950"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>{exporting === 'pdf-summary' ? 'Generating PDF...' : 'Download PDF Report'}</span>
          </button>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {loading && !monthly ? (
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
          <span>Compiling financial reports...</span>
        </div>
      ) : (
        <>
          {/* KPI Summary Strip */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Period Income</p>
              <p className="mt-1.5 text-xl font-bold text-emerald-600 dark:text-emerald-400">
                {formatMinorCurrency(comparison?.currentTotals?.totalIncomeMinor || 0, currency)}
              </p>
              {comparison?.deltas?.incomeChangePct !== null &&
                comparison?.deltas?.incomeChangePct !== undefined && (
                  <p className="mt-1 text-xs text-slate-500">
                    {comparison.deltas.incomeChangePct > 0 ? '+' : ''}
                    {comparison.deltas.incomeChangePct}% vs prior period
                  </p>
                )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Period Expenses
              </p>
              <p className="mt-1.5 text-xl font-bold text-rose-600 dark:text-rose-400">
                {formatMinorCurrency(comparison?.currentTotals?.totalExpenseMinor || 0, currency)}
              </p>
              {comparison?.deltas?.expenseChangePct !== null &&
                comparison?.deltas?.expenseChangePct !== undefined && (
                  <p className="mt-1 text-xs text-slate-500">
                    {comparison.deltas.expenseChangePct > 0 ? '+' : ''}
                    {comparison.deltas.expenseChangePct}% vs prior period
                  </p>
                )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Net Savings</p>
              <p className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
                {formatMinorCurrency(comparison?.currentTotals?.netSavingsMinor || 0, currency)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Savings rate: {comparison?.currentTotals?.savingsRate || 0}%
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Monthly Recurring
              </p>
              <p className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
                {formatMinorCurrency(
                  categories?.recurringSummary?.estimatedMonthlyMinor || 0,
                  currency
                )}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {categories?.recurringSummary?.activeCount || 0} active commitment(s)
              </p>
            </div>
          </div>

          {/* Charts Row 1 */}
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

          {/* Charts Row 2: Savings Trend LineChart + Period Comparison BarChart */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Savings Trend
              </h3>
              <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
                Monthly net savings trajectory
              </p>
              {!hasSavingsTrend ? (
                <div className="flex h-60 flex-col items-center justify-center text-center text-xs text-slate-500">
                  <TrendingUp className="mb-2 h-6 w-6 text-slate-400" />
                  No savings trend data for this period.
                </div>
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={savingsTrendData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        formatter={(val) => formatMinorCurrency(Math.round(Number(val) * 100), currency)}
                      />
                      <Line
                        type="monotone"
                        dataKey="Net Savings"
                        stroke="#10b981"
                        strokeWidth={2.5}
                        dot={{ r: 3.5, fill: '#10b981' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Period-over-Period Category Comparison
              </h3>
              <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
                Current period vs immediately preceding period
              </p>
              {comparisonChartData.length === 0 ? (
                <div className="flex h-60 flex-col items-center justify-center text-center text-xs text-slate-500">
                  <BarChart3 className="mb-2 h-6 w-6 text-slate-400" />
                  Not enough category data to compare yet.
                </div>
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={comparisonChartData}
                      margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                      <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                      <Tooltip
                        formatter={(val) => formatMinorCurrency(Math.round(Number(val) * 100), currency)}
                      />
                      <Bar dataKey="Previous" fill="#94a3b8" radius={[4, 4, 0, 0]} maxBarSize={24} />
                      <Bar dataKey="Current" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={24} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Budget Performance Table */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Budget Performance
              </h3>
            </div>
            {!categories?.budgetPerformance?.items?.length ? (
              <p className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No monthly budgets set for this period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-3">Category</th>
                      <th className="px-5 py-3 text-right">Allocated</th>
                      <th className="px-5 py-3 text-right">Spent</th>
                      <th className="px-5 py-3 text-right">Remaining</th>
                      <th className="px-5 py-3 text-right">Used</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {categories.budgetPerformance.items.map((b) => (
                      <tr key={b._id}>
                        <td className="px-5 py-3 font-medium text-slate-900 dark:text-white">
                          {b.category}
                        </td>
                        <td className="px-5 py-3 text-right text-slate-600 dark:text-slate-300">
                          {formatMinorCurrency(b.monthlyLimitMinor, currency)}
                        </td>
                        <td className="px-5 py-3 text-right text-slate-900 dark:text-white">
                          {formatMinorCurrency(b.spentMinor, currency)}
                        </td>
                        <td
                          className={`px-5 py-3 text-right font-medium ${
                            b.remainingMinor >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatMinorCurrency(b.remainingMinor, currency)}
                        </td>
                        <td className="px-5 py-3 text-right font-semibold">{b.percentage}%</td>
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
