import { GoogleLogin } from '@react-oauth/google';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

export default function GoogleAuthButton({ onSuccess, onError, text = 'continue_with' }) {
  const { resolvedTheme } = useTheme();
  const { loginWithGoogle } = useAuth();

  if (!GOOGLE_CLIENT_ID) {
    return null;
  }

  return (
    <div className="mt-5">
      <div className="relative flex items-center justify-center">
        <div className="w-full border-t" style={{ borderColor: 'var(--border-subtle)' }} />
        <span
          className="px-3 text-xs font-medium text-aurora-muted"
          style={{ background: 'var(--bg-surface-solid)' }}
        >
          or
        </span>
        <div className="w-full border-t" style={{ borderColor: 'var(--border-subtle)' }} />
      </div>

      <div className="mt-4 flex justify-center">
        <div className="inline-flex overflow-hidden rounded-full [color-scheme:light]">
          <GoogleLogin
            onSuccess={async (credentialResponse) => {
              if (!credentialResponse?.credential) {
                onError?.('Google did not return a valid credential.');
                return;
              }
              try {
                await loginWithGoogle(credentialResponse.credential);
                onSuccess?.();
              } catch (err) {
                onError?.(
                  err.response?.data?.message || 'Google sign-in failed. Please try again.'
                );
              }
            }}
            onError={() => {
              onError?.('Google sign-in was cancelled or failed.');
            }}
            theme={resolvedTheme === 'dark' ? 'filled_black' : 'outline'}
            size="large"
            shape="pill"
            text={text}
            width="340"
          />
        </div>
      </div>
    </div>
  );
}
