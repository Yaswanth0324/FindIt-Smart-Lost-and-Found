import { Link } from 'react-router-dom';
import { HelpCircle, Mail, MapPin, ShieldAlert, ShieldCheck } from 'lucide-react';
import PageShell from '../../components/layout/PageShell.jsx';
import Button from '../../components/common/Button.jsx';

const SAFETY_TIPS = [
  'Always arrange handovers in well-lit, staffed public areas such as a campus security desk, library lobby, or building reception.',
  'Never share your residential address, financial details, or pay anyone to release a lost item.',
  'Only share your phone number through the claim consent workflow once you are confident in ownership.',
  'Confirm “Handover successful” or “Item received successfully” only after the item has physically changed hands.',
];

export default function ContactPage() {
  return (
    <PageShell
      title="Contact & support"
      subtitle="Need help with a report, verification question, or handover safety concern? Here is how to reach us."
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-6 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <Mail className="h-5 w-5 text-primary-600" />
            Reach the FindIt team
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            FindIt uses peer-to-peer verification so finders and owners can coordinate directly
            without waiting on administrator approvals. If you encounter suspicious activity, spam
            listings, or technical issues, contact support directly.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Support email
              </p>
              <a
                href="mailto:support@findit.app"
                className="mt-1 inline-block text-sm font-semibold text-primary-700 hover:underline"
              >
                support@findit.app
              </a>
              <p className="mt-1 text-xs text-slate-500">
                Include the item title or report link when reporting an issue.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Recommended meetup points
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                <MapPin className="h-4 w-4 text-primary-600" /> Security desks &amp; lobbies
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Prefer staffed reception areas during daytime campus or office hours.
              </p>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <HelpCircle className="h-4 w-4 text-primary-600" />
              Common quick actions
            </h3>
            <div className="mt-3 flex flex-wrap gap-2.5">
              <Link to="/lost">
                <Button variant="secondary" size="sm">
                  Search lost reports
                </Button>
              </Link>
              <Link to="/found">
                <Button variant="secondary" size="sm">
                  Search found reports
                </Button>
              </Link>
              <Link to="/about">
                <Button variant="ghost" size="sm">
                  How verification works
                </Button>
              </Link>
            </div>
          </div>
        </section>

        <aside className="card border-amber-200 bg-amber-50/50 p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <ShieldCheck className="h-5 w-5 text-amber-600" />
            Handover safety checklist
          </h2>
          <ul className="mt-3 space-y-3 text-sm leading-relaxed text-slate-700">
            {SAFETY_TIPS.map((tip) => (
              <li key={tip} className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </PageShell>
  );
}
