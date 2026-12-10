/**
 * Form controls: Field (label + hint + error wrapper), Input, Textarea, Select.
 * Error text renders in rose under the control; hints render in slate-500.
 */

const controlClasses = (error) =>
  `w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-800 placeholder:text-slate-400
   shadow-sm transition focus:outline-none focus:ring-2
   ${
     error
       ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-100'
       : 'border-slate-300 focus:border-primary-500 focus:ring-primary-100'
   }`;

export function Field({ label, htmlFor, hint, error, required = false, children, className = '' }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-slate-700">
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1.5 text-xs font-medium text-rose-600" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

export function Input({ error, className = '', ...props }) {
  return <input className={`${controlClasses(error)} ${className}`} {...props} />;
}

export function Textarea({ error, className = '', rows = 4, ...props }) {
  return <textarea rows={rows} className={`${controlClasses(error)} ${className}`} {...props} />;
}

export function Select({ error, className = '', children, ...props }) {
  return (
    <select className={`${controlClasses(error)} ${className}`} {...props}>
      {children}
    </select>
  );
}

export default Field;
