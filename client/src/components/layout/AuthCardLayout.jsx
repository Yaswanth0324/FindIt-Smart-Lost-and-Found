import { Link } from 'react-router-dom';
import { MailWarning, ShieldCheck } from 'lucide-react';
import { NarrowShell } from './PageShell.jsx';

/**
 * Centered card shell for auth pages: brand mark, title/subtitle,
 * the form, and a footer slot (usually a switch-to-other-page link).
 */
export default function AuthCardLayout({ title, subtitle, children, footer }) {
  return (
    <NarrowShell>
      <div className="animate-slide-up">
        <div className="mb-6 text-center">
          <Link to="/" className="inline-flex items-center gap-2.5" aria-label="FindIt home">
            <img
              src="/findit-logo.png"
              alt="FindIt logo"
              className="h-10 w-10 rounded-2xl object-contain"
            />
            <span className="text-xl font-bold tracking-tight text-slate-900">
              Find<span className="text-primary-600">It</span>
            </span>
          </Link>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}
        </div>

        <div className="card p-6 shadow-lifted sm:p-8">{children}</div>

        {footer && <div className="mt-5 text-center text-sm text-slate-500">{footer}</div>}

        <p className="mx-auto mt-6 flex max-w-sm items-start justify-center gap-1.5 text-center text-xs leading-relaxed text-slate-400">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary-500" />
          Your session is protected with an httpOnly cookie. Contact details are only ever shared
          with your explicit consent.
        </p>

        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-slate-400">
          <MailWarning className="h-3.5 w-3.5" />
          Trouble signing in? Contact <span className="font-medium text-slate-500">support@findit.app</span>
        </p>
      </div>
    </NarrowShell>
  );
}
