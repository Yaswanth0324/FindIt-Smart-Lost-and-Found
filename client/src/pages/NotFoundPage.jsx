import { Link } from 'react-router-dom';
import { Compass, Home, Search } from 'lucide-react';
import PageShell from '../components/layout/PageShell.jsx';
import Button from '../components/common/Button.jsx';

export default function NotFoundPage() {
  return (
    <PageShell>
      <div className="card mx-auto flex max-w-xl flex-col items-center justify-center px-6 py-16 text-center">
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-50 text-primary-600">
          <Compass className="h-7 w-7" />
        </span>
        <p className="text-xs font-bold uppercase tracking-widest text-primary-600">404</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Page not found</h1>
        <p className="mt-2 max-w-md text-sm text-slate-500">
          The page you are looking for doesn’t exist or may have moved. Try returning home or
          browsing active reports.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/">
            <Button className="gap-2">
              <Home className="h-4 w-4" /> Back to home
            </Button>
          </Link>
          <Link to="/lost">
            <Button variant="secondary" className="gap-2">
              <Search className="h-4 w-4" /> Browse items
            </Button>
          </Link>
        </div>
      </div>
    </PageShell>
  );
}
