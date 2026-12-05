import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import TopNav from '../components/TopNav';
import { useAuth } from '../context/AuthContext';
import { fetchHealthStatus } from '../services/api';

export default function AppLayout() {
  const { user } = useAuth();
  const location = useLocation();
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
    <div className="relative flex min-h-screen w-full max-w-full overflow-x-clip">
      {/* Ambient Aurora Mesh Background */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div
          className="animate-aurora-a absolute -top-28 -left-24 h-72 w-72 rounded-full blur-3xl sm:h-[28rem] sm:w-[28rem]"
          style={{ background: 'var(--orb-1)' }}
        />
        <div
          className="animate-aurora-b absolute top-1/3 -right-24 h-72 w-72 rounded-full blur-3xl sm:h-[26rem] sm:w-[26rem]"
          style={{ background: 'var(--orb-2)' }}
        />
        <div
          className="animate-aurora-a absolute -bottom-32 left-1/3 h-64 w-64 rounded-full blur-3xl sm:h-[24rem] sm:w-[24rem]"
          style={{ background: 'var(--orb-3)', animationDelay: '-8s' }}
        />
      </div>

      {/* Floating Glass Sidebar Dock */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Content Workspace */}
      <div className="flex min-w-0 max-w-full flex-1 flex-col lg:p-4 lg:pl-3">
        <TopNav onMenuClick={() => setSidebarOpen(true)} health={health} />

        {isDemoAccount && (
          <div className="mx-3 mt-3 flex items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/12 px-3 py-2 text-center text-[11px] font-medium text-amber-800 backdrop-blur-sm dark:text-amber-200 sm:mx-6 sm:text-xs lg:mx-0">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            <span>
              Demo Mode — Viewing sample data for <strong>demo@spendwise.app</strong>
            </span>
          </div>
        )}

        <main
          key={location.pathname}
          className="animate-page-enter mx-auto w-full min-w-0 max-w-7xl flex-1 px-3 py-4 sm:p-6 lg:px-2 lg:pt-5 lg:pb-8"
        >
          <Outlet context={{ health, refreshHealth: checkHealth }} />
        </main>
      </div>
    </div>
  );
}
