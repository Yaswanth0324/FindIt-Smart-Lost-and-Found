import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Handshake,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import PageShell from '../../components/layout/PageShell.jsx';
import Button from '../../components/common/Button.jsx';
import { useAuth } from '../../hooks/useAuth.js';

const PILLARS = [
  {
    icon: Users,
    title: 'Direct peer-to-peer verification',
    text: 'No mandatory middleman or administrator blocks normal recovery. The person holding the found item reviews the claimant’s private ownership details directly.',
  },
  {
    icon: Lock,
    title: 'Privacy by design',
    text: 'Found-item photos stay hidden from public listings so strangers cannot copy details to fake a claim. Private notes and receipts are visible only to the two parties.',
  },
  {
    icon: Sparkles,
    title: 'Smart similarity matching',
    text: 'Weighted scoring across item name, category, location, date proximity, and description surfaces likely pairs as suggestions—never proof of ownership.',
  },
  {
    icon: Handshake,
    title: 'Safe public handovers',
    text: 'Phone numbers stay private until approval and explicit finder consent, and items are marked recovered only after both parties confirm handover and receipt.',
  },
];

export default function AboutPage() {
  const { user } = useAuth();

  return (
    <PageShell
      title="About FindIt"
      subtitle="A peer-to-peer lost and found platform built for campuses, offices, libraries, and everyday communities."
    >
      <div className="space-y-8">
        <section className="card p-6 sm:p-8">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700 ring-1 ring-primary-200">
              <ShieldCheck className="h-3.5 w-3.5" /> Built for trust &amp; privacy
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Reconnecting lost belongings without exposing private details
            </h2>
            <p className="leading-relaxed text-slate-600">
              Traditional notice boards either give away too much information—allowing anyone to claim
              an item—or lock reports behind slow manual desks. FindIt lets community members post
              reports in seconds while keeping identifying details, receipts, and found-item photos
              protected until ownership is verified.
            </p>
          </div>
        </section>

        <section className="grid gap-5 sm:grid-cols-2">
          {PILLARS.map((item) => (
            <div key={item.title} className="card p-6">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-50 text-primary-600">
                <item.icon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.text}</p>
            </div>
          ))}
        </section>

        <section className="card p-6 sm:p-8">
          <h2 className="text-lg font-semibold text-slate-900">Two simple recovery flows</h2>
          <div className="mt-4 grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl bg-slate-50 p-5 ring-1 ring-slate-200">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary-700">
                Flow 1 · Found first
              </p>
              <h3 className="mt-1 font-semibold text-slate-900">Someone reports a found item</h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
                  Public listings show item name, category, location, and date (photos hidden).
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
                  The owner clicks “This is my item” and submits private identifying proof.
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
                  The finder approves, shares a safe handover spot, and both confirm completion.
                </li>
              </ul>
            </div>

            <div className="rounded-2xl bg-slate-50 p-5 ring-1 ring-slate-200">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                Flow 2 · Lost first
              </p>
              <h3 className="mt-1 font-semibold text-slate-900">Someone reports a lost item</h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-600">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  Public listings help community members spot lost items while private proof stays locked.
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  Anyone who discovers it clicks “I found this” and shares handover details.
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  The owner marks “I will meet and collect” and both parties confirm handover.
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/lost">
              <Button variant="secondary" className="gap-2">
                <Search className="h-4 w-4" /> Browse lost items
              </Button>
            </Link>
            <Link to="/found">
              <Button variant="secondary" className="gap-2">
                <Search className="h-4 w-4" /> Browse found items
              </Button>
            </Link>
            <Link to={user ? '/dashboard' : '/register'}>
              <Button>{user ? 'Go to dashboard' : 'Get started'}</Button>
            </Link>
          </div>
        </section>
      </div>
    </PageShell>
  );
}
