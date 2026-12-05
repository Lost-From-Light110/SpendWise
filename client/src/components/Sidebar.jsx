import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ArrowLeftRight,
  PieChart,
  Target,
  Repeat,
  BarChart3,
  Sparkles,
  Settings,
  Wallet,
  LogOut,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budgets', icon: PieChart },
  { to: '/goals', label: 'Savings Goals', icon: Target },
  { to: '/recurring', label: 'Recurring', icon: Repeat },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/insights', label: 'AI Insights', icon: Sparkles },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar({ isOpen, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const initials = (user?.name || 'SW')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  async function handleLogout() {
    await logout();
    onClose();
    navigate('/login', { replace: true });
  }

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#120f29]/60 backdrop-blur-sm transition-opacity lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <div className="lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:p-4 lg:pr-1">
        <aside
          style={{
            background: 'var(--bg-sidebar)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--shadow-card)',
          }}
          className={`fixed inset-y-0 left-0 z-40 flex h-full w-68 max-w-[85vw] flex-col border-r backdrop-blur-2xl transition-transform duration-300 ease-out lg:static lg:w-64 lg:max-w-none lg:translate-x-0 lg:rounded-3xl lg:border ${
            isOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Brand Header */}
          <div
            className="flex h-18 items-center justify-between border-b px-5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-lg shadow-violet-500/35">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <span className="font-display block text-base font-bold tracking-tight text-aurora-primary">
                  SpendWise
                </span>
                <span className="block text-[11px] font-medium text-violet-600 dark:text-violet-300">
                  Aurora Finance
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-aurora-muted hover:bg-violet-500/10 hover:text-aurora-primary lg:hidden"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 space-y-1.5 overflow-y-auto px-3.5 py-4" aria-label="Main navigation">
            <p className="px-3 pb-1 text-[10px] font-semibold tracking-widest text-aurora-muted uppercase">
              Workspace
            </p>
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={onClose}
                className={({ isActive }) =>
                  `group relative flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? 'bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white shadow-md shadow-violet-600/30'
                      : 'text-aurora-secondary hover:translate-x-0.5 hover:bg-violet-500/10 hover:text-aurora-primary'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      className={`h-4.5 w-4.5 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                        isActive ? 'text-white' : 'text-violet-500 dark:text-violet-300'
                      }`}
                    />
                    <span className="flex-1">{label}</span>
                    {isActive && (
                      <span className="h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-xs shadow-cyan-300" />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* User Profile & Sign Out */}
          <div className="border-t p-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
            {user && (
              <div className="aurora-panel flex items-center gap-3 px-3 py-2.5">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-violet-500/40"
                  />
                ) : (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-xs font-bold text-white shadow-sm">
                    {initials}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-aurora-primary">{user.name}</p>
                  <p className="truncate text-[11px] text-aurora-muted">{user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-xl p-1.5 text-aurora-muted transition-colors hover:bg-rose-500/15 hover:text-rose-500"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
