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
  FileText,
  FileUp,
  Sparkles,
  UserCheck,
  ArrowRight,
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

  const dashboardSummaryQuery = useQuery({
    queryKey: ['dashboard-summary', activeWorkspaceId],
    queryFn: () =>
      apiRequest<any>(
        activeWorkspaceId ? `/dashboard/summary?workspaceId=${activeWorkspaceId}` : '/dashboard/summary'
      ),
    enabled: Boolean(user),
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
  const summary = dashboardSummaryQuery.data;

  return (
    <AppShell>
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl sm:text-4xl text-[#191A16] leading-tight">
              Welcome back, {summary?.user?.name || user?.name || 'Creator'}
            </h1>
            <p className="text-xs text-[#4D4F40] mt-1">
              Workspace: <span className="text-[#191A16] font-semibold">{activeWorkspace?.name || 'Personal'}</span>
              {summary?.profile?.headline ? ` · ${summary.profile.headline}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {summary?.user && !summary.user.onboardingCompleted && (
              <Link
                to="/onboarding"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[#777B52] text-[#777B52] text-xs font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5" /> Resume Setup ({summary.user.onboardingStep || 1}/5)
              </Link>
            )}
            <Link
              to="/resumes/templates"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] text-[#191A16] text-xs font-semibold hover:border-[#777B52]"
            >
              <FileText className="w-3.5 h-3.5 text-[#777B52]" /> New Resume
            </Link>
            <Link
              to="/portfolios/create"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[#777B52] text-[#777B52] hover:bg-[#777B52] hover:text-[#FFF8E8] text-xs font-semibold transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" /> Freeform / AI Portfolio
            </Link>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Quick Portfolio</span>
            </button>
          </div>
        </div>

        {/* Real Authenticated Platform Metrics */}
        {summary && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <Link
              to="/profile"
              className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-4 space-y-2 hover:border-[#777B52] transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-[#6B6D5E]">
                <span>Profile Completeness</span>
                <UserCheck className="w-4 h-4 text-[#777B52]" />
              </div>
              <div className="text-2xl font-bold text-[#191A16]">{summary.profile.completenessScore}%</div>
              <div className="w-full h-1.5 rounded-full bg-[#E7E0D0] overflow-hidden">
                <div className="h-full bg-[#777B52]" style={{ width: `${summary.profile.completenessScore}%` }} />
              </div>
            </Link>
            <div className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-4 space-y-1">
              <div className="flex items-center justify-between text-xs text-[#6B6D5E]">
                <span>Active Portfolios</span>
                <FolderOpen className="w-4 h-4 text-[#777B52]" />
              </div>
              <div className="text-2xl font-bold text-[#191A16]">{summary.metrics.portfoliosCount}</div>
              <div className="text-[11px] text-[#6B6D5E]">{summary.metrics.publishedPortfoliosCount} live published</div>
            </div>
            <Link
              to="/resumes"
              className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-4 space-y-1 hover:border-[#777B52] transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-[#6B6D5E]">
                <span>Tailored Resumes</span>
                <FileText className="w-4 h-4 text-[#777B52]" />
              </div>
              <div className="text-2xl font-bold text-[#191A16]">{summary.metrics.resumesCount}</div>
              <div className="text-[11px] text-[#6B6D5E]">Private by default</div>
            </Link>
            <Link
              to="/components"
              className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-4 space-y-1 hover:border-[#777B52] transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-[#6B6D5E]">
                <span>My Components</span>
                <FileUp className="w-4 h-4 text-[#777B52]" />
              </div>
              <div className="text-2xl font-bold text-[#191A16]">{summary.metrics.componentsCount ?? 0}</div>
              <div className="text-[11px] text-[#6B6D5E]">Reusable custom library</div>
            </Link>
          </div>
        )}

        {/* Recent Resumes & Real Next-Step Recommendations */}
        {summary && (summary.recentResumes?.length > 0 || summary.recommendations?.length > 0) && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl text-[#191A16]">Recent Resumes</h2>
                <Link to="/resumes" className="text-xs font-semibold text-[#777B52] hover:underline">
                  View all →
                </Link>
              </div>
              {summary.recentResumes.length === 0 ? (
                <p className="text-xs text-[#6B6D5E]">
                  No resumes created yet. Pick from 12 templates in Resume Studio to generate your first tailored resume.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {summary.recentResumes.map((r: any) => (
                    <Link
                      key={r.id}
                      to={`/resumes/${r.id}`}
                      className="rounded-2xl border border-[#E7E0D0] bg-[#FFF8E8]/50 hover:border-[#777B52] p-3 transition-colors"
                    >
                      <div className="text-xs font-semibold text-[#191A16] truncate">{r.title}</div>
                      <div className="text-[11px] text-[#6B6D5E] truncate">{r.targetRole || r.templateId}</div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
            <div className="lg:col-span-5 rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-5 space-y-3">
              <h2 className="font-editorial text-xl text-[#191A16]">Recommended Next Steps</h2>
              <div className="space-y-2">
                {(summary.recommendations || []).slice(0, 2).map((rec: any) => (
                  <Link
                    key={rec.id}
                    to={rec.route}
                    className="block rounded-2xl border border-[#E7E0D0] bg-[#FAF7EE] hover:border-[#777B52] p-3 space-y-1 transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-[#191A16]">
                      <span>{rec.title}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#777B52]" />
                    </div>
                    <p className="text-[11px] text-[#4D4F40] line-clamp-2">{rec.description}</p>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-[#E7E0D0] pb-2.5 overflow-x-auto">
          {[
            { id: 'active', label: `Portfolios (${portfolios.length})` },
            { id: 'trash', label: 'Trash (7-Day)' },
            { id: 'team', label: `Workspace Team (${activeWorkspace?.members?.length || 1})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as any)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-[#777B52] text-[#FFF8E8]'
                  : 'text-[#4D4F40] hover:text-[#191A16] hover:bg-[#F5EFE0]'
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
              <div className="py-16 flex items-center justify-center text-[#4D4F40] text-sm gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#777B52]" /> Loading portfolios...
              </div>
            ) : portfolios.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[#777B52]/40 bg-[#FFFDF7] p-12 text-center space-y-3 shadow-sm">
                <FolderOpen className="w-10 h-10 text-[#777B52] mx-auto" />
                <h2 className="font-editorial text-2xl text-[#191A16]">No portfolios in this workspace yet</h2>
                <p className="text-xs text-[#4D4F40] max-w-md mx-auto">
                  Start from our starter canonical portfolio or clone a reusable design from the community marketplace.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    className="px-5 py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold"
                  >
                    Create Portfolio
                  </button>
                  <Link
                    to="/designs"
                    className="px-5 py-2.5 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] hover:border-[#777B52] text-[#191A16] text-xs font-semibold"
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
                    className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-5 flex flex-col justify-between gap-4 hover:border-[#777B52] hover:shadow-lg transition-all"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold text-[#191A16] truncate">{item.title}</h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            item.isPublished
                              ? 'bg-[#777B52] text-[#FFF8E8]'
                              : 'bg-[#F5EFE0] text-[#4D4F40] border border-[#E7E0D0]'
                          }`}
                        >
                          {item.isPublished ? 'Published' : 'Draft'}
                        </span>
                      </div>
                      <p className="text-xs font-mono text-[#777B52] truncate">/{item.slug}</p>
                      <p className="text-[11px] text-[#4D4F40]">
                        {item.pages?.length || 1} page(s) • Updated {new Date(item.updatedAt).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#E7E0D0]">
                      <Link
                        to={`/editor/${item._id}`}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Open Editor</span>
                      </Link>
                      {item.isPublished && (
                        <Link
                          to={`/p/${item.slug}`}
                          title="View live published site"
                          className="p-2 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] text-[#191A16] hover:border-[#777B52]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      )}
                      <Link
                        to={`/analytics/${item._id}`}
                        title="Analytics"
                        className="p-2 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] text-[#191A16] hover:border-[#777B52]"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(item)}
                        title="Duplicate portfolio"
                        className="p-2 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] text-[#4D4F40] hover:text-[#191A16] hover:border-[#777B52]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteToTrash(item)}
                        title="Move to 7-day Trash"
                        className="p-2 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] text-[#4D4F40] hover:text-rose-700 hover:border-rose-300"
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
              <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-10 text-center text-xs text-[#4D4F40]">
                Trash is empty. Deleted portfolios remain recoverable here for 7 days before expiring automatically.
              </div>
            ) : (
              trashItems.map((entry) => (
                <div
                  key={entry._id}
                  className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <h3 className="text-sm font-semibold text-[#191A16]">{entry.title}</h3>
                    <p className="text-xs text-[#4D4F40] font-mono">
                      Original slug: /{entry.originalSlug} • Expires {new Date(entry.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRestoreTrash(entry)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#777B52] text-[#FFF8E8] text-xs font-semibold"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restore</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePermanentDelete(entry)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-rose-300 bg-rose-50 text-rose-800 text-xs font-semibold"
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
            <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-4">
              <div className="flex items-center gap-2 text-[#191A16] font-semibold text-sm">
                <Users className="w-4 h-4 text-[#777B52]" />
                <span>Invite Collaborator</span>
              </div>
              <form onSubmit={handleInviteMember} className="space-y-3">
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="collaborator@domain.com (existing Pagecraft account)"
                  className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3.5 py-2.5 text-xs text-[#191A16]"
                />
                <div className="flex gap-2">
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
                    className="flex-1 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold py-2"
                  >
                    {inviting ? 'Inviting...' : 'Add Member'}
                  </button>
                </div>
              </form>
            </div>

            <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-3">
              <h3 className="text-sm font-semibold text-[#191A16]">Workspace Members</h3>
              <div className="space-y-2">
                {(activeWorkspace?.members || []).map((m: any, i: number) => (
                  <div
                    key={m.userId || i}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#FFF8E8] border border-[#E7E0D0] text-xs"
                  >
                    <span className="font-mono text-[#191A16] truncate">{String(m.userId)}</span>
                    <span className="uppercase text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#777B52] text-[#FFF8E8]">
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
          <div className="fixed inset-0 z-50 bg-[#191A16]/55 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#E7E0D0] pb-3">
                <h2 className="font-editorial text-2xl text-[#191A16]">Create Portfolio</h2>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="text-xs text-[#4D4F40] hover:text-[#191A16] font-medium"
                >
                  Close
                </button>
              </div>

              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#191A16]">Portfolio Title</label>
                  <input
                    type="text"
                    required
                    value={titleInput}
                    onChange={(e) => {
                      setTitleInput(e.target.value);
                      if (!slugInput) setSlugInput(normalizeSlug(e.target.value));
                    }}
                    placeholder="Alex Morgan — Principal Engineer"
                    className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3.5 py-2.5 text-sm text-[#191A16]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[#191A16]">Public URL Slug</label>
                  <input
                    type="text"
                    required
                    value={slugInput}
                    onChange={(e) => setSlugInput(e.target.value.toLowerCase())}
                    placeholder="alex-morgan"
                    className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3.5 py-2.5 text-sm text-[#191A16] font-mono"
                  />
                  {slugCheck.checking ? (
                    <p className="text-[11px] text-[#4D4F40]">Checking slug availability...</p>
                  ) : slugCheck.available === true ? (
                    <p className="text-[11px] text-[#777B52] font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Available on pagecraft.app/{normalizeSlug(slugInput)}
                    </p>
                  ) : slugCheck.available === false ? (
                    <p className="text-[11px] text-rose-700 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {slugCheck.message}
                    </p>
                  ) : null}
                </div>

                <button
                  type="submit"
                  disabled={creating || slugCheck.available === false}
                  className="w-full rounded-full bg-[#F4D76B] hover:bg-[#EED05B] disabled:opacity-50 text-[#191A16] font-semibold py-2.5 text-sm shadow-sm"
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
