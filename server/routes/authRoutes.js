import express from 'express';
import { param } from 'express-validator';
import {
  getMe,
  getProfileImage,
  login,
  logout,
  register,
  updateProfile,
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
import { uploadProfileImage } from '../middleware/uploadMiddleware.js';
import { validateRequest } from '../middleware/validationMiddleware.js';
import {
  loginValidator,
  registerValidator,
  updateProfileValidator,
} from '../validators/authValidator.js';

const router = express.Router();

router.post('/register', registerValidator, validateRequest, register);
router.post('/login', loginValidator, validateRequest, login);
router.get('/me', protect, getMe);
router.post('/logout', protect, logout);
router.put(
  '/profile',
  protect,
  uploadProfileImage,
  updateProfileValidator,
  validateRequest,
  updateProfile
);
router.get(
  '/profile-image/:userId',
  [param('userId').isMongoId().withMessage('Invalid user identifier')],
  validateRequest,
  getProfileImage
);

export default router;
