const IncidentReport = require('../models/IncidentReport');
const Destination = require('../models/Destination');

// POST /api/reports
exports.createReport = async (req, res, next) => {
  try {
    const { destination, category, title, description, incidentDate, latitude, longitude } = req.body;

    if (!destination || !category || !title || !description || !incidentDate) {
      return res.status(400).json({
        success: false,
        message: 'destination, category, title, description, and incidentDate are required.',
      });
    }

    if (!IncidentReport.CATEGORIES.includes(category)) {
      return res.status(400).json({ success: false, message: 'Invalid incident category.' });
    }

    const dest = await Destination.findById(destination);
    if (!dest) return res.status(404).json({ success: false, message: 'Destination not found.' });

    const report = await IncidentReport.create({
      user: req.user._id,
      destination,
      category,
      title,
      description,
      incidentDate,
      latitude,
      longitude,
      status: 'PENDING',
    });

    res.status(201).json({
      success: true,
      message: 'Report submitted and pending moderation review.',
      report,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/reports/destination/:destinationId?limit=5
// Public-facing: only APPROVED reports, no reporter identity leaked.
exports.getReportsForDestination = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 5, 50);

    const reports = await IncidentReport.find({
      destination: req.params.destinationId,
      status: 'APPROVED',
    })
      .sort({ createdAt: -1 })
      .limit(limit);

    res.json({ success: true, reports: reports.map((r) => r.toPublicJSON()) });
  } catch (err) {
    next(err);
  }
};

// GET /api/reports/:id
exports.getReport = async (req, res, next) => {
  try {
    const report = await IncidentReport.findById(req.params.id);
    if (!report) return res.status(404).json({ success: false, message: 'Report not found.' });

    const isOwner = req.user && report.user.toString() === req.user._id.toString();
    const isAdmin = req.user && req.user.role === 'admin';

    // Non-owners/non-admins only ever see approved reports, and never see reporter identity.
    if (!isOwner && !isAdmin) {
      if (report.status !== 'APPROVED') {
        return res.status(404).json({ success: false, message: 'Report not found.' });
      }
      return res.json({ success: true, report: report.toPublicJSON() });
    }

    res.json({ success: true, report });
  } catch (err) {
    next(err);
  }
};

// PUT /api/reports/:id  (owner only, and only while pending)
exports.updateReport = async (req, res, next) => {
  try {
    const report = await IncidentReport.findById(req.params.id);
    if (!report) return res.status(404).json({ success: false, message: 'Report not found.' });

    if (report.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You can only edit your own reports.' });
    }

    if (report.status !== 'PENDING') {
      return res.status(400).json({ success: false, message: 'Only pending reports can be edited.' });
    }

    const editableFields = ['category', 'title', 'description', 'incidentDate', 'latitude', 'longitude'];
    for (const field of editableFields) {
      if (req.body[field] !== undefined) report[field] = req.body[field];
    }

    await report.save();
    res.json({ success: true, report });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/reports/:id  (owner only)
exports.deleteReport = async (req, res, next) => {
  try {
    const report = await IncidentReport.findById(req.params.id);
    if (!report) return res.status(404).json({ success: false, message: 'Report not found.' });

    if (report.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'You can only delete your own reports.' });
    }

    await report.deleteOne();
    res.json({ success: true, message: 'Report deleted.' });
  } catch (err) {
    next(err);
  }
};

// ---- Admin moderation ----

// GET /api/admin/reports?status=PENDING
exports.adminListReports = async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = status ? { status } : {};
    const reports = await IncidentReport.find(filter)
      .populate('user', 'name email')
      .populate('destination', 'name')
      .sort({ createdAt: -1 });
    res.json({ success: true, reports });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/admin/reports/:id/approve
exports.approveReport = async (req, res, next) => {
  try {
    const report = await IncidentReport.findById(req.params.id);
    if (!report) return res.status(404).json({ success: false, message: 'Report not found.' });

    report.status = 'APPROVED';
    report.moderatedBy = req.user._id;
    report.moderatedAt = new Date();
    if (req.body.moderationNote) report.moderationNote = req.body.moderationNote;
    await report.save();

    res.json({ success: true, report });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/admin/reports/:id/reject
exports.rejectReport = async (req, res, next) => {
  try {
    const report = await IncidentReport.findById(req.params.id);
    if (!report) return res.status(404).json({ success: false, message: 'Report not found.' });

    report.status = 'REJECTED';
    report.moderatedBy = req.user._id;
    report.moderatedAt = new Date();
    if (req.body.moderationNote) report.moderationNote = req.body.moderationNote;
    await report.save();

    res.json({ success: true, report });
  } catch (err) {
    next(err);
  }
};
