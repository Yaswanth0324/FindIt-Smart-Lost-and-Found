/**
 * Centralized Axios client for the FindIt backend.
 *
 * - Base URL comes from VITE_API_URL (see client/.env.example), defaulting
 *   to the local backend on port 5000.
 * - The backend accepts the JWT either as an `Authorization: Bearer` header
 *   or as an httpOnly `token` cookie; we send both (cookie via
 *   `withCredentials`, header from localStorage) so sessions survive
 *   either mechanism.
 * - API image URLs are relative (e.g. `/api/items/:id/public-images/:img`);
 *   use `resolveMediaUrl` to prefix them with the API origin.
 * - Any 401 (other than on the login/register calls themselves) clears the
 *   stored session and sends the user to /login.
 */

import axios from 'axios';
import { TOKEN_STORAGE_KEY } from '../constants/index.js';

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '');

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 30000,
});

/** Read the persisted JWT. */
export const getStoredToken = () => {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
};

/** Persist or clear the JWT. */
export const setStoredToken = (token) => {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    /* storage unavailable (private mode) — cookie session still works */
  }
};

/** Prefix a relative API media path with the API origin. */
export const resolveMediaUrl = (url) => {
  if (!url) return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return url;
  return `${API_BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
};

/**
 * Normalize an Axios error into a predictable shape:
 * { status, message, fieldErrors: { [field]: message }, data }
 */
export const toApiError = (error) => {
  const response = error?.response;
  const data = response?.data || {};
  const status = response?.status ?? 0;

  const fieldErrors = {};
  const rawErrors = Array.isArray(data.fieldErrors)
    ? data.fieldErrors
    : Array.isArray(data.errors)
      ? data.errors
      : [];
  rawErrors.forEach((entry) => {
    if (entry?.field && entry?.message && !fieldErrors[entry.field]) {
      fieldErrors[entry.field] = entry.message;
    }
  });

  let message = data.message;
  if (!message) {
    if (error?.code === 'ECONNABORTED') message = 'The request timed out. Please try again.';
    else if (!response) message = 'Cannot reach the server. Please check that the backend is running and try again.';
    else message = 'Something went wrong. Please try again.';
  }

  return { status, message, fieldErrors, data, original: error };
};

// Attach the bearer token (when we have one) to every request.
api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Normalize errors; on expiry of a session, clear it and bounce to /login.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const apiError = toApiError(error);
    const url = error?.config?.url || '';
    const isAuthEndpoint = /\/auth\/(login|register|me)\b/.test(url);

    if (apiError.status === 401 && !isAuthEndpoint) {
      setStoredToken(null);
      if (window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    }

    return Promise.reject(apiError);
  },
);

export default api;
