import { Router } from 'express';
import { catchAsync } from '../utils/catchAsync.js';
import { getAnalyticsHandler } from '../controllers/analyticsController.js';
import { authenticate } from '../middleware/auth.js';
import { validateParams } from '../middleware/validation.js';
import { tripIdParamSchema } from '../validators/trip.js';

const router = Router();

router.get(
  '/:tripId/analytics',
  authenticate,
  validateParams(tripIdParamSchema),
  catchAsync(getAnalyticsHandler)
);

export default router;
