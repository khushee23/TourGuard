const axios = require('axios');

const NEWSDATA_URL = 'https://newsdata.io/api/1/latest';

// NewsData.io's `country` filter requires an ISO 3166-1 alpha-2 code (e.g. "in"),
// but Destination.country is stored as a human-readable name (e.g. "India") for
// display purposes. Previously the code only accepted values that were *already*
// 2-letter codes, so every real destination (country: "India", "Thailand", ...)
// silently skipped the country filter entirely and searched with `q=<name>` alone
// - which matches the destination name anywhere in the world (e.g. a "Georgia"
// search pulling in US-state news, or "Delhi" matching an unrelated person named
// Delhi). This table + resolver fixes that so results are actually scoped to the
// right country. Extend as new destination countries are seeded.
const COUNTRY_NAME_TO_ISO = {
  india: 'in',
  'united states': 'us',
  'united states of america': 'us',
  usa: 'us',
  'united kingdom': 'gb',
  uk: 'gb',
  france: 'fr',
  germany: 'de',
  spain: 'es',
  italy: 'it',
  japan: 'jp',
  china: 'cn',
  australia: 'au',
  canada: 'ca',
  brazil: 'br',
  mexico: 'mx',
  thailand: 'th',
  indonesia: 'id',
  singapore: 'sg',
  'united arab emirates': 'ae',
  uae: 'ae',
  nepal: 'np',
  'sri lanka': 'lk',
  bangladesh: 'bd',
  pakistan: 'pk',
  maldives: 'mv',
  vietnam: 'vn',
  malaysia: 'my',
  philippines: 'ph',
  turkey: 'tr',
  egypt: 'eg',
  'south africa': 'za',
  greece: 'gr',
  portugal: 'pt',
  netherlands: 'nl',
  switzerland: 'ch',
  peru: 'pe',
  argentina: 'ar',
  colombia: 'co',
  'south korea': 'kr',
  'new zealand': 'nz',
};

function resolveIsoCountryCode(countryCode) {
  if (typeof countryCode !== 'string' || !countryCode.trim()) return null;

  const trimmed = countryCode.trim();

  // Already a 2-letter ISO code (e.g. "IN", "us").
  if (/^[a-zA-Z]{2}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }

  return COUNTRY_NAME_TO_ISO[trimmed.toLowerCase()] || null;
}

async function requestArticles(params) {
  console.log('[news] Request params:', { ...params, apikey: '***' });

  const response = await axios.get(NEWSDATA_URL, { params, timeout: 8000 });
  const results = response.data && response.data.results ? response.data.results : [];

  // NewsData.io returns 200 with an empty `results` array (not an error) for
  // a genuinely-no-match query, for a rate-limited/credit-exhausted account,
  // or for other soft-failure cases. Logging status + totalResults here
  // makes those distinguishable after the fact instead of just seeing
  // "0 articles" with no way to tell why.
  console.log('[news] Response status:', response.data?.status, '| totalResults:', response.data?.totalResults, '| returned:', results.length);

  return results.map((a) => ({
    title: a.title,
    link: a.link,
    description: a.description,
    pubDate: a.pubDate,
    sourceId: a.source_id,
  }));
}

/**
 * Fetch news specific to a destination. Location relevance comes from two
 * things working together, both of which were previously broken:
 *   1. The article must be scoped to the destination's country (fixed via
 *      resolveIsoCountryCode above).
 *   2. The destination name must appear in the article TITLE (qInTitle),
 *      not just anywhere in the body/metadata (q) - title matches are what
 *      actually keep results specific to the place instead of any article
 *      that mentions the word in passing.
 * If a strict title+country search comes back empty (common for smaller
 * towns/regions with sparse title-level coverage), we relax step-by-step
 * instead of jumping straight to an unscoped global keyword search.
 */
async function fetchNewsForDestination(destinationName, countryCode) {
  const apiKey = process.env.NEWSDATA_API_KEY;

  if (!apiKey) {
    console.warn('[news] NEWSDATA_API_KEY not set - skipping live news fetch.');
    return [];
  }

  if (!destinationName || !destinationName.trim()) return [];

  const isoCountry = resolveIsoCountryCode(countryCode);

  const baseParams = {
    apikey: apiKey,
    language: 'en',
    size: 10,
    removeduplicate: 1,
  };

  if (isoCountry) {
    baseParams.country = isoCountry;
  }

  try {
    // Tier 1: strict - title must contain the destination name, scoped to country.
    let results = await requestArticles({ ...baseParams, qInTitle: destinationName });

    // Tier 2: relax from title-only to full-text/description match, still
    // scoped to the destination's country.
    if (results.length === 0) {
      console.log(`[news] Tier 1 (title match) returned 0 results for "${destinationName}" - trying tier 2 (broad match).`);
      results = await requestArticles({ ...baseParams, q: destinationName });
    }

    return results;
  } catch (err) {
    console.error('[news] Failed to fetch news:', err.message);
    console.error('[news] Status:', err.response?.status);
    console.error('[news] Response:', err.response?.data);
    return [];
  }
}

module.exports = { fetchNewsForDestination, resolveIsoCountryCode };
