import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, AlertCircle, Sparkles } from 'lucide-react';
import AuthShell from '../components/AuthShell';
import GoogleAuthButton from '../components/GoogleAuthButton';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const from = location.state?.from?.pathname || '/';

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(from, { replace: true });
    } catch (err) {
      const msg =
        err.response?.data?.message || 'Unable to sign in. Please check your credentials.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your SpendWise account to view your finances."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-400/40 bg-rose-500/12 px-3.5 py-2.5 text-sm text-rose-700 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="login-email"
            className="block text-xs font-semibold tracking-wide text-aurora-secondary uppercase"
          >
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="aurora-input mt-1.5 block w-full px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="block text-xs font-semibold tracking-wide text-aurora-secondary uppercase"
          >
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="aurora-input block w-full py-2.5 pr-10 pl-3.5 text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-aurora-muted hover:text-aurora-primary"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="aurora-btn-primary mt-2 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
        </button>
      </form>

      <GoogleAuthButton
        text="continue_with"
        onSuccess={() => navigate(from, { replace: true })}
        onError={(msg) => setError(msg)}
      />

      <div className="aurora-panel mt-5 p-3.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="flex items-center gap-1.5 font-semibold text-aurora-primary">
              <Sparkles className="h-3.5 w-3.5 text-violet-500" />
              Demo Account (Sample Data)
            </p>
            <p className="mt-0.5 text-[11px] text-aurora-muted">
              demo@spendwise.app · DemoPass123
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEmail('demo@spendwise.app');
              setPassword('DemoPass123');
              setError('');
            }}
            className="aurora-btn-secondary rounded-lg px-2.5 py-1.5 text-[11px] font-semibold"
          >
            Use Demo
          </button>
        </div>
      </div>

      <p className="mt-5 text-center text-sm text-aurora-muted">
        Don&apos;t have an account?{' '}
        <Link
          to="/register"
          className="font-semibold text-violet-600 hover:text-fuchsia-600 dark:text-violet-300 dark:hover:text-fuchsia-300"
        >
          Create one
        </Link>
      </p>
    </AuthShell>
  );
}
