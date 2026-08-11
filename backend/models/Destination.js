const mongoose = require('mongoose');

const DestinationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    country: { type: String, trim: true, default: 'India' },
    region: { type: String, trim: true },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    description: { type: String, default: '' },

    // Latest cached risk snapshot (kept in sync by the risk engine)
    latestSafetyScore: { type: Number, min: 0, max: 100, default: null },
    latestRiskScore: { type: Number, min: 0, max: 100, default: null },
    latestRiskLevel: {
      type: String,
      enum: ['LOW', 'MODERATE', 'HIGH', 'SEVERE', null],
      default: null,
    },
    lastAnalyzedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

DestinationSchema.index({ name: 'text' });
DestinationSchema.index({ latitude: 1, longitude: 1 });

module.exports = mongoose.model('Destination', DestinationSchema);
