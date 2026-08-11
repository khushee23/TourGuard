const mongoose = require('mongoose');

const UserHistorySchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    destination: { type: mongoose.Schema.Types.ObjectId, ref: 'Destination', required: true },
    destinationName: { type: String, required: true },
    safetyScore: { type: Number, required: true },
    riskScore: { type: Number, required: true },
    riskLevel: { type: String, enum: ['LOW', 'MODERATE', 'HIGH', 'SEVERE'], required: true },
    latitude: { type: Number },
    longitude: { type: Number },
    analyzedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Compound index for efficient "latest N for user" queries
UserHistorySchema.index({ user: 1, analyzedAt: -1 });

module.exports = mongoose.model('UserHistory', UserHistorySchema);
