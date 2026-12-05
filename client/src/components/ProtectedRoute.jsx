import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function FullScreenLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="aurora-card flex flex-col items-center gap-3.5 px-8 py-7">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-lg shadow-violet-500/35">
          <Wallet className="h-6 w-6" />
        </div>
        <div className="flex items-center gap-2 text-sm font-semibold text-aurora-primary">
          <Loader2 className="h-4 w-4 animate-spin text-violet-500" />
          <span>Loading SpendWise...</span>
        </div>
      </div>
    </div>
  );
}

export function ProtectedRoute() {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullScreenLoader />;

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) return <FullScreenLoader />;

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
