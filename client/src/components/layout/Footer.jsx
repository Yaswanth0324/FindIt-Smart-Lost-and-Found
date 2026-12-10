import { Link } from 'react-router-dom';
import { HeartHandshake, Mail } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link to="/" className="flex items-center gap-2.5">
              <img
                src="/findit-logo.png"
                alt="FindIt logo"
                className="h-9 w-9 rounded-xl object-contain"
              />
              <span className="text-lg font-bold tracking-tight text-slate-900">
                Find<span className="text-primary-600">It</span>
              </span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-500">
              A peer-to-peer lost and found platform for campuses and communities. Report a lost or
              found item, verify ownership privately, and arrange a safe handover — with smart
              matching to surface likely pairs.
            </p>
            <p className="mt-4 flex items-center gap-2 text-sm text-slate-500">
              <Mail className="h-4 w-4 text-slate-400" />
              support@findit.app
            </p>
          </div>

          <nav aria-label="Platform">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-900">Platform</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/lost" className="text-slate-500 transition hover:text-primary-700">
                  Browse lost items
                </Link>
              </li>
              <li>
                <Link to="/found" className="text-slate-500 transition hover:text-primary-700">
                  Browse found items
                </Link>
              </li>
              <li>
                <Link to="/report/lost" className="text-slate-500 transition hover:text-primary-700">
                  Report a lost item
                </Link>
              </li>
              <li>
                <Link to="/report/found" className="text-slate-500 transition hover:text-primary-700">
                  Report a found item
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="Company">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-900">Company</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/about" className="text-slate-500 transition hover:text-primary-700">
                  About FindIt
                </Link>
              </li>
              <li>
                <Link to="/contact" className="text-slate-500 transition hover:text-primary-700">
                  Contact &amp; support
                </Link>
              </li>
              <li>
                <Link to="/register" className="text-slate-500 transition hover:text-primary-700">
                  Create an account
                </Link>
              </li>
              <li>
                <Link to="/login" className="text-slate-500 transition hover:text-primary-700">
                  Log in
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-100 pt-6 text-xs text-slate-400 sm:flex-row">
          <p>© {new Date().getFullYear()} FindIt. All rights reserved.</p>
          <p className="flex items-center gap-1.5">
            <HeartHandshake className="h-3.5 w-3.5 text-primary-500" />
            Built to help lost things find their way home.
          </p>
        </div>
      </div>
    </footer>
  );
}
