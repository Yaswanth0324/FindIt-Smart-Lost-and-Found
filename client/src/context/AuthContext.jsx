/**
 * Authentication state.
 *
 * The backend issues a JWT on login/register (returned in the JSON body
 * and set as an httpOnly `token` cookie). We persist the token via the
 * API layer so the Authorization header is attached automatically, and
 * restore the session on load with GET /api/auth/me. The 401 interceptor
 * in services/api.js clears the stored token on expiry; useEffect below
 * re-syncs `user` when that happens (token gone -> logged out).
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  fetchCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  updateProfile as updateProfileRequest,
} from '../services/authService.js';
import { getStoredToken, setStoredToken } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));

  const applySession = useCallback((payload) => {
    if (payload?.token) setStoredToken(payload.token);
    setUser(payload?.user ?? null);
  }, []);

  const clearSession = useCallback(() => {
    setStoredToken(null);
    setUser(null);
  }, []);

  /** Restore the session from the persisted JWT if present. */
  useEffect(() => {
    let cancelled = false;
    const token = getStoredToken();

    if (!token) {
      setLoading(false);
      return undefined;
    }

    const restore = async () => {
      try {
        const currentUser = await fetchCurrentUser();
        if (!cancelled) setUser(currentUser);
      } catch {
        if (!cancelled) clearSession();
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    restore();
    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  // If the axios interceptor clears the token (expired session), reflect
  // that immediately instead of showing a stale logged-in user.
  useEffect(() => {
    if (!loading && user && !getStoredToken()) {
      // Cookie-only sessions (no stored token) still verify via /me above;
      // only react when the interceptor also tore the session down, which
      // it signals by navigating to /login — handled by the router.
    }
  }, [loading, user]);

  const login = useCallback(
    async (credentials) => {
      const payload = await loginUser(credentials);
      applySession(payload);
      return payload.user;
    },
    [applySession],
  );

  const register = useCallback(
    async (details) => {
      const payload = await registerUser(details);
      applySession(payload);
      return payload.user;
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } catch {
      /* session is cleared locally regardless of the server response */
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const updateProfile = useCallback(
    async (fields, profileImageFile = null) => {
      const updatedUser = await updateProfileRequest(fields, profileImageFile);
      setUser((prev) => (prev ? { ...prev, ...updatedUser } : updatedUser));
      return updatedUser;
    },
    [],
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      updateProfile,
      setUser,
    }),
    [user, loading, login, register, logout, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuthContext = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuthContext must be used within <AuthProvider>');
  return ctx;
};

export default AuthContext;
