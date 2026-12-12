import { Router } from 'express';
import { z } from 'zod';
import { catchAsync } from '../utils/catchAsync.js';
import { searchPlacesHandler } from '../controllers/placeController.js';
import { authenticate } from '../middleware/auth.js';
import { validateQuery } from '../middleware/validation.js';

const router = Router();

router.get(
  '/places/search',
  authenticate,
  validateQuery(
    z.object({
      q: z.string().trim().min(2, 'Search query must be at least 2 characters'),
      limit: z.coerce.number().int().min(1).max(20).default(10),
    })
  ),
  catchAsync(searchPlacesHandler)
);

export default router;
