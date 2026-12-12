import { useState } from 'react';
import { Mail, Send, X } from 'lucide-react';
import { inviteMember, listTripInvitations, revokeInvitation } from '../../lib/api';
import { toast } from '../common/Toast.jsx';

export default function InviteDialog({ tripId, onClose }) {
  const [email, setEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [invitations, setInvitations] = useState([]);
  const [open, setOpen] = useState(true);

  const loadInvitations = async () => {
    try {
      const { invitations } = await listTripInvitations(tripId);
      setInvitations(invitations);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to load invitations');
    }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setInviting(true);
    try {
      await inviteMember(tripId, email.trim());
      setEmail('');
      toast.success('Invitation sent');
      await loadInvitations();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to send invitation');
    } finally {
      setInviting(false);
    }
  };

  const handleRevoke = async (invitationId) => {
    if (!window.confirm('Revoke this invitation?')) return;
    try {
      await revokeInvitation(tripId, invitationId);
      toast.success('Invitation revoked');
      await loadInvitations();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to revoke invitation');
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setOpen(false)} />
      <div className="relative w-full max-w-md bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xl p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Invite riders</h2>
          <button
            type="button"
            onClick={() => { setOpen(false); onClose?.(); }}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleInvite} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Rider email address
            </label>
            <input
              type="email"
              placeholder="rider@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input w-full"
              disabled={inviting}
            />
          </div>
          <button
            type="submit"
            disabled={inviting || !email.trim()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-forest-700 px-4 py-3 text-sm font-extrabold text-white shadow-lg shadow-forest-900/15 transition hover:bg-forest-800 disabled:opacity-60"
          >
            {inviting ? 'Sending…' : <span><Send size={15} /> Send invitation</span>}
          </button>
        </form>

        {invitations.length > 0 && (
          <div className="mt-8 border-t border-slate-100 dark:border-slate-700 pt-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold uppercase tracking-[.15em] text-slate-400">
                Pending invitations
              </h3>
            </div>
            <div className="space-y-2">
              {invitations.map((inv) => {
                const expired = new Date(inv.expiresAt) <= new Date();
                return (
                  <div
                    key={inv._id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-700/50"
                  >
                    <div className="flex items-center gap-3">
                      <Mail size={14} className="text-slate-400" />
                      <div>
                        <p className="text-sm text-slate-900 dark:text-white">{inv.email}</p>
                        <p className="text-[10px] text-slate-400 dark:text-slate-500">
                          Expires {new Date(inv.expiresAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRevoke(inv._id)}
                      disabled={expired}
                      className="text-xs font-semibold text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 disabled:opacity-50"
                    >
                      {expired ? 'Expired' : 'Revoke'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
