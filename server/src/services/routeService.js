import { AppError } from '../middleware/errorHandler.js';
import { logger } from '../config/logger.js';

/**
 * OSRM (Open Source Routing Machine) public instance.
 * Returns driving directions that follow real roads (not straight lines).
 * Suitable for demos; self-host OSRM for production traffic volumes.
 */
const OSRM_BASE = process.env.OSRM_BASE_URL || 'https://router.project-osrm.org';

/**
 * Compute a driving route between two points using OSRM.
 *
 * @param {number} startLon - Start longitude
 * @param {number} startLat - Start latitude
 * @param {number} endLon - End longitude
 * @param {number} endLat - End latitude
 * @returns {Promise<{ coordinates: [number, number][], distanceMeters: number, durationSeconds: number }>}
 */
export const computeDrivingRoute = async (startLon, startLat, endLon, endLat) => {
  const url = `${OSRM_BASE}/route/v1/driving/${startLon.toFixed(6)},${startLat.toFixed(6)};${endLon.toFixed(6)},${endLat.toFixed(6)}?overview=full&geometries=geojson`;

  let res;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  } catch (err) {
    logger.warn('OSRM request failed', { error: err.message });
    throw new AppError('Unable to compute route. Please try again later.', 502);
  }

  if (!res.ok) {
    logger.warn('OSRM returned error', { status: res.status, statusText: res.statusText });
    throw new AppError('Unable to compute route. Please try again later.', 502);
  }

  const data = await res.json();

  if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
    logger.warn('OSRM returned no route', { code: data.code, message: data.message });
    throw new AppError('No drivable route found between these locations.', 400);
  }

  const route = data.routes[0];
  // OSRM returns GeoJSON LineString coordinates as [lon, lat]
  const coordinates = route.geometry.coordinates;

  return {
    coordinates,
    distanceMeters: route.distance,
    durationSeconds: route.duration,
  };
};
