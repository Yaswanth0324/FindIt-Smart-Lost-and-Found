import { useState } from 'react';
import toast from 'react-hot-toast';
import { Phone, PhoneOff, ShieldCheck } from 'lucide-react';
import { shareClaimContact } from '../../services/claimService.js';
import Button from '../common/Button.jsx';
import Modal from '../common/Modal.jsx';
import { Field, Input } from '../common/Field.jsx';
import { hasErrors, validatePhone } from '../../utils/validate.js';

/**
 * Finder contact-sharing controls for an APPROVED claim.
 *
 * Mirrors PATCH /api/claims/:id/share-contact:
 *  - finderConsented=false revokes sharing (claimant loses the number)
 *  - finderConsented=true shares contactPhone (or the profile phone) and
 *    an optional preferred handover location; the claimant is notified.
 *
 * Shown on received-claims for APPROVED claims, whether or not contact was
 * already shared at approval time.
 */
export default function ShareContactForm({ claim, userPhone = '', onUpdated }) {
  const [open, setOpen] = useState(false);
  const [consent, setConsent] = useState(Boolean(claim.contactSharing?.finderConsented));
  const [contactPhone, setContactPhone] = useState(
    claim.contactSharing?.sharedPhone || userPhone || '',
  );
  const [preferredHandoverLocation, setPreferredHandoverLocation] = useState(
    claim.contactSharing?.preferredHandoverLocation || '',
  );
  const [errors, setErrors] = useState({});
  const [serverMessage, setServerMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const currentlyShared = Boolean(claim.contactSharing?.finderConsented);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerMessage('');

    if (consent) {
      const phoneError = validatePhone(contactPhone);
      if (phoneError) {
        setErrors({ contactPhone: phoneError });
        return;
      }
      if (
        preferredHandoverLocation.trim().length > 200
      ) {
        setErrors({ preferredHandoverLocation: 'Handover location cannot exceed 200 characters' });
        return;
      }
    }
    setErrors({});

    setSubmitting(true);
    try {
      const updated = await shareClaimContact(claim._id, {
        finderConsented: consent,
        contactPhone: consent ? contactPhone.trim() : '',
        preferredHandoverLocation: consent ? preferredHandoverLocation.trim() : '',
      });
      toast.success(
        consent ? 'Contact details shared with the claimant' : 'Contact sharing revoked',
      );
      setOpen(false);
      onUpdated?.(updated);
    } catch (err) {
      setErrors((prev) => ({ ...prev, ...(err.fieldErrors || {}) }));
      setServerMessage(err.message || 'Could not update contact sharing. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {currentlyShared ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-700 ring-1 ring-primary-100">
            <Phone className="h-3.5 w-3.5" /> Contact shared
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
            <PhoneOff className="h-3.5 w-3.5" /> Contact not shared yet
          </span>
        )}
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          Manage contact sharing
        </Button>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Share contact details"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} loading={submitting} type="submit" form="share-contact-form">
              Save sharing settings
            </Button>
          </>
        }
      >
        <form id="share-contact-form" onSubmit={handleSubmit} noValidate className="space-y-4">
          <p className="flex items-start gap-2 rounded-xl bg-primary-50 px-3.5 py-3 text-sm leading-relaxed text-primary-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
            <span>
              Only the approved claimant can see what you share here, and only while sharing is on.
              Revoking hides it immediately. Details are never shown on public pages.
            </span>
          </p>

          <label className="flex cursor-pointer items-start gap-2.5 text-sm font-medium text-slate-800">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
            />
            <span>
              I consent to sharing my contact details with this claimant
            </span>
          </label>

          {consent && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="Phone to share"
                htmlFor="share-phone"
                error={errors.contactPhone}
                hint={
                  userPhone
                    ? 'Prefilled from your profile — change it if needed.'
                    : 'Required unless your profile has a phone number.'
                }
              >
                <Input
                  id="share-phone"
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

              <Field
                label="Preferred handover place (optional)"
                htmlFor="share-location"
                error={errors.preferredHandoverLocation}
                hint="A well-lit public place is safest."
              >
                <Input
                  id="share-location"
                  type="text"
                  placeholder="e.g. Campus security desk"
                  value={preferredHandoverLocation}
                  onChange={(e) => {
                    setPreferredHandoverLocation(e.target.value);
                    setErrors((p) => ({ ...p, preferredHandoverLocation: '' }));
                  }}
                  error={errors.preferredHandoverLocation}
                  maxLength={200}
                />
              </Field>
            </div>
          )}

          {!consent && (
            <p className="text-sm text-slate-500">
              Turning this off revokes sharing: the claimant will no longer see your phone number
              or preferred meeting place for this claim.
            </p>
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
