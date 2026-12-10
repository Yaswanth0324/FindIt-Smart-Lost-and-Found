import { useState } from 'react';
import toast from 'react-hot-toast';
import { Ban } from 'lucide-react';
import { cancelClaim } from '../../services/claimService.js';
import Button from '../common/Button.jsx';
import Modal from '../common/Modal.jsx';

/**
 * Claimant-side cancel for PENDING / UNDER_REVIEW claims.
 * PATCH /api/claims/:id/cancel — the backend rejects cancellation once a
 * claim is finalized, so this is only rendered for open states.
 */
export default function CancelClaimButton({ claim, onCancelled }) {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleCancel = async () => {
    setSubmitting(true);
    try {
      const updated = await cancelClaim(claim._id);
      toast.success('Claim cancelled');
      setOpen(false);
      onCancelled?.(updated);
    } catch (err) {
      toast.error(err.message || 'Could not cancel this claim');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Button variant="ghost" size="sm" className="gap-1.5 text-rose-600 hover:bg-rose-50" onClick={() => setOpen(true)}>
        <Ban className="h-4 w-4" /> Cancel claim
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Cancel this claim?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={submitting}>
              Keep claim
            </Button>
            <Button variant="danger" onClick={handleCancel} loading={submitting}>
              Cancel claim
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-slate-600">
          Your claim will be withdrawn and the finder will be able to accept other claims for this
          item. This can’t be undone — you’d need to submit a new claim.
        </p>
      </Modal>
    </>
  );
}
