const express = require('express');
const router = express.Router();
const Destination = require('../models/Destination');
const newsService = require('../services/newsService');
const { analyzeDestination } = require('../controllers/destinationController');
const { optionalAuth } = require('../middleware/auth');

// GET /api/news/:destinationId - fetch raw recent news for a destination
router.get('/:destinationId', async (req, res, next) => {
  try {
    const destination = await Destination.findById(req.params.destinationId);
    if (!destination) return res.status(404).json({ success: false, message: 'Destination not found.' });
    const articles = await newsService.fetchNewsForDestination(destination.name, destination.country);
    res.json({ success: true, articles });
  } catch (err) {
    next(err);
  }
});

// POST /api/news/analyze/:destinationId - alias that triggers the full analysis pipeline
router.post('/analyze/:destinationId', optionalAuth, analyzeDestination);

module.exports = router;
