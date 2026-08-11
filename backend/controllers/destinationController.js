const Destination = require('../models/Destination');
const RiskAnalysis = require('../models/RiskAnalysis');
const newsService = require('../services/newsService');
const mlClient = require('../services/mlClient');
const riskEngine = require('../services/riskEngine');
const geocodeService = require('../services/geocodeService');
const { recordHistoryEntry } = require('./historyController');

// GET /api/destinations?search=
// Previously this only matched against `name` in the seeded/curated
// destinations collection - so anything not already in the DB (a new city,
// or a search by region/country like "Kerala") returned an empty array with
// no explanation, making it look like search was broken. Now: (1) match
// name/region/country, and (2) if that still comes up empty, geocode the
// query live and create the destination on the fly so any real place is
// searchable, not just a fixed seeded list.
exports.listDestinations = async (req, res, next) => {
  try {
    const { search } = req.query;

    if (!search || !search.trim()) {
      const destinations = await Destination.find({}).limit(50).sort({ name: 1 });
      return res.json({ success: true, destinations });
    }

    const regex = new RegExp(search.trim(), 'i');
    let destinations = await Destination.find({
      $or: [{ name: regex }, { region: regex }, { country: regex }],
    })
      .limit(50)
      .sort({ name: 1 });

    if (destinations.length === 0) {
      const geocoded = await geocodeService.geocodePlace(search.trim());
      if (geocoded) {
        const destination = await Destination.findOneAndUpdate(
          { name: new RegExp(`^${geocoded.name}$`, 'i'), country: geocoded.country },
          { $setOnInsert: geocoded },
          { upsert: true, new: true }
        );
        destinations = [destination];
      }
    }

    res.json({ success: true, destinations });
  } catch (err) {
    next(err);
  }
};

// GET /api/destinations/:id
exports.getDestination = async (req, res, next) => {
  try {
    const destination = await Destination.findById(req.params.id);
    if (!destination) return res.status(404).json({ success: false, message: 'Destination not found.' });
    res.json({ success: true, destination });
  } catch (err) {
    next(err);
  }
};

// GET /api/destinations/nearby?lat=&lng=&radiusKm=
exports.getNearby = async (req, res, next) => {
  try {
    const { lat, lng, radiusKm = 50 } = req.query;
    if (!lat || !lng) {
      return res.status(400).json({ success: false, message: 'lat and lng query params are required.' });
    }

    // Simple bounding-box approximation (fine for a campus/demo-scale dataset).
    const latDelta = radiusKm / 111; // ~111km per degree latitude
    const lngDelta = radiusKm / (111 * Math.cos((parseFloat(lat) * Math.PI) / 180));

    const destinations = await Destination.find({
      latitude: { $gte: parseFloat(lat) - latDelta, $lte: parseFloat(lat) + latDelta },
      longitude: { $gte: parseFloat(lng) - lngDelta, $lte: parseFloat(lng) + lngDelta },
    }).limit(25);

    res.json({ success: true, destinations });
  } catch (err) {
    next(err);
  }
};

// POST /api/destinations  (admin or general create - e.g. seeding new destinations)
exports.createDestination = async (req, res, next) => {
  try {
    const { name, country, region, latitude, longitude, description } = req.body;
    if (!name || latitude === undefined || longitude === undefined) {
      return res.status(400).json({ success: false, message: 'name, latitude, and longitude are required.' });
    }
    const destination = await Destination.create({ name, country, region, latitude, longitude, description });
    res.status(201).json({ success: true, destination });
  } catch (err) {
    next(err);
  }
};

// PUT /api/destinations/:id
exports.updateDestination = async (req, res, next) => {
  try {
    const destination = await Destination.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!destination) return res.status(404).json({ success: false, message: 'Destination not found.' });
    res.json({ success: true, destination });
  } catch (err) {
    next(err);
  }
};

/**
 * Run a full safety analysis for a destination:
 * news fetch -> ML classification -> anomaly score -> risk engine -> persist -> user history.
 * This is the shared implementation behind both /api/risk/analyze/:id and the
 * "Analyze destination" flow triggered from search.
 */
async function runAnalysis(destination) {
  const articles = await newsService.fetchNewsForDestination(destination.name, destination.country);

  // classifyArticles and getAnomalyScore are independent calls to the ML
  // service and were previously awaited one after another - when the ML
  // service is unreachable, each one burns its full timeout before failing,
  // so a single analysis was taking ~2x as long as it needed to (both
  // timeouts back-to-back instead of overlapping). Running them concurrently
  // halves worst-case latency.
  const [mlResult, anomalyResult] = await Promise.all([
    mlClient.classifyArticles(articles),
    mlClient.getAnomalyScore(destination._id),
  ]);

  const risk = await riskEngine.computeRiskForDestination({
    destinationId: destination._id,
    newsRiskScore: mlResult.newsRiskScore || 0,
    anomalyScore: anomalyResult.anomalyScore || 0,
    newsSource: mlResult.source || 'no-data',
    anomalySource: anomalyResult.source || 'no-data',
    articlesAnalyzed: articles.length,
  });

  const analysis = await RiskAnalysis.create({
    destination: destination._id,
    newsRiskScore: mlResult.newsRiskScore || 0,
    incidentScore: 0,
    anomalyScore: anomalyResult.anomalyScore || 0,
    userReportScore: risk.explanation.userReportScore,
    riskScore: risk.riskScore,
    safetyScore: risk.safetyScore,
    riskLevel: risk.riskLevel,
    explanation: risk.explanation,
    dataQuality: risk.dataQuality,
    articlesAnalyzed: articles.length,
    approvedReportsConsidered: risk.approvedReportsConsidered,
  });

  destination.latestSafetyScore = risk.safetyScore;
  destination.latestRiskScore = risk.riskScore;
  destination.latestRiskLevel = risk.riskLevel;
  destination.lastAnalyzedAt = new Date();
  await destination.save();

  return { analysis, articles };
}

// POST /api/risk/analyze/:destinationId
exports.analyzeDestination = async (req, res, next) => {
  try {
    const destination = await Destination.findById(req.params.destinationId);
    if (!destination) return res.status(404).json({ success: false, message: 'Destination not found.' });

    const { analysis, articles } = await runAnalysis(destination);

    // Logged-in users get this saved to their personal history (last 20).
    if (req.user) {
      await recordHistoryEntry({
        userId: req.user._id,
        destination,
        safetyScore: analysis.safetyScore,
        riskScore: analysis.riskScore,
        riskLevel: analysis.riskLevel,
      });
    }

    res.json({ success: true, destination, analysis, articles });
  } catch (err) {
    next(err);
  }
};

// GET /api/risk/:destinationId  (latest cached analysis, no recompute)
exports.getLatestRisk = async (req, res, next) => {
  try {
    const analysis = await RiskAnalysis.findOne({ destination: req.params.destinationId }).sort({
      createdAt: -1,
    });
    if (!analysis) {
      return res.status(404).json({ success: false, message: 'No analysis found for this destination yet.' });
    }
    res.json({ success: true, analysis });
  } catch (err) {
    next(err);
  }
};

exports.runAnalysis = runAnalysis;
