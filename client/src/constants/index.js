/**
 * Shared frontend constants.
 * Status taxonomies mirror the backend enums exactly
 * (server/models/Item.js, Claim.js, Handover.js, Notification.js).
 */

export const TOKEN_STORAGE_KEY = 'findit_token';

/* ------------------------------------------------------------------ */
/* Items                                                               */
/* ------------------------------------------------------------------ */

export const ITEM_TYPES = {
  LOST: 'LOST',
  FOUND: 'FOUND',
};

export const ITEM_TYPE_META = {
  LOST: { label: 'Lost', classes: 'bg-rose-50 text-rose-700 ring-rose-600/20' },
  FOUND: { label: 'Found', classes: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' },
};

export const ITEM_STATUS_META = {
  ACTIVE: { label: 'Active', classes: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' },
  CLAIM_PENDING: {
    label: 'Claim pending',
    classes: 'bg-amber-50 text-amber-700 ring-amber-600/25',
  },
  CLAIMED: { label: 'Claimed', classes: 'bg-sky-50 text-sky-700 ring-sky-600/20' },
  RECOVERED: {
    label: 'Recovered',
    classes: 'bg-primary-50 text-primary-700 ring-primary-600/20',
  },
  CLOSED: { label: 'Closed', classes: 'bg-slate-100 text-slate-600 ring-slate-500/20' },
};

/**
 * Curated suggestions for the category select. The backend accepts any
 * free-text category (2–60 chars), so forms also allow a custom value.
 */
export const ITEM_CATEGORIES = [
  'Electronics',
  'Phones & Tablets',
  'Wallet & Bags',
  'Keys & Access Cards',
  'Documents & ID',
  'Cards & Money',
  'Clothing & Accessories',
  'Jewellery & Valuables',
  'Books & Stationery',
  'Sports Equipment',
  'Toys & Games',
  'Medical & Personal',
  'Other',
];

export const ITEM_SORT_OPTIONS = [
  { value: 'createdAt:desc', label: 'Newest first' },
  { value: 'createdAt:asc', label: 'Oldest first' },
  { value: 'date:desc', label: 'Most recent date' },
  { value: 'date:asc', label: 'Oldest date' },
];

/* ------------------------------------------------------------------ */
/* Claims                                                              */
/* ------------------------------------------------------------------ */

export const CLAIM_STATUS_META = {
  PENDING: { label: 'Pending review', classes: 'bg-amber-50 text-amber-700 ring-amber-600/25' },
  UNDER_REVIEW: { label: 'Under review', classes: 'bg-sky-50 text-sky-700 ring-sky-600/20' },
  APPROVED: { label: 'Approved', classes: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' },
  REJECTED: { label: 'Rejected', classes: 'bg-rose-50 text-rose-700 ring-rose-600/20' },
  CANCELLED: { label: 'Cancelled', classes: 'bg-slate-100 text-slate-600 ring-slate-500/20' },
};

/* ------------------------------------------------------------------ */
/* Handovers                                                           */
/* ------------------------------------------------------------------ */

export const HANDOVER_STATUS_META = {
  INITIATED: { label: 'Initiated', classes: 'bg-amber-50 text-amber-700 ring-amber-600/25' },
  PARTIALLY_CONFIRMED: {
    label: 'Awaiting other party',
    classes: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  },
  COMPLETED: { label: 'Completed', classes: 'bg-primary-50 text-primary-700 ring-primary-600/20' },
};

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

export const NOTIFICATION_TYPE_META = {
  POTENTIAL_MATCH: { label: 'Potential match' },
  CLAIM_RECEIVED: { label: 'Claim received' },
  CLAIM_APPROVED: { label: 'Claim approved' },
  CLAIM_REJECTED: { label: 'Claim rejected' },
  CONTACT_SHARED: { label: 'Contact shared' },
  HANDOVER_CONFIRMED: { label: 'Handover update' },
};

/* ------------------------------------------------------------------ */
/* Uploads (mirror server/middleware/uploadMiddleware.js)              */
/* ------------------------------------------------------------------ */

export const FILE_LIMITS = {
  MAX_SIZE_BYTES: 2 * 1024 * 1024,
  IMAGE_MIME_TYPES: ['image/jpeg', 'image/png', 'image/webp'],
  DOCUMENT_MIME_TYPES: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
};
