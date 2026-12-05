import { useLocation } from 'react-router-dom';
import { Menu, Moon, Sun, Wifi, WifiOff } from 'lucide-react';
import { NAV_ITEMS } from './Sidebar';
import { useTheme } from '../context/ThemeContext';

export default function TopNav({ onMenuClick, health }) {
  const location = useLocation();
  const { resolvedTheme, toggleTheme } = useTheme();

  const currentNav =
    NAV_ITEMS.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    ) || NAV_ITEMS[0];

  const apiOnline = health?.status === 'online';
  const dbConnected = health?.data?.database?.connected;

  const todayLabel = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date());

  return (
    <header
      style={{
        background: 'var(--bg-topbar)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--shadow-card)',
      }}
      className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b px-3 backdrop-blur-2xl sm:h-16 sm:px-6 lg:top-4 lg:rounded-2xl lg:border"
    >
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="shrink-0 rounded-xl p-2 text-aurora-secondary hover:bg-violet-500/10 hover:text-aurora-primary lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex min-w-0 items-center gap-3">
          <h1 className="font-display truncate text-base font-bold tracking-tight text-aurora-primary sm:text-xl">
            {currentNav.label}
          </h1>
          <span className="hidden shrink-0 rounded-full bg-violet-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 dark:text-violet-300 sm:inline-block">
            {todayLabel}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        {/* Live status badge */}
        <div
          className="aurora-panel hidden items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium text-aurora-secondary sm:flex"
          title={
            apiOnline
              ? `API Online | MongoDB: ${dbConnected ? 'Connected' : 'Not Connected'}`
              : 'Checking API connection...'
          }
        >
          {apiOnline ? (
            <span className="relative flex h-2 w-2">
              <span
                className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                  dbConnected ? 'bg-teal-400' : 'bg-amber-400'
                }`}
              />
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${
                  dbConnected ? 'bg-teal-500' : 'bg-amber-500'
                }`}
              />
            </span>
          ) : (
            <WifiOff className="h-3.5 w-3.5 text-rose-500" />
          )}
          <span>
            {apiOnline
              ? dbConnected
                ? 'Live Sync'
                : 'DB Pending'
              : health?.status === 'loading'
                ? 'Connecting...'
                : 'Offline'}
          </span>
          {apiOnline && <Wifi className="h-3 w-3 text-teal-500" />}
        </div>

        {/* Sleek Theme Switcher Pill */}
        <button
          type="button"
          onClick={toggleTheme}
          className="aurora-btn-secondary group flex h-9 items-center gap-2 rounded-xl px-3 text-xs font-semibold"
          aria-label={
            resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
          }
          title={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          {resolvedTheme === 'dark' ? (
            <>
              <Sun className="h-4 w-4 text-amber-300 transition-transform duration-300 group-hover:rotate-45" />
              <span className="hidden sm:inline">Light</span>
            </>
          ) : (
            <>
              <Moon className="h-4 w-4 text-violet-600 transition-transform duration-300 group-hover:-rotate-12" />
              <span className="hidden sm:inline">Dark</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
