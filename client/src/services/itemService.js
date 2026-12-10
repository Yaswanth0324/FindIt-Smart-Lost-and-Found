import api from './api.js';

/**
 * Item endpoints (server/routes/itemRoutes.js).
 *
 * Creates are multipart/form-data:
 *   fields.itemName, fields.category, fields.description,
 *   fields.location, fields.date (ISO-8601 string)
 *   fields.identifyingCharacteristics / ownershipInfo /
 *   supportingEvidence / exactLocationNote  (optional private details)
 *   files.publicImages[]  (≤3), files.privateImages[] (≤4)
 *
 * List responses: { items, pagination: { total, page, limit, totalPages } }.
 * Public serialization strips private data unless the caller is the owner.
 */

/** Build the multipart payload shared by create/update. */
const buildItemFormData = (fields = {}, files = {}) => {
  const formData = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      formData.append(key, value);
    }
  });
  (files.publicImages || []).forEach((file) => formData.append('publicImages', file));
  (files.privateImages || []).forEach((file) => formData.append('privateImages', file));
  return formData;
};

const multipart = {
  headers: { 'Content-Type': 'multipart/form-data' },
};

/** POST /api/items/lost */
export const createLostItem = async (fields, files) => {
  const { data } = await api.post('/api/items/lost', buildItemFormData(fields, files), multipart);
  return data.item;
};

/** POST /api/items/found */
export const createFoundItem = async (fields, files) => {
  const { data } = await api.post('/api/items/found', buildItemFormData(fields, files), multipart);
  return data.item;
};

/** GET /api/items — public, filterable listing. */
export const fetchItems = async (params = {}) => {
  const { data } = await api.get('/api/items', { params });
  return data; // { items, pagination }
};

/** GET /api/items/search — same payload as fetchItems. */
export const searchItems = async (params = {}) => {
  const { data } = await api.get('/api/items/search', { params });
  return data;
};

/** GET /api/items/my-reports — owner serialization (includes private fields). */
export const fetchMyReports = async (params = {}) => {
  const { data } = await api.get('/api/items/my-reports', { params });
  return data; // { items, pagination }
};

/**
 * GET /api/items/:id — owner serialization when the caller owns the item,
 * public serialization otherwise (optionalAuth on the backend).
 */
export const fetchItemById = async (id) => {
  const { data } = await api.get(`/api/items/${id}`);
  return data.item;
};

/** PUT /api/items/:id — owner only. Accepts partial fields + new images. */
export const updateItem = async (id, fields, files) => {
  const { data } = await api.put(
    `/api/items/${id}`,
    buildItemFormData(fields, files),
    multipart,
  );
  return data.item;
};

/** DELETE /api/items/:id — owner only; blocked by backend once CLAIMED/RECOVERED. */
export const deleteItem = async (id) => {
  const { data } = await api.delete(`/api/items/${id}`);
  return data;
};

export default {
  createLostItem,
  createFoundItem,
  fetchItems,
  searchItems,
  fetchMyReports,
  fetchItemById,
  updateItem,
  deleteItem,
};
