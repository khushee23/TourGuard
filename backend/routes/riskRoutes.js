const express = require('express');
const router = express.Router();
const destinationController = require('../controllers/destinationController');
const { optionalAuth } = require('../middleware/auth');

// GET /api/risk/:destinationId - latest cached analysis (public)
router.get('/:destinationId', destinationController.getLatestRisk);

// POST /api/risk/analyze/:destinationId - run a fresh analysis.
// optionalAuth so logged-in users automatically get this saved to their history.
router.post('/analyze/:destinationId', optionalAuth, destinationController.analyzeDestination);

module.exports = router;
