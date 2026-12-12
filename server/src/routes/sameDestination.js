import { Router } from 'express';
import { z } from 'zod';
import { catchAsync } from '../utils/catchAsync.js';
import { getSameDestinationRidersHandler } from '../controllers/sameDestinationController.js';
import { authenticate } from '../middleware/auth.js';
import { validateQuery } from '../middleware/validation.js';

const router = Router();

router.get(
  '/users/same-destination-riders',
  authenticate,
  validateQuery(
    z.object({
      limit: z.coerce.number().int().min(1).max(50).default(20),
    })
  ),
  catchAsync(getSameDestinationRidersHandler)
);

export default router;
