import { findSameRouteRiders } from '../services/sameDestinationService.js';

export const getSameDestinationRidersHandler = async (req, res) => {
  const { limit = 20 } = req.validatedQuery || {};
  const riders = await findSameRouteRiders(req.user.userId, limit);
  res.json({ riders });
};
