import api from './api.js';

/**
 * Handover endpoints (server/routes/handoverRoutes.js) — all protected.
 *
 * POST /api/handovers              { claimId, handoverLocation?, notes? }
 *                                  either party, APPROVED claims only.
 * GET  /api/handovers              my handovers (finder or owner).
 * GET  /api/handovers/:id          parties only.
 * PATCH /api/handovers/:id/confirm each party confirms once; when both
 *                                  confirm, the backend marks both
 *                                  items RECOVERED.
 */

export const initiateHandover = async ({ claimId, handoverLocation = '', notes = '' }) => {
  const { data } = await api.post('/api/handovers', { claimId, handoverLocation, notes });
  return data.handover;
};

export const fetchMyHandovers = async (params = {}) => {
  const { data } = await api.get('/api/handovers', { params });
  return data.handovers;
};

export const fetchHandoverById = async (id) => {
  const { data } = await api.get(`/api/handovers/${id}`);
  return data.handover;
};

export const confirmHandover = async (id) => {
  const { data } = await api.patch(`/api/handovers/${id}/confirm`, {});
  return data.handover;
};

export const markWillCollect = async (id) => {
  const { data } = await api.patch(`/api/handovers/${id}/will-collect`, {});
  return data.handover;
};

export default {
  initiateHandover,
  fetchMyHandovers,
  fetchHandoverById,
  confirmHandover,
  markWillCollect,
};
