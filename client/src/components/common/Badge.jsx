import { ITEM_STATUS_META, ITEM_TYPE_META } from '../../constants/index.js';

/** Small pill label for statuses/types. */
export default function Badge({ label, classes = '', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${classes} ${className}`}
    >
      {label}
    </span>
  );
}

export function ItemTypeBadge({ type }) {
  const meta = ITEM_TYPE_META[type];
  if (!meta) return null;
  return <Badge label={meta.label} classes={meta.classes} />;
}

export function ItemStatusBadge({ status }) {
  const meta = ITEM_STATUS_META[status];
  if (!meta) return null;
  return <Badge label={meta.label} classes={meta.classes} />;
}
