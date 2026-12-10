import { Link } from 'react-router-dom';
import PageShell from '../components/layout/PageShell.jsx';
import Button from '../components/common/Button.jsx';

/**
 * Temporary stand-in used while pages are built task-by-task.
 * Each real page replaces this as its task lands.
 */
export default function PlaceholderPage({ title, description }) {
  return (
    <PageShell title={title} subtitle={description}>
      <div className="card flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
        <p className="text-slate-500">This page is being built as part of Phase 3.</p>
        <Link to="/">
          <Button variant="secondary">Back to home</Button>
        </Link>
      </div>
    </PageShell>
  );
}
