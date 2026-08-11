const axios = require('axios');

/**
 * Calls the external ML microservice (see /ml-service) which runs a zero-shot
 * classification model over article text to produce a 0-100 "news risk"
 * signal and anomaly information.
 *
 * BUG FIX: previously, whenever ML_SERVICE_URL wasn't set (which is the case
 * out of the box - backend/.env ships empty) or the service was unreachable,
 * this silently returned newsRiskScore: 0. Since the ML microservice requires
 * a separate Python/FastAPI/torch process most people won't have running,
 * that fallback fired on effectively every request - which is why the
 * safety score always came out as 100 (riskScore = 0 * weights = 0, so
 * safetyScore = 100 - 0). A "we don't know" result was being treated as
 * "confirmed safe", which is misleading.
 *
 * Fix: when the ML microservice isn't available, fall back to a lightweight
 * local keyword-based heuristic instead of a flat 0, so the score actually
 * reflects what's in the news. The response also now reports which source
 * produced the score (`source: 'ml' | 'heuristic' | 'no-data'`) so callers
 * (and the UI) can be transparent about confidence instead of presenting a
 * heuristic guess as if it were the full ML pipeline.
 */

// Keyword groups roughly mirror the ML service's RISK_LABELS, weighted by how
// strongly each tends to indicate real tourist-safety risk when it appears in
// a headline/description.
const KEYWORD_WEIGHTS = [
  { weight: 100, words: ['terror', 'terrorist', 'bomb', 'bombing', 'explosion', 'gunman', 'shooting', 'shooter', 'hostage', 'militant attack'] },
  { weight: 85, words: ['murder', 'killed', 'kidnap', 'kidnapping', 'abduct', 'stabbing', 'stabbed', 'riot', 'riots', 'gang violence'] },
  { weight: 65, words: ['assault', 'robbery', 'armed robbery', 'mugging', 'carjack', 'violence', 'unrest', 'curfew', 'protest turns violent', 'clashes'] },
  { weight: 50, words: ['earthquake', 'tsunami', 'cyclone', 'hurricane', 'landslide', 'flood', 'flooding', 'wildfire', 'evacuation', 'evacuate', 'volcanic'] },
  { weight: 40, words: ['theft', 'stolen', 'pickpocket', 'scam', 'scammed', 'fraud', 'protest', 'strike', 'demonstration', 'road closure'] },
  { weight: 30, words: ['outbreak', 'disease', 'health warning', 'travel advisory', 'travel warning', 'unsafe', 'danger', 'warning issued'] },
  { weight: 15, words: ['accident', 'crash', 'delay', 'delayed', 'disruption'] },
];

function heuristicScoreForText(text) {
  const lower = text.toLowerCase();
  let best = 0;
  for (const group of KEYWORD_WEIGHTS) {
    for (const word of group.words) {
      if (lower.includes(word)) {
        best = Math.max(best, group.weight);
      }
    }
  }
  return best;
}

// Compresses an individual article's score before combining. Plain OR-combine
// treats every score at full strength, which made a single moderate article
// (e.g. 65, "theft/scam") drop the final score almost as hard as a severe one
// (100, "terror/bomb"). Raising to a power > 1 squashes lower/moderate scores
// proportionally more than high ones - e.g. with SEVERITY_EXPONENT=2:
//   65 -> 42.25 (noticeably softened)
//   40 -> 16    (softened a lot)
//   100 -> 100  (unchanged - severe stays severe)
const SEVERITY_EXPONENT = 2;

function compressScore(score) {
  const normalized = Math.min(Math.max(score, 0), 100) / 100;
  return Math.pow(normalized, SEVERITY_EXPONENT) * 100;
}

function heuristicClassify(articles) {
  const perArticle = articles.map((text) => heuristicScoreForText(text));
  const nonZero = perArticle.filter((s) => s > 0);

  // Previously this averaged all article scores together, which meant a
  // single genuinely concerning article (e.g. score 65) got diluted down to
  // almost nothing by nine unrelated ones (e.g. 65/10 = 6.5). Combining with
  // "probabilistic OR" instead means one strong signal stays strong -
  // combined = 100 * (1 - product(1 - compress(score_i)/100)) - while
  // severity compression (see compressScore) keeps moderate articles from
  // hitting almost as hard as severe ones.
  const combined = combineScoresOr(perArticle);

  return {
    newsRiskScore: Math.round(combined * 100) / 100,
    labels: perArticle.map((score, i) => ({
      label: score > 0 ? 'possible safety concern (keyword match)' : 'no keyword match',
      score,
    })),
    flaggedCount: nonZero.length,
    source: 'heuristic',
  };
}

function combineScoresOr(scores) {
  if (!scores.length) return 0;
  const survivalProduct = scores.reduce((acc, s) => acc * (1 - compressScore(s) / 100), 1);
  return (1 - survivalProduct) * 100;
}

async function classifyArticles(articles) {
  const mlUrl = process.env.ML_SERVICE_URL;

  if (!articles || articles.length === 0) {
    return { newsRiskScore: 0, labels: [], source: 'no-data' };
  }

  const texts = articles.map((a) => `${a.title || ''}. ${a.description || ''}`);

  if (!mlUrl) {
    // No ML microservice configured - use the local heuristic instead of a
    // misleading flat 0.
    return heuristicClassify(texts);
  }

  try {
    const classifyTimeoutMs = Number(process.env.ML_CLASSIFY_TIMEOUT_MS) || 6000;
    const response = await axios.post(`${mlUrl}/classify`, { articles: texts }, { timeout: classifyTimeoutMs });
    return { ...response.data, source: 'ml' };
  } catch (err) {
    console.error('[ml] ML service unavailable, falling back to heuristic scoring:', err.message);
    return heuristicClassify(texts);
  }
}

async function getAnomalyScore(destinationId) {
  const mlUrl = process.env.ML_SERVICE_URL;
  if (!mlUrl) return { anomalyScore: 0, insufficientData: true, source: 'no-data' };

  try {
    const response = await axios.get(`${mlUrl}/anomaly/${destinationId}`, { timeout: 6000 });
    return { ...response.data, source: 'ml' };
  } catch (err) {
    console.error('[ml] Anomaly service unavailable, using fallback:', err.message);
    return { anomalyScore: 0, insufficientData: true, source: 'no-data' };
  }
}

module.exports = { classifyArticles, getAnomalyScore, heuristicScoreForText };
