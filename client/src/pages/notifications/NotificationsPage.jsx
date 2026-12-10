import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Bell,
  BellRing,
  CheckCheck,
  Handshake,
  Phone,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useApi } from '../../hooks/useApi.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/notificationService.js';
import DashboardHeading from '../../components/layout/DashboardHeading.jsx';
import Button from '../../components/common/Button.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import { ErrorState, EmptyState } from '../../components/common/States.jsx';
import { NOTIFICATION_TYPE_META } from '../../constants/index.js';
import { timeAgo } from '../../utils/format.js';

const TYPE_ICONS = {
  POTENTIAL_MATCH: Sparkles,
  CLAIM_RECEIVED: ShieldCheck,
  CLAIM_APPROVED: ShieldCheck,
  CLAIM_REJECTED: XCircle,
  CONTACT_SHARED: Phone,
  HANDOVER_CONFIRMED: Handshake,
};

const PAGE_SIZE = 15;

/**
 * Notifications inbox (GET /api/notifications).
 * Clicking a notification marks it read (when unread) and navigates to the
 * relevant page based on its type. The header badge is kept in sync via
 * the shared useNotifications hook.
 */
export default function NotificationsPage() {
  const navigate = useNavigate();
  const { refresh: refreshBadge } = useNotifications();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);

  const params = useMemo(
    () => ({ page, limit: PAGE_SIZE, ...(unreadOnly ? { unreadOnly: true } : {}) }),
    [page, unreadOnly],
  );

  const { data, loading, error, refetch, setData } = useApi(() => fetchNotifications(params), {
    initialData: null,
  });

  useEffect(() => {
    setPage(1);
  }, [unreadOnly]);

  useEffect(() => {
    refetch().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const notifications = data?.notifications || [];
  const pagination = data?.pagination;
  const unreadCount = data?.unreadCount ?? 0;

  const optimisticallyMarkRead = (id) => {
    setData((prev) => {
      if (!prev) return prev;
      const next = {
        ...prev,
        notifications: (prev.notifications || []).map((n) =>
          n._id === id && !n.isRead ? { ...n, isRead: true } : n,
        ),
        unreadCount: Math.max(0, (prev.unreadCount || 0) - 1),
      };
      return next;
    });
  };

  const destinationFor = (n) => {
    switch (n.type) {
      case 'POTENTIAL_MATCH': {
        const matchItemId = n.relatedItemId || n.itemId;
        return matchItemId ? `/dashboard/matches?itemId=${matchItemId}` : '/dashboard/matches';
      }
      case 'CLAIM_RECEIVED':
        return '/dashboard/claims/received';
      case 'CLAIM_APPROVED':
      case 'CONTACT_SHARED':
        return '/dashboard/claims';
      case 'CLAIM_REJECTED':
        return '/dashboard/claims';
      case 'HANDOVER_CONFIRMED':
        return '/dashboard/handovers';
      default:
        return '/dashboard/notifications';
    }
  };

  const handleOpen = async (n) => {
    if (!n.isRead) {
      optimisticallyMarkRead(n._id);
      try {
        await markNotificationRead(n._id);
        refreshBadge();
      } catch {
        /* best-effort — the optimistic state already reflects the intent */
      }
    }
    navigate(destinationFor(n));
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      toast.success('All notifications marked as read');
      refreshBadge();
      await refetch();
    } catch (err) {
      toast.error(err.message || 'Could not mark notifications as read');
    }
  };

  return (
    <div>
      <DashboardHeading
        title="Notifications"
        subtitle="Claim decisions, contact sharing, potential matches and handover updates — all in one place."
        actions={
          <Button
            variant="secondary"
            size="sm"
            className="gap-1.5"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0}
          >
            <CheckCheck className="h-4 w-4" /> Mark all read
            {unreadCount > 0 && <span className="text-slate-400">({unreadCount})</span>}
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap gap-1.5" role="group" aria-label="Notification filter">
        {[
          { value: false, label: 'All notifications' },
          { value: true, label: 'Unread only' },
        ].map((opt) => (
          <button
            key={opt.label}
            type="button"
            onClick={() => setUnreadOnly(opt.value)}
            aria-pressed={unreadOnly === opt.value}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
              unreadOnly === opt.value
                ? 'bg-primary-600 text-white shadow-sm'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-16 w-full rounded-2xl" aria-hidden="true" />
          ))}
        </div>
      ) : error ? (
        <ErrorState
          message={error.message || 'We couldn’t load your notifications.'}
          onRetry={() => refetch().catch(() => undefined)}
        />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={unreadOnly ? 'You’re all caught up' : 'No notifications yet'}
          message={
            unreadOnly
              ? 'There are no unread notifications. New claim and match updates will appear here.'
              : 'Claims, approvals, contact sharing and handover updates will show up here automatically.'
          }
          action={
            unreadOnly ? (
              <Button variant="secondary" onClick={() => setUnreadOnly(false)}>
                Show all notifications
              </Button>
            ) : (
              <Link to="/dashboard">
                <Button variant="secondary">Back to dashboard</Button>
              </Link>
            )
          }
        />
      ) : (
        <>
          <ul className={`space-y-2.5 ${loading ? 'opacity-60' : ''}`}>
            {notifications.map((n) => {
              const Icon = TYPE_ICONS[n.type] || BellRing;
              const meta = NOTIFICATION_TYPE_META[n.type];
              return (
                <li key={n._id}>
                  <button
                    type="button"
                    onClick={() => handleOpen(n)}
                    className={`card card-hover flex w-full items-start gap-3.5 p-4 text-left ${
                      n.isRead ? '' : 'border-primary-200 bg-primary-50/40'
                    }`}
                  >
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                        n.isRead ? 'bg-slate-100 text-slate-500' : 'bg-primary-600 text-white shadow-sm'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{n.title}</span>
                        {meta && (
                          <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                            {meta.label}
                          </span>
                        )}
                        {!n.isRead && (
                          <span className="rounded-full bg-primary-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                            New
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-sm leading-relaxed text-slate-600">
                        {n.message}
                      </span>
                      <span className="mt-1 block text-xs text-slate-400">{timeAgo(n.createdAt)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
