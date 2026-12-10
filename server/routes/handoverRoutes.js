import express from 'express';
import { body, param } from 'express-validator';
import {
  confirmHandover,
  getHandoverById,
  getMyHandovers,
  initiateHandover,
  markOwnerWillCollect,
} from '../controllers/handoverController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validationMiddleware.js';

const router = express.Router();

router.use(protect);

router.post(
  '/',
  [
    body('claimId')
      .notEmpty()
      .withMessage('claimId is required')
      .isMongoId()
      .withMessage('Invalid claimId'),
    body('handoverLocation')
      .optional()
      .trim()
      .isLength({ max: 200 })
      .withMessage('Handover location cannot exceed 200 characters'),
    body('notes')
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage('Notes cannot exceed 500 characters'),
  ],
  validateRequest,
  initiateHandover
);

router.get('/', getMyHandovers);

router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid handover identifier')],
  validateRequest,
  getHandoverById
);

router.patch(
  '/:id/confirm',
  [param('id').isMongoId().withMessage('Invalid handover identifier')],
  validateRequest,
  confirmHandover
);

router.patch(
  '/:id/will-collect',
  [param('id').isMongoId().withMessage('Invalid handover identifier')],
  validateRequest,
  markOwnerWillCollect
);

export default router;
