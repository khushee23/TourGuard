const EmergencyAlert = require('../models/EmergencyAlert');
const notificationService = require('../services/notificationService');

// POST /api/emergency/sos
exports.createSos = async (req, res, next) => {
  try {
    const { latitude, longitude, accuracy, message } = req.body;
    const user = req.user;

    // Anti-abuse: prevent duplicate alerts for the same user. Since a
    // resolved alert is deleted rather than status-flagged, any alert still
    // present for this user is by definition still open.
    const existingActive = await EmergencyAlert.findOne({ user: user._id });
    if (existingActive) {
      return res.status(409).json({
        success: false,
        message: 'You already have an active SOS alert.',
        alert: existingActive,
      });
    }

    const locationAvailable = latitude != null && longitude != null;

    const alert = await EmergencyAlert.create({
      user: user._id,
      type: 'SOS',
      latitude: locationAvailable ? latitude : null,
      longitude: locationAvailable ? longitude : null,
      locationAccuracy: accuracy ?? null,
      locationAvailable,
      message: message || '',
    });

    // Real-time admin notification
    notificationService.notifyAdminsNewSos(alert, user);

    res.status(201).json({
      success: true,
      message: locationAvailable
        ? 'SOS alert sent. Admins have been notified.'
        : 'SOS alert sent, but your location could not be obtained. Admins have been notified.',
      alert,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/emergency/my-alerts
exports.getMyAlerts = async (req, res, next) => {
  try {
    const alerts = await EmergencyAlert.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json({ success: true, alerts });
  } catch (err) {
    next(err);
  }
};

// GET /api/emergency/:id
exports.getAlert = async (req, res, next) => {
  try {
    const alert = await EmergencyAlert.findById(req.params.id);
    if (!alert) return res.status(404).json({ success: false, message: 'Alert not found.' });

    const isOwner = alert.user.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this alert.' });
    }

    res.json({ success: true, alert });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/emergency/:id/resolve   (user resolves their own SOS)
// Resolving now deletes the alert outright instead of marking it RESOLVED -
// there's no more "closed but kept around" state, so once this succeeds the
// document is gone.
exports.resolveByUser = async (req, res, next) => {
  try {
    const alert = await EmergencyAlert.findById(req.params.id);
    if (!alert) return res.status(404).json({ success: false, message: 'Alert not found.' });

    if (alert.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You cannot resolve another user\u2019s SOS alert.' });
    }

    alert.resolvedAt = new Date();
    alert.resolvedBy = 'USER';

    notificationService.notifyAdminsUpdate('sos:resolved', alert);
    notificationService.notifyUserUpdate(alert.user, 'sos:resolved', alert);

    await alert.deleteOne();

    res.json({ success: true, message: 'Alert resolved and removed.' });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/admin/emergencies/:id/acknowledge
exports.acknowledgeByAdmin = async (req, res, next) => {
  try {
    const alert = await EmergencyAlert.findById(req.params.id);
    if (!alert) return res.status(404).json({ success: false, message: 'Alert not found.' });

    alert.acknowledgedAt = new Date();
    alert.acknowledgedByAdmin = req.user._id;
    if (req.body.adminNotes) alert.adminNotes = req.body.adminNotes;
    await alert.save();

    notificationService.notifyAdminsUpdate('sos:acknowledged', alert);
    notificationService.notifyUserUpdate(alert.user, 'sos:acknowledged', alert);

    res.json({ success: true, alert });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/admin/emergencies/:id/resolve
// Admins can resolve any alert (not just the ones they acknowledged first).
// Same as resolveByUser: this deletes the alert rather than status-flagging it.
exports.resolveByAdmin = async (req, res, next) => {
  try {
    const alert = await EmergencyAlert.findById(req.params.id);
    if (!alert) return res.status(404).json({ success: false, message: 'Alert not found.' });

    alert.resolvedAt = new Date();
    alert.resolvedBy = 'ADMIN';
    if (req.body.resolutionNote) alert.resolutionNote = req.body.resolutionNote;
    if (req.body.adminNotes) alert.adminNotes = req.body.adminNotes;

    notificationService.notifyAdminsUpdate('sos:resolved', alert);
    notificationService.notifyUserUpdate(alert.user, 'sos:resolved', alert);

    await alert.deleteOne();

    res.json({ success: true, message: 'Alert resolved and removed.' });
  } catch (err) {
    next(err);
  }
};

// GET /api/admin/emergencies?acknowledged=true|false
// `status` filtering no longer applies (field removed) - every remaining
// document is an open alert; `acknowledged` distinguishes the two states
// that still exist (awaiting acknowledgement vs. acknowledged-but-open).
exports.listAllAlerts = async (req, res, next) => {
  try {
    const { acknowledged } = req.query;
    const filter = {};
    if (acknowledged === 'true') filter.acknowledgedAt = { $ne: null };
    if (acknowledged === 'false') filter.acknowledgedAt = null;

    const alerts = await EmergencyAlert.find(filter)
      .populate('user', 'name email phoneNumber')
      .sort({ createdAt: -1 });
    res.json({ success: true, alerts });
  } catch (err) {
    next(err);
  }
};
