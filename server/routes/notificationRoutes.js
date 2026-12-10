import express from 'express';
import { param } from 'express-validator';
import {
  getNotifications,
  markAllAsRead,
  markAsRead,
} from '../controllers/notificationController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateRequest } from '../middleware/validationMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getNotifications);
router.patch('/read-all', markAllAsRead);
router.patch(
  '/:id/read',
  [param('id').isMongoId().withMessage('Invalid notification identifier')],
  validateRequest,
  markAsRead
);

export default router;
