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
        <div className="w-full border-t border-slate-200 dark:border-slate-800" />
        <span className="bg-white px-3 text-xs font-medium text-slate-400 dark:bg-slate-900">
          or
        </span>
        <div className="w-full border-t border-slate-200 dark:border-slate-800" />
      </div>

      <div className="mt-4 flex justify-center">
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
          shape="rectangular"
          text={text}
          width="360"
        />
      </div>
    </div>
  );
}
