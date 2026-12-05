import { useOutletContext } from 'react-router-dom';
import {
  Activity,
  Database,
  RefreshCw,
  Server,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

export default function OverviewPage() {
  const { health, refreshHealth } = useOutletContext();
  const isOnline = health.status === 'online';
  const db = health.data?.database;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              Milestone 1 · Foundation
            </span>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Welcome to SpendWise
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              The core application shell, Express API, routing, and theme architecture are live.
              Financial dashboard analytics will connect to live transaction data in Milestone 4.
            </p>
          </div>

          <button
            type="button"
            onClick={refreshHealth}
            disabled={health.status === 'loading'}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RefreshCw
              className={`h-4 w-4 ${health.status === 'loading' ? 'animate-spin' : ''}`}
            />
            <span>Refresh Status</span>
          </button>
        </div>
      </section>

      {/* System Health Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
              Backend API
            </span>
            <Server className="h-4.5 w-4.5 text-slate-400" />
          </div>
          <div className="mt-3 flex items-center gap-2">
            {isOnline ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-rose-500" />
            )}
            <span className="text-lg font-semibold text-slate-900 dark:text-white">
              {isOnline ? 'Operational' : health.status === 'loading' ? 'Checking...' : 'Offline'}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {isOnline
              ? `Environment: ${health.data.environment} · Uptime: ${health.data.uptimeSeconds}s`
              : health.error || 'Waiting for /api/health response'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
              MongoDB Atlas
            </span>
            <Database className="h-4.5 w-4.5 text-slate-400" />
          </div>
          <div className="mt-3 flex items-center gap-2">
            {db?.connected ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            ) : (
              <AlertTriangle className="h-5 w-5 text-amber-500" />
            )}
            <span className="text-lg font-semibold capitalize text-slate-900 dark:text-white">
              {db ? db.state : 'Unknown'}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {db?.connected
              ? 'Mongoose connected and ready.'
              : db?.configured
                ? 'MONGODB_URI is set, but connection failed.'
                : 'Add MONGODB_URI to server/.env to connect.'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
              Security & Auth
            </span>
            <ShieldCheck className="h-4.5 w-4.5 text-slate-400" />
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Activity className="h-5 w-5 text-emerald-500" />
            <span className="text-lg font-semibold text-slate-900 dark:text-white">
              Scaffolded
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Helmet, CORS credentials, rate limiting, and cookie parser active. JWT login arrives in
            Milestone 2.
          </p>
        </div>
      </section>
    </div>
  );
}
