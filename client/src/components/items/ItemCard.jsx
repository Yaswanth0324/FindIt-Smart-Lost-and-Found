import { Link } from 'react-router-dom';
import { CalendarDays, MapPin } from 'lucide-react';
import { formatDate, timeAgo } from '../../utils/format.js';
import { ItemStatusBadge, ItemTypeBadge } from '../common/Badge.jsx';

/**
 * Card for an item summary (public listing).
 * Displays badges and item details without rendering uploaded images
 * for privacy and security.
 */
export default function ItemCard({ item }) {
  if (!item) return null;

  return (
    <Link
      to={`/items/${item._id}`}
      className="card card-hover group flex h-full flex-col justify-between p-5 animate-fade-in"
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ItemTypeBadge type={item.type} />
          <ItemStatusBadge status={item.status} />
        </div>

        <h3 className="mt-3 truncate text-base font-semibold text-slate-900 group-hover:text-primary-700">
          {item.itemName}
        </h3>
        <p className="mt-0.5 text-sm capitalize text-slate-500">{item.category}</p>

        {item.description && (
          <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-slate-600">
            {item.description}
          </p>
        )}
      </div>

      <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-sm text-slate-600">
        <p className="flex items-center gap-1.5">
          <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
          <span className="truncate">{item.location}</span>
        </p>
        <p className="flex items-center gap-1.5">
          <CalendarDays className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            {item.type === 'LOST' ? 'Lost' : 'Found'} on {formatDate(item.date)}
            <span className="text-slate-400"> · {timeAgo(item.date)}</span>
          </span>
        </p>
      </div>
    </Link>
  );
}
