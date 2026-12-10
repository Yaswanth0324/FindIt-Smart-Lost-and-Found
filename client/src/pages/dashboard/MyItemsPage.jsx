import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  CalendarDays,
  MapPin,
  Package,
  PackagePlus,
  Pencil,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApi } from '../../hooks/useApi.js';
import { deleteItem, fetchMyReports } from '../../services/itemService.js';
import { resolveMediaUrl } from '../../services/api.js';
import DashboardHeading from '../../components/layout/DashboardHeading.jsx';
import Button from '../../components/common/Button.jsx';
import Modal from '../../components/common/Modal.jsx';
import { ItemStatusBadge, ItemTypeBadge } from '../../components/common/Badge.jsx';
import { ErrorState, EmptyState } from '../../components/common/States.jsx';
import { formatDate } from '../../utils/format.js';

const TYPE_FILTERS = [
  { value: '', label: 'All items' },
  { value: 'LOST', label: 'Lost' },
  { value: 'FOUND', label: 'Found' },
];

/**
 * My reports (GET /api/items/my-reports — owner serialization).
 * Filterable by type via pills or ?type=LOST|FOUND (dashboard links use it).
 * Delete is blocked by the backend for CLAIMED/RECOVERED items — the UI
 * hides the button in those states and always surfaces server messages.
 */
export default function MyItemsPage() {
  const [searchParams] = useSearchParams();
  const initialType = ['LOST', 'FOUND'].includes(searchParams.get('type') || '')
    ? searchParams.get('type')
    : '';
  const [typeFilter, setTypeFilter] = useState(initialType);
  const [deletingItem, setDeletingItem] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const { data, loading, error, refetch, setData } = useApi(
    () => fetchMyReports(typeFilter ? { type: typeFilter, limit: 50 } : { limit: 50 }),
    { initialData: null },
  );

  useEffect(() => {
    refetch().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeFilter]);

  const items = data?.items || [];

  const handleDelete = async () => {
    if (!deletingItem) return;
    setDeleting(true);
    try {
      await deleteItem(deletingItem._id);
      toast.success('Report deleted');
      setData((prev) =>
        prev
          ? { ...prev, items: (prev.items || []).filter((i) => i._id !== deletingItem._id) }
          : prev,
      );
      setDeletingItem(null);
    } catch (err) {
      toast.error(err.message || 'Could not delete this report');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <DashboardHeading
        title="My items"
        subtitle="Every lost and found report you’ve created, with quick actions for editing, matching and cleanup."
        actions={
          <>
            <Link to="/report/lost">
              <Button variant="secondary" size="sm" className="gap-1.5">
                <Package className="h-4 w-4" /> Report lost
              </Button>
            </Link>
            <Link to="/report/found">
              <Button size="sm" className="gap-1.5">
                <PackagePlus className="h-4 w-4" /> Report found
              </Button>
            </Link>
          </>
        }
      />

      <div className="mb-5 flex flex-wrap gap-1.5" role="group" aria-label="Filter by type">
        {TYPE_FILTERS.map((opt) => (
          <button
            key={opt.value || 'all'}
            type="button"
            onClick={() => setTypeFilter(opt.value)}
            aria-pressed={typeFilter === opt.value}
            className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
              typeFilter === opt.value
                ? 'bg-primary-600 text-white shadow-sm'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-36 w-full rounded-2xl" aria-hidden="true" />
          ))}
        </div>
      ) : error ? (
        <ErrorState
          message={error.message || 'We couldn’t load your items.'}
          onRetry={() => refetch().catch(() => undefined)}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Package}
          title={typeFilter ? `No ${typeFilter.toLowerCase()} reports yet` : 'No reports yet'}
          message={
            typeFilter
              ? 'Try the other filter, or report a new item to get started.'
              : 'Report a lost or found item to start helping — or getting matched.'
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link to="/report/lost">
                <Button variant="secondary">Report lost item</Button>
              </Link>
              <Link to="/report/found">
                <Button>Report found item</Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {items.map((item) => {
            const firstImage = item.publicImages?.[0];
            const thumb = firstImage?.url ? resolveMediaUrl(firstImage.url) : '';
            const canDelete = item.status !== 'CLAIMED' && item.status !== 'RECOVERED';

            return (
              <article key={item._id} className="card card-hover flex gap-4 p-4 animate-fade-in">
                <Link to={`/items/${item._id}`} className="shrink-0">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={item.itemName}
                      className="h-24 w-24 rounded-xl object-cover ring-1 ring-slate-200"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-24 w-24 items-center justify-center rounded-xl bg-slate-100 text-xs text-slate-400 ring-1 ring-slate-200">
                      No photo
                    </div>
                  )}
                </Link>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ItemTypeBadge type={item.type} />
                    <ItemStatusBadge status={item.status} />
                  </div>
                  <Link
                    to={`/items/${item._id}`}
                    className="mt-1.5 block truncate font-semibold text-slate-900 hover:text-primary-700"
                  >
                    {item.itemName}
                  </Link>
                  <p className="truncate text-sm capitalize text-slate-500">{item.category}</p>
                  <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> {item.location}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="h-3 w-3" /> {formatDate(item.date)}
                    </span>
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Link
                      to={`/items/${item._id}/edit`}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Link>
                    <Link
                      to={`/dashboard/matches?itemId=${item._id}`}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-primary-200 transition hover:bg-primary-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" /> Matches
                    </Link>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeletingItem(item)}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 ring-1 ring-rose-200 transition hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        title="Delete this report?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeletingItem(null)} disabled={deleting}>
              Keep report
            </Button>
            <Button variant="danger" onClick={handleDelete} loading={deleting}>
              Delete report
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-slate-600">
          “{deletingItem?.itemName}” will be permanently removed, including its photos. This
          cannot be undone.
        </p>
      </Modal>
    </div>
  );
}
