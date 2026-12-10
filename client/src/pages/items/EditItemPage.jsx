import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertTriangle, ArrowLeft, Save } from 'lucide-react';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../hooks/useAuth.js';
import { fetchItemById, updateItem } from '../../services/itemService.js';
import { resolveMediaUrl } from '../../services/api.js';
import PageShell from '../../components/layout/PageShell.jsx';
import ItemForm from '../../components/items/ItemForm.jsx';
import { useItemFormState } from '../../components/items/useItemFormState.js';
import Button from '../../components/common/Button.jsx';
import Spinner from '../../components/common/Spinner.jsx';
import { Select } from '../../components/common/Field.jsx';
import { ITEM_CATEGORIES } from '../../constants/index.js';
import { toDateInputValue } from '../../utils/format.js';

/**
 * Edit item page (owner only — the backend enforces ownership and returns
 * 403 otherwise; we also gate in the UI once the item loads).
 *
 * Manual status changes are limited to ACTIVE / CLOSED by the backend:
 * CLAIMED and RECOVERED are system-managed, so the toggle only offers
 * those two values, and is hidden entirely in CLAIMED/RECOVERED states.
 */
export default function EditItemPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState('');

  const {
    values,
    errors,
    fileErrors,
    serverMessage,
    publicImages,
    setPublicImages,
    privateImages,
    setPrivateImages,
    handleChange,
    validateAll,
    buildPayload,
    applyServerError,
    reset,
  } = useItemFormState();

  const { data: item, loading, error } = useApi(() => fetchItemById(id), {
    initialData: null,
  });

  // Prefill once the owner-serialized item arrives.
  useEffect(() => {
    if (!item) return;
    const isKnownCategory = ITEM_CATEGORIES.includes(item.category);
    reset({
      itemName: item.itemName || '',
      category: isKnownCategory ? item.category : '__custom__',
      customCategory: isKnownCategory ? '' : item.category || '',
      description: item.description || '',
      location: item.location || '',
      date: toDateInputValue(item.date),
      identifyingCharacteristics: item.privateDetails?.identifyingCharacteristics || '',
      ownershipInfo: item.privateDetails?.ownershipInfo || '',
      supportingEvidence: item.privateDetails?.supportingEvidence || '',
      exactLocationNote: item.privateDetails?.exactLocationNote || '',
    });
    setStatus(item.status === 'CLOSED' ? 'CLOSED' : 'ACTIVE');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?._id]);

  const existingPublicImages = useMemo(
    () =>
      (item?.publicImages || []).map((img) => ({
        _id: img._id,
        url: resolveMediaUrl(img.url),
        filename: img.filename,
      })),
    [item],
  );

  const existingPrivateImages = useMemo(
    () =>
      (item?.privateImages || []).map((img) => ({
        _id: img._id,
        url: resolveMediaUrl(img.url),
        filename: img.filename,
      })),
    [item],
  );

  if (loading && !item) {
    return (
      <PageShell>
        <div className="flex min-h-[50vh] items-center justify-center">
          <Spinner size="lg" label="Loading your report…" />
        </div>
      </PageShell>
    );
  }

  if (error) {
    return (
      <PageShell title="Edit report">
        <div className="card mx-auto max-w-xl p-6 text-center">
          <AlertTriangle className="mx-auto h-10 w-10 text-rose-500" />
          <h2 className="mt-3 font-semibold text-slate-900">
            {error.status === 404 ? 'Report not found' : 'Couldn’t load this report'}
          </h2>
          <p className="mt-1 text-sm text-slate-500">{error.message}</p>
          <Link to="/dashboard/my-items" className="mt-5 inline-block">
            <Button variant="secondary">Back to my items</Button>
          </Link>
        </div>
      </PageShell>
    );
  }

  if (!item) return null;

  const reporterId =
    item.userId && typeof item.userId === 'object' ? item.userId._id : item.userId;
  const isOwner = Boolean(user && reporterId && String(reporterId) === String(user._id));
  const isSystemManagedStatus = item.status === 'CLAIMED' || item.status === 'RECOVERED';

  if (!isOwner) {
    return (
      <PageShell title="Edit report">
        <div className="card mx-auto max-w-xl p-6 text-center">
          <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" />
          <h2 className="mt-3 font-semibold text-slate-900">This isn’t your report</h2>
          <p className="mt-1 text-sm text-slate-500">
            Only the person who created a report can edit it. Public details are shown on the item
            page.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Link to={`/items/${item._id}`}>
              <Button variant="secondary">View item</Button>
            </Link>
            <Link to="/dashboard/my-items">
              <Button>Go to my items</Button>
            </Link>
          </div>
        </div>
      </PageShell>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (validateAll() === null) return;

    setSubmitting(true);
    try {
      const isLostItem = item.type === 'LOST';
      const payload = buildPayload({
        status: isSystemManagedStatus ? undefined : status || undefined,
        includePrivate: isLostItem,
      });
      await updateItem(
        item._id,
        payload,
        isLostItem ? { publicImages, privateImages } : { publicImages },
      );
      toast.success('Report updated');
      navigate(`/items/${item._id}`);
    } catch (err) {
      applyServerError(err);
      toast.error(err.message || 'Could not update your report');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageShell
      title={`Edit ${item.type === 'LOST' ? 'lost' : 'found'} report`}
      subtitle="Update the public details, your private notes, or add more photos. Changes appear immediately."
      actions={
        <Link to={`/items/${item._id}`} className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-primary-700">
          <ArrowLeft className="h-4 w-4" /> Back to item
        </Link>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="mx-auto max-w-3xl">
        <section className="card p-5 sm:p-6">
          <ItemForm
            values={values}
            onChange={handleChange}
            errors={errors}
            fileErrors={fileErrors}
            publicImages={publicImages}
            onPublicImagesChange={setPublicImages}
            privateImages={privateImages}
            onPrivateImagesChange={setPrivateImages}
            existingPublicImages={existingPublicImages}
            existingPrivateImages={existingPrivateImages}
            showPrivate={item.type === 'LOST'}
            disabled={submitting}
          />
        </section>

        {!isSystemManagedStatus && (
          <section className="card mt-5 p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-slate-900">Report status</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Only <strong>Active</strong> and <strong>Closed</strong> can be set manually.
              Claimed and Recovered are managed automatically by claims and handovers.
            </p>
            <div className="mt-4 max-w-xs">
              <Select value={status} onChange={(e) => setStatus(e.target.value)} disabled={submitting}>
                <option value="ACTIVE">Active</option>
                <option value="CLOSED">Closed</option>
              </Select>
            </div>
          </section>
        )}

        {isSystemManagedStatus && (
          <div className="mt-5 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
            This report is currently <strong>{item.status.toLowerCase().replace('_', ' ')}</strong>,
            so its status is managed by the claim/handover flow and can’t be changed manually.
            You can still update the details and photos above.
          </div>
        )}

        {serverMessage && (
          <div
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
            role="alert"
          >
            {serverMessage}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg" loading={submitting} className="gap-2">
            <Save className="h-5 w-5" /> Save changes
          </Button>
          <Link to={`/items/${item._id}`}>
            <Button type="button" variant="ghost">
              Cancel
            </Button>
          </Link>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-400">
          New photos are added to the existing ones; the backend doesn’t support removing saved
          photos from this form. Private photos stay private.
        </p>
      </form>
    </PageShell>
  );
}
