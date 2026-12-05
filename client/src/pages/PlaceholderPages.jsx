import { useState } from 'react';
import {
  ArrowLeftRight,
  PieChart,
  Target,
  Repeat,
  BarChart3,
  Sparkles,
  Monitor,
  Sun,
  Moon,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import MilestonePlaceholder from '../components/MilestonePlaceholder';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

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
  const { user, updateProfile } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [preferredCurrency, setPreferredCurrency] = useState(user?.preferredCurrency || 'INR');
  const [timezone, setTimezone] = useState(user?.timezone || 'Asia/Kolkata');
  const [allowDescriptions, setAllowDescriptions] = useState(
    Boolean(user?.aiPrivacyConsent?.allowTransactionDescriptions)
  );
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ type: '', text: '' });

  const themeOptions = [
    {
      value: 'system',
      label: `System (${systemScheme === 'dark' ? 'Dark' : 'Light'})`,
      icon: Monitor,
    },
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
  ];

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSaving(true);
    setStatus({ type: '', text: '' });
    try {
      await updateProfile({
        name: name.trim(),
        preferredCurrency,
        timezone,
        aiPrivacyConsent: {
          allowTransactionDescriptions: allowDescriptions,
        },
      });
      setStatus({ type: 'success', text: 'Preferences saved.' });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err.response?.data?.message || 'Failed to update preferences.',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Appearance */}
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

      {/* Profile, Currency & AI Privacy */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Profile &amp; Preferences
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage your display name, default currency, timezone, and AI privacy consent.
        </p>

        <form onSubmit={handleSaveProfile} className="mt-5 max-w-xl space-y-4">
          <div>
            <label
              htmlFor="settings-name"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Full name
            </label>
            <input
              id="settings-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-currency"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Preferred currency
              </label>
              <select
                id="settings-currency"
                value={preferredCurrency}
                onChange={(e) => setPreferredCurrency(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="INR">INR (₹) — Indian Rupee</option>
                <option value="USD">USD ($) — US Dollar</option>
                <option value="EUR">EUR (€) — Euro</option>
                <option value="GBP">GBP (£) — British Pound</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="settings-timezone"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Timezone
              </label>
              <select
                id="settings-timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="UTC">UTC</option>
                <option value="America/New_York">America/New_York (EST/EDT)</option>
                <option value="Europe/London">Europe/London (GMT/BST)</option>
                <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
              </select>
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
            <input
              type="checkbox"
              checked={allowDescriptions}
              onChange={(e) => setAllowDescriptions(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <span className="text-sm text-slate-700 dark:text-slate-300">
              <span className="block font-medium text-slate-900 dark:text-white">
                Allow AI categorisation of ambiguous transaction descriptions
              </span>
              <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                When disabled, only anonymised category totals are used for AI insights and
                rule-based categorisation is used for imports.
              </span>
            </span>
          </label>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
            </button>

            {status.text && (
              <span
                className={`inline-flex items-center gap-1.5 text-sm font-medium ${
                  status.type === 'success'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {status.type === 'success' && <CheckCircle2 className="h-4 w-4" />}
                {status.text}
              </span>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
