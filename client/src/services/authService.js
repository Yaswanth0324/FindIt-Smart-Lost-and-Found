import api from './api.js';

/**
 * Auth endpoints (server/routes/authRoutes.js).
 * Login/register respond with { success, message, token, user } and also
 * set an httpOnly `token` cookie; the caller persists the token.
 */

export const registerUser = async ({ name, email, password, phone = '' }) => {
  const { data } = await api.post('/api/auth/register', { name, email, password, phone });
  return data; // { token, user, message }
};

export const loginUser = async ({ email, password }) => {
  const { data } = await api.post('/api/auth/login', { email, password });
  return data; // { token, user, message }
};

export const logoutUser = async () => {
  const { data } = await api.post('/api/auth/logout');
  return data;
};

/** Session restore: returns the current user (protected route). */
export const fetchCurrentUser = async () => {
  const { data } = await api.get('/api/auth/me');
  return data.user;
};

/**
 * Update profile. Accepts fields { name, phone, currentPassword, newPassword }
 * and an optional File sent as multipart field `profileImage`.
 */
export const updateProfile = async (fields = {}, profileImageFile = null) => {
  if (profileImageFile) {
    const formData = new FormData();
    Object.entries(fields).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') formData.append(key, value);
    });
    formData.append('profileImage', profileImageFile);
    const { data } = await api.put('/api/auth/profile', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data.user;
  }

  const { data } = await api.put('/api/auth/profile', fields);
  return data.user;
};

/** Public profile-image endpoint path for a user id (relative). */
export const profileImageUrl = (userId) => `/api/auth/profile-image/${userId}`;

export default {
  registerUser,
  loginUser,
  logoutUser,
  fetchCurrentUser,
  updateProfile,
  profileImageUrl,
};
