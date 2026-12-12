import { Router } from 'express';
import { catchAsync } from '../utils/catchAsync.js';
import {
  inviteHandler,
  listInvitationsHandler,
  revokeHandler,
  acceptHandler,
  getPublicInvitationHandler,
} from '../controllers/invitationController.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody, validateParams } from '../middleware/validation.js';
import { inviteSchema, invitationParamSchema, invitationTokenParamSchema } from '../validators/trip.js';

const router = Router();

// Invite a member by email (leader only)
router.post(
  '/:tripId/invite',
  authenticate,
  validateParams(invitationParamSchema),
  validateBody(inviteSchema),
  catchAsync(inviteHandler)
);

// List pending invitations for a trip (leader only)
router.get(
  '/:tripId/invitations',
  authenticate,
  validateParams(invitationParamSchema),
  catchAsync(listInvitationsHandler)
);

// Revoke a pending invitation (leader only)
router.delete(
  '/:tripId/invitations/:invitationId',
  authenticate,
  validateParams(invitationParamSchema),
  catchAsync(revokeHandler)
);

// Accept an invitation via token (authenticated)
router.post(
  '/invitations/:token/accept',
  authenticate,
  validateParams(invitationTokenParamSchema),
  catchAsync(acceptHandler)
);

// Get public invitation info by token (unauthenticated, for preview)
router.get(
  '/invitations/:token',
  validateParams(invitationTokenParamSchema),
  catchAsync(getPublicInvitationHandler)
);

export default router;
