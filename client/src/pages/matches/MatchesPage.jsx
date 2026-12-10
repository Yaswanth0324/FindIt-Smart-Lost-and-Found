import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, Info, MapPin, ShieldCheck, Sparkles } from 'lucide-react';
import { useApi } from '../../hooks/useApi.js';
import { fetchMyReports } from '../../services/itemService.js';
import { fetchMatchesForItem } from '../../services/matchService.js';
import { resolveMediaUrl } from '../../services/api.js';
import DashboardHeading from '../../components/layout/DashboardHeading.jsx';
import Button from '../../components/common/Button.jsx';
import { Field, Select } from '../../components/common/Field.jsx';
import { ItemStatusBadge, ItemTypeBadge } from '../../components/common/Badge.jsx';
import { ErrorState, EmptyState } from '../../components/common/States.jsx';
import { formatDate } from '../../utils/format.js';

const BREAKDOWN_LABELS = [
  ['itemNameScore', 'Name', 30],
  ['categoryScore', 'Category', 20],
  ['locationScore', 'Location', 20],
  ['dateScore', 'Date', 15],
  ['descriptionScore', 'Description', 15],
];

/** Animated score bar + per-factor breakdown. */
function ScoreBreakdown({ match }) {
  const breakdown = match.breakdown || {};
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-semibold text-slate-800">
          {match.score}<span className="text-slate-400">/100 match</span>
        </span>
        <span className="text-xs text-slate-400">suggestion only</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`${match.score} percent match`}>
        <div
          className="h-full rounded-full bg-gradient-to-r from-primary-400 to-primary-600 transition-all duration-500"
          style={{ width: `${Math.min(100, Math.max(0, match.score))}%` }}
        />
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-5">
        {BREAKDOWN_LABELS.map(([key, label, max]) => (
          <div key={key} className="text-center">
            <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</dt>
            <dd className="text-sm font-semibold text-slate-700">
              {Number(breakdown[key] || 0).toFixed(0)}
              <span className="text-xs font-normal text-slate-400">/{max}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function MatchCard({ match, sourceType }) {
  const item = match.matchedItem;
  if (!item) return null;
  const isFoundMatch = item.type === 'FOUND';
  const thumb =
    !isFoundMatch && item.publicImages?.[0]?.url
      ? resolveMediaUrl(item.publicImages[0].url)
      : '';

  return (
    <article className="card card-hover flex flex-col gap-4 p-4 animate-fade-in sm:flex-row sm:p-5">
      {thumb && (
        <Link to={`/items/${item._id}`} className="shrink-0">
          <img
            src={thumb}
            alt={item.itemName}
            className="h-28 w-full rounded-xl object-cover ring-1 ring-slate-200 sm:h-28 sm:w-36"
            loading="lazy"
          />
        </Link>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <ItemTypeBadge type={item.type} />
          <ItemStatusBadge status={item.status} />
        </div>
        <Link
          to={`/items/${item._id}`}
          className="mt-1.5 block truncate text-base font-semibold text-slate-900 hover:text-primary-700"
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

        <div className="mt-3">
          <ScoreBreakdown match={match} />
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            to={`/items/${item._id}`}
            className="inline-flex items-center rounded-xl bg-primary-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-700"
          >
            View details
          </Link>
          {sourceType === 'LOST' && isFoundMatch && (
            <Link
              to={`/items/${item._id}/claim`}
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold text-primary-700 ring-1 ring-primary-200 transition hover:bg-primary-50"
            >
              <ShieldCheck className="h-4 w-4" /> Claim this item
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

/**
 * Potential matches for one of my items (GET /api/matches/:itemId).
 * The backend response carries a disclaimer which is shown verbatim —
 * matches are suggestions and never proof of ownership.
 */
export default function MatchesPage() {
  const [searchParams] = useSearchParams();
  const preselected = searchParams.get('itemId') || '';

  const [selectedItemId, setSelectedItemId] = useState(preselected);
  const [minScore, setMinScore] = useState(30);

  const myReports = useApi(() => fetchMyReports({ limit: 50 }), { initialData: null });
  const myItems = useMemo(() => myReports.data?.items || [], [myReports.data]);

  // Default-select the first report, or honor ?itemId= from item/dashboard links.
  useEffect(() => {
    if (selectedItemId || myItems.length === 0) return;
    const match = preselected && myItems.find((i) => i._id === preselected);
    setSelectedItemId(match ? match._id : myItems[0]._id);
  }, [myItems, preselected, selectedItemId]);

  const matchesQuery = useApi(
    () => fetchMatchesForItem(selectedItemId, { minScore }),
    { immediate: Boolean(selectedItemId), initialData: null },
  );

  useEffect(() => {
    if (selectedItemId) matchesQuery.refetch().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedItemId, minScore]);

  const matches = matchesQuery.data?.matches || [];
  const disclaimer =
    matchesQuery.data?.disclaimer ||
    'Matching scores are automated suggestions only and do not constitute proof of ownership. Always verify with the other party.';

  return (
    <div>
      <DashboardHeading
        title="Potential matches"
        subtitle="Smart suggestions pairing your lost and found reports. Treat every score as a hint — verify ownership privately before any handover."
      />

      <div className="card mb-5 grid gap-4 p-4 sm:grid-cols-[1fr_180px] sm:p-5">
        <Field label="Show matches for" htmlFor="matches-item">
          <Select
            id="matches-item"
            value={selectedItemId}
            onChange={(e) => setSelectedItemId(e.target.value)}
            disabled={myReports.loading || myItems.length === 0}
          >
            {myItems.length === 0 && !myReports.loading && (
              <option value="">No reports yet</option>
            )}
            {myItems.map((item) => (
              <option key={item._id} value={item._id}>
                {item.type === 'LOST' ? 'Lost' : 'Found'}: {item.itemName} — {item.location}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Minimum score" htmlFor="matches-min-score">
          <Select
            id="matches-min-score"
            value={minScore}
            onChange={(e) => setMinScore(Number(e.target.value))}
          >
            <option value={30}>30+ (default)</option>
            <option value={45}>45+ (likely)</option>
            <option value={60}>60+ (strong)</option>
            <option value={0}>Any score</option>
          </Select>
        </Field>
      </div>

      <div className="mb-5 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <p>
          <strong>Important:</strong> {disclaimer} A high score never proves an item is yours —
          ownership is decided by the finder reviewing your private evidence.
        </p>
      </div>

      {myReports.loading ? (
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <div key={i} className="skeleton h-40 w-full rounded-2xl" aria-hidden="true" />
          ))}
        </div>
      ) : myReports.error ? (
        <ErrorState
          message={myReports.error.message || 'We couldn’t load your reports.'}
          onRetry={() => myReports.refetch().catch(() => undefined)}
        />
      ) : myItems.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No reports to match yet"
          message="Report a lost or found item first — matching runs automatically as reports come in."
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
      ) : matchesQuery.loading && !matchesQuery.data ? (
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <div key={i} className="skeleton h-40 w-full rounded-2xl" aria-hidden="true" />
          ))}
        </div>
      ) : matchesQuery.error ? (
        <ErrorState
          message={matchesQuery.error.message || 'We couldn’t load matches right now.'}
          onRetry={() => matchesQuery.refetch().catch(() => undefined)}
        />
      ) : matches.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No matches at this threshold yet"
          message="Try lowering the minimum score, or check back as more reports are posted. Matching improves as the community grows."
          action={
            minScore > 0 ? (
              <Button variant="secondary" onClick={() => setMinScore(0)}>
                Show all scores
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-slate-500" aria-live="polite">
            {matches.length} potential {matches.length === 1 ? 'match' : 'matches'} found
            {matchesQuery.loading && <span className="text-primary-600"> · updating…</span>}
          </p>
          {matches.map((match) => (
            <MatchCard
              key={match.matchId}
              match={match}
              sourceType={matchesQuery.data?.sourceItemType}
            />
          ))}
        </div>
      )}
    </div>
  );
}
