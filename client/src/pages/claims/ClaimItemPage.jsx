import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../hooks/useAuth.js';
import { fetchItemById, fetchMyReports } from '../../services/itemService.js';
import { createClaim } from '../../services/claimService.js';
import PageShell from '../../components/layout/PageShell.jsx';
import Button from '../../components/common/Button.jsx';
import Spinner from '../../components/common/Spinner.jsx';
import { Field, Input, Select, Textarea } from '../../components/common/Field.jsx';
import { ErrorState, EmptyState } from '../../components/common/States.jsx';
import FileUpload from '../../components/common/FileUpload.jsx';
import { ItemTypeBadge } from '../../components/common/Badge.jsx';
import {
  hasErrors,
  validateClaimForm,
  validateFiles,
} from '../../utils/validate.js';
import { formatDate } from '../../utils/format.js';

/**
 * Flow 1 ("This is my item" on a FOUND item):
 * Person B provides ownership & private identifying details (and optionally
 * links an existing lost report, or lets the backend create one automatically).
 * Evidence is visible only to Person A (the finder) and Person B.
 */
export default function ClaimItemPage() {
  const { id: foundItemId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [lostItemId, setLostItemId] = useState('');
  const [lostLocation, setLostLocation] = useState('');
  const [ownershipDescription, setOwnershipDescription] = useState('');
  const [distinctiveInfo, setDistinctiveInfo] = useState('');
  const [additionalImages, setAdditionalImages] = useState([]);
  const [supportingDocuments, setSupportingDocuments] = useState([]);
  const [errors, setErrors] = useState({});
  const [fileErrors, setFileErrors] = useState({});
  const [serverMessage, setServerMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data: foundItem, loading: foundLoading, error: foundError } = useApi(
    () => fetchItemById(foundItemId),
    { initialData: null },
  );
  const { data: myLostData, loading: lostLoading } = useApi(
    () => fetchMyReports({ type: 'LOST', limit: 50 }),
    { initialData: null },
  );

  const myLostItems = myLostData?.items || [];

  useEffect(() => {
    if (lostItemId || myLostItems.length === 0 || !foundItem) return;
    const needle = (foundItem.itemName || '').toLowerCase();
    const best = myLostItems.find((it) => needle && it.itemName.toLowerCase().includes(needle));
    if (best) setLostItemId(best._id);
  }, [foundItem, myLostItems, lostItemId]);

  if (foundLoading) {
    return (
      <PageShell>
        <div className="flex min-h-[50vh] items-center justify-center">
          <Spinner size="lg" label="Loading the found item…" />
        </div>
      </PageShell>
    );
  }

  if (foundError) {
    return (
      <PageShell>
        <ErrorState message={foundError.message} />
      </PageShell>
    );
  }

  if (!foundItem) return null;

  const isOwnerClaim = Boolean(
    user &&
      foundItem.userId &&
      String(typeof foundItem.userId === 'object' ? foundItem.userId._id : foundItem.userId) ===
        String(user._id),
  );

  if (foundItem.type !== 'FOUND') {
    return (
      <PageShell title="This is my item">
        <EmptyState
          title="Claims are for found items"
          message="You can only claim an item that someone has found and reported."
          action={
            <Link to={`/items/${foundItem._id}`}>
              <Button variant="secondary">View item</Button>
            </Link>
          }
        />
      </PageShell>
    );
  }

  if (isOwnerClaim) {
    return (
      <PageShell title="This is my item">
        <EmptyState
          title="This is your own found report"
          message="You can’t claim an item you found and reported yourself. Manage it from your dashboard instead."
          action={
            <Link to="/dashboard/my-items">
              <Button>Go to my items</Button>
            </Link>
          }
        />
      </PageShell>
    );
  }

  const clearFieldError = (field) => setErrors((p) => ({ ...p, [field]: '' }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerMessage('');

    const nextErrors = validateClaimForm({
      lostItemId,
      lostLocation,
      ownershipDescription,
      distinctiveInfo,
    });
    const nextFileErrors = {};
    const imagesError = validateFiles(additionalImages, {
      maxCount: 4,
      allowDocument: false,
      label: 'image',
    });
    if (imagesError) nextFileErrors.additionalImages = imagesError;
    const docsError = validateFiles(supportingDocuments, {
      maxCount: 2,
      allowDocument: true,
      label: 'document',
    });
    if (docsError) nextFileErrors.supportingDocuments = docsError;

    setErrors(nextErrors);
    setFileErrors(nextFileErrors);
    if (hasErrors(nextErrors) || hasErrors(nextFileErrors)) return;

    setSubmitting(true);
    try {
      await createClaim(
        {
          lostItemId: lostItemId || undefined,
          foundItemId: foundItem._id,
          lostLocation: !lostItemId ? lostLocation.trim() || undefined : undefined,
          ownershipDescription: ownershipDescription.trim(),
          distinctiveInfo: distinctiveInfo.trim() || undefined,
        },
        { additionalImages, supportingDocuments },
      );
      toast.success('Details sent to the finder for verification!');
      navigate('/dashboard/claims');
    } catch (err) {
      setErrors((prev) => ({ ...prev, ...(err.fieldErrors || {}) }));
      setServerMessage(err.message || 'Could not submit your claim. Please try again.');
      toast.error(err.message || 'Could not submit your claim');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageShell
      title="This is my item"
      subtitle="Add your ownership details and private identifying proof. Only the person who found it can see these details."
      actions={
        <Link
          to={`/items/${foundItem._id}`}
          className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-primary-700"
        >
          <ArrowLeft className="h-4 w-4" /> Back to item
        </Link>
      }
    >
      <div className="mx-auto max-w-3xl space-y-5">
        {/* Found item summary (no photo shown for security) */}
        <section className="card p-4 sm:p-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate font-semibold text-slate-900">{foundItem.itemName}</h2>
              <ItemTypeBadge type="FOUND" />
            </div>
            <p className="mt-0.5 truncate text-sm text-slate-500">
              {foundItem.category} · {foundItem.location} · Found {formatDate(foundItem.date)}
            </p>
            <p className="mt-1 line-clamp-2 text-sm text-slate-600">{foundItem.description}</p>
          </div>
        </section>

        <form onSubmit={handleSubmit} noValidate className="card space-y-5 p-5 sm:p-6">
          {!lostLoading && myLostItems.length > 0 && (
            <Field
              label="Link an existing lost report (optional)"
              htmlFor="claim-lost-item"
              error={errors.lostItemId}
              hint="Leave on automatic if you haven't posted a separate lost report."
            >
              <Select
                id="claim-lost-item"
                value={lostItemId}
                onChange={(e) => {
                  setLostItemId(e.target.value);
                  clearFieldError('lostItemId');
                }}
                error={errors.lostItemId}
                disabled={submitting}
              >
                <option value="">Create automatically from this claim</option>
                {myLostItems.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.itemName} — {item.location} · {formatDate(item.date)}
                  </option>
                ))}
              </Select>
            </Field>
          )}

          {!lostItemId && (
            <Field
              label="Where did you lose it? (optional)"
              htmlFor="claim-lost-location"
              error={errors.lostLocation}
            >
              <Input
                id="claim-lost-location"
                type="text"
                placeholder={`e.g. ${foundItem.location || 'Main library'}`}
                value={lostLocation}
                onChange={(e) => {
                  setLostLocation(e.target.value);
                  clearFieldError('lostLocation');
                }}
                error={errors.lostLocation}
                disabled={submitting}
                maxLength={200}
              />
            </Field>
          )}

          <Field
            label="Item details — why is this yours?"
            htmlFor="claim-ownership"
            error={errors.ownershipDescription}
            hint="At least 10 characters — describe when/where you lost it, color, contents, etc."
            required
          >
            <Textarea
              id="claim-ownership"
              rows={4}
              placeholder="e.g. I lost this wallet near the library entrance on Tuesday evening. It has a blue lining and a bus pass inside…"
              value={ownershipDescription}
              onChange={(e) => {
                setOwnershipDescription(e.target.value);
                clearFieldError('ownershipDescription');
              }}
              error={errors.ownershipDescription}
              disabled={submitting}
              maxLength={2000}
            />
          </Field>

          <Field
            label="Private identifying details (only the finder sees these)"
            htmlFor="claim-distinctive"
            error={errors.distinctiveInfo}
            hint="Serial numbers, scratches, stickers, lockscreen/contents — secrets only the real owner would know."
          >
            <Textarea
              id="claim-distinctive"
              rows={3}
              placeholder="e.g. Small scratch near the zipper and initials “AK” inside…"
              value={distinctiveInfo}
              onChange={(e) => {
                setDistinctiveInfo(e.target.value);
                clearFieldError('distinctiveInfo');
              }}
              error={errors.distinctiveInfo}
              disabled={submitting}
              maxLength={1500}
            />
          </Field>

          <FileUpload
            label="Private evidence photos (optional)"
            hint="Photos only you would have — e.g. the item at home, with its box or accessories."
            value={additionalImages}
            onChange={setAdditionalImages}
            maxCount={4}
            allowDocument={false}
            error={fileErrors.additionalImages}
            disabled={submitting}
          />

          <FileUpload
            label="Supporting documents (optional)"
            hint="Receipts, invoices or warranty cards. Images or PDF."
            value={supportingDocuments}
            onChange={setSupportingDocuments}
            maxCount={2}
            allowDocument={true}
            error={fileErrors.supportingDocuments}
            disabled={submitting}
          />

          <p className="flex items-start gap-2 rounded-xl bg-primary-50 px-3.5 py-3 text-xs leading-relaxed text-primary-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
            Your private details are sent only to the finder. Once they verify and approve,
            they’ll share the handover location so you can collect the item and confirm receipt.
          </p>

          {serverMessage && (
            <div
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
              role="alert"
            >
              {serverMessage}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="lg" loading={submitting}>
              Send details to finder
            </Button>
            <Link to={`/items/${foundItem._id}`}>
              <Button type="button" variant="ghost" disabled={submitting}>
                Cancel
              </Button>
            </Link>
          </div>
        </form>
      </div>
    </PageShell>
  );
}
