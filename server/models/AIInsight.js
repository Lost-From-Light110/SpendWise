import mongoose from 'mongoose';

const observationSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      trim: true,
    },
    changePercentage: {
      type: Number,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
  },
  { _id: false }
);

const aiInsightSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    period: {
      type: String,
      required: [true, 'Period is required'],
      trim: true,
    },
    insightType: {
      type: String,
      enum: ['monthly_summary', 'spending_pattern', 'anomaly', 'question_answer'],
      required: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
    },
    observations: {
      type: [observationSchema],
      default: [],
    },
    recommendations: {
      type: [String],
      default: [],
    },
    source: {
      type: String,
      enum: ['gemini', 'rule_based'],
      default: 'rule_based',
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

aiInsightSchema.index({ userId: 1, createdAt: -1 });

export const AIInsight = mongoose.model('AIInsight', aiInsightSchema);
export default AIInsight;
