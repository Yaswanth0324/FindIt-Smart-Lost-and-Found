import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, PackagePlus } from 'lucide-react';
import { createFoundItem, createLostItem } from '../../services/itemService.js';
import PageShell from '../../components/layout/PageShell.jsx';
import ItemForm from '../../components/items/ItemForm.jsx';
import { useItemFormState } from '../../components/items/useItemFormState.js';
import Button from '../../components/common/Button.jsx';

/**
 * Report Lost / Report Found page (create mode).
 * Posts multipart/form-data to POST /api/items/lost or /found with
 * publicImages (≤3) + privateImages (≤4) exactly as the backend expects.
 */
export default function ReportItemPage({ type }) {
  const isLost = type === 'LOST';
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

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
  } = useItemFormState();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (validateAll() === null) return;

    setSubmitting(true);
    try {
      const payload = buildPayload({ includePrivate: isLost });
      const files = isLost ? { publicImages, privateImages } : { publicImages };
      const item = isLost
        ? await createLostItem(payload, files)
        : await createFoundItem(payload, files);

      toast.success(
        isLost ? 'Lost item reported — we’ll suggest matches as they appear.' : 'Found item reported — thank you for helping someone get it back.',
      );
      navigate(item?._id ? `/items/${item._id}` : '/dashboard/my-items');
    } catch (err) {
      applyServerError(err);
      toast.error(err.message || 'Could not submit your report');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageShell
      title={isLost ? 'Report a lost item' : 'Report a found item'}
      subtitle={
        isLost
          ? 'Tell the community what you lost. Add a clear public photo, and keep identifying details private below so only a real owner can prove ownership.'
          : 'Help someone get their item back. Add clear public details and photos so the rightful owner can recognize and claim it.'
      }
      actions={
        <Link to={isLost ? '/lost' : '/found'} className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-primary-700">
          <ArrowLeft className="h-4 w-4" /> Back to browsing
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
            showPrivate={isLost}
            disabled={submitting}
          />
        </section>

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
            <PackagePlus className="h-5 w-5" />
            {isLost ? 'Post lost report' : 'Post found report'}
          </Button>
          <Link to="/dashboard/my-items">
            <Button type="button" variant="ghost">
              Cancel
            </Button>
          </Link>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-400">
          Tip: reports with a clear public photo and a specific location get matched much faster.
          Matching scores are suggestions only — ownership is always decided by the finder.
        </p>
      </form>
    </PageShell>
  );
}
