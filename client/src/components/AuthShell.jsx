import { Wallet, ShieldCheck, PieChart, Sparkles, Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

const HIGHLIGHTS = [
  {
    icon: PieChart,
    title: 'Clear Spending Visibility',
    text: 'Track income, expenses, budgets, and savings goals in one organised place.',
  },
  {
    icon: Sparkles,
    title: 'Intelligent Financial Insights',
    text: 'Turn real transaction history into plain-English summaries and monthly patterns.',
  },
  {
    icon: ShieldCheck,
    title: 'Private by Design',
    text: 'Encrypted credentials, HTTP-only session cookies, and strict per-user isolation.',
  },
];

export default function AuthShell({ title, subtitle, children }) {
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Left branding panel */}
      <div className="hidden w-1/2 flex-col justify-between bg-[#0F172A] p-10 text-slate-200 lg:flex xl:p-14">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-lg font-semibold tracking-tight text-white">
              SpendWise
            </span>
            <span className="block text-xs text-slate-400">Personal Finance Platform</span>
          </div>
        </div>

        <div className="max-w-md space-y-8">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white xl:text-4xl">
              Understand your money. Take control of your spending.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Built for everyday clarity — record transactions, import bank CSV statements, manage
              monthly budgets, and uncover where your money actually goes.
            </p>
          </div>

          <div className="space-y-4">
            {HIGHLIGHTS.map(({ icon: Icon, title: itemTitle, text }) => (
              <div
                key={itemTitle}
                className="flex items-start gap-3.5 rounded-xl border border-slate-800 bg-slate-900/70 p-4"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white">{itemTitle}</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-slate-500">
          SpendWise is a personal finance tracking tool and does not provide investment or tax
          advice.
        </p>
      </div>

      {/* Right form panel */}
      <div className="relative flex flex-1 flex-col items-center justify-center p-6 sm:p-10">
        <button
          type="button"
          onClick={toggleTheme}
          className="absolute top-5 right-5 flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          aria-label={
            resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
          }
        >
          {resolvedTheme === 'dark' ? (
            <Sun className="h-4.5 w-4.5" />
          ) : (
            <Moon className="h-4.5 w-4.5" />
          )}
        </button>

        <div className="w-full max-w-md">
          {/* Mobile brand header */}
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Wallet className="h-5 w-5" />
            </div>
            <span className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
              SpendWise
            </span>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              {title}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>

            <div className="mt-6">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
