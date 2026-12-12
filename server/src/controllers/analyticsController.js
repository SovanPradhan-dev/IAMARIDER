import { getTripAnalytics } from '../services/analyticsService.js';

export const getAnalyticsHandler = async (req, res) => {
  const { tripId } = req.validatedParams;
  const analytics = await getTripAnalytics(tripId, req.user.userId);
  res.json({ analytics });
};
