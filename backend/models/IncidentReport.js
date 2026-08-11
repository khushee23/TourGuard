const mongoose = require('mongoose');

const CATEGORIES = [
  'Theft',
  'Scam',
  'Harassment',
  'Unsafe area',
  'Fake guide',
  'Overcharging',
  'Assault',
  'Pickpocketing',
  'Transportation fraud',
  'Other',
];

const IncidentReportSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    destination: { type: mongoose.Schema.Types.ObjectId, ref: 'Destination', required: true, index: true },
    category: { type: String, enum: CATEGORIES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    incidentDate: { type: Date, required: true },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'PENDING', index: true },
    moderatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    moderatedAt: { type: Date, default: null },
    moderationNote: { type: String, default: '' },
  },
  { timestamps: true }
);

IncidentReportSchema.index({ destination: 1, status: 1, createdAt: -1 });

IncidentReportSchema.statics.CATEGORIES = CATEGORIES;

// Public-safe projection: never leak reporter identity/contact info
IncidentReportSchema.methods.toPublicJSON = function () {
  return {
    id: this._id,
    destination: this.destination,
    category: this.category,
    title: this.title,
    description: this.description,
    incidentDate: this.incidentDate,
    status: this.status,
    reportedBy: 'Anonymous Tourist',
    verified: this.status === 'APPROVED',
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('IncidentReport', IncidentReportSchema);
