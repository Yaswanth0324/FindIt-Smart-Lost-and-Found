import { useState } from 'react';
import { resolveMediaUrl } from '../../services/api.js';
import { initials } from '../../utils/format.js';

/**
 * User avatar: profile image when available, initials fallback otherwise.
 * `user` may be an auth user object or a reporter summary
 * ({ _id, name, profileImage: { url } }).
 */
export default function Avatar({ user, size = 'md', className = '' }) {
  const [failed, setFailed] = useState(false);
  const imageUrl = user?.profileImage?.url;

  const sizeClasses = {
    xs: 'h-7 w-7 text-[10px]',
    sm: 'h-9 w-9 text-xs',
    md: 'h-11 w-11 text-sm',
    lg: 'h-16 w-16 text-xl',
    xl: 'h-24 w-24 text-3xl',
  }[size] || 'h-11 w-11 text-sm';

  if (imageUrl && !failed) {
    return (
      <img
        src={resolveMediaUrl(imageUrl)}
        alt={user?.name || 'User'}
        className={`shrink-0 rounded-full object-cover ring-1 ring-slate-200 ${sizeClasses} ${className}`}
        onError={() => setFailed(true)}
        loading="lazy"
      />
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-primary-600 font-semibold text-white ${sizeClasses} ${className}`}
      aria-hidden="true"
    >
      {initials(user?.name)}
    </div>
  );
}
