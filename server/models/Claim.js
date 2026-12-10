import mongoose from 'mongoose';

export const CLAIM_STATUSES = [
  'PENDING',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'CANCELLED',
];

const privateMediaSchema = new mongoose.Schema({
  data: {
    type: Buffer,
    required: true,
    select: false,
  },
  contentType: {
    type: String,
    required: true,
  },
  filename: {
    type: String,
    default: '',
  },
  size: {
    type: Number,
    required: true,
  },
});

const claimSchema = new mongoose.Schema(
  {
    lostItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: [true, 'Lost item reference is required'],
      index: true,
    },
    foundItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: [true, 'Found item reference is required'],
    },
    claimantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Claimant user reference is required'],
      index: true,
    },
    finderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Finder user reference is required'],
      index: true,
    },
    initiatedBy: {
      type: String,
      enum: ['CLAIMANT', 'FINDER'],
      default: 'CLAIMANT',
    },
    finderNote: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1000, 'Finder note cannot exceed 1000 characters'],
    },
    submittedEvidence: {
      ownershipDescription: {
        type: String,
        required: [true, 'Ownership description is required'],
        trim: true,
        minlength: [10, 'Ownership description must be at least 10 characters'],
        maxlength: [2000, 'Ownership description cannot exceed 2000 characters'],
      },
      distinctiveInfo: {
        type: String,
        trim: true,
        default: '',
        maxlength: [1500, 'Distinctive information cannot exceed 1500 characters'],
      },
      additionalImages: {
        type: [privateMediaSchema],
        default: [],
      },
      supportingDocuments: {
        type: [privateMediaSchema],
        default: [],
      },
    },
    verificationStatus: {
      type: String,
      enum: CLAIM_STATUSES,
      default: 'PENDING',
      index: true,
    },
    decision: {
      type: String,
      enum: ['NONE', 'APPROVED', 'REJECTED'],
      default: 'NONE',
    },
    reviewRemarks: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1000, 'Review remarks cannot exceed 1000 characters'],
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    contactSharing: {
      finderConsented: {
        type: Boolean,
        default: false,
      },
      sharedPhone: {
        type: String,
        trim: true,
        default: '',
      },
      preferredHandoverLocation: {
        type: String,
        trim: true,
        default: '',
        maxlength: [200, 'Preferred handover location cannot exceed 200 characters'],
      },
      sharedAt: {
        type: Date,
        default: null,
      },
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate active claims from the same claimant on the same found item
claimSchema.index(
  { claimantId: 1, foundItemId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      verificationStatus: { $in: ['PENDING', 'UNDER_REVIEW', 'APPROVED'] },
    },
  }
);

// Guarantee at most one APPROVED claim per found item
claimSchema.index(
  { foundItemId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      verificationStatus: 'APPROVED',
    },
  }
);

claimSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const Claim = mongoose.model('Claim', claimSchema);

export default Claim;
