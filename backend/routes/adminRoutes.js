const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const emergencyController = require('../controllers/emergencyController');
const { protect, requireAdmin } = require('../middleware/auth');

router.use(protect, requireAdmin);

// Report moderation
router.get('/reports', reportController.adminListReports);
router.patch('/reports/:id/approve', reportController.approveReport);
router.patch('/reports/:id/reject', reportController.rejectReport);

// Emergency management
router.get('/emergencies', emergencyController.listAllAlerts);
router.patch('/emergencies/:id/acknowledge', emergencyController.acknowledgeByAdmin);
router.patch('/emergencies/:id/resolve', emergencyController.resolveByAdmin);

module.exports = router;
