import mongoose from 'mongoose';

const matchSchema = new mongoose.Schema(
  {
    lostItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: true,
      index: true,
    },
    foundItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: true,
      index: true,
    },
    score: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    breakdown: {
      itemNameScore: { type: Number, default: 0 },
      categoryScore: { type: Number, default: 0 },
      locationScore: { type: Number, default: 0 },
      dateScore: { type: Number, default: 0 },
      descriptionScore: { type: Number, default: 0 },
    },
    notified: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Guarantees no duplicate match records for the same (lostItemId, foundItemId) pair
matchSchema.index({ lostItemId: 1, foundItemId: 1 }, { unique: true });

matchSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const Match = mongoose.model('Match', matchSchema);

export default Match;
