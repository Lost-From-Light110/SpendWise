import { useCallback, useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import TopNav from '../components/TopNav';
import { fetchHealthStatus } from '../services/api';

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [health, setHealth] = useState({ status: 'loading', data: null, error: null });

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

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <Outlet context={{ health, refreshHealth: checkHealth }} />
        </main>
      </div>
    </div>
  );
}
