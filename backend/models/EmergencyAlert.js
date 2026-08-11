const mongoose = require('mongoose');

const EmergencyAlertSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['SOS'], default: 'SOS' },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    locationAccuracy: { type: Number, default: null },
    locationAvailable: { type: Boolean, default: true },
    message: { type: String, default: '' },

    resolvedAt: { type: Date, default: null },
    resolvedBy: { type: String, enum: ['USER', 'ADMIN', null], default: null },
    resolutionNote: { type: String, default: '' },

    acknowledgedAt: { type: Date, default: null },
    acknowledgedByAdmin: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

    adminNotes: { type: String, default: '' },
  },
  { timestamps: true }
);

// status field removed: an alert existing in this collection at all now IS
// "active" (either not-yet-acknowledged or acknowledged-but-still-open).
// Resolving an alert deletes the document instead of flipping a status flag
// (see emergencyController.resolveByUser / resolveByAdmin), so there's no
// RESOLVED/CANCELLED state left to represent here.

module.exports = mongoose.model('EmergencyAlert', EmergencyAlertSchema);
