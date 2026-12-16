import React, { useMemo, useState } from 'react';
import { can, type Role } from '@pagecraft/permissions';
import { Shield, UserPlus, Users } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { apiRequest } from '../lib/api';
import { useAuthStore } from '../stores/authStore';
import { useToast } from '../components/ToastProvider';

export const TeamPage: React.FC = () => {
  const { user, workspaces, activeWorkspaceId, refreshSessionUser } = useAuthStore();
  const { notify } = useToast();
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'editor' | 'viewer'>('editor');
  const [inviting, setInviting] = useState(false);

  const activeWorkspace: any = workspaces.find((w: any) => (w._id || w.id) === activeWorkspaceId) || workspaces[0];
  const effectiveRole: Role = useMemo(() => {
    if (!user) return 'viewer';
    if (user.role === 'super_admin' || user.role === 'admin') return user.role;
    const m = (activeWorkspace?.members || []).find((x: any) => String(x.userId) === String(user.id));
    return (m?.role as Role) || 'owner';
  }, [user, activeWorkspace]);

  const canInvite = can(effectiveRole, 'workspace:invite');

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId || !canInvite) return;
    setInviting(true);
    try {
      await apiRequest(`/workspaces/${activeWorkspaceId}/invites`, {
        method: 'POST',
        body: { email: inviteEmail.trim(), role: inviteRole },
      });
      notify('success', 'Collaborator added', `${inviteEmail} now has ${inviteRole} access.`);
      setInviteEmail('');
      await refreshSessionUser();
    } catch (err: any) {
      notify('error', 'Invite failed', err?.message || 'Could not add team member');
    } finally {
      setInviting(false);
    }
  };

  return (
    <AppShell pageTitle="Workspace Team">
      <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="font-editorial text-3xl text-[#191A16] flex items-center gap-2.5">
            <Users className="w-6 h-6 text-[#777B52]" /> Workspace Team & Permissions
          </h1>
          <p className="text-xs text-[#4D4F40] mt-1">
            Workspace: <span className="font-semibold text-[#191A16]">{activeWorkspace?.name || 'Personal'}</span> · Your role:{' '}
            <span className="uppercase font-bold text-[#777B52]">{effectiveRole}</span>
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#191A16]">
              <UserPlus className="w-4 h-4 text-[#777B52]" /> Invite Collaborator
            </div>
            {canInvite ? (
              <form onSubmit={handleInvite} className="space-y-3">
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="collaborator@domain.com (existing Pagecraft user)"
                  className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3.5 py-2.5 text-xs text-[#191A16]"
                />
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as 'editor' | 'viewer')}
                    className="rounded-xl border border-[#E7E0D0] bg-[#FFF8E8] px-3 py-2 text-xs text-[#191A16]"
                  >
                    <option value="editor">Editor (Edit & Publish)</option>
                    <option value="viewer">Viewer (Read Only)</option>
                  </select>
                  <button
                    type="submit"
                    disabled={inviting}
                    className="flex-1 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold py-2 px-4"
                  >
                    {inviting ? 'Inviting...' : 'Add Member'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="rounded-2xl border border-[#E7E0D0] bg-[#FAF6EA] p-4 text-xs text-[#4D4F40] flex items-start gap-2">
                <Shield className="w-4 h-4 text-[#777B52] shrink-0 mt-0.5" />
                <span>Only workspace Owners or Administrators can invite new collaborators.</span>
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-3">
            <h2 className="text-sm font-semibold text-[#191A16]">
              Active Members ({activeWorkspace?.members?.length || 1})
            </h2>
            <div className="space-y-2">
              {(activeWorkspace?.members || []).map((m: any, idx: number) => {
                const selfId = user?.id || (user as any)?._id;
                const isSelf = Boolean(selfId && String(m.userId) === String(selfId)) || (activeWorkspace?.members?.length === 1 && m.role === 'owner' && Boolean(user));
                const label = isSelf
                  ? `${user!.name} (${user!.email}) — You`
                  : m.email || m.name || `Member ${String(m.userId).slice(-6)}`;
                return (
                  <div
                    key={m.userId || idx}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#FAF6EA] border border-[#E7E0D0] text-xs"
                  >
                    <span className="font-medium text-[#191A16] truncate">{label}</span>
                    <span className="uppercase text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#777B52] text-[#FFF8E8] shrink-0">
                      {m.role}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
};
