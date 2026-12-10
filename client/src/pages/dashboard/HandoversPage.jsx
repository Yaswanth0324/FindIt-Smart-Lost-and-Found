import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  CalendarDays,
  CheckCircle2,
  Handshake,
  MapPin,
  Navigation,
  PartyPopper,
  ShieldCheck,
} from 'lucide-react';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import {
  confirmHandover,
  fetchMyHandovers,
  initiateHandover,
  markWillCollect,
} from '../../services/handoverService.js';
import { fetchMyClaims, fetchReceivedClaims } from '../../services/claimService.js';
import DashboardHeading from '../../components/layout/DashboardHeading.jsx';
import Avatar from '../../components/common/Avatar.jsx';
import Badge from '../../components/common/Badge.jsx';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import { Field, Input, Textarea } from '../../components/common/Field.jsx';
import { ErrorState, EmptyState } from '../../components/common/States.jsx';
import { HANDOVER_STATUS_META } from '../../constants/index.js';
import { formatDate, formatDateTime } from '../../utils/format.js';

const STATUS_FILTERS = [
  { value: '', label: 'All handovers' },
  { value: 'INITIATED', label: 'Initiated' },
  { value: 'PARTIALLY_CONFIRMED', label: 'Awaiting other party' },
  { value: 'COMPLETED', label: 'Completed' },
];

/** Two-party confirmation tracker for one handover. */
function ConfirmationTracker({ handover, currentUserId }) {
  const finderIdStr = String(
    typeof handover.finderId === 'object' && handover.finderId !== null
      ? handover.finderId._id
      : handover.finderId,
  );
  const isFinder = finderIdStr === String(currentUserId);
  const finderDone = Boolean(handover.finderConfirmed);
  const ownerDone = Boolean(handover.ownerConfirmed);

  const step = (done, label, who, at) => (
    <div className="flex flex-1 flex-col items-center gap-1.5 text-center">
      <span
        className={`flex h-10 w-10 items-center justify-center rounded-full ring-2 transition ${
          done
            ? 'bg-primary-600 text-white ring-primary-600'
            : 'bg-white text-slate-300 ring-slate-200'
        }`}
      >
        <CheckCircle2 className="h-5 w-5" />
      </span>
      <span className="text-xs font-medium text-slate-700">{label}</span>
      <span className="text-[11px] text-slate-400">
        {who}
        {done && at ? ` · ${formatDateTime(at)}` : done ? ' · confirmed' : ' · waiting'}
      </span>
    </div>
  );

  return (
    <div className="flex items-start gap-2 rounded-2xl bg-slate-50 px-4 py-4" aria-label="Confirmation progress">
      {step(finderDone, isFinder ? 'You (finder)' : 'Finder', 'finder', handover.finderConfirmedAt)}
      <div className="mt-5 h-0.5 flex-1 rounded bg-slate-200">
        <div
          className={`h-full rounded transition-all ${finderDone && ownerDone ? 'w-full bg-primary-500' : finderDone || ownerDone ? 'w-1/2 bg-primary-400' : 'w-0'}`}
        />
      </div>
      {step(ownerDone, isFinder ? 'Owner' : 'You (owner)', 'owner', handover.ownerConfirmedAt)}
    </div>
  );
}

function HandoverCard({ handover, currentUserId, onConfirmed }) {
  const [confirming, setConfirming] = useState(false);
  const [markingCollect, setMarkingCollect] = useState(false);
  const meta = HANDOVER_STATUS_META[handover.status];

  const item = typeof handover.itemId === 'object' ? handover.itemId : null;
  const lostItem = typeof handover.lostItemId === 'object' ? handover.lostItemId : null;
  const finder = typeof handover.finderId === 'object' ? handover.finderId : null;
  const owner = typeof handover.ownerId === 'object' ? handover.ownerId : null;

  const isFinder = finder && String(finder._id) === String(currentUserId);
  const isOwner = owner && String(owner._id) === String(currentUserId);
  const iAmFinder = Boolean(isFinder);
  const myConfirmationDone = iAmFinder ? handover.finderConfirmed : handover.ownerConfirmed;
  const canConfirm = (isFinder || isOwner) && !myConfirmationDone && handover.status !== 'COMPLETED';

  const handleConfirm = async () => {
    setConfirming(true);
    try {
      const updated = await confirmHandover(handover._id);
      toast.success(
        updated.status === 'COMPLETED'
          ? 'Transaction successful — the item is marked recovered!'
          : iAmFinder
            ? 'Handover confirmed. Waiting for owner to confirm item received.'
            : 'Item receipt confirmed. Waiting for finder to confirm handover.',
      );
      onConfirmed?.(updated);
    } catch (err) {
      toast.error(err.message || 'Could not confirm the handover');
    } finally {
      setConfirming(false);
    }
  };

  const handleWillCollect = async () => {
    setMarkingCollect(true);
    try {
      const updated = await markWillCollect(handover._id);
      toast.success('Notified the finder that you will meet and collect the item.');
      onConfirmed?.(updated);
    } catch (err) {
      toast.error(err.message || 'Could not update collection status');
    } finally {
      setMarkingCollect(false);
    }
  };

  return (
    <article className="card p-5 animate-fade-in sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold text-slate-900">
            {item?.itemName || 'Found item'}
            <span className="mx-1.5 text-slate-300">→</span>
            <span className="font-medium text-slate-600">{lostItem?.itemName || 'Lost item'}</span>
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Initiated {formatDateTime(handover.createdAt)}
            {handover.completedAt && <> · completed {formatDate(handover.completedAt)}</>}
          </p>
        </div>
        {meta && <Badge label={meta.label} classes={meta.classes} />}
      </div>

      <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <p className="flex items-start gap-1.5 text-slate-600">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <span>
            <span className="font-medium text-slate-800">Meeting place:</span>{' '}
            {handover.handoverLocation || 'To be agreed between you'}
          </span>
        </p>
        <p className="flex items-start gap-1.5 text-slate-600">
          <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <span>
            <span className="font-medium text-slate-800">Found:</span>{' '}
            {item ? formatDate(item.date) : '—'}
          </span>
        </p>
      </div>

      {handover.notes && (
        <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700">
          <span className="font-semibold text-slate-800">Notes: </span>
          {handover.notes}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        {finder && (
          <span className="inline-flex items-center gap-2">
            <Avatar user={finder} size="sm" />
            <span className="text-slate-600">
              Finder: <span className="font-semibold text-slate-800">{finder.name}</span>
            </span>
          </span>
        )}
        {owner && (
          <span className="inline-flex items-center gap-2">
            <Avatar user={owner} size="sm" />
            <span className="text-slate-600">
              Owner: <span className="font-semibold text-slate-800">{owner.name}</span>
            </span>
          </span>
        )}
      </div>

      <div className="mt-4">
        <ConfirmationTracker handover={handover} currentUserId={currentUserId} />
      </div>

      {handover.ownerWillCollect && handover.status !== 'COMPLETED' && (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-medium text-sky-800">
          <Navigation className="h-3.5 w-3.5" />
          Owner confirmed: will meet and collect
        </p>
      )}

      {handover.status === 'COMPLETED' ? (
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-primary-50 px-3.5 py-3 text-sm font-medium text-primary-800 ring-1 ring-primary-100">
          <PartyPopper className="h-4 w-4 shrink-0" />
          Transaction successful — both parties confirmed and the item is marked recovered!
        </div>
      ) : canConfirm ? (
        <div className="mt-4">
          <div className="flex flex-wrap gap-2">
            {isOwner && !handover.ownerWillCollect && (
              <Button
                variant="secondary"
                className="gap-2"
                onClick={handleWillCollect}
                loading={markingCollect}
              >
                <Navigation className="h-4 w-4" />
                I will meet and collect
              </Button>
            )}
            <Button className="gap-2" onClick={handleConfirm} loading={confirming}>
              <CheckCircle2 className="h-4 w-4" />{' '}
              {iAmFinder ? 'Handover successful' : 'Item received successfully'}
            </Button>
          </div>
          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-slate-400">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {iAmFinder
              ? 'Confirm after handing over the item. Transaction succeeds only when the owner also confirms receipt.'
              : 'Confirm after receiving your item at the handover location. Transaction succeeds only when both parties confirm.'}
          </p>
        </div>
      ) : myConfirmationDone ? (
        <p className="mt-4 text-sm text-slate-500">
          You’ve confirmed. We’re waiting for the other party to confirm too.
        </p>
      ) : null}
    </article>
  );
}

/** Start-handover modal for an APPROVED claim that has none yet. */
function InitiateHandoverModal({ claim, open, onClose, onInitiated }) {
  const [handoverLocation, setHandoverLocation] = useState(
    claim?.contactSharing?.preferredHandoverLocation || '',
  );
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});
  const [serverMessage, setServerMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open && claim) {
      setHandoverLocation(claim.contactSharing?.preferredHandoverLocation || '');
      setNotes('');
      setErrors({});
      setServerMessage('');
    }
  }, [open, claim]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    if (handoverLocation.trim().length > 200) next.handoverLocation = 'Location cannot exceed 200 characters';
    if (notes.trim().length > 500) next.notes = 'Notes cannot exceed 500 characters';
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    setSubmitting(true);
    setServerMessage('');
    try {
      const created = await initiateHandover({
        claimId: claim._id,
        handoverLocation: handoverLocation.trim(),
        notes: notes.trim(),
      });
      toast.success('Handover initiated — both parties can now confirm.');
      onInitiated?.(created);
      onClose();
    } catch (err) {
      setErrors((prev) => ({ ...prev, ...(err.fieldErrors || {}) }));
      setServerMessage(err.message || 'Could not initiate the handover.');
    } finally {
      setSubmitting(false);
    }
  };

  const foundName =
    claim && typeof claim.foundItemId === 'object' ? claim.foundItemId.itemName : 'item';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Start the handover"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} loading={submitting} type="submit" form="initiate-handover-form">
            Initiate handover
          </Button>
        </>
      }
    >
      <form id="initiate-handover-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        <p className="text-sm leading-relaxed text-slate-600">
          Starting a handover for “{foundName}” notifies both parties. Each of you confirms once
          the item has changed hands in person — when both confirm, the item is marked recovered.
        </p>

        <Field
          label="Handover location (optional)"
          htmlFor="handover-location"
          error={errors.handoverLocation}
          hint="Prefilled from the finder’s suggestion when available. A well-lit public place is safest."
        >
          <Input
            id="handover-location"
            type="text"
            placeholder="e.g. Campus security desk, library lobby"
            value={handoverLocation}
            onChange={(e) => {
              setHandoverLocation(e.target.value);
              setErrors((p) => ({ ...p, handoverLocation: '' }));
            }}
            error={errors.handoverLocation}
            maxLength={200}
          />
        </Field>

        <Field label="Notes for the other party (optional)" htmlFor="handover-notes" error={errors.notes}>
          <Textarea
            id="handover-notes"
            rows={3}
            placeholder="e.g. I’ll be near the main entrance at 4pm. I’ll carry the item in a bag."
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              setErrors((p) => ({ ...p, notes: '' }));
            }}
            error={errors.notes}
            maxLength={500}
          />
        </Field>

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
  );
}

/**
 * Handovers page (GET /api/handovers) + initiation for APPROVED claims
 * that don’t have one yet (fetched lightweight from claims endpoints).
 */
export default function HandoversPage() {
  const { user } = useAuth();
  const { refresh: refreshUnread } = useNotifications();
  const [statusFilter, setStatusFilter] = useState('');
  const [startClaim, setStartClaim] = useState(null);
  const [startingId, setStartingId] = useState(null);

  const handoversQuery = useApi(() => fetchMyHandovers({}), { initialData: null });
  const myClaimsQuery = useApi(() => fetchMyClaims({ status: 'APPROVED' }), { initialData: null });
  const receivedQuery = useApi(() => fetchReceivedClaims({ status: 'APPROVED' }), { initialData: null });

  const handovers = handoversQuery.data || [];
  const handoversByClaim = useMemo(
    () => new Map(handovers.map((h) => [String(h.claimId), h])),
    [handovers],
  );

  // APPROVED claims (either side) that still need a handover initiated.
  const approvableClaims = useMemo(() => {
    const mine = (myClaimsQuery.data || []).map((c) => ({ ...c, _perspective: 'claimant' }));
    const received = (receivedQuery.data || []).map((c) => ({ ...c, _perspective: 'finder' }));
    const all = [...mine, ...received];
    const seen = new Set();
    return all.filter((c) => {
      if (seen.has(c._id)) return false;
      seen.add(c._id);
      return !handoversByClaim.has(String(c._id));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myClaimsQuery.data, receivedQuery.data, handoversByClaim]);

  const visibleHandovers = statusFilter
    ? handovers.filter((h) => h.status === statusFilter)
    : handovers;

  const loading = handoversQuery.loading && !handoversQuery.data;
  const claimsLoading =
    (myClaimsQuery.loading && !myClaimsQuery.data) ||
    (receivedQuery.loading && !receivedQuery.data);

  const replaceHandover = (updated) => {
    handoversQuery.setData((prev) => {
      const list = prev || [];
      const exists = list.some((h) => h._id === updated._id);
      return exists ? list.map((h) => (h._id === updated._id ? { ...h, ...updated } : h)) : [updated, ...list];
    });
    refreshUnread();
  };

  const handleQuickInitiate = async (claim) => {
    setStartingId(claim._id);
    try {
      const created = await initiateHandover({
        claimId: claim._id,
        handoverLocation: claim.contactSharing?.preferredHandoverLocation || '',
        notes: '',
      });
      toast.success('Handover initiated — both parties can now confirm.');
      replaceHandover(created);
    } catch (err) {
      toast.error(err.message || 'Could not initiate the handover');
    } finally {
      setStartingId(null);
    }
  };

  return (
    <div>
      <DashboardHeading
        title="Handovers"
        subtitle="Confirm in person, then confirm here. When both parties confirm, the item is marked recovered automatically."
      />

      <div className="mb-5 flex flex-wrap gap-1.5" role="group" aria-label="Filter handovers by status">
        {STATUS_FILTERS.map((opt) => (
          <button
            key={opt.value || 'all'}
            type="button"
            onClick={() => setStatusFilter(opt.value)}
            aria-pressed={statusFilter === opt.value}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
              statusFilter === opt.value
                ? 'bg-primary-600 text-white shadow-sm'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {handoversQuery.error ? (
        <ErrorState
          message={handoversQuery.error.message || 'We couldn’t load your handovers.'}
          onRetry={() => handoversQuery.refetch().catch(() => undefined)}
        />
      ) : loading ? (
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <div key={i} className="skeleton h-56 w-full rounded-2xl" aria-hidden="true" />
          ))}
        </div>
      ) : (
        <>
          {/* Approved claims still needing a handover */}
          {!claimsLoading && approvableClaims.length > 0 && (
            <section className="card mb-6 border-primary-200 bg-primary-50/40 p-5">
              <h2 className="flex items-center gap-2 font-semibold text-slate-900">
                <Handshake className="h-5 w-5 text-primary-600" />
                Approved claims ready to hand over
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Either party can start the handover. Choose a meeting place, then both of you
                confirm once the item changes hands.
              </p>
              <ul className="mt-4 space-y-2.5">
                {approvableClaims.map((claim) => {
                  const foundName =
                    typeof claim.foundItemId === 'object' ? claim.foundItemId.itemName : 'Found item';
                  return (
                    <li
                      key={claim._id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white px-4 py-3 ring-1 ring-slate-200"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">{foundName}</p>
                        <p className="text-xs text-slate-500">
                          You are the {claim._perspective === 'finder' ? 'finder' : 'owner'} on this
                          approved claim
                          {claim.contactSharing?.preferredHandoverLocation
                            ? ` · suggested: ${claim.contactSharing.preferredHandoverLocation}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          className="gap-1.5"
                          loading={startingId === claim._id}
                          onClick={() => handleQuickInitiate(claim)}
                        >
                          <Handshake className="h-4 w-4" /> Start handover
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => setStartClaim(claim)}>
                          Add details…
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {visibleHandovers.length === 0 ? (
            <EmptyState
              icon={Handshake}
              title={statusFilter ? 'No handovers with this status' : 'No handovers yet'}
              message={
                statusFilter
                  ? 'Try a different filter to see your other handovers.'
                  : 'Handovers start once a claim is approved. When that happens, you can initiate one above or from the claim.'
              }
              action={
                statusFilter ? (
                  <Button variant="secondary" onClick={() => setStatusFilter('')}>
                    Show all handovers
                  </Button>
                ) : (
                  <Link to="/dashboard/claims/received">
                    <Button variant="secondary">View claims received</Button>
                  </Link>
                )
              }
            />
          ) : (
            <div className="space-y-5">
              {visibleHandovers.map((handover) => (
                <HandoverCard
                  key={handover._id}
                  handover={handover}
                  currentUserId={user?._id}
                  onConfirmed={(updated) => {
                    replaceHandover(updated);
                    myClaimsQuery.refetch().catch(() => undefined);
                    receivedQuery.refetch().catch(() => undefined);
                  }}
                />
              ))}
            </div>
          )}
        </>
      )}

      <InitiateHandoverModal
        claim={startClaim}
        open={Boolean(startClaim)}
        onClose={() => setStartClaim(null)}
        onInitiated={(created) => {
          replaceHandover(created);
          setStartClaim(null);
        }}
      />
    </div>
  );
}
