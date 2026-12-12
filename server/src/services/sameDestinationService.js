import { User } from '../models/User.js';
import { TripMember } from '../models/TripMember.js';
import { LiveLocation } from '../models/LiveLocation.js';
import { AppError } from '../middleware/errorHandler.js';
import { logger } from '../config/logger.js';

/**
 * Maximum distance (meters) between two route polylines to be considered "same/almost same route".
 * ~500 meters means the routes pass near each other at some point.
 */
const ROUTE_PROXIMITY_METERS = 500;

/**
 * Haversine distance between two points in meters.
 */
const haversineMeters = (lat1, lon1, lat2, lon2) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
};

/**
 * Distance from a point to a line segment in meters.
 */
const pointToSegmentDistance = (pointLat, pointLon, segStartLat, segStartLon, segEndLat, segEndLon) => {
  const x = pointLon - segStartLon;
  const y = pointLat - segStartLat;
  const dx = segEndLon - segStartLon;
  const dy = segEndLat - segStartLat;

  const t = (x * dx + y * dy) / (dx * dx + dy * dy);
  const clampedT = Math.max(0, Math.min(1, t));

  const nearestLon = segStartLon + clampedT * dx;
  const nearestLat = segStartLat + clampedT * dy;

  return haversineMeters(pointLat, pointLon, nearestLat, nearestLon);
};

/**
 * Minimum distance between two polylines (arrays of [lon, lat] coordinates).
 * Samples points along polyline A and finds distance to polyline B.
 */
const polylineProximityMeters = (polyA, polyB, sampleEvery = 5) => {
  let minDistance = Infinity;

  for (let i = 0; i < polyA.length; i += sampleEvery) {
    const [aLon, aLat] = polyA[i];
    if (aLon == null || aLat == null) continue;

    for (let j = 0; j < polyB.length - 1; j++) {
      const [b1Lon, b1Lat] = polyB[j];
      const [b2Lon, b2Lat] = polyB[j + 1];
      if (b1Lon == null || b1Lat == null || b2Lon == null || b2Lat == null) continue;

      const dist = pointToSegmentDistance(aLat, aLon, b1Lat, b1Lon, b2Lat, b2Lon);
      if (dist < minDistance) minDistance = dist;
    }
  }

  return minDistance;
};

/**
 * Find riders who are going to the same/almost same route as the given user.
 * Matching criteria:
 *   1. Rider has opted in to visibility (shareWithSameDestinationRiders = true)
 *   2. Rider has an active trip with a computed route
 *   3. Rider's route passes within ROUTE_PROXIMITY_METERS of the user's route
 *   4. Rider is not the requesting user
 *
 * @param {string} userId - The requesting user's ID
 * @param {number} limit - Max results
 * @returns {Promise<Array<{ rider, trip, location, distanceMeters, routeDistanceMeters }>>}
 */
export const findSameRouteRiders = async (userId, limit = 20) => {
  const user = await User.findById(userId).lean();
  if (!user) throw new AppError('User not found', 404);

  // Get the user's active trips with routes
  const memberships = await TripMember.find({
    userId,
    status: 'joined',
  })
    .populate({
      path: 'tripId',
      match: { status: 'active' },
      select: 'route routeDistanceMeters destination tripCode name leaderId',
    })
    .lean();

  const userActiveTrips = memberships
    .filter((m) => m.tripId && m.tripId.route && m.tripId.route.coordinates)
    .map((m) => m.tripId);

  if (userActiveTrips.length === 0) return [];

  // Find all opted-in users with active trips that have routes
  const potentialRiders = await User.find({
    _id: { $ne: userId },
    $or: [
      { 'visibilityPreferences.shareWithSameDestinationRiders': true },
      { 'visibilityPreferences.shareWithSameDestinationRiders': { $exists: false } },
    ],
  })
    .select('name email avatarUrl visibilityPreferences')
    .lean();

  if (potentialRiders.length === 0) return [];

  // Get their active trips with routes
  const riderMemberships = await TripMember.find({
    userId: { $in: potentialRiders.map((r) => r._id) },
    status: 'joined',
  })
    .populate({
      path: 'tripId',
      match: { status: 'active', route: { $exists: true } },
      select: 'route routeDistanceMeters destination tripCode name',
    })
    .lean();

  // Build map: riderId -> array of trips with routes
  const riderTrips = {};
  riderMemberships.forEach((m) => {
    const riderId = m.userId._id || m.userId;
    if (m.tripId && m.tripId.route && m.tripId.route.coordinates) {
      if (!riderTrips[riderId]) riderTrips[riderId] = [];
      riderTrips[riderId].push(m.tripId);
    }
  });

  // Find riders whose route is near any of the user's routes
  const matchingRiders = [];
  for (const rider of potentialRiders) {
    const riderId = rider._id.toString();
    const trips = riderTrips[riderId] || [];

    for (const trip of trips) {
      for (const userTrip of userActiveTrips) {
        const routeDist = polylineProximityMeters(
          userTrip.route.coordinates,
          trip.route.coordinates
        );

        if (routeDist <= ROUTE_PROXIMITY_METERS) {
          // Get the rider's live location
          const liveLocation = await LiveLocation.findOne({
            userId: riderId,
          }).lean();

          if (liveLocation && liveLocation.location) {
            matchingRiders.push({
              rider: {
                _id: riderId,
                name: rider.name,
                email: rider.email,
                avatarUrl: rider.avatarUrl,
              },
              trip: {
                _id: trip._id,
                tripCode: trip.tripCode,
                name: trip.name,
              },
              location: {
                coordinates: liveLocation.location.coordinates,
                updatedAt: liveLocation.updatedAt,
                accuracyMeters: liveLocation.accuracyMeters,
              },
              routeDistanceMeters: Math.round(routeDist),
            });
          }
          break; // One matching route per rider-trip pair is enough
        }
      }
    }
  }

  // Sort by route distance (closest route first)
  matchingRiders.sort((a, b) => a.routeDistanceMeters - b.routeDistanceMeters);

  logger.info('same route riders found', {
    userId,
    count: matchingRiders.length,
  });

  return matchingRiders.slice(0, limit);
};
