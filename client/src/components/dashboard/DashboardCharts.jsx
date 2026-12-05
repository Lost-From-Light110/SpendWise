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
  '#7c3aed', // vivid violet
  '#06b6d4', // electric cyan
  '#ec4899', // fuchsia pink
  '#f59e0b', // warm amber
  '#10b981', // vivid mint
  '#6366f1', // indigo
  '#f43f5e', // coral rose
  '#14b8a6', // teal
];

function EmptyChart({ icon: Icon, title, subtitle }) {
  return (
    <div className="flex h-64 flex-col items-center justify-center text-center">
      <div className="aurora-panel flex h-12 w-12 items-center justify-center rounded-2xl text-violet-500">
        <Icon className="h-5.5 w-5.5" />
      </div>
      <p className="font-display mt-3 text-sm font-semibold text-aurora-primary">{title}</p>
      <p className="mt-1 max-w-xs text-xs text-aurora-muted">{subtitle}</p>
    </div>
  );
}

export function AuroraChartTooltip({ active, payload, label, currency }) {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background: 'var(--bg-surface-solid)',
        borderColor: 'var(--border-strong)',
        boxShadow: 'var(--shadow-card-hover)',
      }}
      className="rounded-xl border px-3.5 py-2.5 text-xs backdrop-blur-xl"
    >
      {label && (
        <p className="font-display mb-1.5 font-semibold text-aurora-primary">{label}</p>
      )}
      <div className="space-y-1.5">
        {payload.map((entry) => (
          <div
            key={entry.dataKey || entry.name}
            className="flex items-center justify-between gap-5"
          >
            <span className="flex items-center gap-2 text-aurora-secondary">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: entry.color || entry.payload?.fill }}
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-display tabular-nums font-semibold text-aurora-primary">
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
    <div className="aurora-card p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-aurora-primary">
            Monthly Income vs Expenses
          </h3>
          <p className="text-xs text-aurora-muted">Cash flow pulse across months</p>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium text-aurora-secondary">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-tr from-teal-500 to-emerald-400" />
            Income
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-tr from-rose-500 to-pink-400" />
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
        <div className="h-60 w-full min-w-0 sm:h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 6, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="auroraIncomeGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2dd4bf" />
                  <stop offset="100%" stopColor="#0d9488" />
                </linearGradient>
                <linearGradient id="auroraExpenseGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fb7185" />
                  <stop offset="100%" stopColor="#e11d48" />
                </linearGradient>
              </defs>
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
              <Bar
                dataKey="Income"
                fill="url(#auroraIncomeGrad)"
                radius={[8, 8, 2, 2]}
                maxBarSize={30}
              />
              <Bar
                dataKey="Expenses"
                fill="url(#auroraExpenseGrad)"
                radius={[8, 8, 2, 2]}
                maxBarSize={30}
              />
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
    <div className="aurora-card p-5 sm:p-6">
      <div className="mb-4">
        <h3 className="font-display text-base font-bold text-aurora-primary">
          Expense Breakdown
        </h3>
        <p className="text-xs text-aurora-muted">Spending mix by category</p>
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
                  innerRadius={50}
                  outerRadius={78}
                  paddingAngle={3}
                  stroke="none"
                >
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip content={<AuroraChartTooltip currency={currency} />} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <ul className="mt-4 space-y-2.5">
            {chartData.slice(0, 5).map((item) => (
              <li key={item.name} className="space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="flex min-w-0 items-center gap-2 font-medium text-aurora-secondary">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.fill }}
                    />
                    <span className="truncate">{item.name}</span>
                  </span>
                  <span className="tabular-nums ml-2 shrink-0 font-semibold text-aurora-primary">
                    {formatMinorCurrency(item.amountMinor, currency)}{' '}
                    <span className="font-normal text-aurora-muted">({item.percentage}%)</span>
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-violet-500/10">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${item.percentage}%`, backgroundColor: item.fill }}
                  />
                </div>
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
    <div className="aurora-card p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-aurora-primary">
            Spending &amp; Net Savings Trajectory
          </h3>
          <p className="text-xs text-aurora-muted">
            How your spending and savings move across months
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium text-aurora-secondary">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
            Expenses
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-violet-500" />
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
        <div className="h-56 w-full min-w-0 sm:h-60">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 6, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="auroraAreaExpense" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="auroraAreaSavings" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.34} />
                  <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                </linearGradient>
              </defs>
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
              <Area
                type="monotone"
                dataKey="Expenses"
                stroke="#f43f5e"
                fill="url(#auroraAreaExpense)"
                strokeWidth={2.5}
              />
              <Area
                type="monotone"
                dataKey="Net Savings"
                stroke="#8b5cf6"
                fill="url(#auroraAreaSavings)"
                strokeWidth={2.5}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
