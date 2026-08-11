const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { protect, optionalAuth } = require('../middleware/auth');

router.post('/', protect, reportController.createReport);
router.get('/destination/:destinationId', reportController.getReportsForDestination);
router.get('/:id', optionalAuth, reportController.getReport);
router.put('/:id', protect, reportController.updateReport);
router.delete('/:id', protect, reportController.deleteReport);

module.exports = router;
