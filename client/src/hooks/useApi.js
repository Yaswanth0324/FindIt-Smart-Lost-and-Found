import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Tiny async-data hook: runs `fetcher` on mount / when `deps` change and
 * exposes { data, loading, error, refetch }.
 *
 * `fetcher` should return a promise; it is kept in a ref so callers can
 * pass an inline closure without retriggering fetches every render.
 * Errors are normalized { status, message, fieldErrors } from api.js.
 */
export const useApi = (fetcher, { immediate = true, initialData = null } = {}) => {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(immediate);
  const [error, setError] = useState(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const run = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetcherRef.current();
      setData(result);
      return result;
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!immediate) return undefined;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await fetcherRef.current();
        if (!cancelled) setData(result);
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [immediate]);

  return { data, loading, error, refetch: run, setData };
};

export default useApi;
