import { useLocation } from 'react-router-dom';
import { Menu, Moon, Sun, CircleDot } from 'lucide-react';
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

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/90 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div>
          <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
            {currentNav.label}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Live backend connectivity pill */}
        <div
          className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 sm:flex"
          title={
            apiOnline
              ? `API Online | MongoDB: ${dbConnected ? 'Connected' : 'Not Connected'}`
              : 'Checking API connection...'
          }
        >
          <CircleDot
            className={`h-3.5 w-3.5 ${
              apiOnline
                ? dbConnected
                  ? 'text-emerald-500'
                  : 'text-amber-500'
                : 'text-rose-500'
            }`}
          />
          <span>
            {apiOnline
              ? dbConnected
                ? 'API & DB Connected'
                : 'API Online · DB Pending'
              : health?.status === 'loading'
                ? 'Connecting...'
                : 'API Offline'}
          </span>
        </div>

        {/* Light / Dark mode toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          aria-label={
            resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
          }
          title={
            resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
          }
        >
          {resolvedTheme === 'dark' ? (
            <Sun className="h-4.5 w-4.5" />
          ) : (
            <Moon className="h-4.5 w-4.5" />
          )}
        </button>
      </div>
    </header>
  );
}
