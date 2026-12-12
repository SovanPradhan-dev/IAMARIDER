import { randomBytes } from 'node:crypto';
import { Invitation } from '../models/Invitation.js';
import { Trip } from '../models/Trip.js';
import { TripMember } from '../models/TripMember.js';
import { User } from '../models/User.js';
import { Notification } from '../models/Notification.js';
import { AppError } from '../middleware/errorHandler.js';
import { logger } from '../config/logger.js';

const generateInviteToken = () => randomBytes(24).toString('base64url');

const DEFAULT_INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/**
 * Invite a user by email to join a trip. Only the trip leader can invite.
 */
export const inviteMember = async ({ tripId, inviterId, email }) => {
  const trip = await Trip.findById(tripId);
  if (!trip) throw new AppError('Trip not found', 404);
  if (trip.leaderId.toString() !== inviterId.toString()) {
    throw new AppError('Only the trip leader can invite members', 403);
  }

  const existingMember = await TripMember.findOne({ tripId, status: 'joined' }).populate('userId', 'email');
  if (existingMember && existingMember.userId.email === email) {
    throw new AppError('This email is already a member of the trip', 409);
  }

  const existingPending = await Invitation.findOne({
    tripId,
    email,
    status: 'pending',
    expiresAt: { $gt: new Date() },
  });
  if (existingPending) {
    throw new AppError('An invitation has already been sent to this email', 409);
  }

  const token = generateInviteToken();
  const expiresAt = new Date(Date.now() + DEFAULT_INVITE_TTL_MS);

  const invitation = await Invitation.create({
    tripId,
    inviterId,
    email,
    token,
    status: 'pending',
    expiresAt,
  });

  logger.info('invitation created', { tripId, email, inviterId, token: invitation._id });
  return invitation;
};

/**
 * List pending invitations for a trip. Only the trip leader can list.
 */
export const listTripInvitations = async (tripId, requesterId) => {
  const trip = await Trip.findById(tripId);
  if (!trip) throw new AppError('Trip not found', 404);
  if (trip.leaderId.toString() !== requesterId.toString()) {
    throw new AppError('Only the trip leader can view invitations', 403);
  }

  return Invitation.find({ tripId }).sort({ createdAt: -1 }).lean();
};

/**
 * Revoke a pending invitation. Only the trip leader can revoke.
 */
export const revokeInvitation = async (tripId, invitationId, requesterId) => {
  const trip = await Trip.findById(tripId);
  if (!trip) throw new AppError('Trip not found', 404);
  if (trip.leaderId.toString() !== requesterId.toString()) {
    throw new AppError('Only the trip leader can revoke invitations', 403);
  }

  const invitation = await Invitation.findOneAndUpdate(
    { _id: invitationId, tripId, status: 'pending' },
    { $set: { status: 'revoked' } },
    { new: true }
  );
  if (!invitation) throw new AppError('Invitation not found or already resolved', 404);

  logger.info('invitation revoked', { tripId, invitationId, email: invitation.email });
  return invitation;
};

/**
 * Accept an invitation using the token. Creates a TripMember if not already a member.
 */
export const acceptInvitation = async (token, userId) => {
  const invitation = await Invitation.findOne({ token, status: 'pending' }).populate('tripId');
  if (!invitation) throw new AppError('Invalid or expired invitation', 404);
  if (invitation.expiresAt <= new Date()) {
    invitation.status = 'expired';
    await invitation.save();
    throw new AppError('Invitation has expired', 410);
  }

  const trip = invitation.tripId;
  if (!['scheduled', 'active'].includes(trip.status)) {
    throw new AppError('This trip is no longer accepting members', 400);
  }

  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404);
  if (user.email !== invitation.email) {
    throw new AppError('This invitation was sent to a different email address', 403);
  }

  const existingMember = await TripMember.findOne({ tripId: trip._id, userId });
  if (existingMember?.status === 'joined') {
    invitation.status = 'accepted';
    invitation.acceptedBy = userId;
    await invitation.save();
    throw new AppError('You are already a member of this trip', 409);
  }

  // Check member limit
  const currentCount = await TripMember.countDocuments({ tripId: trip._id, status: 'joined' });
  if (currentCount >= trip.maxMembers) {
    throw new AppError('Trip has reached its member limit', 403);
  }

  await TripMember.create({ tripId: trip._id, userId, role: 'rider', status: 'joined' });
  await Trip.updateOne({ _id: trip._id, memberCount: { $gt: 1 } }, { $inc: { memberCount: 1 } });

  invitation.status = 'accepted';
  invitation.acceptedBy = userId;
  await invitation.save();

  // Notify trip members
  await Notification.create({
    userId,
    tripId: trip._id,
    type: 'new_participant',
    title: 'A rider joined',
    message: `${user.name} joined the trip via invitation.`,
  });

  logger.info('invitation accepted', { tripId: trip._id, email: invitation.email, userId });
  return { trip, invitation };
};

/**
 * Get a public invitation by token (for unauthenticated accept flow).
 */
export const getInvitationByToken = async (token) => {
  const invitation = await Invitation.findOne({ token, status: 'pending' }).lean();
  if (!invitation) throw new AppError('Invalid or expired invitation', 404);
  if (invitation.expiresAt <= new Date()) {
    await Invitation.updateOne({ _id: invitation._id, status: 'pending' }, { $set: { status: 'expired' } });
    throw new AppError('Invitation has expired', 410);
  }
  return invitation;
};
