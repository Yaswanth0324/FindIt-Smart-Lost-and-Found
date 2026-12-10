import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  ClipboardList,
  Handshake,
  PackageSearch,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useApi } from '../../hooks/useApi.js';
import { useAuth } from '../../hooks/useAuth.js';
import { fetchItems } from '../../services/itemService.js';
import ItemCard from '../../components/items/ItemCard.jsx';
import Button from '../../components/common/Button.jsx';
import { ItemGridSkeleton } from '../../components/common/States.jsx';

const HOW_IT_WORKS = [
  {
    icon: ClipboardList,
    title: 'Report it',
    text: 'Lost something? Found something? Post a report with a photo, category, location and date in under a minute.',
  },
  {
    icon: Sparkles,
    title: 'Get smart matches',
    text: 'FindIt compares reports automatically and suggests likely lost/found pairs — suggestions only, never proof of ownership.',
  },
  {
    icon: ShieldCheck,
    title: 'Prove & claim privately',
    text: 'Claimants share ownership evidence that only the other party can see. Contact details are shared only with explicit consent.',
  },
  {
    icon: Handshake,
    title: 'Hand over safely',
    text: 'Both parties confirm the handover in the app. Only then is the item marked recovered.',
  },
];

function Stat({ value, label, href }) {
  const content = (
    <>
      <span className="block text-3xl font-bold tracking-tight text-slate-900">
        {value === null ? '…' : value.toLocaleString()}
      </span>
      <span className="mt-1 block text-sm text-slate-500">{label}</span>
    </>
  );
  return href ? (
    <Link to={href} className="rounded-2xl px-2 py-3 transition hover:bg-slate-50">
      {content}
    </Link>
  ) : (
    <div className="px-2 py-3">{content}</div>
  );
}

export default function HomePage() {
  const { user } = useAuth();

  const { data: lostStats, loading: lostLoading } = useApi(
    () => fetchItems({ type: 'LOST', limit: 1 }),
    { initialData: null },
  );
  const { data: foundStats, loading: foundLoading } = useApi(
    () => fetchItems({ type: 'FOUND', limit: 1 }),
    { initialData: null },
  );
  const { data: recent, loading: recentLoading } = useApi(
    () => fetchItems({ limit: 6, sortBy: 'createdAt', sortOrder: 'desc' }),
    { initialData: null },
  );

  const lostCount = lostLoading ? null : lostStats?.pagination?.total ?? 0;
  const foundCount = foundLoading ? null : foundStats?.pagination?.total ?? 0;
  const recentItems = recent?.items || [];

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-primary-50 via-white to-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary-100/70 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 top-40 h-72 w-72 rounded-full bg-amber-100/60 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 pb-14 pt-16 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center animate-slide-up">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary-700 ring-1 ring-primary-200">
              <Sparkles className="h-3.5 w-3.5" />
              Smart peer-to-peer lost &amp; found
            </span>
            <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
              Lost it? <span className="text-primary-600">Found it?</span>
              <br className="hidden sm:block" /> Let’s bring it home.
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              FindIt connects people who lost items with people who found them. Report in seconds,
              get smart match suggestions, verify ownership privately, and hand over safely — with
              both parties confirming.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link to={user ? '/report/lost' : '/register'}>
                <Button size="lg" className="gap-2">
                  <PackageSearch className="h-5 w-5" />
                  I lost something
                </Button>
              </Link>
              <Link to={user ? '/report/found' : '/register'}>
                <Button size="lg" variant="accent" className="gap-2">
                  <Search className="h-5 w-5" />
                  I found something
                </Button>
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-3 divide-x divide-slate-200 rounded-2xl border border-slate-200 bg-white shadow-card">
              <Stat value={lostCount} label="Lost reports" href="/lost" />
              <Stat value={foundCount} label="Found reports" href="/found" />
              <Stat value={lostCount !== null && foundCount !== null ? lostCount + foundCount : null} label="Active reports" />
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">How FindIt works</h2>
          <p className="mt-2 text-slate-500">
            A simple, safe flow from report to reunion — designed so private details stay private.
          </p>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS.map((step, index) => (
            <div key={step.title} className="card card-hover p-6 animate-fade-in" style={{ animationDelay: `${index * 70}ms` }}>
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-600">
                <step.icon className="h-6 w-6" />
              </div>
              <h3 className="font-semibold text-slate-900">
                <span className="mr-1.5 text-primary-500">{index + 1}.</span>
                {step.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Recent items */}
      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">Recently reported</h2>
              <p className="mt-1 text-slate-500">The latest lost and found reports from the community.</p>
            </div>
            <div className="flex gap-2">
              <Link to="/lost" className="inline-flex items-center gap-1 text-sm font-semibold text-primary-700 hover:text-primary-800">
                Browse lost <ArrowRight className="h-4 w-4" />
              </Link>
              <span className="text-slate-300">|</span>
              <Link to="/found" className="inline-flex items-center gap-1 text-sm font-semibold text-primary-700 hover:text-primary-800">
                Browse found <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="mt-8">
            {recentLoading ? (
              <ItemGridSkeleton count={6} />
            ) : recentItems.length > 0 ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {recentItems.map((item) => (
                  <ItemCard key={item._id} item={item} />
                ))}
              </div>
            ) : (
              <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
                <PackageSearch className="h-10 w-10 text-slate-300" />
                <p className="font-medium text-slate-700">No reports yet</p>
                <p className="max-w-md text-sm text-slate-500">
                  Be the first to report a lost or found item — it takes less than a minute.
                </p>
                <Link to={user ? '/report/lost' : '/register'}>
                  <Button>Report an item</Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Safety + CTA */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid items-center gap-8 lg:grid-cols-2">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900">
              <ShieldCheck className="h-7 w-7 text-primary-600" />
              Private by design
            </h2>
            <p className="mt-3 leading-relaxed text-slate-600">
              Public listings never show private photos or identifying details. Claim evidence is
              visible only to the two people involved, contact information is shared only after a
              claim is approved <em>and</em> the finder explicitly consents, and an item is marked
              recovered only when both parties confirm the handover.
            </p>
            <ul className="mt-5 space-y-2.5 text-sm text-slate-600">
              {[
                'Public photos only — private identifying photos stay protected',
                'Matches are suggestions, never proof of ownership',
                'Meet in a well-lit public place for handovers',
              ].map((point) => (
                <li key={point} className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary-500" />
                  {point}
                </li>
              ))}
            </ul>
          </div>

          <div className="card relative overflow-hidden bg-primary-700 p-8 text-white shadow-lifted">
            <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary-600/60 blur-2xl" />
            <div className="relative">
              <BellRing className="h-10 w-10 text-accent-400" />
              <h3 className="mt-4 text-2xl font-bold">Never miss a match</h3>
              <p className="mt-2 text-sm leading-relaxed text-primary-100">
                Create an account to get notified the moment a claim arrives, a match looks
                promising, or your handover needs confirming.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                {user ? (
                  <Link to="/dashboard">
                    <Button variant="accent" size="lg">
                      Go to my dashboard
                    </Button>
                  </Link>
                ) : (
                  <>
                    <Link to="/register">
                      <Button variant="accent" size="lg">
                        Create free account
                      </Button>
                    </Link>
                    <Link to="/login">
                      <Button size="lg" className="!bg-white/10 !text-white ring-1 ring-white/40 hover:!bg-white/20">
                        Log in
                      </Button>
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
