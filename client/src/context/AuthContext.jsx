import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  getCurrentUser,
  loginUser,
  loginWithGoogleCredential,
  logoutUser,
  registerUser,
  updateUserProfile,
} from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const response = await getCurrentUser();
      setUser(response.data?.user || null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const register = useCallback(async (payload) => {
    const response = await registerUser(payload);
    setUser(response.data?.user || null);
    return response;
  }, []);

  const login = useCallback(async (payload) => {
    const response = await loginUser(payload);
    setUser(response.data?.user || null);
    return response;
  }, []);

  const loginWithGoogle = useCallback(async (credential) => {
    const response = await loginWithGoogleCredential(credential);
    setUser(response.data?.user || null);
    return response;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } finally {
      setUser(null);
    }
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const response = await updateUserProfile(payload);
    if (response.data?.user) {
      setUser(response.data.user);
    }
    return response;
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      register,
      login,
      loginWithGoogle,
      logout,
      updateProfile,
      refreshUser,
    }),
    [user, loading, register, login, loginWithGoogle, logout, updateProfile, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
