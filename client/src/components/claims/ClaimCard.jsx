import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  CalendarDays,
  CheckCircle2,
  MapPin,
  Navigation,
  PartyPopper,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { confirmHandover, markWillCollect } from '../../services/handoverService.js';
import Badge from '../common/Badge.jsx';
import Avatar from '../common/Avatar.jsx';
import Button from '../common/Button.jsx';
import ClaimEvidence from './ClaimEvidence.jsx';
import { CLAIM_STATUS_META } from '../../constants/index.js';
import { formatDate, formatDateTime, timeAgo } from '../../utils/format.js';

/**
 * Claim summary card shared by "My claims" and "Claims received".
 * Supports both:
 *  - Flow 1 (initiatedBy === 'CLAIMANT'): Claimant claims a FOUND item -> Finder approves -> Finder clicks "Handover successful" -> Owner clicks "Item received successfully".
 *  - Flow 2 (initiatedBy === 'FINDER'): Finder marks "I found this" on a LOST item -> Owner verifies/approves -> Finder clicks "Handover successful" -> Owner clicks "Item received successfully".
 */
export default function ClaimCard({
  claim,
  perspective = 'claimant',
  currentUserId = null,
  onHandoverConfirmed,
  actions,
}) {
  const [confirming, setConfirming] = useState(false);
  const [markingCollect, setMarkingCollect] = useState(false);

  if (!claim) return null;

  const statusMeta = CLAIM_STATUS_META[claim.verificationStatus] || {
    label: claim.verificationStatus,
    classes: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  };

  const foundItem = typeof claim.foundItemId === 'object' ? claim.foundItemId : null;
  const lostItem = typeof claim.lostItemId === 'object' ? claim.lostItemId : null;
  const claimant = typeof claim.claimantId === 'object' ? claim.claimantId : null;
  const finder = typeof claim.finderId === 'object' ? claim.finderId : null;

  const finderIdStr = String(finder?._id || claim.finderId || '');
  const ownerIdStr = String(claimant?._id || claim.claimantId || '');
  const meStr = currentUserId ? String(currentUserId) : '';

  const iAmFinder = meStr ? finderIdStr === meStr : perspective === 'finder';
  const iAmOwner = meStr ? ownerIdStr === meStr : perspective === 'claimant';
  const otherParty = iAmFinder ? claimant : finder;

  const contact = claim.contactSharing || {};
  const contactVisible = Boolean(contact.sharedPhone || contact.preferredHandoverLocation);
  const handover = claim.handover || null;

  const handleConfirmHandover = async () => {
    if (!handover?._id) return;
    setConfirming(true);
    try {
      const updatedHandover = await confirmHandover(handover._id);
      toast.success(
        updatedHandover.status === 'COMPLETED'
          ? 'Transaction successful — item marked as recovered!'
          : iAmFinder
            ? 'Handover confirmed! Waiting for the owner to confirm item received.'
            : 'Item receipt confirmed! Waiting for the finder to confirm handover.',
      );
      onHandoverConfirmed?.({
        ...claim,
        handover: updatedHandover,
      });
    } catch (err) {
      toast.error(err.message || 'Could not record confirmation');
    } finally {
      setConfirming(false);
    }
  };

  const handleWillCollect = async () => {
    if (!handover?._id) return;
    setMarkingCollect(true);
    try {
      const updatedHandover = await markWillCollect(handover._id);
      toast.success('Notified the finder that you will meet and collect the item.');
      onHandoverConfirmed?.({
        ...claim,
        handover: updatedHandover,
      });
    } catch (err) {
      toast.error(err.message || 'Could not update collection status');
    } finally {
      setMarkingCollect(false);
    }
  };

  const myHandoverConfirmed = handover
    ? iAmFinder
      ? Boolean(handover.finderConfirmed)
      : Boolean(handover.ownerConfirmed)
    : false;

  return (
    <article className="card p-5 animate-fade-in sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold text-slate-900">
            {foundItem?.itemName || lostItem?.itemName || 'Item claim'}
            {claim.initiatedBy === 'FINDER' && (
              <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                Found response
              </span>
            )}
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Submitted {formatDateTime(claim.createdAt)} · {timeAgo(claim.createdAt)}
            {claim.reviewedAt && <> · verified {formatDate(claim.reviewedAt)}</>}
          </p>
        </div>
        <Badge label={statusMeta.label} classes={statusMeta.classes} />
      </div>

      {/* Items row */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {[
          { title: iAmFinder ? 'Found item (yours)' : 'Found item', item: foundItem },
          { title: iAmOwner ? 'Lost report (yours)' : 'Lost report', item: lostItem },
        ].map(({ title, item }) => (
          <div key={title} className="rounded-xl bg-slate-50 px-3.5 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{title}</p>
            {item ? (
              <>
                <Link
                  to={`/items/${item._id}`}
                  className="mt-1 block truncate text-sm font-semibold text-slate-800 hover:text-primary-700"
                >
                  {item.itemName}
                </Link>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> {item.location}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3 w-3" /> {formatDate(item.date)}
                  </span>
                </p>
              </>
            ) : (
              <p className="mt-1 text-sm text-slate-400">Unavailable</p>
            )}
          </div>
        ))}
      </div>

      {/* Other party */}
      {otherParty && (
        <div className="mt-4 flex items-center gap-2.5 text-sm">
          <Avatar user={otherParty} size="sm" />
          <p className="text-slate-600">
            {iAmFinder ? 'Item owner: ' : 'Finder: '}
            <span className="font-semibold text-slate-800">{otherParty.name}</span>
          </p>
        </div>
      )}

      {/* Finder note when initiated from a LOST item ("I found this") */}
      {claim.initiatedBy === 'FINDER' && claim.finderNote && (
        <div className="mt-3 rounded-xl bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900 ring-1 ring-amber-200/70">
          <span className="font-semibold">Finder’s note: </span>
          {claim.finderNote}
        </div>
      )}

      {/* Evidence */}
      <div className="mt-4 rounded-xl border border-slate-100 bg-white p-4">
        <ClaimEvidence
          evidence={claim.submittedEvidence}
          isFinderInitiated={claim.initiatedBy === 'FINDER'}
        />
      </div>

      {/* Reviewer remarks */}
      {claim.reviewRemarks && (
        <div className="mt-3 rounded-xl bg-slate-50 px-3.5 py-3 text-sm text-slate-700">
          <span className="font-semibold text-slate-800">Verification remarks: </span>
          {claim.reviewRemarks}
        </div>
      )}

      {/* Shared handover & contact details */}
      {contactVisible && (
        <div className="mt-3 rounded-xl bg-primary-50 px-3.5 py-3 text-sm text-primary-900 ring-1 ring-primary-100">
          <p className="flex items-center gap-1.5 font-semibold">
            <Phone className="h-4 w-4 text-primary-600" /> Handover &amp; contact details
          </p>
          {contact.preferredHandoverLocation && (
            <p className="mt-1">
              Handover location:{' '}
              <span className="font-semibold">{contact.preferredHandoverLocation}</span>
            </p>
          )}
          {contact.sharedPhone && (
            <p className="mt-0.5">
              Phone:{' '}
              <a href={`tel:${contact.sharedPhone}`} className="font-bold hover:underline">
                {contact.sharedPhone}
              </a>
            </p>
          )}
          {contact.safetyTip && <p className="mt-1.5 text-xs text-primary-700">{contact.safetyTip}</p>}
        </div>
      )}

      {/* Automatic 2-step Handover Completion (Finder: Handover successful -> Owner: Item received successfully) */}
      {claim.verificationStatus === 'APPROVED' && handover && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-600">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${
                handover.finderConfirmed
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Finder: {handover.finderConfirmed ? 'Handover successful ✓' : 'Pending handover'}
            </span>
            {handover.ownerWillCollect && !handover.ownerConfirmed && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-1 text-sky-800">
                <Navigation className="h-3.5 w-3.5" />
                Owner: Will meet &amp; collect ✓
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${
                handover.ownerConfirmed
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Owner: {handover.ownerConfirmed ? 'Item received ✓' : 'Pending receipt'}
            </span>
          </div>

          {handover.status === 'COMPLETED' ? (
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200">
              <PartyPopper className="h-4 w-4 shrink-0" />
              Transaction successful — item marked as recovered!
            </div>
          ) : !myHandoverConfirmed && (iAmFinder || iAmOwner) ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-600">
                {iAmFinder
                  ? 'Once you hand over the item to the owner, confirm below.'
                  : handover.ownerWillCollect
                    ? 'You marked that you will meet and collect. Once you receive the item, confirm below.'
                    : 'Follow up with the finder, mark when you will meet and collect, then confirm receipt once you get it.'}
              </p>
              <div className="flex flex-wrap gap-2">
                {iAmOwner && !handover.ownerWillCollect && (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="gap-1.5"
                    onClick={handleWillCollect}
                    loading={markingCollect}
                  >
                    <Navigation className="h-4 w-4" />
                    I will meet and collect
                  </Button>
                )}
                <Button
                  size="sm"
                  className="gap-1.5"
                  onClick={handleConfirmHandover}
                  loading={confirming}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {iAmFinder ? 'Handover successful' : 'Item received successfully'}
                </Button>
              </div>
            </div>
          ) : (
            <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-amber-700">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              Your confirmation is recorded. Transaction completes only after the other party
              confirms too.
            </p>
          )}
        </div>
      )}

      {/* Parent-rendered actions (review / cancel / share contact) */}
      {actions && <div className="mt-5 border-t border-slate-100 pt-4">{actions}</div>}
    </article>
  );
}
