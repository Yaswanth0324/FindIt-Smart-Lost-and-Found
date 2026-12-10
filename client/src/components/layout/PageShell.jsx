/**
 * Standard page container: centered max-width column with page title
 * and optional subtitle/actions.
 */
export default function PageShell({ title, subtitle, actions, children, className = '' }) {
  return (
    <main className={`mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 ${className}`}>
      {(title || actions) && (
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            {title && <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>}
            {subtitle && <p className="mt-1 max-w-2xl text-sm text-slate-500 sm:text-base">{subtitle}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </main>
  );
}

/** Narrow centered container for auth and simple forms. */
export function NarrowShell({ children, className = '' }) {
  return (
    <main className={`mx-auto w-full max-w-xl px-4 py-10 sm:px-6 ${className}`}>
      {children}
    </main>
  );
}
