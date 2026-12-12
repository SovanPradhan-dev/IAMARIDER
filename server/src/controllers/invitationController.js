import {
  inviteMember,
  listTripInvitations,
  revokeInvitation,
  acceptInvitation,
  getInvitationByToken,
} from '../services/invitationService.js';

export const inviteHandler = async (req, res) => {
  const { tripId } = req.validatedParams;
  const { email } = req.validatedBody;
  const invitation = await inviteMember({ tripId, inviterId: req.user.userId, email });
  res.status(201).json({ invitation });
};

export const listInvitationsHandler = async (req, res) => {
  const { tripId } = req.validatedParams;
  const invitations = await listTripInvitations(tripId, req.user.userId);
  res.json({ invitations });
};

export const revokeHandler = async (req, res) => {
  const { tripId, invitationId } = req.validatedParams;
  await revokeInvitation(tripId, invitationId, req.user.userId);
  res.json({ message: 'Invitation revoked' });
};

export const acceptHandler = async (req, res) => {
  const { token } = req.validatedParams;
  const { trip, invitation } = await acceptInvitation(token, req.user.userId);
  res.json({ trip, invitation });
};

export const getPublicInvitationHandler = async (req, res) => {
  const { token } = req.validatedParams;
  const invitation = await getInvitationByToken(token);
  res.json({ invitation });
};
