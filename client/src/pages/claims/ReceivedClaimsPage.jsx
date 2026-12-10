import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Inbox } from 'lucide-react';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../hooks/useAuth.js';
import { fetchReceivedClaims } from '../../services/claimService.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import DashboardHeading from '../../components/layout/DashboardHeading.jsx';
import ClaimCard from '../../components/claims/ClaimCard.jsx';
import ClaimStatusFilter from '../../components/claims/ClaimStatusFilter.jsx';
import ClaimReviewForm from '../../components/claims/ClaimReviewForm.jsx';
import ShareContactForm from '../../components/claims/ShareContactForm.jsx';
import Button from '../../components/common/Button.jsx';
import { ErrorState, EmptyState } from '../../components/common/States.jsx';

/**
 * Claims & found responses received for the current user to verify:
 *  - Flow 1: Finder verifies claimant's ownership claim on a FOUND item
 *  - Flow 2: Lost item owner verifies finder's "I found this" response on a LOST item
 *
 * Approval automatically creates the Handover record — no extra initiate step needed.
 */
export default function ReceivedClaimsPage() {
  const { user } = useAuth();
  const { refresh: refreshUnread } = useNotifications();
  const [status, setStatus] = useState('');

  const { data, loading, error, refetch, setData } = useApi(
    () => fetchReceivedClaims(status ? { status } : {}),
    { initialData: null },
  );

  useEffect(() => {
    refetch().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const claims = data || [];

  const replaceClaim = (updated) => {
    setData((prev) =>
      (prev || []).map((c) => (c._id === updated._id ? { ...c, ...updated } : c)),
    );
    refreshUnread();
  };

  return (
    <div>
      <DashboardHeading
        title="Claims received"
        subtitle="Verify incoming ownership claims and found responses, approve with handover location, and confirm handover."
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
          message={error.message || 'We couldn’t load your received claims.'}
          onRetry={() => refetch().catch(() => undefined)}
        />
      ) : claims.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={status ? 'No claims with this status' : 'No claims received yet'}
          message={
            status
              ? 'Try a different status filter, or clear it to see everything.'
              : 'When someone claims your found item or says "I found this" on your lost item, it will appear here for you to verify.'
          }
          action={
            status ? (
              <Button variant="secondary" onClick={() => setStatus('')}>
                Show all claims
              </Button>
            ) : (
              <Link to="/dashboard/my-items">
                <Button variant="secondary">View my items</Button>
              </Link>
            )
          }
        />
      ) : (
        <div className="space-y-5">
          {claims.map((claim) => {
            const isFlow1FinderReview = claim.initiatedBy !== 'FINDER';
            const actionable =
              isFlow1FinderReview && ['PENDING', 'UNDER_REVIEW'].includes(claim.verificationStatus);
            const approved = isFlow1FinderReview && claim.verificationStatus === 'APPROVED';

            return (
              <ClaimCard
                key={claim._id}
                claim={claim}
                currentUserId={user?._id}
                onHandoverConfirmed={replaceClaim}
                actions={
                  (actionable || approved) && (
                    <div className="space-y-3">
                      {actionable && (
                        <ClaimReviewForm
                          claim={claim}
                          userPhone={user?.phone || ''}
                          onReviewed={replaceClaim}
                        />
                      )}

                      {approved && (
                        <ShareContactForm
                          claim={claim}
                          userPhone={user?.phone || ''}
                          onUpdated={replaceClaim}
                        />
                      )}
                    </div>
                  )
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
