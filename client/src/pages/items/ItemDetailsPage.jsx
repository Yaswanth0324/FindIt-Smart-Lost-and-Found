import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  CalendarDays,
  CheckCircle2,
  Eye,
  EyeOff,
  FileSearch,
  Flag,
  Handshake,
  MapPin,
  Pencil,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../hooks/useAuth.js';
import { deleteItem, fetchItemById } from '../../services/itemService.js';
import { submitFoundResponse } from '../../services/claimService.js';
import { fetchMatchesForItem } from '../../services/matchService.js';
import { resolveMediaUrl } from '../../services/api.js';
import PageShell from '../../components/layout/PageShell.jsx';
import Avatar from '../../components/common/Avatar.jsx';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import { Field, Input, Textarea } from '../../components/common/Field.jsx';
import { ErrorState, EmptyState } from '../../components/common/States.jsx';
import { ItemStatusBadge, ItemTypeBadge } from '../../components/common/Badge.jsx';
import { formatDate, formatDateTime, timeAgo, todayInputValue } from '../../utils/format.js';

const STATUS_NOTES = {
  ACTIVE: 'This report is open. Claims and matches are welcome.',
  CLAIM_PENDING:
    'A claim is being reviewed for this item. It may still be claimable in some cases.',
  CLAIMED: 'This item has been claimed by its owner and is awaiting handover.',
  RECOVERED: 'This item has been reunited with its owner. Thank you to everyone who helped!',
  CLOSED: 'This report has been closed by its owner.',
};

function DetailRow({ icon: Icon, label, children }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
        <Icon className="h-4.5 w-4.5" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
        <div className="text-sm font-medium text-slate-800">{children}</div>
      </div>
    </div>
  );
}

function ImageGallery({ images, itemName, badge }) {
  const [selected, setSelected] = useState(0);
  const urls = (images || []).map((img) => resolveMediaUrl(img.url)).filter(Boolean);
  const active = urls[selected] || urls[0];

  return (
    <div>
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200">
        {active ? (
          <img src={active} alt={itemName} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-300">
            <FileSearch className="h-16 w-16" />
            <span className="text-sm font-medium">No photo available</span>
          </div>
        )}
        <div className="absolute left-3 top-3">{badge}</div>
      </div>

      {urls.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {urls.map((url, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setSelected(idx)}
              className={`relative h-16 w-20 shrink-0 overflow-hidden rounded-xl ring-2 transition ${
                idx === selected ? 'ring-primary-600' : 'ring-transparent hover:ring-primary-300'
              }`}
              aria-label={`View photo ${idx + 1}`}
              aria-pressed={idx === selected}
            >
              <img src={url} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function OwnerMatchesPreview({ itemId }) {
  const { data, loading } = useApi(() => fetchMatchesForItem(itemId), {
    initialData: null,
  });

  if (loading) {
    return (
      <section className="card p-5">
        <div className="skeleton h-4 w-40" />
        <div className="skeleton mt-3 h-3 w-64" />
      </section>
    );
  }

  const matches = (data?.matches || []).slice(0, 3);
  if (matches.length === 0) return null;

  return (
    <section className="card p-5">
      <h2 className="flex items-center gap-2 font-semibold text-slate-900">
        <Sparkles className="h-5 w-5 text-primary-600" />
        Potential matches
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-slate-500">
        {data.disclaimer ||
          'Matching scores are automated suggestions only and do not constitute proof of ownership.'}
      </p>
      <ul className="mt-4 space-y-3">
        {matches.map((match) => (
          <li
            key={match.matchId}
            className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5"
          >
            <div className="min-w-0">
              <Link
                to={`/items/${match.matchedItem._id}`}
                className="block truncate text-sm font-medium text-slate-800 hover:text-primary-700"
              >
                {match.matchedItem.itemName}
              </Link>
              <p className="truncate text-xs text-slate-500">
                {match.matchedItem.category} · {match.matchedItem.location} ·{' '}
                {formatDate(match.matchedItem.date)}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-primary-50 px-2.5 py-1 text-xs font-bold text-primary-700 ring-1 ring-primary-100">
              {match.score}% match
            </span>
          </li>
        ))}
      </ul>
      <Link
        to={`/dashboard/matches?itemId=${itemId}`}
        className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary-700 hover:text-primary-800"
      >
        View all matches <Flag className="h-3.5 w-3.5 rotate-90" />
      </Link>
    </section>
  );
}

export default function ItemDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [foundModalOpen, setFoundModalOpen] = useState(false);
  const [foundLocation, setFoundLocation] = useState('');
  const [foundDate, setFoundDate] = useState(todayInputValue());
  const [finderNote, setFinderNote] = useState('');
  const [finderPhone, setFinderPhone] = useState(user?.phone || '');
  const [handoverPlace, setHandoverPlace] = useState('');
  const [foundError, setFoundError] = useState('');
  const [submittingFound, setSubmittingFound] = useState(false);

  const { data: item, loading, error, refetch } = useApi(() => fetchItemById(id), {
    initialData: null,
  });

  if (loading && !item) {
    return (
      <PageShell>
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <div className="skeleton aspect-[4/3] w-full rounded-2xl" />
            <div className="skeleton mt-4 h-24 w-full rounded-2xl" />
          </div>
          <div className="space-y-5 lg:col-span-2">
            <div className="skeleton h-40 w-full rounded-2xl" />
            <div className="skeleton h-32 w-full rounded-2xl" />
          </div>
        </div>
      </PageShell>
    );
  }

  if (error) {
    const isNotFound = error.status === 404;
    return (
      <PageShell>
        {isNotFound ? (
          <EmptyState
            icon={FileSearch}
            title="This item report doesn’t exist"
            message="It may have been removed, or the link is incorrect."
            action={
              <Button variant="secondary" onClick={() => navigate('/')}>
                Back to home
              </Button>
            }
          />
        ) : (
          <ErrorState message={error.message} onRetry={() => refetch().catch(() => undefined)} />
        )}
      </PageShell>
    );
  }

  if (!item) return null;

  const reporter = typeof item.userId === 'object' ? item.userId : null;
  const reporterId = reporter?._id || item.userId;
  const isOwner = Boolean(user && reporterId && String(reporterId) === String(user._id));
  const isFound = item.type === 'FOUND';
  const isOpenReport = item.status === 'ACTIVE' || item.status === 'CLAIM_PENDING';
  const canClaim = isFound && user && !isOwner && isOpenReport;
  const canRespondFound = !isFound && user && !isOwner && isOpenReport;
  const canDeleteAsOwner = isOwner && item.status !== 'CLAIMED' && item.status !== 'RECOVERED';

  const handleFoundResponseSubmit = async (e) => {
    e.preventDefault();
    const loc = foundLocation.trim();
    if (loc.length < 2) {
      setFoundError('Please enter where you found the item (at least 2 characters).');
      return;
    }

    setFoundError('');
    setSubmittingFound(true);
    try {
      await submitFoundResponse({
        lostItemId: item._id,
        foundLocation: loc,
        foundDate: foundDate ? new Date(`${foundDate}T12:00:00`).toISOString() : undefined,
        finderNote: finderNote.trim(),
        contactPhone: finderPhone.trim(),
        preferredHandoverLocation: handoverPlace.trim(),
      });
      toast.success('Submitted! Handover details shared with the owner.');
      setFoundModalOpen(false);
      navigate('/dashboard/claims');
    } catch (err) {
      setFoundError(err.message || 'Could not submit your found response.');
      toast.error(err.message || 'Could not submit your found response');
    } finally {
      setSubmittingFound(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteItem(item._id);
      toast.success('Item report deleted');
      navigate('/dashboard/my-items');
    } catch (err) {
      toast.error(err.message || 'Could not delete this report');
    } finally {
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  return (
    <PageShell>
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 transition hover:text-primary-700"
      >
        ← Back
      </button>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Left: gallery (hidden for non-owners on FOUND items for security) + description */}
        <div className="space-y-5 lg:col-span-3">
          {!(isFound && !isOwner) ? (
            <ImageGallery
              images={item.publicImages}
              itemName={item.itemName}
              badge={
                <span className="flex gap-2">
                  <ItemTypeBadge type={item.type} />
                  <ItemStatusBadge status={item.status} />
                </span>
              }
            />
          ) : (
            <div className="card flex items-center justify-between gap-4 border-slate-200 bg-slate-50/70 p-4 sm:p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    Found item photos are hidden for security
                  </p>
                  <p className="text-xs text-slate-500">
                    Only the finder holds the item; submit a claim with your ownership details to verify.
                  </p>
                </div>
              </div>
              <span className="flex shrink-0 gap-2">
                <ItemTypeBadge type={item.type} />
                <ItemStatusBadge status={item.status} />
              </span>
            </div>
          )}

          <section className="card p-5 sm:p-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{item.itemName}</h1>
            <p className="mt-1 text-sm capitalize text-slate-500">{item.category}</p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <DetailRow icon={MapPin} label="Location">
                {item.location}
              </DetailRow>
              <DetailRow icon={CalendarDays} label={isFound ? 'Found on' : 'Lost on'}>
                {formatDate(item.date)}
                <span className="block text-xs font-normal text-slate-400">
                  {timeAgo(item.date)} · reported {formatDateTime(item.createdAt)}
                </span>
              </DetailRow>
              <DetailRow icon={Tag} label="Category">
                {item.category}
              </DetailRow>
              <DetailRow icon={Handshake} label="Status">
                <ItemStatusBadge status={item.status} />
                <span className="mt-1 block text-xs font-normal text-slate-500">
                  {STATUS_NOTES[item.status]}
                </span>
              </DetailRow>
            </div>

            <div className="mt-6 border-t border-slate-100 pt-5">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
                Description
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-700">
                {item.description}
              </p>
            </div>
          </section>

          {/* Owner-only private information */}
          {isOwner && item.privateDetails && (
            <section className="card border-amber-200 bg-amber-50/40 p-5 sm:p-6">
              <h2 className="flex items-center gap-2 font-semibold text-slate-900">
                <EyeOff className="h-5 w-5 text-amber-600" />
                Private details (only you can see these)
              </h2>
              <dl className="mt-4 space-y-3 text-sm">
                {[
                  ['Identifying characteristics', item.privateDetails.identifyingCharacteristics],
                  ['Ownership information', item.privateDetails.ownershipInfo],
                  ['Supporting evidence notes', item.privateDetails.supportingEvidence],
                  ['Exact location note', item.privateDetails.exactLocationNote],
                ]
                  .filter(([, value]) => value)
                  .map(([label, value]) => (
                    <div key={label}>
                      <dt className="font-medium text-slate-600">{label}</dt>
                      <dd className="mt-0.5 whitespace-pre-wrap text-slate-700">{value}</dd>
                    </div>
                  ))}
              </dl>

              {item.privateImages?.length > 0 && (
                <>
                  <h3 className="mt-5 flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <Eye className="h-4 w-4 text-amber-600" /> Private photos
                  </h3>
                  <div className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-4">
                    {item.privateImages.map((img) => (
                      <img
                        key={img._id}
                        src={resolveMediaUrl(img.url)}
                        alt={img.filename || 'Private photo'}
                        className="aspect-square w-full rounded-xl object-cover ring-1 ring-slate-200"
                        loading="lazy"
                      />
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    These photos are never shown in public listings.
                  </p>
                </>
              )}
            </section>
          )}

          {isOwner && <OwnerMatchesPreview itemId={item._id} />}
        </div>

        {/* Right: reporter + actions */}
        <div className="space-y-5 lg:col-span-2">
          <section className="card p-5">
            <div className="flex items-center gap-3">
              <Avatar user={reporter} size="lg" />
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-900">{reporter?.name || 'FindIt member'}</p>
                <p className="text-xs text-slate-500">
                  {isOwner
                    ? 'This is your report'
                    : `${isFound ? 'Finder' : 'Reporter'} · reported ${timeAgo(item.createdAt)}`}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {isOwner ? (
                <>
                  <Link to={`/items/${item._id}/edit`} className="block">
                    <Button variant="secondary" className="w-full gap-2">
                      <Pencil className="h-4 w-4" /> Edit report
                    </Button>
                  </Link>
                  <Link to={`/dashboard/matches?itemId=${item._id}`} className="block">
                    <Button variant="secondary" className="w-full gap-2">
                      <Sparkles className="h-4 w-4" /> View potential matches
                    </Button>
                  </Link>
                  {isFound && (
                    <Link to="/dashboard/claims/received" className="block">
                      <Button variant="secondary" className="w-full gap-2">
                        <Handshake className="h-4 w-4" /> View claims received
                      </Button>
                    </Link>
                  )}
                  {canDeleteAsOwner && (
                    <Button
                      variant="danger"
                      className="w-full gap-2"
                      onClick={() => setDeleteOpen(true)}
                    >
                      <Trash2 className="h-4 w-4" /> Delete report
                    </Button>
                  )}
                </>
              ) : canClaim ? (
                <Link to={`/items/${item._id}/claim`} className="block">
                  <Button className="w-full gap-2" size="lg">
                    <ShieldCheck className="h-5 w-5" /> This is my item
                  </Button>
                </Link>
              ) : isFound && !user ? (
                <Link to="/login" state={{ from: `/items/${item._id}` }} className="block">
                  <Button className="w-full gap-2" size="lg">
                    <ShieldCheck className="h-5 w-5" /> Log in — This is my item
                  </Button>
                </Link>
              ) : canRespondFound ? (
                <Button
                  className="w-full gap-2"
                  size="lg"
                  onClick={() => {
                    setFoundLocation(item.location || '');
                    setFoundDate(todayInputValue());
                    setFinderNote('');
                    setFinderPhone(user?.phone || '');
                    setHandoverPlace('');
                    setFoundError('');
                    setFoundModalOpen(true);
                  }}
                >
                  <CheckCircle2 className="h-5 w-5" /> I found this
                </Button>
              ) : !isFound && !user && isOpenReport ? (
                <Link to="/login" state={{ from: `/items/${item._id}` }} className="block">
                  <Button className="w-full gap-2" size="lg">
                    <CheckCircle2 className="h-5 w-5" /> Log in — I found this
                  </Button>
                </Link>
              ) : null}

              {isFound && !isOwner && (
                <p className="rounded-xl bg-primary-50 px-3.5 py-3 text-xs leading-relaxed text-primary-800">
                  Think this is yours? Click <strong>This is my item</strong> to add your ownership
                  and private details. The finder verifies your details, shares the handover
                  location, and once both confirm handover/receipt, the item is marked recovered.
                </p>
              )}

              {!isFound && !isOwner && (
                <p className="rounded-xl bg-primary-50 px-3.5 py-3 text-xs leading-relaxed text-primary-800">
                  Found this item? Click <strong>I found this</strong> to share your found details
                  and contact with the owner. Once the owner verifies it, confirm the handover when
                  you meet.
                </p>
              )}
            </div>
          </section>

          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-primary-600" /> Staying safe
            </h2>
            <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-slate-500">
              <li>Contact details are shared only after a claim is approved and the finder consents.</li>
              <li>Meet in a well-lit public place (campus security desk, library lobby, reception).</li>
              <li>Never share your home address or pay to “release” an item.</li>
            </ul>
          </section>
        </div>
      </div>

      <Modal
        open={foundModalOpen}
        onClose={() => !submittingFound && setFoundModalOpen(false)}
        title="I found this item"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setFoundModalOpen(false)}
              disabled={submittingFound}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="found-response-form"
              loading={submittingFound}
              className="gap-1.5"
            >
              <CheckCircle2 className="h-4 w-4" /> Send details to owner
            </Button>
          </>
        }
      >
        <form id="found-response-form" onSubmit={handleFoundResponseSubmit} className="space-y-4">
          <p className="text-sm leading-relaxed text-slate-600">
            Share your found location and contact details with{' '}
            <strong>{reporter?.name || 'the owner'}</strong> so they can follow up and come
            collect the item. Once both confirm handover/receipt, the item is marked recovered.
          </p>

          <Field
            label="Where did you find it?"
            htmlFor="found-response-location"
            required
          >
            <Input
              id="found-response-location"
              type="text"
              placeholder="e.g. Main Library entrance, Bangalore"
              value={foundLocation}
              onChange={(e) => {
                setFoundLocation(e.target.value);
                setFoundError('');
              }}
              maxLength={200}
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Date found" htmlFor="found-response-date">
              <Input
                id="found-response-date"
                type="date"
                value={foundDate}
                max={todayInputValue()}
                onChange={(e) => setFoundDate(e.target.value)}
              />
            </Field>

            <Field label="Your contact phone" htmlFor="found-response-phone">
              <Input
                id="found-response-phone"
                type="tel"
                placeholder="e.g. +91 98765 43210"
                value={finderPhone}
                onChange={(e) => setFinderPhone(e.target.value)}
                maxLength={20}
              />
            </Field>
          </div>

          <Field
            label="Suggested handover place (optional)"
            htmlFor="found-response-handover"
          >
            <Input
              id="found-response-handover"
              type="text"
              placeholder="e.g. Campus security desk, reception"
              value={handoverPlace}
              onChange={(e) => setHandoverPlace(e.target.value)}
              maxLength={200}
            />
          </Field>

          <Field
            label="Details about the item you found"
            htmlFor="found-response-note"
          >
            <Textarea
              id="found-response-note"
              rows={3}
              placeholder="Describe what you found and where you are keeping it safe so the owner can verify."
              value={finderNote}
              onChange={(e) => setFinderNote(e.target.value)}
              maxLength={1000}
            />
          </Field>

          {foundError && (
            <div
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
              role="alert"
            >
              {foundError}
            </div>
          )}
        </form>
      </Modal>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete this report?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteOpen(false)} disabled={deleting}>
              Keep report
            </Button>
            <Button variant="danger" onClick={handleDelete} loading={deleting}>
              Delete report
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-slate-600">
          “{item.itemName}” will be permanently removed, including its photos. This cannot be
          undone.
        </p>
      </Modal>
    </PageShell>
  );
}
