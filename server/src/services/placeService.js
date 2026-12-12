import { AppError } from '../middleware/errorHandler.js';
import { logger } from '../config/logger.js';

/**
 * Search for places by name using OpenStreetMap Nominatim (free, no API key).
 * Returns structured results with lat/lon and display name.
 *
 * @param {string} query - Place name or address to search
 * @param {number} limit - Max results
 * @returns {Promise<Array<{ place_id, lat, lon, display_name, type, class, boundingbox }>>}
 */
export const searchPlaces = async (query, limit = 10) => {
  if (!query || query.trim().length < 2) {
    return [];
  }

  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', query.trim());
  url.searchParams.set('format', 'json');
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('addressdetails', '1');

  let res;
  try {
    res = await fetch(url.toString(), {
      headers: {
        'Accept-Language': 'en',
        'User-Agent': 'RideTogether/1.0 (contact@ridetogether.example)',
      },
      signal: AbortSignal.timeout(10000),
    });
  } catch (err) {
    logger.warn('Nominatim search failed', { query, error: err.message });
    throw new AppError('Place search is temporarily unavailable.', 502);
  }

  if (!res.ok) {
    logger.warn('Nominatim returned error', { status: res.status, query });
    throw new AppError('Place search is temporarily unavailable.', 502);
  }

  const data = await res.json();
  return data.map((place) => ({
    placeId: place.place_id,
    lat: parseFloat(place.lat),
    lon: parseFloat(place.lon),
    displayName: place.display_name,
    type: place.type,
    class: place.class,
    boundingBox: place.boundingbox,
  }));
};

/**
 * Reverse geocode a lat/lon to a place name.
 */
export const reverseGeocode = async (lat, lon) => {
  const url = new URL('https://nominatim.openstreetmap.org/reverse');
  url.searchParams.set('lat', String(lat));
  url.searchParams.set('lon', String(lon));
  url.searchParams.set('format', 'json');
  url.searchParams.set('zoom', '18');

  let res;
  try {
    res = await fetch(url.toString(), {
      headers: {
        'Accept-Language': 'en',
        'User-Agent': 'RideTogether/1.0 (contact@ridetogether.example)',
      },
      signal: AbortSignal.timeout(10000),
    });
  } catch (err) {
    logger.warn('Nominatim reverse failed', { lat, lon, error: err.message });
    return null;
  }

  if (!res.ok) return null;
  const data = await res.json();
  return data.display_name || null;
};
