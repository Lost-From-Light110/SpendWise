import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';

const STORAGE_KEY = 'color-scheme';
const ThemeContext = createContext(null);

function getSystemScheme() {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readStoredPreference() {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    return val === 'light' || val === 'dark' ? val : 'system';
  } catch {
    return 'system';
  }
}

function applyMetaColorScheme(preference) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (!meta) return;
  meta.setAttribute('content', preference === 'system' ? 'light dark' : preference);
}

export function ThemeProvider({ children }) {
  const [preference, setPreferenceState] = useState(readStoredPreference);
  const [systemScheme, setSystemScheme] = useState(getSystemScheme);

  const resolvedTheme = preference === 'system' ? systemScheme : preference;

  useEffect(() => {
    applyMetaColorScheme(preference);
  }, [preference]);

  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e) => setSystemScheme(e.matches ? 'dark' : 'light');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY) {
        setPreferenceState(readStoredPreference());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setPreference = useCallback((next) => {
    const valid = next === 'light' || next === 'dark' ? next : 'system';
    setPreferenceState(valid);
    try {
      if (valid === 'system') {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, valid);
      }
    } catch {
      // Persistence unavailable; theme still applies for current session.
    }
  }, []);

  // Two-state header toggle: switches to opposite of rendered scheme,
  // reverting to system default when matching OS preference.
  const toggleTheme = useCallback(() => {
    const target = resolvedTheme === 'dark' ? 'light' : 'dark';
    const currentSystem = getSystemScheme();
    setPreference(target === currentSystem ? 'system' : target);
  }, [resolvedTheme, setPreference]);

  const value = useMemo(
    () => ({
      preference,
      systemScheme,
      resolvedTheme,
      setPreference,
      toggleTheme,
    }),
    [preference, systemScheme, resolvedTheme, setPreference, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
