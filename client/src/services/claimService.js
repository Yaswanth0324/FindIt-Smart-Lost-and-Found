import api from './api.js';

/**
 * Claim endpoints (server/routes/claimRoutes.js) — all protected.
 *
 * create: multipart/form-data with
 *   lostItemId, foundItemId, ownershipDescription (≥10 chars),
 *   distinctiveInfo (optional),
 *   additionalImages[] (≤4 images), supportingDocuments[] (≤2 images/PDF).
 *
 * serializeClaim gates finder contact: `contactSharing.sharedPhone` and
 * `preferredHandoverLocation` are only non-empty for APPROVED claims
 * where the finder consented.
 */

/** POST /api/claims */
export const createClaim = async (fields, files = {}) => {
  const formData = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') formData.append(key, value);
  });
  (files.additionalImages || []).forEach((file) => formData.append('additionalImages', file));
  (files.supportingDocuments || []).forEach((file) =>
    formData.append('supportingDocuments', file),
  );

  const { data } = await api.post('/api/claims', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.claim;
};

/** POST /api/claims/found-response — finder responds to a LOST item ("I found this"). */
export const submitFoundResponse = async (
  {
    lostItemId,
    foundLocation,
    foundDate,
    finderNote = '',
    contactPhone = '',
    preferredHandoverLocation = '',
  },
  files = {},
) => {
  const publicImages = files.publicImages || [];
  if (publicImages.length > 0) {
    const formData = new FormData();
    formData.append('lostItemId', lostItemId);
    formData.append('foundLocation', foundLocation);
    if (foundDate) formData.append('foundDate', foundDate);
    if (finderNote) formData.append('finderNote', finderNote);
    if (contactPhone) formData.append('contactPhone', contactPhone);
    if (preferredHandoverLocation) {
      formData.append('preferredHandoverLocation', preferredHandoverLocation);
    }
    publicImages.forEach((file) => formData.append('publicImages', file));
    const { data } = await api.post('/api/claims/found-response', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data.claim;
  }

  const { data } = await api.post('/api/claims/found-response', {
    lostItemId,
    foundLocation,
    foundDate,
    finderNote,
    contactPhone,
    preferredHandoverLocation,
  });
  return data.claim;
};

/** GET /api/claims/my — claims I submitted. Optional ?status= filter. */
export const fetchMyClaims = async (params = {}) => {
  const { data } = await api.get('/api/claims/my', { params });
  return data.claims;
};

/** GET /api/claims/received — claims on items I found. Optional ?status=. */
export const fetchReceivedClaims = async (params = {}) => {
  const { data } = await api.get('/api/claims/received', { params });
  return data.claims;
};

/** GET /api/claims/:id — claimant or finder only. */
export const fetchClaimById = async (id) => {
  const { data } = await api.get(`/api/claims/${id}`);
  return data.claim;
};

/**
 * PATCH /api/claims/:id/review — finder only.
 * verificationStatus: 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED'.
 * On APPROVED, optionally: shareContact (bool), contactPhone,
 * preferredHandoverLocation. reviewRemarks optional (≤1000 chars).
 */
export const reviewClaim = async (id, payload) => {
  const { data } = await api.patch(`/api/claims/${id}/review`, payload);
  return data.claim;
};

/**
 * PATCH /api/claims/:id/share-contact — finder only, APPROVED claims.
 * payload: { finderConsented: bool, contactPhone?, preferredHandoverLocation? }
 */
export const shareClaimContact = async (id, payload) => {
  const { data } = await api.patch(`/api/claims/${id}/share-contact`, payload);
  return data.claim;
};

/** PATCH /api/claims/:id/cancel — claimant only, PENDING/UNDER_REVIEW. */
export const cancelClaim = async (id) => {
  const { data } = await api.patch(`/api/claims/${id}/cancel`, {});
  return data.claim;
};

export default {
  createClaim,
  submitFoundResponse,
  fetchMyClaims,
  fetchReceivedClaims,
  fetchClaimById,
  reviewClaim,
  shareClaimContact,
  cancelClaim,
};
