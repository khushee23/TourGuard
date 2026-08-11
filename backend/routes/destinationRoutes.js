const express = require('express');
const router = express.Router();
const destinationController = require('../controllers/destinationController');
const { protect, requireAdmin } = require('../middleware/auth');

// Public: search/view destinations
router.get('/', destinationController.listDestinations);
router.get('/nearby', destinationController.getNearby);
router.get('/:id', destinationController.getDestination);

// Admin-managed catalog
router.post('/', protect, requireAdmin, destinationController.createDestination);
router.put('/:id', protect, requireAdmin, destinationController.updateDestination);

module.exports = router;
