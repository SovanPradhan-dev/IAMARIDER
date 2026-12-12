import { LocationHistory } from '../models/LocationHistory.js';
import { Trip } from '../models/Trip.js';
import { TripMember } from '../models/TripMember.js';
import { AppError } from '../middleware/errorHandler.js';
import { logger } from '../config/logger.js';

const EARTH_RADIUS_KM = 6371;

/**
 * Haversine distance between two points in kilometers.
 */
const haversineKm = (lat1, lon1, lat2, lon2) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
};

/**
 * Default fuel consumption: 8 liters per 100 km.
 * Default fuel price: $1.50 per liter.
 */
const DEFAULT_FUEL_CONSUMPTION_L_PER_100KM = 8;
const DEFAULT_FUEL_PRICE_PER_LITER = 1.5;

/**
 * Compute trip analytics from location history samples.
 */
export const getTripAnalytics = async (tripId, userId) => {
  const membership = await TripMember.findOne({ tripId, userId }).lean();
  if (!membership) throw new AppError('Not a member of this trip', 403);

  const trip = await Trip.findById(tripId).lean();
  if (!trip) throw new AppError('Trip not found', 404);

  const history = await LocationHistory.find({ tripId })
    .sort({ recordedAt: 1 })
    .lean();

  if (history.length === 0) {
    return {
      tripId,
      trip,
      totalDistanceKm: 0,
      durationMinutes: 0,
      averageSpeedKmh: 0,
      maxSpeedKmh: 0,
      fuelEstimateLiters: 0,
      fuelEstimateCost: 0,
      sampleCount: 0,
      firstSample: null,
      lastSample: null,
    };
  }

  let totalDistanceKm = 0;
  let maxSpeedKmh = 0;
  let validSpeedSamples = 0;
  let speedSumKmh = 0;

  for (let i = 1; i < history.length; i++) {
    const prev = history[i - 1];
    const curr = history[i];

    if (
      prev.location?.coordinates &&
      curr.location?.coordinates &&
      prev.location.coordinates.length === 2 &&
      curr.location.coordinates.length === 2
    ) {
      // MongoDB GeoJSON stores [longitude, latitude]
      const [prevLon, prevLat] = prev.location.coordinates;
      const [currLon, currLat] = curr.location.coordinates;

      const dist = haversineKm(prevLat, prevLon, currLat, currLon);
      totalDistanceKm += dist;

      const timeDiffMs = new Date(curr.recordedAt).getTime() - new Date(prev.recordedAt).getTime();
      if (timeDiffMs > 0) {
        const speedKmh = (dist / (timeDiffMs / 1000 / 3600));
        maxSpeedKmh = Math.max(maxSpeedKmh, speedKmh);
        speedSumKmh += speedKmh;
        validSpeedSamples++;
      }
    }
  }

  const firstSample = history[0];
  const lastSample = history[history.length - 1];
  const durationMinutes =
    (new Date(lastSample.recordedAt).getTime() - new Date(firstSample.recordedAt).getTime()) /
    1000 /
    60;
  const averageSpeedKmh = validSpeedSamples > 0 ? speedSumKmh / validSpeedSamples : 0;

  const fuelEstimateLiters = (totalDistanceKm / 100) * DEFAULT_FUEL_CONSUMPTION_L_PER_100KM;
  const fuelEstimateCost = fuelEstimateLiters * DEFAULT_FUEL_PRICE_PER_LITER;

  logger.info('trip analytics computed', { tripId, userId, totalDistanceKm, durationMinutes });

  return {
    tripId,
    trip,
    totalDistanceKm: Math.round(totalDistanceKm * 100) / 100,
    durationMinutes: Math.round(durationMinutes),
    averageSpeedKmh: Math.round(averageSpeedKmh * 10) / 10,
    maxSpeedKmh: Math.round(maxSpeedKmh * 10) / 10,
    fuelEstimateLiters: Math.round(fuelEstimateLiters * 10) / 10,
    fuelEstimateCost: Math.round(fuelEstimateCost * 100) / 100,
    sampleCount: history.length,
    firstSample: firstSample.recordedAt,
    lastSample: lastSample.recordedAt,
  };
};
