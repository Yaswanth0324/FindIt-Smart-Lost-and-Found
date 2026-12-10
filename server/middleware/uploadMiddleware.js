import multer from 'multer';
import ApiError from '../utils/ApiError.js';

export const IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export const DOCUMENT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

// 2MB per file keeps multi-image MongoDB documents well below the 16MB BSON limit
export const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024;

const storage = multer.memoryStorage();

const imageOnlyFilter = (_req, file, cb) => {
  if (!IMAGE_MIME_TYPES.has(file.mimetype)) {
    return cb(
      new ApiError(
        400,
        `Invalid file type '${file.mimetype}'. Only JPEG, PNG, and WebP images are allowed.`
      )
    );
  }
  return cb(null, true);
};

const claimEvidenceFilter = (_req, file, cb) => {
  if (file.fieldname === 'supportingDocuments') {
    if (!DOCUMENT_MIME_TYPES.has(file.mimetype)) {
      return cb(
        new ApiError(
          400,
          `Invalid document type '${file.mimetype}'. Only JPEG, PNG, WebP, and PDF files are allowed.`
        )
      );
    }
    return cb(null, true);
  }

  return imageOnlyFilter(_req, file, cb);
};

const hasValidMagicBytes = (buffer, mimetype) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) {
    return false;
  }

  if (mimetype === 'image/jpeg' || mimetype === 'image/jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (mimetype === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }

  if (mimetype === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }

  if (mimetype === 'application/pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }

  return false;
};

const validateUploadedBuffers = (req, _res, next) => {
  const files = [];
  if (req.file) files.push(req.file);
  if (req.files && typeof req.files === 'object') {
    for (const fieldFiles of Object.values(req.files)) {
      if (Array.isArray(fieldFiles)) {
        files.push(...fieldFiles);
      }
    }
  }

  for (const file of files) {
    if (!file.buffer || file.buffer.length === 0) {
      return next(new ApiError(400, `Uploaded file '${file.originalname}' is empty`));
    }

    if (file.buffer.length > MAX_FILE_SIZE_BYTES) {
      return next(
        new ApiError(400, 'Uploaded file exceeds the maximum allowed size of 2MB')
      );
    }

    if (!hasValidMagicBytes(file.buffer, file.mimetype)) {
      return next(
        new ApiError(
          400,
          `Uploaded file '${file.originalname}' content does not match declared type '${file.mimetype}'`
        )
      );
    }
  }

  return next();
};

const withBufferValidation = (multerMiddleware) => (req, res, next) => {
  multerMiddleware(req, res, (err) => {
    if (err) return next(err);
    return validateUploadedBuffers(req, res, next);
  });
};

const imageUpload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 7,
  },
  fileFilter: imageOnlyFilter,
});

const claimUpload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 6,
  },
  fileFilter: claimEvidenceFilter,
});

export const uploadProfileImage = withBufferValidation(
  imageUpload.single('profileImage')
);

export const uploadItemImages = withBufferValidation(
  imageUpload.fields([
    { name: 'publicImages', maxCount: 3 },
    { name: 'privateImages', maxCount: 4 },
  ])
);

export const uploadClaimEvidence = withBufferValidation(
  claimUpload.fields([
    { name: 'additionalImages', maxCount: 4 },
    { name: 'supportingDocuments', maxCount: 2 },
  ])
);
