import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import { fetchMyClaims } from '../../services/claimService.js';
import DashboardHeading from '../../components/layout/DashboardHeading.jsx';
import ClaimCard from '../../components/claims/ClaimCard.jsx';
import ClaimStatusFilter from '../../components/claims/ClaimStatusFilter.jsx';
import CancelClaimButton from '../../components/claims/CancelClaimButton.jsx';
import Button from '../../components/common/Button.jsx';
import { ErrorState, EmptyState } from '../../components/common/States.jsx';

/**
 * Claims & found responses I submitted (GET /api/claims/my).
 * Includes inline handover confirmation ("Handover successful" / "Item received successfully")
 * automatically once approved — no extra steps needed.
 */
export default function MyClaimsPage() {
  const { user } = useAuth();
  const { refresh: refreshUnread } = useNotifications();
  const [status, setStatus] = useState('');

  const { data, loading, error, refetch, setData } = useApi(
    () => fetchMyClaims(status ? { status } : {}),
    { initialData: null },
  );

  useEffect(() => {
    refetch().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const claims = data || [];

  const handleUpdated = (updated) => {
    setData((prev) =>
      (prev || []).map((c) => (c._id === updated._id ? { ...c, ...updated } : c)),
    );
    refreshUnread();
  };

  return (
    <div>
      <DashboardHeading
        title="My claims"
        subtitle="Track your claims and found responses, view shared handover locations, and confirm handover or receipt."
      />
      <div className="mb-5">
        <ClaimStatusFilter value={status} onChange={setStatus} />
      </div>

      {loading && !data ? (
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <div key={i} className="skeleton h-48 w-full rounded-2xl" aria-hidden="true" />
          ))}
        </div>
      ) : error ? (
        <ErrorState
          message={error.message || 'We couldn’t load your claims.'}
          onRetry={() => refetch().catch(() => undefined)}
        />
      ) : claims.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title={status ? 'No claims with this status' : 'No claims yet'}
          message={
            status
              ? 'Try a different status filter, or clear it to see all your claims.'
              : 'When you click "This is my item" on a found item or "I found this" on a lost item, it will appear here.'
          }
          action={
            status ? (
              <Button variant="secondary" onClick={() => setStatus('')}>
                Show all claims
              </Button>
            ) : (
              <Link to="/found">
                <Button>Browse found items</Button>
              </Link>
            )
          }
        />
      ) : (
        <div className="space-y-5">
          {claims.map((claim) => {
            const cancellable = ['PENDING', 'UNDER_REVIEW'].includes(claim.verificationStatus);
            return (
              <ClaimCard
                key={claim._id}
                claim={claim}
                currentUserId={user?._id}
                onHandoverConfirmed={handleUpdated}
                actions={
                  cancellable ? (
                    <CancelClaimButton claim={claim} onCancelled={handleUpdated} />
                  ) : null
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
