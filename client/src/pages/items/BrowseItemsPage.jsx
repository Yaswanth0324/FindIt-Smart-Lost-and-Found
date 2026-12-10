import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Filter, PackageSearch, Search, SlidersHorizontal } from 'lucide-react';
import { useApi } from '../../hooks/useApi.js';
import { searchItems } from '../../services/itemService.js';
import PageShell from '../../components/layout/PageShell.jsx';
import ItemCard from '../../components/items/ItemCard.jsx';
import Button from '../../components/common/Button.jsx';
import { Field, Input, Select } from '../../components/common/Field.jsx';
import Pagination from '../../components/common/Pagination.jsx';
import {
  ErrorState,
  ItemGridSkeleton,
  NoResultsState,
} from '../../components/common/States.jsx';
import { ITEM_CATEGORIES, ITEM_SORT_OPTIONS } from '../../constants/index.js';
import { todayInputValue } from '../../utils/format.js';

const PAGE_LIMIT = 12;

/**
 * Browse page for lost or found reports (controlled by the `type` prop).
 * Defaults to LOST on /lost and FOUND on /found, while letting users switch
 * to All reports (or automatically surfacing matches in the opposite type)
 * so searching for an item on either tab always helps them find it.
 */
export default function BrowseItemsPage({ type }) {
  const [searchParams] = useSearchParams();
  const isLost = type === 'LOST';

  const [reportType, setReportType] = useState(type || '');
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [debouncedQuery, setDebouncedQuery] = useState(query);
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sort, setSort] = useState('createdAt:desc');
  const [page, setPage] = useState(1);
  const [oppositeCount, setOppositeCount] = useState(0);

  // Sync default report type when navigating between /lost and /found
  useEffect(() => {
    setReportType(type || '');
    setPage(1);
  }, [type]);

  // Debounce the keyword so we don't hit the API on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 400);
    return () => clearTimeout(timer);
  }, [query]);

  // Reset to the first page whenever the filters change.
  useEffect(() => {
    setPage(1);
  }, [reportType, debouncedQuery, category, location, dateFrom, dateTo, sort]);

  const params = useMemo(() => {
    const [sortBy, sortOrder] = sort.split(':');
    const p = {
      page,
      limit: PAGE_LIMIT,
      sortBy,
      sortOrder,
    };
    if (reportType) p.type = reportType;
    if (debouncedQuery) p.q = debouncedQuery;
    if (category) p.category = category;
    if (location.trim()) p.location = location.trim();
    if (dateFrom) p.dateFrom = new Date(dateFrom).toISOString();
    if (dateTo) {
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      p.dateTo = end.toISOString();
    }
    return p;
  }, [reportType, page, sort, debouncedQuery, category, location, dateFrom, dateTo]);

  const { data, loading, error, refetch } = useApi(() => searchItems(params), {
    initialData: null,
  });

  // useApi runs once on mount / immediate flips; re-run when params change.
  const paramsKey = JSON.stringify(params);
  const [lastKey, setLastKey] = useState(paramsKey);
  useEffect(() => {
    if (paramsKey !== lastKey) {
      setLastKey(paramsKey);
      refetch().catch(() => undefined);
    }
  }, [paramsKey, lastKey, refetch]);

  const hasFilters = Boolean(
    debouncedQuery || category || location.trim() || dateFrom || dateTo,
  );

  const items = data?.items || [];
  const pagination = data?.pagination;

  // If current filtered search has 0 results in one tab (e.g. LOST), check the opposite tab (FOUND)
  useEffect(() => {
    let cancelled = false;
    if (loading || !reportType || !hasFilters || items.length > 0) {
      setOppositeCount(0);
      return undefined;
    }

    const oppositeType = reportType === 'LOST' ? 'FOUND' : 'LOST';
    searchItems({ ...params, type: oppositeType, page: 1, limit: 1 })
      .then((res) => {
        if (!cancelled) {
          setOppositeCount(res?.pagination?.total || 0);
        }
      })
      .catch(() => {
        if (!cancelled) setOppositeCount(0);
      });

    return () => {
      cancelled = true;
    };
  }, [loading, reportType, hasFilters, items.length, params]);

  const clearFilters = () => {
    setQuery('');
    setCategory('');
    setLocation('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const oppositeLabel = reportType === 'LOST' ? 'Found' : 'Lost';

  return (
    <PageShell
      title={
        reportType === 'LOST'
          ? 'Lost items'
          : reportType === 'FOUND'
            ? 'Found items'
            : 'All lost & found items'
      }
      subtitle={
        isLost
          ? 'Items people in the community have lost. Found one of these? Open it or report it as found to connect with the owner.'
          : 'Items that have been found and are waiting to be reunited with their owners. Recognize yours? Submit a claim with your evidence.'
      }
      actions={
        <Link to={isLost ? '/report/lost' : '/report/found'}>
          <Button className="gap-2">
            <PackageSearch className="h-4 w-4" />
            Report {isLost ? 'a lost item' : 'a found item'}
          </Button>
        </Link>
      }
    >
      {/* Filters */}
      <div className="card mb-6 p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-800">
          <Filter className="h-4 w-4 text-primary-600" />
          Search &amp; filter
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Search" htmlFor="browse-q" className="lg:col-span-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                id="browse-q"
                type="search"
                placeholder={isLost ? 'e.g. black wallet, iPhone, blanket…' : 'e.g. umbrella, water bottle, blanket…'}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </Field>

          <Field label="Category" htmlFor="browse-category">
            <Select
              id="browse-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">All categories</option>
              {ITEM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Report type" htmlFor="browse-type">
            <Select
              id="browse-type"
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
            >
              <option value="">All (Lost &amp; Found)</option>
              <option value="LOST">Lost only</option>
              <option value="FOUND">Found only</option>
            </Select>
          </Field>

          <Field label="Location" htmlFor="browse-location">
            <Input
              id="browse-location"
              type="text"
              placeholder="e.g. Library, Block A…"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </Field>

          <Field label="Date from" htmlFor="browse-date-from">
            <Input
              id="browse-date-from"
              type="date"
              value={dateFrom}
              max={dateTo || todayInputValue()}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </Field>

          <Field label="Date to" htmlFor="browse-date-to">
            <Input
              id="browse-date-to"
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              max={todayInputValue()}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </Field>

          <Field label="Sort by" htmlFor="browse-sort">
            <div className="relative">
              <SlidersHorizontal className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Select
                id="browse-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="pl-9"
              >
                {ITEM_SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
          </Field>

          {hasFilters && (
            <div className="flex items-end">
              <Button variant="ghost" size="sm" onClick={clearFilters} className="text-primary-700 hover:bg-primary-50">
                Clear all filters
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Results */}
      {loading && !data ? (
        <ItemGridSkeleton count={6} />
      ) : error ? (
        <ErrorState
          message={error.message || 'We could not load items right now. Please try again.'}
          onRetry={() => refetch().catch(() => undefined)}
        />
      ) : items.length === 0 ? (
        <div className="space-y-4">
          {oppositeCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary-200 bg-primary-50 px-4 py-3 text-sm text-primary-900">
              <span>
                No {reportType.toLowerCase()} items matched, but{' '}
                <strong>
                  {oppositeCount} {oppositeLabel.toLowerCase()}{' '}
                  {oppositeCount === 1 ? 'report' : 'reports'}
                </strong>{' '}
                matched your search.
              </span>
              <Button
                size="sm"
                onClick={() => setReportType(reportType === 'LOST' ? 'FOUND' : 'LOST')}
              >
                Show {oppositeLabel} items ({oppositeCount})
              </Button>
            </div>
          )}
          <NoResultsState
            message={
              hasFilters
                ? 'Nothing matches those filters here yet. Try switching Report type to "All (Lost & Found)", widening the date range, or clearing a filter.'
                : isLost
                  ? 'No lost items have been reported yet. Be the first to report one.'
                  : 'No found items have been reported yet. Be the first to report one.'
            }
            onClear={hasFilters ? clearFilters : undefined}
          />
        </div>
      ) : (
        <>
          <p className="mb-4 text-sm text-slate-500" aria-live="polite">
            {loading && <span className="text-primary-600">Updating results… </span>}
            {pagination
              ? `${pagination.total} ${pagination.total === 1 ? 'item' : 'items'} found`
              : `${items.length} items`}
          </p>
          <div className={`grid gap-5 sm:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-60' : ''}`}>
            {items.map((item) => (
              <ItemCard key={item._id} item={item} />
            ))}
          </div>
          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}
    </PageShell>
  );
}
