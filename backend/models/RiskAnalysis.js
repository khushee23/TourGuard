const mongoose = require('mongoose');

const RiskAnalysisSchema = new mongoose.Schema(
  {
    destination: { type: mongoose.Schema.Types.ObjectId, ref: 'Destination', required: true, index: true },
    newsRiskScore: { type: Number, default: 0 },
    incidentScore: { type: Number, default: 0 },
    anomalyScore: { type: Number, default: 0 },
    userReportScore: { type: Number, default: 0 },
    riskScore: { type: Number, required: true },
    safetyScore: { type: Number, required: true },
    riskLevel: { type: String, enum: ['LOW', 'MODERATE', 'HIGH', 'SEVERE'], required: true },
    explanation: { type: mongoose.Schema.Types.Mixed, default: {} },
    dataQuality: { type: mongoose.Schema.Types.Mixed, default: {} },
    articlesAnalyzed: { type: Number, default: 0 },
    approvedReportsConsidered: { type: Number, default: 0 },
  },
  { timestamps: true }
);

RiskAnalysisSchema.index({ destination: 1, createdAt: -1 });

module.exports = mongoose.model('RiskAnalysis', RiskAnalysisSchema);
