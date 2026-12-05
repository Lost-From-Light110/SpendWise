import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from 'recharts';
import { BarChart3, PieChart as PieIcon, TrendingUp } from 'lucide-react';
import { formatMinorCurrency } from '../../utils/currency';

const CATEGORY_COLORS = [
  '#10b981', // emerald
  '#3b82f6', // blue
  '#f59e0b', // amber
  '#f43f5e', // rose
  '#8b5cf6', // violet
  '#06b6d4', // cyan
  '#ec4899', // pink
  '#64748b', // slate
];

function EmptyChart({ icon: Icon, title, subtitle }) {
  return (
    <div className="flex h-64 flex-col items-center justify-center text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
        <Icon className="h-5 w-5" />
      </div>
      <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">{title}</p>
      <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
    </div>
  );
}

function CustomTooltip({ active, payload, label, currency }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
      {label && <p className="mb-1.5 font-semibold text-slate-900 dark:text-white">{label}</p>}
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.dataKey || entry.name} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color || entry.payload?.fill }}
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {formatMinorCurrency(Math.round((entry.value || 0) * 100), currency)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function IncomeExpenseBarChart({ trends = [], currency = 'INR' }) {
  const hasData = trends.some((t) => t.incomeMinor > 0 || t.expenseMinor > 0);
  const chartData = trends.map((t) => ({
    label: t.label,
    Income: t.incomeMinor / 100,
    Expenses: t.expenseMinor / 100,
  }));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Monthly Income vs Expenses
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Cash flow comparison across months
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
            Income
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-rose-500" />
            Expenses
          </span>
        </div>
      </div>

      {!hasData ? (
        <EmptyChart
          icon={BarChart3}
          title="No monthly cash flow data yet"
          subtitle="Record income and expense transactions to visualise your monthly comparison."
        />
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip currency={currency} />} />
              <Bar dataKey="Income" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={32} />
              <Bar dataKey="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} maxBarSize={32} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export function CategoryBreakdownChart({ categories = [], currency = 'INR' }) {
  const hasData = categories.length > 0;
  const chartData = categories.slice(0, 8).map((c, idx) => ({
    name: c.category,
    value: c.amountMinor / 100,
    amountMinor: c.amountMinor,
    percentage: c.percentage,
    fill: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
  }));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          Expense Breakdown
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Spending distribution by category
        </p>
      </div>

      {!hasData ? (
        <EmptyChart
          icon={PieIcon}
          title="No expenses in this period"
          subtitle="Expense categories will appear here once you add spending transactions."
        />
      ) : (
        <div>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={76}
                  paddingAngle={2}
                >
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip currency={currency} />} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <ul className="mt-3 space-y-2">
            {chartData.slice(0, 5).map((item) => (
              <li key={item.name} className="flex items-center justify-between text-xs">
                <span className="flex min-w-0 items-center gap-2 text-slate-700 dark:text-slate-300">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.fill }}
                  />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="ml-2 shrink-0 font-medium text-slate-900 dark:text-white">
                  {formatMinorCurrency(item.amountMinor, currency)}{' '}
                  <span className="text-slate-400">({item.percentage}%)</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function SpendingTrendChart({ trends = [], currency = 'INR' }) {
  const hasData = trends.some((t) => t.incomeMinor > 0 || t.expenseMinor > 0);
  const chartData = trends.map((t) => ({
    label: t.label,
    Expenses: t.expenseMinor / 100,
    'Net Savings': t.netSavingsMinor / 100,
  }));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Spending &amp; Net Savings Trend
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track how your spending and savings evolve over time
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
            Expenses
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Net Savings
          </span>
        </div>
      </div>

      {!hasData ? (
        <EmptyChart
          icon={TrendingUp}
          title="Not enough trend data yet"
          subtitle="Add transactions across dates to see your spending and savings trajectory."
        />
      ) : (
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <Tooltip content={<CustomTooltip currency={currency} />} />
              <Area
                type="monotone"
                dataKey="Expenses"
                stroke="#f43f5e"
                fill="#f43f5e"
                fillOpacity={0.12}
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="Net Savings"
                stroke="#10b981"
                fill="#10b981"
                fillOpacity={0.14}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
