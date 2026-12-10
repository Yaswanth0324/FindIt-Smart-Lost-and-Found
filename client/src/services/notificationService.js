import api from './api.js';

/**
 * Notification endpoints (server/routes/notificationRoutes.js) — all protected.
 *
 * GET /api/notifications?page&limit&unreadOnly=true
 *   -> { notifications, unreadCount, pagination }
 * PATCH /api/notifications/read-all
 * PATCH /api/notifications/:id/read
 */

export const fetchNotifications = async (params = {}) => {
  const { data } = await api.get('/api/notifications', { params });
  return data; // { notifications, unreadCount, pagination }
};

/** Lightweight unread counter for the header badge. */
export const fetchUnreadCount = async () => {
  const { data } = await api.get('/api/notifications', { params: { limit: 1, unreadOnly: true } });
  return data.unreadCount ?? 0;
};

export const markNotificationRead = async (id) => {
  const { data } = await api.patch(`/api/notifications/${id}/read`, {});
  return data.notification;
};

export const markAllNotificationsRead = async () => {
  const { data } = await api.patch('/api/notifications/read-all', {});
  return data.modifiedCount ?? 0;
};

export default {
  fetchNotifications,
  fetchUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
};
