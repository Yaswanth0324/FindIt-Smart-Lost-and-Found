import mongoose from 'mongoose';

export const HANDOVER_STATUSES = [
  'INITIATED',
  'PARTIALLY_CONFIRMED',
  'COMPLETED',
];

const handoverSchema = new mongoose.Schema(
  {
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: [true, 'Found item reference is required'],
      index: true,
    },
    lostItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: [true, 'Lost item reference is required'],
    },
    claimId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Claim',
      required: [true, 'Approved claim reference is required'],
      unique: true,
    },
    finderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Finder user reference is required'],
      index: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner user reference is required'],
      index: true,
    },
    finderConfirmed: {
      type: Boolean,
      default: false,
    },
    ownerWillCollect: {
      type: Boolean,
      default: false,
    },
    ownerWillCollectAt: {
      type: Date,
      default: null,
    },
    ownerConfirmed: {
      type: Boolean,
      default: false,
    },
    finderConfirmedAt: {
      type: Date,
      default: null,
    },
    ownerConfirmedAt: {
      type: Date,
      default: null,
    },
    handoverLocation: {
      type: String,
      trim: true,
      default: '',
      maxlength: [200, 'Handover location cannot exceed 200 characters'],
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Handover notes cannot exceed 500 characters'],
    },
    status: {
      type: String,
      enum: HANDOVER_STATUSES,
      default: 'INITIATED',
      index: true,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

handoverSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const Handover = mongoose.model('Handover', handoverSchema);

export default Handover;
