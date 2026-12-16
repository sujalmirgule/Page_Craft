import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  ExternalLink,
  BarChart3,
  Edit3,
  CheckCircle2,
  AlertCircle,
  FolderOpen,
  FileText,
  FileUp,
  Sparkles,
  UserCheck,
  ArrowRight,
  Boxes,
  RefreshCw,
  Clock,
  GitCompare,
  Layers,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useAuthStore } from '../stores/authStore';
import { apiRequest } from '../lib/api';
import { useToast } from '../components/ToastProvider';
import { normalizeSlug } from '@pagecraft/validation';

interface PortfolioSummary {
  _id: string;
  id?: string;
  title: string;
  slug: string;
  editorMode?: string;
  isPublished: boolean;
  updatedAt: string;
  pages: any[];
  workspaceId: string;
}

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, workspaces, activeWorkspaceId } = useAuthStore();
  const { notify } = useToast();

  const [createOpen, setCreateOpen] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [slugInput, setSlugInput] = useState('');
  const [slugCheck, setSlugCheck] = useState<{
    checking: boolean;
    available?: boolean;
    message?: string;
  }>({ checking: false });
  const [creating, setCreating] = useState(false);

  const portfoliosQuery = useQuery({
    queryKey: ['portfolios', activeWorkspaceId],
    queryFn: () =>
      apiRequest<PortfolioSummary[]>(
        activeWorkspaceId ? `/portfolios?workspaceId=${activeWorkspaceId}` : '/portfolios'
      ),
    enabled: Boolean(user),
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

  // Live debounced slug availability check for quick create modal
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

  const handleQuickCreate = async (e: React.FormEvent) => {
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
      await qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
      navigate(`/editor/${created._id || created.id}`);
    } catch (err: any) {
      notify('error', 'Could not create portfolio', err?.message || 'Unknown error');
    } finally {
      setCreating(false);
    }
  };

  const portfolios = portfoliosQuery.data || [];
  const summary = dashboardSummaryQuery.data;
  const isInitialLoading = dashboardSummaryQuery.isLoading || portfoliosQuery.isLoading;
  const hasLoadError = dashboardSummaryQuery.isError || portfoliosQuery.isError;

  return (
    <AppShell pageTitle="Dashboard">
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* 1. Welcome Header */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 shadow-sm">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[#777B52]">
              <Sparkles className="w-3.5 h-3.5" /> {activeWorkspace?.name || 'Personal Workspace'}
            </span>
            <h1 className="font-editorial text-3xl sm:text-4xl text-[#191A16] leading-tight">
              Welcome back, {summary?.user?.name || user?.name || 'Creator'}
            </h1>
            <p className="text-xs text-[#4D4F40]">
              {summary?.profile?.headline
                ? `${summary.profile.headline} · Manage your portfolios, tailored resumes, reusable components, and publications.`
                : 'Manage your websites, tailored resumes, reusable components, and career identity from one studio.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to="/portfolios/create"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Create Portfolio
            </Link>
            <Link
              to="/resumes/templates"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] hover:border-[#777B52] text-[#191A16] text-xs font-semibold transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-[#777B52]" /> Create Resume
            </Link>
          </div>
        </section>

        {/* 2. Onboarding Progress Banner (when setup incomplete) */}
        {summary?.user && !summary.user.onboardingCompleted && (
          <section className="rounded-3xl border border-[#777B52]/35 bg-[#F5EFE0]/70 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-2xl bg-[#777B52] text-[#FFF8E8] shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#191A16]">
                  Complete your workspace setup ({summary.user.onboardingStep || 1}/5)
                </h2>
                <p className="text-xs text-[#4D4F40] mt-0.5">
                  Finish seeding your Professional Profile or import an existing PDF/DOCX resume so templates and AI stay grounded in verified facts.
                </p>
              </div>
            </div>
            <Link
              to="/onboarding"
              className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#191A16] text-[#FFF8E8] text-xs font-semibold hover:opacity-90"
            >
              Resume Setup <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </section>
        )}

        {/* Error & Retry State */}
        {hasLoadError && (
          <div className="rounded-3xl border border-rose-300 bg-rose-50/70 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-rose-900 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Could not load your latest workspace summary. Please verify your connection and retry.</span>
            </div>
            <button
              type="button"
              onClick={() => {
                void portfoliosQuery.refetch();
                void dashboardSummaryQuery.refetch();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-rose-700 text-white text-xs font-semibold self-start sm:self-auto"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
          </div>
        )}

        {/* 3. Quick Actions Strip */}
        <section className="space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-[#7A7C6B] px-1">
            Quick Actions
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              {
                title: 'Create Portfolio',
                desc: 'Template, Freeform or AI',
                icon: Layers,
                to: '/portfolios/create',
                accent: 'bg-[#F4D76B]/35 border-[#F4D76B]/70',
              },
              {
                title: 'Create Resume',
                desc: '12 ATS & Editorial styles',
                icon: FileText,
                to: '/resumes/templates',
                accent: 'bg-[#FFFDF7] border-[#E7E0D0]',
              },
              {
                title: 'Import Resume',
                desc: 'PDF, DOCX or Scanned OCR',
                icon: FileUp,
                to: '/profile#import',
                accent: 'bg-[#FFFDF7] border-[#E7E0D0]',
              },
              {
                title: 'Edit Profile',
                desc: 'Single source of truth',
                icon: UserCheck,
                to: '/profile',
                accent: 'bg-[#FFFDF7] border-[#E7E0D0]',
              },
              {
                title: 'My Components',
                desc: 'Reusable UI library',
                icon: Boxes,
                to: '/components',
                accent: 'bg-[#FFFDF7] border-[#E7E0D0]',
              },
            ].map((qa) => {
              const Icon = qa.icon;
              return (
                <Link
                  key={qa.title}
                  to={qa.to}
                  className={`rounded-2xl border p-4 hover:border-[#777B52] hover:shadow-sm transition-all flex flex-col justify-between gap-2.5 ${qa.accent}`}
                >
                  <div className="w-8 h-8 rounded-xl bg-[#FAF6EA] border border-[#E7E0D0] flex items-center justify-center text-[#777B52]">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#191A16]">{qa.title}</div>
                    <div className="text-[11px] text-[#615F52] mt-0.5">{qa.desc}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* 4. Platform Statistics (Loading Skeletons OR Live Metrics) */}
        {isInitialLoading && !summary ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Loading statistics">
            {[1, 2, 3, 4].map((idx) => (
              <div key={idx} className="h-28 rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-4 animate-pulse space-y-3">
                <div className="h-3 w-24 rounded bg-[#EFE8D6]" />
                <div className="h-7 w-14 rounded bg-[#EFE8D6]" />
                <div className="h-2.5 w-32 rounded bg-[#EFE8D6]" />
              </div>
            ))}
          </div>
        ) : summary ? (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link
              to="/portfolios"
              className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-4 space-y-1.5 hover:border-[#777B52] transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-[#6B6D5E]">
                <span>Portfolio Statistics</span>
                <FolderOpen className="w-4 h-4 text-[#777B52]" />
              </div>
              <div className="text-2xl font-bold text-[#191A16]">{summary.metrics.portfoliosCount}</div>
              <div className="text-[11px] text-[#6B6D5E]">
                {summary.metrics.publishedPortfoliosCount} live · {summary.metrics.draftPortfoliosCount} draft
              </div>
            </Link>

            <Link
              to="/resumes"
              className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-4 space-y-1.5 hover:border-[#777B52] transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-[#6B6D5E]">
                <span>Resume Statistics</span>
                <FileText className="w-4 h-4 text-[#777B52]" />
              </div>
              <div className="text-2xl font-bold text-[#191A16]">{summary.metrics.resumesCount}</div>
              <div className="text-[11px] text-[#6B6D5E]">
                {summary.metrics.activeSharesCount ?? 0} active public share link(s)
              </div>
            </Link>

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

            <Link
              to="/components"
              className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-4 space-y-1.5 hover:border-[#777B52] transition-colors"
            >
              <div className="flex items-center justify-between text-xs text-[#6B6D5E]">
                <span>My Components</span>
                <Boxes className="w-4 h-4 text-[#777B52]" />
              </div>
              <div className="text-2xl font-bold text-[#191A16]">{summary.metrics.componentsCount ?? 0}</div>
              <div className="text-[11px] text-[#6B6D5E]">Independent reusable units</div>
            </Link>
          </section>
        ) : null}

        {/* 5. Recent Documents: Recent Portfolios + Recent Resumes */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Recent Portfolios */}
          <div className="lg:col-span-7 rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-editorial text-xl text-[#191A16]">Recent Portfolios</h2>
                <p className="text-[11px] text-[#6B6D5E]">Your active websites in {activeWorkspace?.name || 'this workspace'}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="text-xs font-semibold text-[#191A16] px-3 py-1 rounded-full bg-[#F4D76B]/70 hover:bg-[#F4D76B]"
                >
                  + Quick Create
                </button>
                <Link to="/portfolios" className="text-xs font-semibold text-[#777B52] hover:underline">
                  View all →
                </Link>
              </div>
            </div>

            {portfoliosQuery.isLoading ? (
              <div className="space-y-2.5">
                {[1, 2].map((i) => (
                  <div key={i} className="h-16 rounded-2xl bg-[#FAF6EA] animate-pulse" />
                ))}
              </div>
            ) : portfolios.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#777B52]/35 bg-[#FFF8E8]/50 p-6 text-center space-y-2">
                <p className="text-xs font-semibold text-[#191A16]">No portfolios yet</p>
                <p className="text-[11px] text-[#6B6D5E]">
                  Start from 15 crafted portfolio templates or launch a freeform hybrid canvas.
                </p>
                <div className="pt-1 flex flex-wrap justify-center gap-2">
                  <Link
                    to="/portfolios/create"
                    className="px-4 py-1.5 rounded-full bg-[#F4D76B] text-[#191A16] text-xs font-semibold"
                  >
                    Create Portfolio
                  </Link>
                  <Link
                    to="/designs"
                    className="px-4 py-1.5 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] text-[#191A16] text-xs font-semibold"
                  >
                    Browse Templates
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {portfolios.slice(0, 4).map((item) => (
                  <div
                    key={item._id || item.id}
                    className="rounded-2xl border border-[#E7E0D0] bg-[#FAF6EA]/60 hover:border-[#777B52] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#191A16] truncate">{item.title}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                            item.isPublished ? 'bg-[#777B52] text-[#FFF8E8]' : 'bg-[#E7E0D0] text-[#4D4F40]'
                          }`}
                        >
                          {item.isPublished ? 'Published' : 'Draft'}
                        </span>
                      </div>
                      <p className="text-[11px] font-mono text-[#777B52] truncate">
                        /{item.slug} · {item.pages?.length || 1} page(s) · {new Date(item.updatedAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Link
                        to={`/editor/${item._id || item.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-[11px] font-semibold"
                      >
                        <Edit3 className="w-3 h-3" /> Edit
                      </Link>
                      <Link
                        to={`/preview/${item._id || item.id}`}
                        title="Preview draft"
                        className="px-2.5 py-1.5 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] text-[11px] font-medium text-[#191A16] hover:border-[#777B52]"
                      >
                        Preview
                      </Link>
                      {item.isPublished && (
                        <Link
                          to={`/p/${item.slug}`}
                          title="Open live public URL"
                          className="p-1.5 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] text-[#777B52] hover:border-[#777B52]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      )}
                      <Link
                        to={`/analytics/${item._id || item.id}`}
                        title="Analytics"
                        className="p-1.5 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] text-[#4D4F40] hover:border-[#777B52]"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Resumes */}
          <div className="lg:col-span-5 rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-editorial text-xl text-[#191A16]">Recent Resumes</h2>
                <p className="text-[11px] text-[#6B6D5E]">Private drafts & tailored applications</p>
              </div>
              <Link to="/resumes" className="text-xs font-semibold text-[#777B52] hover:underline">
                View all →
              </Link>
            </div>

            {isInitialLoading && !summary ? (
              <div className="space-y-2.5">
                {[1, 2].map((i) => (
                  <div key={i} className="h-14 rounded-2xl bg-[#FAF6EA] animate-pulse" />
                ))}
              </div>
            ) : !summary?.recentResumes?.length ? (
              <div className="rounded-2xl border border-dashed border-[#777B52]/35 bg-[#FFF8E8]/50 p-6 text-center space-y-2">
                <p className="text-xs font-semibold text-[#191A16]">No tailored resumes yet</p>
                <p className="text-[11px] text-[#6B6D5E]">
                  Pick any of our 12 ATS-friendly templates or start from a blank custom resume sheet.
                </p>
                <Link
                  to="/resumes/templates"
                  className="inline-block px-4 py-1.5 rounded-full bg-[#777B52] text-[#FFF8E8] text-xs font-semibold"
                >
                  Open Resume Studio
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {summary.recentResumes.map((r: any) => (
                  <div
                    key={r.id}
                    className="rounded-2xl border border-[#E7E0D0] bg-[#FAF6EA]/60 hover:border-[#777B52] p-3.5 flex items-center justify-between gap-2 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#191A16] truncate">{r.title}</div>
                      <div className="text-[11px] text-[#6B6D5E] truncate">
                        {r.targetRole || r.templateId}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Link
                        to={`/resumes/${r.id}`}
                        className="px-3 py-1 rounded-full bg-[#F4D76B]/80 hover:bg-[#F4D76B] text-[#191A16] text-[11px] font-semibold"
                      >
                        Edit
                      </Link>
                      <Link
                        to={`/resumes/${r.id}/preview`}
                        className="px-2.5 py-1 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] text-[11px] font-medium text-[#191A16]"
                      >
                        Preview
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 6. Recent Activity & AI Suggestions */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Recent Activity (Imports + Sync Audit Events) */}
          <div className="lg:col-span-6 rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-xl text-[#191A16] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#777B52]" /> Recent Activity
              </h2>
              <Link to="/profile" className="text-xs font-semibold text-[#777B52] hover:underline">
                Profile & Imports →
              </Link>
            </div>

            {(!summary?.recentImports?.length && !summary?.recentSyncEvents?.length) ? (
              <p className="text-xs text-[#6B6D5E] py-4">
                Your recent imports, OCR scans, and AI synchronization history will appear here once you upload or sync documents.
              </p>
            ) : (
              <div className="space-y-2">
                {(summary?.recentImports || []).map((imp: any) => (
                  <div
                    key={imp.importId}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[#E7E0D0] bg-[#FAF6EA]/60 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileUp className="w-3.5 h-3.5 text-[#777B52] shrink-0" />
                      <span className="font-medium text-[#191A16] truncate">{imp.fileName}</span>
                    </div>
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-[#E7E0D0] text-[#4D4F40] shrink-0">
                      {imp.extractionMethod} · {imp.status}
                    </span>
                  </div>
                ))}
                {(summary?.recentSyncEvents || []).map((ev: any) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[#E7E0D0] bg-[#FAF6EA]/60 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <GitCompare className="w-3.5 h-3.5 text-[#777B52] shrink-0" />
                      <span className="font-medium text-[#191A16] truncate">
                        Sync ({ev.direction.replace(/_/g, ' → ')}) · {ev.appliedFieldsCount} field(s)
                      </span>
                    </div>
                    <span className="text-[10px] text-[#6B6D5E] shrink-0">
                      {ev.rolledBackAt ? 'Rolled back' : new Date(ev.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* AI Suggestions */}
          <div className="lg:col-span-6 rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-5 space-y-3">
            <h2 className="font-editorial text-xl text-[#191A16] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#777B52]" /> AI Suggestions
            </h2>
            {!summary?.recommendations?.length ? (
              <p className="text-xs text-[#6B6D5E] py-4">
                Recommendations appear automatically based on your real portfolio, resume, and profile status.
              </p>
            ) : (
              <div className="space-y-2">
                {summary.recommendations.slice(0, 3).map((rec: any) => (
                  <Link
                    key={rec.id}
                    to={rec.route}
                    className="block rounded-2xl border border-[#E7E0D0] bg-[#FAF6EA]/70 hover:border-[#777B52] p-3 space-y-1 transition-colors"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-[#191A16]">
                      <span>{rec.title}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-[#777B52]" />
                    </div>
                    <p className="text-[11px] text-[#4D4F40] line-clamp-2">{rec.description}</p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Quick Create Portfolio Modal */}
        {createOpen && (
          <div className="fixed inset-0 z-50 bg-[#191A16]/55 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#E7E0D0] pb-3">
                <h2 className="font-editorial text-2xl text-[#191A16]">Quick Portfolio</h2>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="text-xs text-[#4D4F40] hover:text-[#191A16] font-medium"
                >
                  Close
                </button>
              </div>

              <form onSubmit={handleQuickCreate} className="space-y-4">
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
