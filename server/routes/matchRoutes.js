import express from 'express';
import { param } from 'express-validator';
import {
  getMatchesForFoundItem,
  getMatchesForItem,
  getMatchesForLostItem,
} from '../controllers/matchController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validationMiddleware.js';

const router = express.Router();

router.use(protect);

// Explicit type-checked paths plus unified /:itemId supporting both :lostItemId and :foundItemId
router.get(
  '/lost/:lostItemId',
  [param('lostItemId').isMongoId().withMessage('Invalid lost item identifier')],
  validateRequest,
  getMatchesForLostItem
);

router.get(
  '/found/:foundItemId',
  [param('foundItemId').isMongoId().withMessage('Invalid found item identifier')],
  validateRequest,
  getMatchesForFoundItem
);

router.get(
  '/:itemId',
  [param('itemId').isMongoId().withMessage('Invalid item identifier')],
  validateRequest,
  getMatchesForItem
);

export default router;
