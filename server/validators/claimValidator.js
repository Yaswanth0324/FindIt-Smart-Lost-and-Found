import { body, param } from 'express-validator';

export const createClaimValidator = [
  body('lostItemId')
    .optional({ checkFalsy: true })
    .isMongoId()
    .withMessage('Invalid lostItemId'),
  body('foundItemId')
    .notEmpty()
    .withMessage('foundItemId is required')
    .isMongoId()
    .withMessage('Invalid foundItemId'),
  body('ownershipDescription')
    .optional()
    .trim()
    .isLength({ min: 10, max: 2000 })
    .withMessage('Ownership description must be between 10 and 2000 characters'),
  body('distinctiveInfo')
    .optional()
    .trim()
    .isLength({ max: 1500 })
    .withMessage('Distinctive information cannot exceed 1500 characters'),
  body('lostLocation')
    .optional()
    .trim()
    .isLength({ max: 200 })
    .withMessage('Lost location cannot exceed 200 characters'),
];

export const claimIdParamValidator = [
  param('id').isMongoId().withMessage('Invalid claim identifier'),
];

export const reviewClaimValidator = [
  param('id').isMongoId().withMessage('Invalid claim identifier'),
  body('verificationStatus')
    .notEmpty()
    .withMessage('verificationStatus is required')
    .isIn(['UNDER_REVIEW', 'APPROVED', 'REJECTED'])
    .withMessage('verificationStatus must be UNDER_REVIEW, APPROVED, or REJECTED'),
  body('reviewRemarks')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Review remarks cannot exceed 1000 characters'),
  body('shareContact')
    .optional()
    .isBoolean()
    .withMessage('shareContact must be a boolean'),
  body('contactPhone')
    .optional()
    .trim()
    .isLength({ max: 20 })
    .withMessage('Contact phone cannot exceed 20 characters'),
  body('preferredHandoverLocation')
    .optional()
    .trim()
    .isLength({ max: 200 })
    .withMessage('Preferred handover location cannot exceed 200 characters'),
];

export const shareContactValidator = [
  param('id').isMongoId().withMessage('Invalid claim identifier'),
  body('finderConsented')
    .notEmpty()
    .withMessage('finderConsented is required')
    .isBoolean()
    .withMessage('finderConsented must be a boolean'),
  body('contactPhone')
    .optional()
    .trim()
    .isLength({ max: 20 })
    .withMessage('Contact phone cannot exceed 20 characters'),
  body('preferredHandoverLocation')
    .optional()
    .trim()
    .isLength({ max: 200 })
    .withMessage('Preferred handover location cannot exceed 200 characters'),
];

export const foundResponseValidator = [
  body('lostItemId')
    .notEmpty()
    .withMessage('lostItemId is required')
    .isMongoId()
    .withMessage('Invalid lostItemId'),
  body('foundLocation')
    .trim()
    .notEmpty()
    .withMessage('Found location is required')
    .isLength({ min: 2, max: 200 })
    .withMessage('Found location must be between 2 and 200 characters'),
  body('foundDate')
    .optional({ checkFalsy: true })
    .isISO8601()
    .withMessage('foundDate must be a valid ISO-8601 date'),
  body('finderNote')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Finder note cannot exceed 1000 characters'),
  body('contactPhone')
    .optional()
    .trim()
    .isLength({ max: 20 })
    .withMessage('Contact phone cannot exceed 20 characters'),
  body('preferredHandoverLocation')
    .optional()
    .trim()
    .isLength({ max: 200 })
    .withMessage('Preferred handover location cannot exceed 200 characters'),
];
