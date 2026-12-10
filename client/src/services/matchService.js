import api from './api.js';

/**
 * Match endpoints (server/routes/matchRoutes.js) — owner only.
 *
 * GET /api/matches/:itemId?minScore=30
 * Response: { sourceItemId, sourceItemType, disclaimer, matches }
 * Each match: { matchId, score (0-100), breakdown, isSuggestionOnly,
 *               matchedItem (public serialization) }
 * Scores are suggestions only — never proof of ownership.
 */

export const fetchMatchesForItem = async (itemId, { minScore } = {}) => {
  const params = minScore !== undefined ? { minScore } : {};
  const { data } = await api.get(`/api/matches/${itemId}`, { params });
  return data; // { sourceItemId, sourceItemType, disclaimer, matches }
};

export default { fetchMatchesForItem };
