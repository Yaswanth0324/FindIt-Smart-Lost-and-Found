import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchUnreadCount } from '../services/notificationService.js';
import { useAuth } from './useAuth.js';

const POLL_INTERVAL_MS = 30000;

/**
 * Tracks the unread-notification count for the header badge.
 * Polls every 30s while logged in and pauses while the tab is hidden.
 * `refresh()` forces an immediate re-check (e.g. after marking read);
 * `decrement()` lets the notifications page update optimistically.
 */
export const useNotifications = () => {
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const timerRef = useRef(null);

  const refresh = useCallback(async () => {
    if (!user) {
      setUnreadCount(0);
      return;
    }
    try {
      const count = await fetchUnreadCount();
      setUnreadCount(count);
    } catch {
      /* badge is best-effort; keep the last known count on failure */
    }
  }, [user]);

  const decrement = useCallback((by = 1) => {
    setUnreadCount((prev) => Math.max(0, prev - by));
  }, []);

  const reset = useCallback(() => setUnreadCount(0), []);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return undefined;
    }

    refresh();

    const tick = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    timerRef.current = setInterval(tick, POLL_INTERVAL_MS);
    return () => clearInterval(timerRef.current);
  }, [user, refresh]);

  return { unreadCount, refresh, decrement, reset };
};

export default useNotifications;
