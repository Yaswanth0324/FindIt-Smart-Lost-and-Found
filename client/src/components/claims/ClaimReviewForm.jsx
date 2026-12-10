import { useState } from 'react';
import toast from 'react-hot-toast';
import { CheckCircle2, Eye, XCircle } from 'lucide-react';
import { reviewClaim } from '../../services/claimService.js';
import Button from '../common/Button.jsx';
import Modal from '../common/Modal.jsx';
import { Field, Input, Textarea } from '../common/Field.jsx';
import { hasErrors, validateReviewForm } from '../../utils/validate.js';

/**
 * Finder review controls for a received claim.
 *
 * Three decisions, matching PATCH /api/claims/:id/review:
 *  - Mark under review (no remarks required)
 *  - Approve (optionally share contact + preferred handover location)
 *  - Reject (remarks recommended)
 *
 * The phone field is prefilled from the finder's profile when available,
 * but it is only sent when the finder ticks "share contact details" —
 * the backend additionally falls back to the profile phone, and rejects
 * the approval if no number exists anywhere.
 */
export default function ClaimReviewForm({ claim, userPhone = '', onReviewed }) {
  const isFinderInitiated = claim.initiatedBy === 'FINDER';
  const [open, setOpen] = useState(false);
  const [decision, setDecision] = useState(null); // 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED'
  const [reviewRemarks, setReviewRemarks] = useState('');
  const [shareContact, setShareContact] = useState(true);
  const [contactPhone, setContactPhone] = useState(
    userPhone || claim.contactSharing?.sharedPhone || '',
  );
  const [preferredHandoverLocation, setPreferredHandoverLocation] = useState(
    claim.contactSharing?.preferredHandoverLocation || '',
  );
  const [errors, setErrors] = useState({});
  const [serverMessage, setServerMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const openDecision = (next) => {
    setDecision(next);
    setErrors({});
    setServerMessage('');
    setOpen(true);
  };

  const isApprove = decision === 'APPROVED';

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = validateReviewForm({
      reviewRemarks,
      contactPhone: shareContact && isApprove ? contactPhone : '',
      preferredHandoverLocation: shareContact && isApprove ? preferredHandoverLocation : '',
    });
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;

    setSubmitting(true);
    setServerMessage('');
    try {
      const payload = {
        verificationStatus: decision,
        reviewRemarks: reviewRemarks.trim(),
      };
      if (isApprove) {
        if (preferredHandoverLocation.trim()) {
          payload.preferredHandoverLocation = preferredHandoverLocation.trim();
        }
        if (shareContact) {
          payload.shareContact = true;
          payload.contactPhone = contactPhone.trim();
        }
      }

      const updated = await reviewClaim(claim._id, payload);
      toast.success(
        decision === 'APPROVED'
          ? 'Verified & approved — ready for handover!'
          : decision === 'REJECTED'
            ? 'Claim rejected'
            : 'Marked as under review',
      );
      setOpen(false);
      setReviewRemarks('');
      onReviewed?.(updated);
    } catch (err) {
      setErrors((prev) => ({ ...prev, ...(err.fieldErrors || {}) }));
      setServerMessage(err.message || 'Could not save your decision. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" className="gap-1.5" onClick={() => openDecision('UNDER_REVIEW')}>
          <Eye className="h-4 w-4" /> Under review
        </Button>
        <Button variant="danger" size="sm" className="gap-1.5" onClick={() => openDecision('REJECTED')}>
          <XCircle className="h-4 w-4" /> Reject claim
        </Button>
        <Button size="sm" className="gap-1.5" onClick={() => openDecision('APPROVED')}>
          <CheckCircle2 className="h-4 w-4" />{' '}
          {isFinderInitiated ? 'Verify & Approve' : 'Approve & share handover'}
        </Button>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={
          decision === 'APPROVED'
            ? isFinderInitiated
              ? 'Verify & approve found report?'
              : 'Approve claim & share handover details?'
            : decision === 'REJECTED'
              ? 'Reject this response?'
              : 'Mark as under review'
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button
              variant={decision === 'REJECTED' ? 'danger' : 'primary'}
              onClick={handleSubmit}
              loading={submitting}
              form="claim-review-form"
              type="submit"
            >
              {decision === 'APPROVED'
                ? isFinderInitiated
                  ? 'Verify & Approve'
                  : 'Approve & share details'
                : decision === 'REJECTED'
                  ? 'Reject'
                  : 'Mark under review'}
            </Button>
          </>
        }
      >
        <form id="claim-review-form" onSubmit={handleSubmit} noValidate className="space-y-4">
          <p className="text-sm leading-relaxed text-slate-600">
            {decision === 'APPROVED' &&
              (isFinderInitiated
                ? 'Confirm this person found your item and set where the handover will happen. After handover, both of you confirm to complete the recovery.'
                : 'Approving confirms this person is the owner and starts the handover automatically. Share where the handover will happen so they can collect the item.')}
            {decision === 'REJECTED' &&
              'Rejecting lets the other party know their claim wasn’t accepted. Adding brief remarks helps them understand why.'}
            {decision === 'UNDER_REVIEW' &&
              'This tells the claimant you’re looking into it. The claim stays open until you approve or reject it.'}
          </p>

          <Field
            label={decision === 'REJECTED' ? 'Remarks (recommended)' : 'Remarks (optional)'}
            htmlFor="review-remarks"
            error={errors.reviewRemarks}
            hint="Shown to the claimant. Keep it factual and kind."
          >
            <Textarea
              id="review-remarks"
              rows={3}
              placeholder={
                decision === 'UNDER_REVIEW'
                  ? 'e.g. Thanks — I’m checking the details against the item.'
                  : 'e.g. The described marks don’t match the item I found.'
              }
              value={reviewRemarks}
              onChange={(e) => {
                setReviewRemarks(e.target.value);
                setErrors((p) => ({ ...p, reviewRemarks: '' }));
              }}
              error={errors.reviewRemarks}
              maxLength={1000}
            />
          </Field>

          {isApprove && (
            <div className="space-y-3 rounded-xl bg-slate-50 p-3.5">
              <Field
                label="Where handover will happen"
                htmlFor="review-location"
                error={errors.preferredHandoverLocation}
                hint="e.g. Campus security desk, library lobby, main gate."
              >
                <Input
                  id="review-location"
                  type="text"
                  placeholder="Enter safe public handover location"
                  value={preferredHandoverLocation}
                  onChange={(e) => {
                    setPreferredHandoverLocation(e.target.value);
                    setErrors((p) => ({ ...p, preferredHandoverLocation: '' }));
                  }}
                  error={errors.preferredHandoverLocation}
                  maxLength={200}
                />
              </Field>

              <label className="flex cursor-pointer items-start gap-2.5 text-sm font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={shareContact}
                  onChange={(e) => setShareContact(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                />
                <span>
                  Share my phone number for handover coordination
                  <span className="block text-xs font-normal text-slate-500">
                    Visible only to the other party on this claim.
                  </span>
                </span>
              </label>

              {shareContact && (
                <Field
                  label="Phone to share"
                  htmlFor="review-phone"
                  error={errors.contactPhone}
                  hint={
                    userPhone
                      ? 'Prefilled from your profile — change it if needed.'
                      : 'Required when sharing phone number.'
                  }
                >
                  <Input
                    id="review-phone"
                    type="tel"
                    placeholder="e.g. +91 98765 43210"
                    value={contactPhone}
                    onChange={(e) => {
                      setContactPhone(e.target.value);
                      setErrors((p) => ({ ...p, contactPhone: '' }));
                    }}
                    error={errors.contactPhone}
                    maxLength={20}
                  />
                </Field>
              )}
            </div>
          )}

          {serverMessage && (
            <div
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
              role="alert"
            >
              {serverMessage}
            </div>
          )}
        </form>
      </Modal>
    </>
  );
}
