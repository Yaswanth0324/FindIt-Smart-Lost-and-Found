import { Link } from 'react-router-dom';
import {
  Bell,
  Handshake,
  Inbox,
  Package,
  PackagePlus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../hooks/useAuth.js';
import { fetchUnreadCount } from '../../services/notificationService.js';
import { fetchMyReports } from '../../services/itemService.js';
import { fetchMyClaims, fetchReceivedClaims } from '../../services/claimService.js';
import { fetchMyHandovers } from '../../services/handoverService.js';
import DashboardHeading from '../../components/layout/DashboardHeading.jsx';
import Avatar from '../../components/common/Avatar.jsx';
import Badge from '../../components/common/Badge.jsx';
import Button from '../../components/common/Button.jsx';
import { ErrorState, EmptyState } from '../../components/common/States.jsx';
import { CLAIM_STATUS_META, HANDOVER_STATUS_META } from '../../constants/index.js';
import { formatDate } from '../../utils/format.js';

/**
 * Dashboard overview: stat cards + recent activity in one glance.
 * All counts come from the real endpoints (my reports, claims, handovers,
 * unread notifications) — nothing is estimated client-side.
 */
export default function DashboardPage() {
  const { user } = useAuth();

  const myReports = useApi(() => fetchMyReports({ limit: 50 }), { initialData: null });
  const myClaims = useApi(() => fetchMyClaims({}), { initialData: null });
  const receivedClaims = useApi(() => fetchReceivedClaims({}), { initialData: null });
  const handovers = useApi(() => fetchMyHandovers({}), { initialData: null });
  const unread = useApi(() => fetchUnreadCount(), { initialData: 0 });

  const loading = myReports.loading || myClaims.loading || receivedClaims.loading || handovers.loading;

  const myItems = myReports.data?.items || [];
  const myLost = myItems.filter((i) => i.type === 'LOST');
  const myFound = myItems.filter((i) => i.type === 'FOUND');

  const submitted = myClaims.data || [];
  const received = receivedClaims.data || [];
  const pendingReceived = received.filter(
    (c) => c.verificationStatus === 'PENDING' || c.verificationStatus === 'UNDER_REVIEW',
  ).length;

  const myHandovers = handovers.data || [];
  const activeHandovers = myHandovers.filter((h) => h.status !== 'COMPLETED');

  const anyError = myReports.error || myClaims.error;
  const retryAll = () => {
    [myReports, myClaims, receivedClaims, handovers, unread].forEach((q) =>
      q.refetch().catch(() => undefined),
    );
  };

  const stats = [
    { icon: Package, label: 'My lost reports', value: myLost.length, href: '/dashboard/my-items?type=LOST', color: 'text-rose-600 bg-rose-50' },
    { icon: PackagePlus, label: 'My found reports', value: myFound.length, href: '/dashboard/my-items?type=FOUND', color: 'text-emerald-600 bg-emerald-50' },
    { icon: Inbox, label: 'Claims needing review', value: pendingReceived, href: '/dashboard/claims/received', color: 'text-amber-600 bg-amber-50' },
    { icon: Bell, label: 'Unread notifications', value: unread.data ?? 0, href: '/dashboard/notifications', color: 'text-sky-600 bg-sky-50' },
  ];

  return (
    <div>
      <DashboardHeading
        title={`Welcome${user?.name ? `, ${user.name.split(' ')[0]}` : ''}`}
        subtitle="Here’s what’s happening with your reports, claims and handovers."
        actions={
          <>
            <Link to="/report/lost">
              <Button variant="secondary" size="sm" className="gap-1.5">
                <Package className="h-4 w-4" /> Report lost
              </Button>
            </Link>
            <Link to="/report/found">
              <Button size="sm" className="gap-1.5">
                <PackagePlus className="h-4 w-4" /> I found something
              </Button>
            </Link>
          </>
        }
      />

      {anyError && !loading ? (
        <ErrorState message={anyError.message || 'We couldn’t load your dashboard.'} onRetry={retryAll} />
      ) : (
        <>
          {/* Stats */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => (
              <Link
                key={stat.label}
                to={stat.href}
                className="card card-hover flex items-center gap-4 p-4"
              >
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${stat.color}`}>
                  <stat.icon className="h-5.5 w-5.5" />
                </span>
                <span>
                  <span className="block text-2xl font-bold leading-none text-slate-900">
                    {loading ? '…' : stat.value}
                  </span>
                  <span className="mt-1 block text-xs font-medium text-slate-500">{stat.label}</span>
                </span>
              </Link>
            ))}
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            {/* Recent claims on my found items */}
            <section className="card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-semibold text-slate-900">
                  <Inbox className="h-5 w-5 text-primary-600" /> Recent claims received
                </h2>
                <Link to="/dashboard/claims/received" className="text-sm font-medium text-primary-700 hover:text-primary-800">
                  View all
                </Link>
              </div>

              {loading ? (
                <div className="space-y-3">
                  {[0, 1].map((i) => (
                    <div key={i} className="skeleton h-14 w-full rounded-xl" aria-hidden="true" />
                  ))}
                </div>
              ) : received.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  No one has claimed your found items yet. You’ll be notified here when they do.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {received.slice(0, 4).map((claim) => {
                    const claimant = typeof claim.claimantId === 'object' ? claim.claimantId : null;
                    const meta = CLAIM_STATUS_META[claim.verificationStatus];
                    const foundName =
                      typeof claim.foundItemId === 'object'
                        ? claim.foundItemId.itemName
                        : 'your found item';
                    return (
                      <li key={claim._id} className="flex items-center gap-3 py-3">
                        <Avatar user={claimant} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-800">
                            {claimant?.name || 'A member'} · {foundName}
                          </p>
                          <p className="text-xs text-slate-400">{formatDate(claim.createdAt)}</p>
                        </div>
                        {meta && <Badge label={meta.label} classes={meta.classes} />}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* My submitted claims */}
            <section className="card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-semibold text-slate-900">
                  <ShieldCheck className="h-5 w-5 text-primary-600" /> My submitted claims
                </h2>
                <Link to="/dashboard/claims" className="text-sm font-medium text-primary-700 hover:text-primary-800">
                  View all
                </Link>
              </div>

              {loading ? (
                <div className="space-y-3">
                  {[0, 1].map((i) => (
                    <div key={i} className="skeleton h-14 w-full rounded-xl" aria-hidden="true" />
                  ))}
                </div>
              ) : submitted.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  You haven’t submitted any claims yet.{' '}
                  <Link to="/found" className="font-medium text-primary-700 hover:underline">
                    Browse found items
                  </Link>{' '}
                  to see if yours is there.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {submitted.slice(0, 4).map((claim) => {
                    const meta = CLAIM_STATUS_META[claim.verificationStatus];
                    const foundItem = typeof claim.foundItemId === 'object' ? claim.foundItemId : null;
                    return (
                      <li key={claim._id} className="flex items-center gap-3 py-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-600">
                          <ShieldCheck className="h-4.5 w-4.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-800">
                            {foundItem?.itemName || 'Found item'}
                          </p>
                          <p className="text-xs text-slate-400">{formatDate(claim.createdAt)}</p>
                        </div>
                        {meta && <Badge label={meta.label} classes={meta.classes} />}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          {/* Handovers + quick actions */}
          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <section className="card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-semibold text-slate-900">
                  <Handshake className="h-5 w-5 text-primary-600" /> Handovers in progress
                </h2>
                <Link to="/dashboard/handovers" className="text-sm font-medium text-primary-700 hover:text-primary-800">
                  View all
                </Link>
              </div>

              {loading ? (
                <div className="skeleton h-14 w-full rounded-xl" aria-hidden="true" />
              ) : activeHandovers.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  No handovers in progress. Once a claim is approved, either party can start one —
                  both confirm to complete it.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {activeHandovers.slice(0, 4).map((handover) => {
                    const meta = HANDOVER_STATUS_META[handover.status];
                    const item = typeof handover.itemId === 'object' ? handover.itemId : null;
                    return (
                      <li key={handover._id} className="flex items-center gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-800">
                            {item?.itemName || 'Item'}
                          </p>
                          <p className="truncate text-xs text-slate-400">
                            {handover.handoverLocation || 'Location to be agreed'}
                          </p>
                        </div>
                        {meta && <Badge label={meta.label} classes={meta.classes} />}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="card flex flex-col justify-between gap-4 bg-gradient-to-br from-primary-600 to-primary-800 p-5 text-white">
              <div>
                <h2 className="flex items-center gap-2 font-semibold">
                  <Sparkles className="h-5 w-5" /> Smart matching is working for you
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-primary-100">
                  FindIt continuously compares your lost and found reports and suggests likely
                  pairs. Scores are suggestions only — they never prove ownership.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/dashboard/matches"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-primary-700 shadow-sm transition hover:bg-primary-50"
                >
                  <Sparkles className="h-4 w-4" /> View potential matches
                </Link>
                <Link
                  to="/dashboard/profile"
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/40 transition hover:bg-white/10"
                >
                  <Avatar user={user} size="xs" className="ring-white/40" /> My profile
                </Link>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
