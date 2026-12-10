import mongoose from 'mongoose';

const mediaFileSchema = new mongoose.Schema({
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

const itemSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Reporter userId is required'],
      index: true,
    },
    type: {
      type: String,
      enum: ['LOST', 'FOUND'],
      required: [true, 'Item report type (LOST or FOUND) is required'],
      index: true,
    },
    itemName: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
      minlength: [2, 'Item name must be at least 2 characters'],
      maxlength: [120, 'Item name cannot exceed 120 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      minlength: [2, 'Category must be at least 2 characters'],
      maxlength: [60, 'Category cannot exceed 60 characters'],
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Public description is required'],
      trim: true,
      minlength: [5, 'Description must be at least 5 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    location: {
      type: String,
      required: [true, 'Approximate location is required'],
      trim: true,
      minlength: [2, 'Location must be at least 2 characters'],
      maxlength: [200, 'Location cannot exceed 200 characters'],
      index: true,
    },
    date: {
      type: Date,
      required: [true, 'Lost or found date is required'],
      index: true,
    },
    publicImages: {
      type: [mediaFileSchema],
      default: [],
    },
    // Private images and identifying details are strictly excluded from default queries and public responses
    privateImages: {
      type: [mediaFileSchema],
      default: [],
      select: false,
    },
    privateDetails: {
      type: new mongoose.Schema(
        {
          identifyingCharacteristics: {
            type: String,
            trim: true,
            default: '',
            maxlength: [1500, 'Identifying characteristics cannot exceed 1500 characters'],
          },
          ownershipInfo: {
            type: String,
            trim: true,
            default: '',
            maxlength: [1500, 'Ownership info cannot exceed 1500 characters'],
          },
          supportingEvidence: {
            type: String,
            trim: true,
            default: '',
            maxlength: [1500, 'Supporting evidence cannot exceed 1500 characters'],
          },
          exactLocationNote: {
            type: String,
            trim: true,
            default: '',
            maxlength: [500, 'Exact location note cannot exceed 500 characters'],
          },
        },
        { _id: false }
      ),
      default: () => ({}),
      select: false,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'CLAIM_PENDING', 'CLAIMED', 'RECOVERED', 'CLOSED'],
      default: 'ACTIVE',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

itemSchema.index({ itemName: 'text', description: 'text', location: 'text', category: 'text' });

itemSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const Item = mongoose.model('Item', itemSchema);

export default Item;
