const socketService = require('./socketService');

/**
 * Notify admins in real time that a new SOS alert exists.
 * Never includes the user's password or unrelated private data.
 */
function notifyAdminsNewSos(alert, user) {
  socketService.emitToAdmins('sos:created', {
    id: alert._id,
    user: { id: user._id, name: user.name, phoneNumber: user.phoneNumber },
    acknowledged: false,
    latitude: alert.latitude,
    longitude: alert.longitude,
    locationAvailable: alert.locationAvailable,
    createdAt: alert.createdAt,
  });
}

function notifyAdminsUpdate(event, alert) {
  socketService.emitToAdmins(event, {
    id: alert._id,
    resolvedBy: alert.resolvedBy,
    resolvedAt: alert.resolvedAt,
    acknowledgedAt: alert.acknowledgedAt,
  });
}

function notifyUserUpdate(userId, event, alert) {
  socketService.emitToUser(userId, event, {
    id: alert._id,
    resolvedBy: alert.resolvedBy,
    resolvedAt: alert.resolvedAt,
    acknowledgedAt: alert.acknowledgedAt,
    adminNotes: alert.adminNotes,
  });
}

module.exports = {
  notifyAdminsNewSos,
  notifyAdminsUpdate,
  notifyUserUpdate,
};
