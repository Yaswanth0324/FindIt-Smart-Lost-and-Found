import express from 'express';
import { param } from 'express-validator';
import {
  cancelClaim,
  createClaim,
  createFoundResponse,
  getClaimById,
  getClaimEvidenceDocument,
  getClaimEvidenceImage,
  getMyClaims,
  getReceivedClaims,
  reviewClaim,
  shareContactForClaim,
} from '../controllers/claimController.js';
import { protect } from '../middleware/authMiddleware.js';
import { uploadClaimEvidence, uploadItemImages } from '../middleware/uploadMiddleware.js';
import { validateRequest } from '../middleware/validationMiddleware.js';
import {
  claimIdParamValidator,
  createClaimValidator,
  foundResponseValidator,
  reviewClaimValidator,
  shareContactValidator,
} from '../validators/claimValidator.js';

const router = express.Router();

router.use(protect);

router.post(
  '/',
  uploadClaimEvidence,
  createClaimValidator,
  validateRequest,
  createClaim
);

router.post(
  '/found-response',
  uploadItemImages,
  foundResponseValidator,
  validateRequest,
  createFoundResponse
);

router.get('/my', getMyClaims);
router.get('/received', getReceivedClaims);

router.get(
  '/:id/evidence/images/:fileId',
  [
    param('id').isMongoId().withMessage('Invalid claim identifier'),
    param('fileId').isMongoId().withMessage('Invalid file identifier'),
  ],
  validateRequest,
  getClaimEvidenceImage
);

router.get(
  '/:id/evidence/documents/:fileId',
  [
    param('id').isMongoId().withMessage('Invalid claim identifier'),
    param('fileId').isMongoId().withMessage('Invalid file identifier'),
  ],
  validateRequest,
  getClaimEvidenceDocument
);

router.get('/:id', claimIdParamValidator, validateRequest, getClaimById);
router.patch('/:id/review', reviewClaimValidator, validateRequest, reviewClaim);
router.patch(
  '/:id/share-contact',
  shareContactValidator,
  validateRequest,
  shareContactForClaim
);
router.patch('/:id/cancel', claimIdParamValidator, validateRequest, cancelClaim);

export default router;
