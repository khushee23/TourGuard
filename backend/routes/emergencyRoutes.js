const express = require('express');
const router = express.Router();
const emergencyController = require('../controllers/emergencyController');
const { protect } = require('../middleware/auth');
const { sosLimiter } = require('../middleware/rateLimiters');

router.use(protect);

router.post('/sos', sosLimiter, emergencyController.createSos);
router.get('/my-alerts', emergencyController.getMyAlerts);
router.get('/:id', emergencyController.getAlert);
router.patch('/:id/resolve', emergencyController.resolveByUser);
// Admins may also acknowledge/resolve through these same paths (role-checked ownership logic
// permits admins implicitly via the admin routes below, which is the primary documented path).
router.patch('/:id/acknowledge', require('../middleware/auth').requireAdmin, emergencyController.acknowledgeByAdmin);

module.exports = router;
