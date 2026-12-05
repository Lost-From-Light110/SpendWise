import { Wallet, ShieldCheck, PieChart, Sparkles, Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

const HIGHLIGHTS = [
  {
    icon: PieChart,
    gradient: 'from-cyan-400 to-indigo-500',
    title: 'Crystal-Clear Spending Visibility',
    text: 'Track cash flow, budgets, recurring bills, and savings goals in one luminous hub.',
  },
  {
    icon: Sparkles,
    gradient: 'from-fuchsia-400 to-violet-500',
    title: 'Grounded AI Financial Insights',
    text: 'Ask natural-language questions backed by real backend math and Gemini intelligence.',
  },
  {
    icon: ShieldCheck,
    gradient: 'from-teal-400 to-emerald-500',
    title: 'Private by Architecture',
    text: 'HttpOnly session cookies, strict per-user isolation, and anonymised AI payloads.',
  },
];

export default function AuthShell({ title, subtitle, children }) {
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <div className="relative flex min-h-screen overflow-hidden">
      {/* Ambient Aurora Mesh */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div
          className="animate-aurora-a absolute -top-24 right-1/4 h-96 w-96 rounded-full blur-3xl"
          style={{ background: 'var(--orb-1)' }}
        />
        <div
          className="animate-aurora-b absolute bottom-0 right-10 h-96 w-96 rounded-full blur-3xl"
          style={{ background: 'var(--orb-2)' }}
        />
      </div>

      {/* Left Aurora Branding Panel */}
      <div className="aurora-hero hidden w-[48%] flex-col justify-between p-10 text-white lg:flex xl:p-14">
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/30 backdrop-blur-md">
            <Wallet className="h-5.5 w-5.5" />
          </div>
          <div>
            <span className="font-display block text-lg font-bold tracking-tight text-white">
              SpendWise
            </span>
            <span className="block text-xs text-violet-200/90">Aurora Personal Finance</span>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-7">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-cyan-200 ring-1 ring-white/25 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5" />
              Smart Money Clarity
            </span>
            <h1 className="font-display mt-4 text-3xl font-bold tracking-tight text-white xl:text-4xl">
              Understand your money. Take control of your spending.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-violet-100/85">
              Import bank CSVs, automate expense categorisation, track budgets in real time, and
              uncover patterns with privacy-first AI.
            </p>
          </div>

          <div className="space-y-3.5">
            {HIGHLIGHTS.map(({ icon: Icon, gradient, title: itemTitle, text }) => (
              <div
                key={itemTitle}
                className="flex items-start gap-3.5 rounded-2xl border border-white/18 bg-white/10 p-4 backdrop-blur-md transition-transform duration-200 hover:translate-x-1"
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${gradient} text-white shadow-md`}
                >
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-semibold text-white">{itemTitle}</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-violet-100/80">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-violet-200/75">
          SpendWise is a personal finance tracking tool and does not provide investment or tax
          advice.
        </p>
      </div>

      {/* Right Glass Form Panel */}
      <div className="relative flex flex-1 flex-col items-center justify-center px-4 py-14 sm:p-10">
        <button
          type="button"
          onClick={toggleTheme}
          className="aurora-btn-secondary absolute top-4 right-4 flex h-9 items-center gap-2 rounded-xl px-3 text-xs font-semibold sm:top-5 sm:right-5"
          aria-label={
            resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
          }
        >
          {resolvedTheme === 'dark' ? (
            <>
              <Sun className="h-4 w-4 text-amber-300" />
              <span>Light</span>
            </>
          ) : (
            <>
              <Moon className="h-4 w-4 text-violet-600" />
              <span>Dark</span>
            </>
          )}
        </button>

        <div className="animate-page-enter w-full max-w-md">
          {/* Mobile brand header */}
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-lg shadow-violet-500/35">
              <Wallet className="h-5 w-5" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-aurora-primary">
              SpendWise
            </span>
          </div>

          <div className="aurora-card p-5 sm:p-8">
            <h2 className="font-display text-2xl font-bold tracking-tight text-aurora-primary">
              {title}
            </h2>
            <p className="mt-1.5 text-sm text-aurora-muted">{subtitle}</p>

            <div className="mt-6">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
