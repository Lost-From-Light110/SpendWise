import { useCallback, useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import TopNav from '../components/TopNav';
import { useAuth } from '../context/AuthContext';
import { fetchHealthStatus } from '../services/api';

export default function AppLayout() {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [health, setHealth] = useState({ status: 'loading', data: null, error: null });
  const isDemoAccount = user?.email === 'demo@spendwise.app';

  const checkHealth = useCallback(async () => {
    setHealth((prev) => ({ ...prev, status: 'loading', error: null }));
    try {
      const response = await fetchHealthStatus();
      setHealth({ status: 'online', data: response.data, error: null });
    } catch (error) {
      setHealth({
        status: 'offline',
        data: null,
        error: error.message || 'Unable to reach SpendWise API',
      });
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav onMenuClick={() => setSidebarOpen(true)} health={health} />

        {isDemoAccount && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
            Demonstration Mode — You are viewing fictional sample financial data for demo@spendwise.app.
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <Outlet context={{ health, refreshHealth: checkHealth }} />
        </main>
      </div>
    </div>
  );
}
