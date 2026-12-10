import express from 'express';
import { param } from 'express-validator';
import {
  createFoundItem,
  createLostItem,
  deleteItem,
  getItemById,
  getItems,
  getMyReports,
  getPrivateItemImage,
  getPublicItemImage,
  searchItems,
  updateItem,
} from '../controllers/itemController.js';
import { optionalAuth, protect } from '../middleware/authMiddleware.js';
import { uploadItemImages } from '../middleware/uploadMiddleware.js';
import { validateRequest } from '../middleware/validationMiddleware.js';
import {
  createItemValidator,
  itemIdParamValidator,
  itemListQueryValidator,
  updateItemValidator,
} from '../validators/itemValidator.js';

const router = express.Router();

router.post(
  '/lost',
  protect,
  uploadItemImages,
  createItemValidator,
  validateRequest,
  createLostItem
);

router.post(
  '/found',
  protect,
  uploadItemImages,
  createItemValidator,
  validateRequest,
  createFoundItem
);

router.get('/', itemListQueryValidator, validateRequest, getItems);
router.get('/search', itemListQueryValidator, validateRequest, searchItems);
router.get('/my-reports', protect, itemListQueryValidator, validateRequest, getMyReports);

router.get(
  '/:id/public-images/:imageId',
  optionalAuth,
  [
    param('id').isMongoId().withMessage('Invalid item identifier'),
    param('imageId').isMongoId().withMessage('Invalid image identifier'),
  ],
  validateRequest,
  getPublicItemImage
);

router.get(
  '/:id/private-images/:imageId',
  protect,
  [
    param('id').isMongoId().withMessage('Invalid item identifier'),
    param('imageId').isMongoId().withMessage('Invalid image identifier'),
  ],
  validateRequest,
  getPrivateItemImage
);

router.get(
  '/:id',
  optionalAuth,
  itemIdParamValidator,
  validateRequest,
  getItemById
);

router.put(
  '/:id',
  protect,
  uploadItemImages,
  updateItemValidator,
  validateRequest,
  updateItem
);

router.delete(
  '/:id',
  protect,
  itemIdParamValidator,
  validateRequest,
  deleteItem
);

export default router;
