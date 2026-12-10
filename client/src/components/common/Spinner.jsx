const SIZES = {
  sm: 'h-4 w-4 border-2',
  md: 'h-6 w-6 border-2',
  lg: 'h-10 w-10 border-[3px]',
};

export default function Spinner({ size = 'md', label, className = '' }) {
  return (
    <div className={`inline-flex items-center gap-2 ${className}`} role="status" aria-label={label || 'Loading'}>
      <span
        className={`${SIZES[size] || SIZES.md} animate-spin rounded-full border-primary-200 border-t-primary-600`}
      />
      {label && <span className="text-sm text-slate-500">{label}</span>}
    </div>
  );
}
