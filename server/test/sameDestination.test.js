import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { User } from '../src/models/User.js';
import { Trip } from '../src/models/Trip.js';
import { TripMember } from '../src/models/TripMember.js';
import { LiveLocation } from '../src/models/LiveLocation.js';
import { findSameRouteRiders } from '../src/services/sameDestinationService.js';
import { startTestServer, stopTestServer, createUserAndToken } from './helpers.js';

describe('Same-destination riders', async () => {
  before(async () => {
    await startTestServer();
  });

  after(async () => {
    await stopTestServer();
  });

  it('includes legacy users with no visibility preference but excludes explicit opt-outs', async () => {
    const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const { user: requester } = await createUserAndToken({
      name: 'Requester',
      email: `requester-${suffix}@example.com`,
    });
    const { user: legacyRider } = await createUserAndToken({
      name: 'Legacy Rider',
      email: `legacy-${suffix}@example.com`,
    });
    const { user: optedOutRider } = await createUserAndToken({
      name: 'Opted Out Rider',
      email: `opted-out-${suffix}@example.com`,
    });

    await User.collection.updateOne(
      { _id: legacyRider._id },
      { $unset: { visibilityPreferences: '' } }
    );
    await User.updateOne(
      { _id: optedOutRider._id },
      { $set: { 'visibilityPreferences.shareWithSameDestinationRiders': false } }
    );

    const coordinates = [[88.3639, 22.5726], [87.5115, 22.2503]];
    const createActiveTrip = async (user, tripCode) => {
      const trip = await Trip.create({
        tripCode,
        name: 'Shared Route',
        createdBy: user._id,
        leaderId: user._id,
        status: 'active',
        route: { type: 'LineString', coordinates },
      });
      await TripMember.create({ tripId: trip._id, userId: user._id, role: 'leader' });
      return trip;
    };

    await createActiveTrip(requester, `RT-REQ-${suffix}`);
    const legacyTrip = await createActiveTrip(legacyRider, `RT-LEG-${suffix}`);
    const optedOutTrip = await createActiveTrip(optedOutRider, `RT-OUT-${suffix}`);

    for (const [user, trip] of [[legacyRider, legacyTrip], [optedOutRider, optedOutTrip]]) {
      await LiveLocation.create({
        userId: user._id,
        tripId: trip._id,
        location: { type: 'Point', coordinates: [88.1, 22.4] },
      });
    }

    const riders = await findSameRouteRiders(requester._id.toString());

    assert.deepEqual(riders.map(({ rider }) => rider._id), [legacyRider._id.toString()]);
  });
});
