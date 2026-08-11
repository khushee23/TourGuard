const axios = require('axios');

/**
 * Resolves an arbitrary place name (e.g. "Kerala", "London", "Chennai") to
 * coordinates + country using OpenStreetMap's free Nominatim API. No API key
 * required.
 *
 * This exists because the destinations collection is a small curated/seeded
 * list - searching only ever matched what someone had manually added, so
 * anything not in that list (a new city, a state, a less-common spot)
 * silently returned zero results with no indication why. This lets
 * listDestinations fall back to a live lookup and create the destination
 * on the fly instead of being capped at a fixed list.
 */
async function geocodePlace(query) {
  try {
    const response = await axios.get('https://nominatim.openstreetmap.org/search', {
      params: { q: query, format: 'json', limit: 1, addressdetails: 1 },
      headers: { 'User-Agent': 'TourGuard-App/1.0' },
      timeout: 5000,
    });

    const result = response.data && response.data[0];
    if (!result) return null;

    const address = result.address || {};

    return {
      name: address.city || address.town || address.state || address.county || result.display_name.split(',')[0],
      country: address.country || '',
      region: address.state || address.county || '',
      latitude: parseFloat(result.lat),
      longitude: parseFloat(result.lon),
      description: result.display_name,
    };
  } catch (err) {
    console.error('[geocode] Lookup failed:', err.message);
    return null;
  }
}

module.exports = { geocodePlace };
