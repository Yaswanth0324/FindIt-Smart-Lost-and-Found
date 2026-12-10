/**
 * Client-side validation mirroring the backend validators
 * (server/validators/*) so users get instant feedback with the same rules
 * the API enforces. The server remains the authority — its errors are
 * surfaced the same way via `fieldErrors` on API failures.
 */
import { FILE_LIMITS } from '../constants/index.js';

const isBlank = (value) => value === undefined || value === null || String(value).trim() === '';

export const validateName = (name) => {
  if (isBlank(name)) return 'Name is required';
  const len = String(name).trim().length;
  if (len < 2 || len > 80) return 'Name must be between 2 and 80 characters';
  return '';
};

export const validateEmail = (email) => {
  if (isBlank(email)) return 'Email is required';
  if (!/^\S+@\S+\.\S+$/.test(String(email).trim())) return 'Please provide a valid email address';
  return '';
};

export const validatePassword = (password, { field = 'Password' } = {}) => {
  if (isBlank(password)) return `${field} is required`;
  if (String(password).length < 6) return `${field} must be at least 6 characters`;
  if (String(password).length > 128) return `${field} cannot exceed 128 characters`;
  return '';
};

export const validatePhone = (phone) => {
  if (isBlank(phone)) return '';
  if (String(phone).trim().length > 20) return 'Phone number cannot exceed 20 characters';
  return '';
};

const lengthError = (value, { label, min, max, required = true }) => {
  const text = String(value ?? '').trim();
  if (!text) return required ? `${label} is required` : '';
  if (min && text.length < min) return `${label} must be at least ${min} characters`;
  if (max && text.length > max) return `${label} cannot exceed ${max} characters`;
  return '';
};

/** Validate lost/found report fields. Returns { fieldName: message }. */
export const validateItemForm = (values) => {
  const errors = {};
  const checks = {
    itemName: { label: 'Item name', min: 2, max: 120 },
    category: { label: 'Category', min: 2, max: 60 },
    description: { label: 'Description', min: 5, max: 2000 },
    location: { label: 'Location', min: 2, max: 200 },
  };
  Object.entries(checks).forEach(([field, rule]) => {
    const message = lengthError(values[field], rule);
    if (message) errors[field] = message;
  });

  if (isBlank(values.date)) {
    errors.date = 'Date is required';
  } else if (Number.isNaN(new Date(values.date).getTime())) {
    errors.date = 'Please pick a valid date';
  }

  const privateLimits = {
    identifyingCharacteristics: 1500,
    ownershipInfo: 1500,
    supportingEvidence: 1500,
    exactLocationNote: 500,
  };
  Object.entries(privateLimits).forEach(([field, max]) => {
    const message = lengthError(values[field], {
      label: 'Private detail',
      max,
      required: false,
    });
    if (message) errors[field] = `This field cannot exceed ${max} characters`;
  });

  return errors;
};

/** Validate claim submission fields. Returns { fieldName: message }. */
export const validateClaimForm = (values) => {
  const errors = {};
  const ownership = lengthError(values.ownershipDescription, {
    label: 'Ownership description',
    min: 10,
    max: 2000,
  });
  if (ownership) errors.ownershipDescription = ownership;
  const distinctive = lengthError(values.distinctiveInfo, {
    label: 'Private identifying details',
    max: 1500,
    required: false,
  });
  if (distinctive) errors.distinctiveInfo = 'Private identifying details cannot exceed 1500 characters';
  if (!isBlank(values.lostLocation) && String(values.lostLocation).trim().length > 200) {
    errors.lostLocation = 'Lost location cannot exceed 200 characters';
  }
  return errors;
};

/** Validate a finder review payload. Returns { fieldName: message }. */
export const validateReviewForm = (values) => {
  const errors = {};
  const phone = validatePhone(values.contactPhone);
  if (phone) errors.contactPhone = phone;
  if (!isBlank(values.reviewRemarks) && String(values.reviewRemarks).length > 1000) {
    errors.reviewRemarks = 'Review remarks cannot exceed 1000 characters';
  }
  if (!isBlank(values.preferredHandoverLocation) && String(values.preferredHandoverLocation).trim().length > 200) {
    errors.preferredHandoverLocation = 'Handover location cannot exceed 200 characters';
  }
  return errors;
};

/**
 * Validate a FileList/array against backend upload rules.
 * Returns an error string, or '' when valid.
 */
export const validateFiles = (
  files,
  { maxCount = 4, allowDocument = false, label = 'file' } = {},
) => {
  const list = Array.from(files || []);
  if (list.length > maxCount) return `You can upload at most ${maxCount} ${label}s`;

  const allowed = allowDocument ? FILE_LIMITS.DOCUMENT_MIME_TYPES : FILE_LIMITS.IMAGE_MIME_TYPES;
  for (const file of list) {
    if (!allowed.includes(file.type)) {
      return allowDocument
        ? 'Only JPEG, PNG, WebP images or PDF documents are allowed'
        : 'Only JPEG, PNG and WebP images are allowed';
    }
    if (file.size === 0) return `'${file.name}' appears to be empty`;
    if (file.size > FILE_LIMITS.MAX_SIZE_BYTES) {
      return `'${file.name}' exceeds the 2MB size limit`;
    }
  }
  return '';
};

export const hasErrors = (errors) => Object.values(errors || {}).some(Boolean);
