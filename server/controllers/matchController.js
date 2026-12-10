import Item from '../models/Item.js';
import ApiError from '../utils/ApiError.js';
import { findMatchesForItem } from '../services/matchingService.js';

const handleGetMatches = (expectedType = null) => async (req, res, next) => {
  try {
    const itemId = req.params.lostItemId || req.params.foundItemId || req.params.itemId;
    const item = await Item.findById(itemId);

    if (!item) {
      return next(new ApiError(404, 'Item report not found'));
    }

    if (item.userId.toString() !== req.user._id.toString()) {
      return next(
        new ApiError(403, 'You are not authorized to view matches for this item report')
      );
    }

    const minScore =
      req.query.minScore !== undefined ? Number.parseInt(req.query.minScore, 10) : 30;

    const matches = await findMatchesForItem(item._id, {
      minScore: Number.isNaN(minScore) ? 30 : Math.max(0, Math.min(100, minScore)),
      notify: false,
      expectedType,
    });

    return res.status(200).json({
      success: true,
      sourceItemId: item._id,
      sourceItemType: item.type,
      disclaimer:
        'Matching scores are automated suggestions only and do not constitute proof of ownership.',
      matches,
    });
  } catch (error) {
    return next(error);
  }
};

export const getMatchesForItem = handleGetMatches(null);
export const getMatchesForLostItem = handleGetMatches('LOST');
export const getMatchesForFoundItem = handleGetMatches('FOUND');
