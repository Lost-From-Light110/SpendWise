import {
  ArrowLeftRight,
  PieChart,
  Target,
  Repeat,
  BarChart3,
  Sparkles,
  Settings,
  Monitor,
  Sun,
  Moon,
} from 'lucide-react';
import MilestonePlaceholder from '../components/MilestonePlaceholder';
import { useTheme } from '../context/ThemeContext';

export function TransactionsPage() {
  return (
    <MilestonePlaceholder
      icon={ArrowLeftRight}
      milestone="Milestones 3 & 5"
      title="Transactions & CSV Import"
      description="Record, search, filter, sort, and manage all income and expense transactions, or bulk-import bank statements via CSV with automatic categorisation."
      features={[
        'Add, edit, and delete transactions',
        'Predefined & custom categories',
        'Search, filters, sorting & pagination',
        'CSV bank statement column mapping',
        'Duplicate detection & validation',
        'Rule-based + opt-in AI categorisation',
      ]}
    />
  );
}

export function BudgetsPage() {
  return (
    <MilestonePlaceholder
      icon={PieChart}
      milestone="Milestone 6"
      title="Monthly Budgets"
      description="Set monthly spending limits per category, track utilisation in real time with progress bars, and receive alerts when approaching or exceeding budgets."
      features={[
        'Category-wise monthly limits',
        'Real-time spending progress bars',
        'Configurable warning thresholds',
        'In-app budget alerts',
      ]}
    />
  );
}

export function SavingsGoalsPage() {
  return (
    <MilestonePlaceholder
      icon={Target}
      milestone="Milestone 6"
      title="Savings Goals"
      description="Create financial targets such as an emergency fund, laptop, or vacation and monitor progress toward your deadlines."
      features={[
        'Custom savings targets & deadlines',
        'Manual progress updates',
        'Remaining amount & completion tracking',
      ]}
    />
  );
}

export function RecurringExpensesPage() {
  return (
    <MilestonePlaceholder
      icon={Repeat}
      milestone="Milestone 7"
      title="Recurring Expenses"
      description="Track subscriptions, rent, utilities, and regular bills with automatic monthly cost estimation and recurring pattern detection."
      features={[
        'Weekly, monthly, quarterly & yearly schedules',
        'Estimated monthly recurring total',
        'Automatic recurring pattern detection',
        'User confirmation workflow',
      ]}
    />
  );
}

export function ReportsPage() {
  return (
    <MilestonePlaceholder
      icon={BarChart3}
      milestone="Milestone 9"
      title="Reports & Analytics"
      description="Analyse monthly income vs expenses, category trends, savings trajectories, and export reports to CSV or PDF."
      features={[
        'Monthly income & expense reports',
        'Category breakdown & comparisons',
        'Interactive Recharts visualisations',
        'CSV & PDF report exports',
      ]}
    />
  );
}

export function AIInsightsPage() {
  return (
    <MilestonePlaceholder
      icon={Sparkles}
      milestone="Milestone 8"
      title="AI Financial Insights"
      description="Receive privacy-first spending summaries, anomaly detection, and ask natural-language questions about your recorded finances powered by Gemini."
      features={[
        'Monthly AI financial summaries',
        'Spending pattern & anomaly detection',
        'Natural-language finance assistant',
        'Privacy controls & rule-based fallback',
      ]}
    />
  );
}

export function SettingsPage() {
  const { preference, systemScheme, setPreference } = useTheme();

  const themeOptions = [
    {
      value: 'system',
      label: `System (${systemScheme === 'dark' ? 'Dark' : 'Light'})`,
      icon: Monitor,
    },
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Appearance</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Choose how SpendWise looks on this device. System follows your operating system theme.
        </p>

        <div className="mt-4 grid max-w-lg grid-cols-3 gap-3">
          {themeOptions.map(({ value, label, icon: Icon }) => {
            const active = preference === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => setPreference(value)}
                aria-pressed={active}
                className={`flex flex-col items-center gap-2 rounded-lg border px-3 py-3 text-sm font-medium transition-colors ${
                  active
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
                <span className="text-xs sm:text-sm">{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      <MilestonePlaceholder
        icon={Settings}
        milestone="Milestones 2 & 8"
        title="Profile, Currency & Privacy Settings"
        description="Manage your account details, preferred currency (default INR ₹), timezone, custom categories, and AI privacy preferences."
        features={[
          'Profile & password management',
          'Preferred currency & timezone',
          'Custom category management',
          'AI data privacy opt-in controls',
        ]}
      />
    </div>
  );
}
