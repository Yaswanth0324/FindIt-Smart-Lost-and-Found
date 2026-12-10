import Item from '../models/Item.js';
import Match from '../models/Match.js';
import ApiError from '../utils/ApiError.js';
import { serializePublicItem } from '../controllers/itemController.js';
import { notifyPotentialMatch } from './notificationService.js';

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'by',
  'for',
  'from',
  'has',
  'in',
  'is',
  'it',
  'near',
  'of',
  'on',
  'or',
  'that',
  'the',
  'to',
  'was',
  'with',
]);

const WEIGHTS = {
  itemName: 30,
  category: 20,
  location: 20,
  date: 15,
  description: 15,
};

const MATCHABLE_STATUSES = ['ACTIVE', 'CLAIM_PENDING'];
const DEFAULT_MIN_SCORE = 30;
const NOTIFICATION_THRESHOLD = 45;

export const normalizeText = (text = '') => {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

export const tokenize = (text = '') => {
  const normalized = normalizeText(text);
  if (!normalized) return [];
  return normalized.split(' ').filter((token) => token.length > 1 && !STOP_WORDS.has(token));
};

/**
 * Computes normalized text similarity in [0, 1] combining token Jaccard overlap,
 * containment ratio (for partial names like "Wallet" vs "Black Leather Wallet"), and exact phrase boost.
 */
export const computeTextSimilarity = (textA, textB) => {
  const normA = normalizeText(textA);
  const normB = normalizeText(textB);

  if (!normA || !normB) return 0;
  if (normA === normB) return 1;

  const tokensA = new Set(tokenize(normA));
  const tokensB = new Set(tokenize(normB));

  if (tokensA.size === 0 || tokensB.size === 0) {
    return normA.includes(normB) || normB.includes(normA) ? 0.75 : 0;
  }

  let intersectionCount = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) {
      intersectionCount += 1;
    }
  }

  const unionCount = new Set([...tokensA, ...tokensB]).size;
  const jaccard = unionCount > 0 ? intersectionCount / unionCount : 0;
  const containment = intersectionCount / Math.min(tokensA.size, tokensB.size);

  let score = 0.6 * jaccard + 0.4 * containment;
  if (normA.includes(normB) || normB.includes(normA)) {
    score = Math.max(score, 0.85);
  }

  return Math.min(1, score);
};

export const computeCategorySimilarity = (catA, catB) => {
  const normA = normalizeText(catA);
  const normB = normalizeText(catB);
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;
  return computeTextSimilarity(normA, normB);
};

export const computeDateProximity = (dateA, dateB) => {
  const timeA = new Date(dateA).getTime();
  const timeB = new Date(dateB).getTime();
  if (Number.isNaN(timeA) || Number.isNaN(timeB)) return 0;

  const daysDiff = Math.abs(timeA - timeB) / (1000 * 60 * 60 * 24);
  if (daysDiff <= 1) return 1;
  if (daysDiff >= 30) return 0;

  return Math.max(0, 1 - daysDiff / 30);
};

/**
 * Calculates weighted similarity score (0 - 100) between a LOST and FOUND item.
 * Scores are strictly suggestions and never proof of ownership.
 */
export const calculateMatchScore = (itemA, itemB) => {
  const itemNameRatio = computeTextSimilarity(itemA.itemName, itemB.itemName);
  const categoryRatio = computeCategorySimilarity(itemA.category, itemB.category);
  const locationRatio = computeTextSimilarity(itemA.location, itemB.location);
  const dateRatio = computeDateProximity(itemA.date, itemB.date);
  const descriptionRatio = computeTextSimilarity(itemA.description, itemB.description);

  const itemNameScore = Number((itemNameRatio * WEIGHTS.itemName).toFixed(2));
  const categoryScore = Number((categoryRatio * WEIGHTS.category).toFixed(2));
  const locationScore = Number((locationRatio * WEIGHTS.location).toFixed(2));
  const dateScore = Number((dateRatio * WEIGHTS.date).toFixed(2));
  const descriptionScore = Number((descriptionRatio * WEIGHTS.description).toFixed(2));

  const total = Math.round(
    itemNameScore + categoryScore + locationScore + dateScore + descriptionScore
  );

  return {
    score: Math.min(100, Math.max(0, total)),
    breakdown: {
      itemNameScore,
      categoryScore,
      locationScore,
      dateScore,
      descriptionScore,
    },
  };
};

/**
 * Finds opposite-type active candidates for an item, persists deduplicated Match records,
 * and optionally triggers in-app notifications for newly discovered strong matches.
 */
export const findMatchesForItem = async (
  sourceItemId,
  { minScore = DEFAULT_MIN_SCORE, notify = false, expectedType = null } = {}
) => {
  const sourceItem = await Item.findById(sourceItemId).populate('userId', 'name profileImage');
  if (!sourceItem) {
    throw new ApiError(404, 'Item report not found');
  }

  if (expectedType && sourceItem.type !== expectedType) {
    throw new ApiError(400, `Expected a ${expectedType} item report`);
  }

  if (!MATCHABLE_STATUSES.includes(sourceItem.status)) {
    return [];
  }

  const targetType = sourceItem.type === 'LOST' ? 'FOUND' : 'LOST';

  // Never compare records of the same type; exclude inactive/recovered/closed reports
  const candidates = await Item.find({
    type: targetType,
    status: { $in: MATCHABLE_STATUSES },
    userId: { $ne: sourceItem.userId._id || sourceItem.userId },
  }).populate('userId', 'name profileImage');

  const computed = [];
  const seenCandidateIds = new Set();

  for (const candidate of candidates) {
    const candidateIdStr = candidate._id.toString();
    if (seenCandidateIds.has(candidateIdStr)) continue;
    seenCandidateIds.add(candidateIdStr);

    const { score, breakdown } = calculateMatchScore(sourceItem, candidate);
    if (score < minScore) continue;

    const lostItemId = sourceItem.type === 'LOST' ? sourceItem._id : candidate._id;
    const foundItemId = sourceItem.type === 'FOUND' ? sourceItem._id : candidate._id;

    computed.push({
      lostItemId,
      foundItemId,
      score,
      breakdown,
      matchedItem: candidate,
    });
  }

  computed.sort((a, b) => b.score - a.score);

  const results = [];
  for (const entry of computed) {
    const matchDoc = await Match.findOneAndUpdate(
      { lostItemId: entry.lostItemId, foundItemId: entry.foundItemId },
      {
        $set: {
          score: entry.score,
          breakdown: entry.breakdown,
        },
        $setOnInsert: {
          notified: false,
        },
      },
      { upsert: true, new: true }
    );

    if (notify && entry.score >= NOTIFICATION_THRESHOLD && !matchDoc.notified) {
      const sourceOwnerId = sourceItem.userId._id || sourceItem.userId;
      const candidateOwnerId =
        entry.matchedItem.userId._id || entry.matchedItem.userId;

      await Promise.all([
        notifyPotentialMatch({
          recipientUserId: sourceOwnerId,
          itemId: entry.matchedItem._id,
          matchedItemName: entry.matchedItem.itemName,
          score: entry.score,
        }),
        notifyPotentialMatch({
          recipientUserId: candidateOwnerId,
          itemId: sourceItem._id,
          matchedItemName: sourceItem.itemName,
          score: entry.score,
        }),
      ]);

      matchDoc.notified = true;
      await matchDoc.save();
    }

    results.push({
      matchId: matchDoc._id,
      score: entry.score,
      breakdown: entry.breakdown,
      isSuggestionOnly: true,
      matchedItem: serializePublicItem(entry.matchedItem),
    });
  }

  return results;
};
