import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Copy,
  Trash2,
  RotateCcw,
  ExternalLink,
  BarChart3,
  Edit3,
  Users,
  Loader2,
  CheckCircle2,
  AlertCircle,
  FolderOpen,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuthStore } from '../stores/authStore';
import { apiRequest } from '../lib/api';
import { useToast } from '../components/ToastProvider';
import { normalizeSlug } from '@pagecraft/validation';

interface PortfolioSummary {
  _id: string;
  title: string;
  slug: string;
  isPublished: boolean;
  updatedAt: string;
  pages: any[];
  workspaceId: string;
}

interface TrashEntry {
  _id: string;
  originalPortfolioId: string;
  originalSlug: string;
  title: string;
  deletedAt: string;
  expiresAt: string;
}

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, workspaces, activeWorkspaceId, refreshSessionUser } = useAuthStore();
  const { notify } = useToast();

  const [tab, setTab] = useState<'active' | 'trash' | 'team'>('active');
  const [createOpen, setCreateOpen] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [slugInput, setSlugInput] = useState('');
  const [slugCheck, setSlugCheck] = useState<{
    checking: boolean;
    available?: boolean;
    message?: string;
  }>({ checking: false });
  const [creating, setCreating] = useState(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'editor' | 'viewer'>('editor');
  const [inviting, setInviting] = useState(false);

  const portfoliosQuery = useQuery({
    queryKey: ['portfolios', activeWorkspaceId],
    queryFn: () =>
      apiRequest<PortfolioSummary[]>(
        activeWorkspaceId ? `/portfolios?workspaceId=${activeWorkspaceId}` : '/portfolios'
      ),
    enabled: Boolean(user),
  });

  const trashQuery = useQuery({
    queryKey: ['trash', activeWorkspaceId],
    queryFn: () => apiRequest<TrashEntry[]>('/trash'),
    enabled: Boolean(user && tab === 'trash'),
  });

  const activeWorkspace: any = workspaces.find(
    (w: any) => (w._id || w.id) === activeWorkspaceId
  );

  // Live debounced slug availability check
  useEffect(() => {
    const clean = normalizeSlug(slugInput);
    if (!createOpen || !clean || clean.length < 3) {
      setSlugCheck({ checking: false });
      return;
    }

    const timer = setTimeout(async () => {
      setSlugCheck({ checking: true });
      try {
        const res = await apiRequest<{ available: boolean; message?: string; slug: string }>(
          `/portfolios/slug-availability?slug=${encodeURIComponent(clean)}`
        );
        setSlugCheck({ checking: false, available: res.available, message: res.message });
      } catch {
        setSlugCheck({ checking: false });
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [slugInput, createOpen]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId) {
      notify('error', 'No active workspace', 'Select or create a workspace first.');
      return;
    }
    setCreating(true);
    try {
      const created = await apiRequest<PortfolioSummary>('/portfolios', {
        method: 'POST',
        body: {
          workspaceId: activeWorkspaceId,
          title: titleInput.trim(),
          slug: normalizeSlug(slugInput),
        },
      });
      notify('success', 'Portfolio created', `"${created.title}" is ready to edit.`);
      setCreateOpen(false);
      setTitleInput('');
      setSlugInput('');
      await qc.invalidateQueries({ queryKey: ['portfolios'] });
      navigate(`/editor/${created._id}`);
    } catch (err: any) {
      notify('error', 'Could not create portfolio', err?.message || 'Unknown error');
    } finally {
      setCreating(false);
    }
  };

  const handleDuplicate = async (item: PortfolioSummary) => {
    try {
      const cloned = await apiRequest<PortfolioSummary>(`/portfolios/${item._id}/duplicate`, {
        method: 'POST',
        body: {},
      });
      notify('success', 'Portfolio duplicated', `Created independent copy "${cloned.title}".`);
      await qc.invalidateQueries({ queryKey: ['portfolios'] });
    } catch (err: any) {
      notify('error', 'Duplication failed', err?.message || 'Permission or plan check failed');
    }
  };

  const handleDeleteToTrash = async (item: PortfolioSummary) => {
    try {
      await apiRequest(`/portfolios/${item._id}`, { method: 'DELETE' });
      notify('info', 'Moved to 7-day Trash', `"${item.title}" can be restored from Trash within 7 days.`);
      await qc.invalidateQueries({ queryKey: ['portfolios'] });
      await qc.invalidateQueries({ queryKey: ['trash'] });
    } catch (err: any) {
      notify('error', 'Delete failed', err?.message || 'Only workspace owners can delete portfolios.');
    }
  };

  const handleRestoreTrash = async (trash: TrashEntry) => {
    try {
      await apiRequest(`/trash/${trash._id}/restore`, { method: 'POST', body: {} });
      notify('success', 'Portfolio restored', `"${trash.title}" is active again.`);
      await qc.invalidateQueries({ queryKey: ['trash'] });
      await qc.invalidateQueries({ queryKey: ['portfolios'] });
    } catch (err: any) {
      notify('error', 'Restore failed', err?.message);
    }
  };

  const handlePermanentDelete = async (trash: TrashEntry) => {
    try {
      await apiRequest(`/trash/${trash._id}`, { method: 'DELETE' });
      notify('success', 'Permanently deleted', `"${trash.title}" was permanently removed.`);
      await qc.invalidateQueries({ queryKey: ['trash'] });
    } catch (err: any) {
      notify('error', 'Purge failed', err?.message);
    }
  };

  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId) return;
    setInviting(true);
    try {
      await apiRequest(`/workspaces/${activeWorkspaceId}/invites`, {
        method: 'POST',
        body: { email: inviteEmail.trim(), role: inviteRole },
      });
      notify('success', 'Collaborator invited', `Added ${inviteEmail} as ${inviteRole}.`);
      setInviteEmail('');
      await refreshSessionUser();
    } catch (err: any) {
      notify('error', 'Invite failed', err?.message);
    } finally {
      setInviting(false);
    }
  };

  const portfolios = portfoliosQuery.data || [];
  const trashItems = trashQuery.data || [];

  return (
    <AppShell>
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Portfolio Studio Dashboard</h1>
            <p className="text-xs text-slate-400 mt-1">
              Workspace: <span className="text-slate-200 font-medium">{activeWorkspace?.name || 'Personal'}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0A0D10] text-xs font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Portfolio</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-[#1E2630] pb-2">
          {[
            { id: 'active', label: `Portfolios (${portfolios.length})` },
            { id: 'trash', label: 'Trash (7-Day)' },
            { id: 'team', label: `Workspace Team (${activeWorkspace?.members?.length || 1})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as any)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                tab === t.id
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Active Portfolios Tab */}
        {tab === 'active' && (
          <>
            {portfoliosQuery.isLoading ? (
              <div className="py-16 flex items-center justify-center text-slate-400 text-sm gap-2">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading portfolios...
              </div>
            ) : portfolios.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#28323E] bg-[#11161C]/60 p-12 text-center space-y-3">
                <FolderOpen className="w-10 h-10 text-slate-500 mx-auto" />
                <h2 className="text-base font-semibold text-white">No portfolios in this workspace yet</h2>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Start from our starter canonical portfolio or clone a reusable design from the community marketplace.
                </p>
                <div className="flex items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    className="px-4 py-2 rounded-xl bg-emerald-500 text-[#0A0D10] text-xs font-semibold"
                  >
                    Create Portfolio
                  </button>
                  <Link
                    to="/designs"
                    className="px-4 py-2 rounded-xl border border-[#28323E] text-slate-200 text-xs font-medium"
                  >
                    Browse Reusable Designs
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {portfolios.map((item) => (
                  <div
                    key={item._id}
                    className="rounded-2xl border border-[#1E2630] bg-[#11161C] p-5 flex flex-col justify-between gap-4 hover:border-emerald-500/35 transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold text-white truncate">{item.title}</h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                            item.isPublished
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {item.isPublished ? 'Published' : 'Draft'}
                        </span>
                      </div>
                      <p className="text-xs font-mono text-slate-400 truncate">/{item.slug}</p>
                      <p className="text-[11px] text-slate-500">
                        {item.pages?.length || 1} page(s) • Updated {new Date(item.updatedAt).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#1E2630]">
                      <Link
                        to={`/editor/${item._id}`}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-medium"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Open Editor</span>
                      </Link>
                      {item.isPublished && (
                        <Link
                          to={`/p/${item.slug}`}
                          title="View live published site"
                          className="p-2 rounded-lg border border-[#242D38] text-slate-300 hover:text-white"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      )}
                      <Link
                        to={`/analytics/${item._id}`}
                        title="Analytics"
                        className="p-2 rounded-lg border border-[#242D38] text-slate-300 hover:text-white"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(item)}
                        title="Duplicate portfolio"
                        className="p-2 rounded-lg border border-[#242D38] text-slate-300 hover:text-emerald-300"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteToTrash(item)}
                        title="Move to 7-day Trash"
                        className="p-2 rounded-lg border border-[#242D38] text-slate-300 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* 7-Day Trash Tab */}
        {tab === 'trash' && (
          <div className="space-y-3">
            {trashItems.length === 0 ? (
              <div className="rounded-2xl border border-[#1E2630] bg-[#11161C] p-10 text-center text-xs text-slate-400">
                Trash is empty. Deleted portfolios remain recoverable here for 7 days before expiring automatically.
              </div>
            ) : (
              trashItems.map((entry) => (
                <div
                  key={entry._id}
                  className="rounded-xl border border-[#1E2630] bg-[#11161C] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <h3 className="text-sm font-semibold text-white">{entry.title}</h3>
                    <p className="text-xs text-slate-400 font-mono">
                      Original slug: /{entry.originalSlug} • Expires {new Date(entry.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRestoreTrash(entry)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-medium"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restore</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePermanentDelete(entry)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-500/30 text-rose-300 text-xs font-medium"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Permanently</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Workspace Team Tab */}
        {tab === 'team' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-[#1E2630] bg-[#11161C] p-6 space-y-4">
              <div className="flex items-center gap-2 text-white font-semibold text-sm">
                <Users className="w-4 h-4 text-emerald-400" />
                <span>Invite Collaborator</span>
              </div>
              <form onSubmit={handleInviteMember} className="space-y-3">
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="collaborator@domain.com (existing Pagecraft account)"
                  className="w-full rounded-xl border border-[#242D38] bg-[#0A0D10] px-3 py-2 text-xs text-white"
                />
                <div className="flex gap-2">
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as 'editor' | 'viewer')}
                    className="rounded-xl border border-[#242D38] bg-[#0A0D10] px-3 py-2 text-xs text-slate-200"
                  >
                    <option value="editor">Editor (Edit & Publish)</option>
                    <option value="viewer">Viewer (Read Only)</option>
                  </select>
                  <button
                    type="submit"
                    disabled={inviting}
                    className="flex-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0A0D10] text-xs font-semibold py-2"
                  >
                    {inviting ? 'Inviting...' : 'Add Member'}
                  </button>
                </div>
              </form>
            </div>

            <div className="rounded-2xl border border-[#1E2630] bg-[#11161C] p-6 space-y-3">
              <h3 className="text-sm font-semibold text-white">Workspace Members</h3>
              <div className="space-y-2">
                {(activeWorkspace?.members || []).map((m: any, i: number) => (
                  <div
                    key={m.userId || i}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0A0D10] border border-[#1E2630] text-xs"
                  >
                    <span className="font-mono text-slate-300 truncate">{String(m.userId)}</span>
                    <span className="uppercase text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-emerald-300">
                      {m.role}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Create Portfolio Modal */}
        {createOpen && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl border border-[#1E2630] bg-[#11161C] p-6 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white">Create Portfolio</h2>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Close
                </button>
              </div>

              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-300">Portfolio Title</label>
                  <input
                    type="text"
                    required
                    value={titleInput}
                    onChange={(e) => {
                      setTitleInput(e.target.value);
                      if (!slugInput) setSlugInput(normalizeSlug(e.target.value));
                    }}
                    placeholder="Alex Morgan — Principal Engineer"
                    className="w-full rounded-xl border border-[#242D38] bg-[#0A0D10] px-3 py-2 text-sm text-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-300">Public URL Slug</label>
                  <input
                    type="text"
                    required
                    value={slugInput}
                    onChange={(e) => setSlugInput(e.target.value.toLowerCase())}
                    placeholder="alex-morgan"
                    className="w-full rounded-xl border border-[#242D38] bg-[#0A0D10] px-3 py-2 text-sm text-white font-mono"
                  />
                  {slugCheck.checking ? (
                    <p className="text-[11px] text-slate-400">Checking slug availability...</p>
                  ) : slugCheck.available === true ? (
                    <p className="text-[11px] text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Available on pagecraft.app/{normalizeSlug(slugInput)}
                    </p>
                  ) : slugCheck.available === false ? (
                    <p className="text-[11px] text-rose-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {slugCheck.message}
                    </p>
                  ) : null}
                </div>

                <button
                  type="submit"
                  disabled={creating || slugCheck.available === false}
                  className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#0A0D10] font-semibold py-2.5 text-sm"
                >
                  {creating ? 'Creating...' : 'Create Portfolio'}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
};
