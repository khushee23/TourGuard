const IncidentReport = require('../models/IncidentReport');

/**
 * Converts the count of recent approved reports into a small, controlled,
 * explainable risk contribution. A single report must never swing the
 * overall assessment to "dangerous" on its own.
 */
function reportCountToScore(count) {
  if (count <= 0) return 0;
  if (count <= 2) return 8; // small additional signal
  if (count <= 5) return 18; // moderate additional signal
  return 30; // stronger signal, still capped well below dominating the total
}

function scoreToRiskLevel(riskScore) {
  if (riskScore < 25) return 'LOW';
  if (riskScore < 50) return 'MODERATE';
  if (riskScore < 75) return 'HIGH';
  return 'SEVERE';
}

/**
 * Compute an explainable overall risk score for a destination.
 *
 * overall = newsRisk (0-100, weighted) + anomaly (0-100, weighted)
 *           + approvedReports (small controlled bump)
 * Each weighted component is clamped so no single source can dominate
 * unfairly, and the breakdown is always returned for transparency.
 */
async function computeRiskForDestination({
  destinationId,
  newsRiskScore = 0,
  anomalyScore = 0,
  newsSource = 'no-data',
  anomalySource = 'no-data',
  articlesAnalyzed = 0,
}) {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // last 30 days

  const approvedReportsCount = await IncidentReport.countDocuments({
    destination: destinationId,
    status: 'APPROVED',
    createdAt: { $gte: since },
  });

  // Previously news/anomaly were always weighted 50/30 regardless of whether
  // anomaly data actually existed. Since anomaly detection needs 5+ prior
  // analyses per destination, anomalyScore is 0 for essentially every
  // destination in practice - which meant 30% of the formula's weight was
  // permanently wasted on a signal that never fires, silently halving the
  // real-world impact of news risk. Fix: when there's no anomaly data,
  // redistribute its weight onto news instead of leaving it on the floor.
  const hasAnomalySignal = anomalySource !== 'no-data';
  const newsWeight = hasAnomalySignal ? 0.5 : 0.8;
  const anomalyWeight = hasAnomalySignal ? 0.3 : 0;

  const weightedNews = Math.min(newsRiskScore, 100) * newsWeight;
  const weightedAnomaly = Math.min(anomalyScore, 100) * anomalyWeight;
  const userReportScore = reportCountToScore(approvedReportsCount); // capped contribution

  let riskScore = Math.min(100, Math.round(weightedNews + weightedAnomaly + userReportScore));

  // A "0" contribution means very different things depending on why it's 0:
  // - no news articles were found for this destination at all, vs
  // - articles were found and analyzed and none looked concerning.
  // Surfacing this (dataQuality) lets the UI avoid presenting "we found
  // nothing" as if it were "we confirmed this place is safe".
  const hasNewsSignal = articlesAnalyzed > 0 && newsSource !== 'no-data';
  const hasAnyRealSignal = hasNewsSignal || hasAnomalySignal || approvedReportsCount > 0;

  // Previously, zero articles + zero anomaly data + zero reports produced
  // riskScore 0 -> safetyScore 100, i.e. "confirmed 100% safe" - which is
  // wrong: it's a total absence of evidence, not evidence of safety (e.g.
  // Delhi coming back with no matching news articles reads as a perfect
  // score next to a destination that happened to have one flagged article).
  // Cap the score so "we found nothing" can never look identical to "we
  // checked and it's clean".
  const UNKNOWN_DATA_SAFETY_CAP = 70;
  if (!hasAnyRealSignal) {
    riskScore = Math.max(riskScore, 100 - UNKNOWN_DATA_SAFETY_CAP);
  }

  const safetyScore = 100 - riskScore;
  const riskLevel = scoreToRiskLevel(riskScore);

  const dataQuality = {
    news: articlesAnalyzed === 0 ? 'no-articles-found' : newsSource, // 'ml' | 'heuristic' | 'no-articles-found'
    anomaly: anomalySource, // 'ml' | 'no-data'
    limited: !hasNewsSignal || anomalySource === 'no-data',
    insufficientData: !hasAnyRealSignal,
  };

  return {
    riskScore,
    safetyScore,
    riskLevel,
    approvedReportsConsidered: approvedReportsCount,
    dataQuality,
    explanation: {
      newsRiskScore: Math.round(newsRiskScore),
      anomalyScore: Math.round(anomalyScore),
      userReportScore,
      approvedReportsCount,
      articlesAnalyzed,
      weights: { news: newsWeight, anomaly: anomalyWeight, userReports: 'controlled/stepwise' },
      dataQuality,
      note:
        'User reports contribute a small, capped signal and never solely determine risk level. ' +
        'This score is a heuristic aid, not a guarantee of safety.',
    },
  };
}

module.exports = { computeRiskForDestination, scoreToRiskLevel, reportCountToScore };
