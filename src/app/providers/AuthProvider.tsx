import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { AuthUser } from '../../types/domain';
import { registerUnauthorizedHandler } from '../../services/apiClient';
import { authApi, type LoginPayload, type StudentRegisterPayload } from '../../services/authApi';

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  authReady: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isFaculty: boolean;
  isStudent: boolean;
  authError: string | null;
  clearAuthError: () => void;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  registerStudent: (payload: StudentRegisterPayload) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const refreshUser = useCallback(async () => {
    try {
      const me = await authApi.getMe();
      if (mountedRef.current) setUser(me);
    } catch {
      if (mountedRef.current) setUser(null);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unregister = registerUnauthorizedHandler(() => {
      if (mountedRef.current) setUser(null);
    });
    const controller = new AbortController();
    authApi.getMe(controller.signal)
      .then((me) => { if (mountedRef.current) setUser(me); })
      .catch(() => { if (mountedRef.current) setUser(null); })
      .finally(() => { if (mountedRef.current) setLoading(false); });
    return () => { unregister(); controller.abort(); };
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    setAuthError(null);
    try {
      const authenticated = await authApi.login(payload);
      if (mountedRef.current) { setUser(authenticated); setLoading(false); }
      return authenticated;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to sign in.';
      if (mountedRef.current) setAuthError(message);
      throw err;
    }
  }, []);

  const registerStudent = useCallback(async (payload: StudentRegisterPayload) => {
    setAuthError(null);
    try {
      const authenticated = await authApi.registerStudent(payload);
      if (mountedRef.current) { setUser(authenticated); setLoading(false); }
      return authenticated;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to register student account.';
      if (mountedRef.current) setAuthError(message);
      throw err;
    }
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    try { await authApi.logout(); }
    finally { if (mountedRef.current) { setUser(null); setLoading(false); } }
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user, loading, authReady: !loading, isAuthenticated: Boolean(user),
    isAdmin: user?.role === 'ADMIN', isFaculty: user?.role === 'FACULTY',
    isStudent: user?.role === 'STUDENT', authError, clearAuthError,
    login, registerStudent, logout, refreshUser,
  }), [user, loading, authError, clearAuthError, login, registerStudent, logout, refreshUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
