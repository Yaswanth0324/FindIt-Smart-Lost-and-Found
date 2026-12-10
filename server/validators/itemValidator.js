import { body, param, query } from 'express-validator';

export const ITEM_STATUSES = [
  'ACTIVE',
  'CLAIM_PENDING',
  'CLAIMED',
  'RECOVERED',
  'CLOSED',
];

export const createItemValidator = [
  body('itemName')
    .trim()
    .notEmpty()
    .withMessage('Item name is required')
    .isLength({ min: 2, max: 120 })
    .withMessage('Item name must be between 2 and 120 characters'),
  body('category')
    .trim()
    .notEmpty()
    .withMessage('Category is required')
    .isLength({ min: 2, max: 60 })
    .withMessage('Category must be between 2 and 60 characters'),
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Description is required')
    .isLength({ min: 5, max: 2000 })
    .withMessage('Description must be between 5 and 2000 characters'),
  body('location')
    .trim()
    .notEmpty()
    .withMessage('Location is required')
    .isLength({ min: 2, max: 200 })
    .withMessage('Location must be between 2 and 200 characters'),
  body('date')
    .notEmpty()
    .withMessage('Date is required')
    .isISO8601()
    .withMessage('Date must be a valid ISO-8601 date'),
];

export const updateItemValidator = [
  param('id').isMongoId().withMessage('Invalid item identifier'),
  body('itemName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Item name must be between 2 and 120 characters'),
  body('category')
    .optional()
    .trim()
    .isLength({ min: 2, max: 60 })
    .withMessage('Category must be between 2 and 60 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ min: 5, max: 2000 })
    .withMessage('Description must be between 5 and 2000 characters'),
  body('location')
    .optional()
    .trim()
    .isLength({ min: 2, max: 200 })
    .withMessage('Location must be between 2 and 200 characters'),
  body('date')
    .optional()
    .isISO8601()
    .withMessage('Date must be a valid ISO-8601 date'),
  body('status')
    .optional()
    .isIn(['ACTIVE', 'CLOSED'])
    .withMessage('Manual status updates are only allowed for ACTIVE or CLOSED'),
];

export const itemIdParamValidator = [
  param('id').isMongoId().withMessage('Invalid item identifier'),
];

export const itemListQueryValidator = [
  query('type')
    .optional()
    .isIn(['LOST', 'FOUND'])
    .withMessage('Type must be LOST or FOUND'),
  query('status')
    .optional()
    .isIn(ITEM_STATUSES)
    .withMessage(`Status must be one of: ${ITEM_STATUSES.join(', ')}`),
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be between 1 and 50'),
  query('dateFrom')
    .optional()
    .isISO8601()
    .withMessage('dateFrom must be a valid ISO-8601 date'),
  query('dateTo')
    .optional()
    .isISO8601()
    .withMessage('dateTo must be a valid ISO-8601 date'),
  query('sortOrder')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('sortOrder must be asc or desc'),
];
