/**
 * Small formatting helpers shared across pages/components.
 */

/** Parse a date value; date-only strings ('YYYY-MM-DD') are treated as UTC. */
const parseDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const str = String(value);
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(str);
  const parsed = new Date(dateOnly ? `${str}T00:00:00Z` : str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

/** '2025-12-10' -> '10 Dec 2025' */
export const formatDate = (value) => {
  const date = parseDate(value);
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
};

/** '2025-12-10T14:30:00Z' -> '10 Dec 2025, 8:00 pm' (local time) */
export const formatDateTime = (value) => {
  const date = parseDate(value);
  if (!date) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
};

/** Relative label like 'just now', '5m ago', '3d ago', falling back to a date. */
export const timeAgo = (value) => {
  const date = parseDate(value);
  if (!date) return '';
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(value);
};

/** Date -> 'YYYY-MM-DD' in local time, for <input type="date"> values. */
export const toDateInputValue = (value) => {
  const date = parseDate(value);
  if (!date) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/** Today as a 'YYYY-MM-DD' value. */
export const todayInputValue = () => toDateInputValue(new Date());

/** Human-readable file size, e.g. '1.4 MB'. */
export const formatFileSize = (bytes) => {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = -1;
  do {
    size /= 1024;
    unitIndex += 1;
  } while (size >= 1024 && unitIndex < units.length - 1);
  return `${size.toFixed(size >= 10 ? 0 : 1)} ${units[unitIndex]}`;
};

/** Truncate long text with an ellipsis. */
export const truncate = (text, max = 140) => {
  const str = String(text || '');
  return str.length > max ? `${str.slice(0, max - 1).trimEnd()}…` : str;
};

/** Up to two initials for avatar placeholders, e.g. 'Yamini K' -> 'YK'. */
export const initials = (name) => {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  return parts.map((part) => part[0].toUpperCase()).join('') || '?';
};

/** Capitalize the first letter of a string. */
export const capitalize = (text) => {
  const str = String(text || '');
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : str;
};
