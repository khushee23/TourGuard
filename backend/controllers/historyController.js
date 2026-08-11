const UserHistory = require('../models/UserHistory');

const MAX_HISTORY = 20;

/**
 * Call this whenever a logged-in user completes a destination analysis.
 * Keeps only the most recent MAX_HISTORY entries per user, without
 * deleting the underlying Destination/RiskAnalysis data.
 */
async function recordHistoryEntry({ userId, destination, safetyScore, riskScore, riskLevel }) {
  await UserHistory.create({
    user: userId,
    destination: destination._id,
    destinationName: destination.name,
    safetyScore,
    riskScore,
    riskLevel,
    latitude: destination.latitude,
    longitude: destination.longitude,
    analyzedAt: new Date(),
  });

  const count = await UserHistory.countDocuments({ user: userId });
  if (count > MAX_HISTORY) {
    const excess = count - MAX_HISTORY;
    const oldest = await UserHistory.find({ user: userId })
      .sort({ analyzedAt: 1 })
      .limit(excess)
      .select('_id');
    const ids = oldest.map((d) => d._id);
    await UserHistory.deleteMany({ _id: { $in: ids } });
  }
}

// GET /api/users/history
exports.getHistory = async (req, res, next) => {
  try {
    const history = await UserHistory.find({ user: req.user._id })
      .sort({ analyzedAt: -1 })
      .limit(MAX_HISTORY);

    res.json({ success: true, history });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/users/history  (clear all)
exports.clearHistory = async (req, res, next) => {
  try {
    await UserHistory.deleteMany({ user: req.user._id });
    res.json({ success: true, message: 'History cleared.' });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/users/history/:id  (single entry)
exports.deleteHistoryEntry = async (req, res, next) => {
  try {
    const entry = await UserHistory.findById(req.params.id);
    if (!entry) {
      return res.status(404).json({ success: false, message: 'History entry not found.' });
    }
    if (entry.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'You cannot delete another user\u2019s history.' });
    }
    await entry.deleteOne();
    res.json({ success: true, message: 'History entry removed.' });
  } catch (err) {
    next(err);
  }
};

module.exports.recordHistoryEntry = recordHistoryEntry;
