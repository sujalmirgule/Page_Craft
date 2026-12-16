import React, { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileText,
  Layers,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { ResumeDocument, ResumeTemplateCategory, ResumeTemplateDefinition } from '@pagecraft/types';
import { RESUME_TEMPLATES } from '@pagecraft/schema';
import { AppShell } from '../components/AppShell';
import { ResumeRenderer } from '../components/ResumeRenderer';
import { apiRequest, ApiError, downloadProtectedBinary } from '../lib/api';
import { useAuthStore } from '../stores/authStore';
import { useToast } from '../components/ToastProvider';

const CATEGORY_TABS: Array<{ id: 'all' | ResumeTemplateCategory; label: string }> = [
  { id: 'all', label: 'All Templates' },
  { id: 'basic', label: 'Basic & ATS' },
  { id: 'modern', label: 'Modern' },
  { id: 'creative', label: 'Creative' },
  { id: 'executive', label: 'Executive' },
];

export const ResumeTemplatesPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { notify } = useToast();

  const initialTab = location.pathname.includes('/templates') ? 'templates' : 'mine';
  const [tab, setTab] = useState<'mine' | 'templates'>(initialTab);
  const [category, setCategory] = useState<'all' | ResumeTemplateCategory>('all');
  const [atsOnly, setAtsOnly] = useState(false);
  const [search, setSearch] = useState('');

  const [previewTemplate, setPreviewTemplate] = useState<ResumeTemplateDefinition | null>(null);
  const [createTargetTemplate, setCreateTargetTemplate] = useState<ResumeTemplateDefinition | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newTargetRole, setNewTargetRole] = useState('');
  const [seedFromProfile, setSeedFromProfile] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<{ code: string; message: string } | null>(null);

  const resumesQuery = useQuery({
    queryKey: ['my-resumes'],
    queryFn: () => apiRequest<ResumeDocument[]>('/resumes'),
    enabled: Boolean(user),
  });

  const templatesQuery = useQuery({
    queryKey: ['resume-templates'],
    queryFn: () => apiRequest<ResumeTemplateDefinition[]>('/resumes/templates', { skipAuthRetry: true }),
    initialData: RESUME_TEMPLATES,
  });

  const filteredTemplates = useMemo(() => {
    const list = templatesQuery.data || RESUME_TEMPLATES;
    return list.filter((tpl) => {
      if (category !== 'all' && tpl.category !== category) return false;
      if (atsOnly && !tpl.atsFriendly) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${tpl.name} ${tpl.description} ${tpl.styleTags.join(' ')} ${tpl.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [templatesQuery.data, category, atsOnly, search]);

  const openUseTemplate = (tpl: ResumeTemplateDefinition) => {
    if (!user) {
      navigate('/login');
      return;
    }
    setCreateError(null);
    setCreateTargetTemplate(tpl);
    setNewTitle(`${tpl.name} Resume`);
    setNewTargetRole('');
    setSeedFromProfile(true);
  };

  const describeResumeCreateError = (err: unknown): { code: string; message: string } => {
    if (err instanceof ApiError) {
      if (err.code === 'NETWORK_UNAVAILABLE' || err.status === 0) {
        return {
          code: 'NETWORK_UNAVAILABLE',
          message: 'Backend API is unavailable. Please ensure the Pagecraft backend server is running and reachable, then retry.',
        };
      }
      if (err.code === 'REQUEST_TIMEOUT' || err.status === 408) {
        return {
          code: 'REQUEST_TIMEOUT',
          message: 'Request timed out while creating your resume. Your inputs are preserved—please retry.',
        };
      }
      if (err.code === 'AUTH_EXPIRED' || err.status === 401) {
        return {
          code: 'AUTH_EXPIRED',
          message: 'Your authentication session expired. Please sign in again before creating a resume.',
        };
      }
      if (err.code === 'INVALID_TEMPLATE') {
        return { code: 'INVALID_TEMPLATE', message: err.message };
      }
      if (err.code === 'PROFILE_LOAD_ERROR') {
        return { code: 'PROFILE_LOAD_ERROR', message: err.message };
      }
      if (err.code === 'DATABASE_UNAVAILABLE' || err.status === 503) {
        return {
          code: 'DATABASE_UNAVAILABLE',
          message: 'Database service is temporarily unavailable. Check MongoDB Atlas connectivity and retry.',
        };
      }
      if (err.status === 400) {
        return { code: err.code || 'VALIDATION_ERROR', message: err.message || 'Please check resume title and template details.' };
      }
      return {
        code: err.code || 'SERVER_ERROR',
        message: err.message || 'Server error while saving resume. Please retry.',
      };
    }
    return {
      code: 'UNKNOWN_ERROR',
      message: (err as any)?.message || 'Unexpected error creating resume. Please retry.',
    };
  };

  const handleCreateResume = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createTargetTemplate || creating) return;
    const cleanTitle = newTitle.trim();
    if (!cleanTitle) {
      setCreateError({ code: 'VALIDATION_ERROR', message: 'Resume Title is required.' });
      return;
    }

    setCreateError(null);
    setCreating(true);
    try {
      const created = await apiRequest<ResumeDocument & { _id?: string }>('/resumes', {
        method: 'POST',
        body: {
          title: cleanTitle,
          targetRole: newTargetRole.trim(),
          templateId: createTargetTemplate.id,
          seedFromProfile,
        },
      });
      const resolvedId = created?.id || created?._id;
      if (!resolvedId) {
        throw new ApiError(500, 'INVALID_SERVER_RESPONSE', 'Resume created without an identifier.');
      }
      notify('success', 'Resume created', seedFromProfile ? 'Seeded from your Professional Profile.' : 'Started blank.');
      setCreateTargetTemplate(null);
      navigate(`/resumes/${resolvedId}`);
    } catch (err: any) {
      const parsed = describeResumeCreateError(err);
      setCreateError(parsed);
      notify('error', 'Could not create resume', parsed.message);
    } finally {
      setCreating(false);
    }
  };

  const handleDuplicate = async (resume: ResumeDocument) => {
    try {
      const copy = await apiRequest<ResumeDocument>(`/resumes/${resume.id}/duplicate`, {
        method: 'POST',
        body: { title: `${resume.title} (Role Copy)` },
      });
      notify('success', 'Resume duplicated', 'Independent copy ready for tailoring.');
      await resumesQuery.refetch();
      navigate(`/resumes/${copy.id}`);
    } catch (err: any) {
      notify('error', 'Duplicate failed', err?.message);
    }
  };

  const handleDelete = async (resumeId: string) => {
    try {
      await apiRequest(`/resumes/${resumeId}`, { method: 'DELETE' });
      notify('success', 'Resume deleted');
      await resumesQuery.refetch();
    } catch (err: any) {
      notify('error', 'Delete failed', err?.message);
    }
  };

  const handleDownloadPdf = async (resume: ResumeDocument, ats: boolean) => {
    try {
      await downloadProtectedBinary(
        `/resumes/${resume.id}/export/${ats ? 'ats-pdf' : 'pdf'}`,
        `${resume.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'resume'}${ats ? '-ats' : ''}.pdf`
      );
      notify('success', ats ? 'ATS PDF exported' : 'PDF exported', 'Output validated cleanly.');
    } catch (err: any) {
      notify('error', 'PDF export failed', err?.message);
    }
  };

  const resumes = resumesQuery.data || [];

  return (
    <AppShell>
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-0.5 rounded-full bg-[#F4D76B]/50 text-[#191A16]">
              <FileText className="w-3.5 h-3.5 text-[#777B52]" /> Dedicated Resume Studio · Private by Default
            </span>
            <h1 className="font-editorial text-3xl sm:text-4xl text-[#191A16] mt-1">
              Resume Builder & Template Gallery
            </h1>
            <p className="text-xs text-[#4D4F40] mt-1">
              Create independent job-role resumes seeded from your Professional Profile or start from scratch.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              to="/profile"
              className="px-4 py-2 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] text-xs font-semibold text-[#191A16] hover:border-[#777B52]"
            >
              Manage Profile Source
            </Link>
            <button
              type="button"
              onClick={() => openUseTemplate(RESUME_TEMPLATES[3])}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" /> New Resume
            </button>
          </div>
        </div>

        {/* Mode Switch */}
        <div className="flex items-center gap-2 border-b border-[#E7E0D0] pb-3">
          {user && (
            <button
              type="button"
              onClick={() => setTab('mine')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                tab === 'mine' ? 'bg-[#777B52] text-[#FFF8E8]' : 'text-[#4D4F40] hover:bg-[#F5EFE0]'
              }`}
            >
              My Resumes ({resumes.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('templates')}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              tab === 'templates' || !user ? 'bg-[#777B52] text-[#FFF8E8]' : 'text-[#4D4F40] hover:bg-[#F5EFE0]'
            }`}
          >
            12 Resume Templates
          </button>
        </div>

        {/* My Resumes List */}
        {tab === 'mine' && user && (
          <>
            {resumesQuery.isLoading ? (
              <div className="py-16 flex items-center justify-center gap-2 text-sm text-[#4D4F40]">
                <Loader2 className="w-4 h-4 animate-spin text-[#777B52]" /> Loading your resumes...
              </div>
            ) : resumes.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[#777B52]/40 bg-[#FFFDF7] p-12 text-center space-y-3">
                <FileText className="w-10 h-10 text-[#777B52] mx-auto" />
                <h2 className="font-editorial text-2xl text-[#191A16]">No Resumes Created Yet</h2>
                <p className="text-xs text-[#4D4F40] max-w-md mx-auto">
                  Pick from 12 original Creative, Modern, Basic & Executive templates to generate your first role-targeted resume.
                </p>
                <div className="flex justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setTab('templates')}
                    className="px-5 py-2.5 rounded-full bg-[#F4D76B] text-[#191A16] text-xs font-semibold"
                  >
                    Browse 12 Templates
                  </button>
                  <Link
                    to="/profile"
                    className="px-5 py-2.5 rounded-full border border-[#E7E0D0] bg-white text-xs font-semibold text-[#191A16]"
                  >
                    Import Existing PDF/DOCX
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {resumes.map((res) => (
                  <div
                    key={res.id}
                    className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] overflow-hidden flex flex-col justify-between shadow-sm"
                  >
                    <div className="h-52 bg-[#F5EFE0] overflow-hidden p-3 border-b border-[#E7E0D0] relative">
                      <div className="origin-top-left scale-[0.42] w-[238%] pointer-events-none select-none">
                        <ResumeRenderer
                          templateId={res.templateId}
                          style={res.style}
                          sectionOrder={res.sectionOrder}
                          content={res.content}
                          compactThumbnail
                        />
                      </div>
                      <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-[#191A16]/85 text-[#FFF8E8] text-[10px] font-semibold">
                        {res.isPrivate ? 'Private' : 'Showcase Public'}
                      </span>
                    </div>
                    <div className="p-5 space-y-3">
                      <div>
                        <h3 className="font-semibold text-base text-[#191A16] truncate">{res.title}</h3>
                        <p className="text-xs text-[#6B6D5E] truncate">
                          {res.targetRole || 'General Role'} · Template: {res.templateId}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <Link
                          to={`/resumes/${res.id}`}
                          className="flex-1 text-center px-3 py-1.5 rounded-full bg-[#777B52] text-[#FFF8E8] text-xs font-semibold"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => void handleDownloadPdf(res, false)}
                          className="px-3 py-1.5 rounded-full border border-[#E7E0D0] bg-white text-xs font-semibold text-[#191A16]"
                          title="Export Normal PDF"
                        >
                          <Download className="w-3.5 h-3.5 inline mr-1" />PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownloadPdf(res, true)}
                          className="px-3 py-1.5 rounded-full border border-[#E7E0D0] bg-white text-xs font-semibold text-[#191A16]"
                          title="Export ATS-Safe PDF"
                        >
                          ATS
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDuplicate(res)}
                          className="p-1.5 rounded-full border border-[#E7E0D0] bg-white text-[#4D4F40] hover:text-[#191A16]"
                          title="Duplicate for another role"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(res.id)}
                          className="p-1.5 rounded-full border border-[#E7E0D0] bg-white text-[#4D4F40] hover:text-rose-700"
                          title="Delete resume"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* Template Gallery */}
        {(tab === 'templates' || !user) && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {CATEGORY_TABS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                      category === c.id
                        ? 'bg-[#191A16] text-[#F4D76B]'
                        : 'bg-[#FFFDF7] border border-[#E7E0D0] text-[#4D4F40]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] text-xs font-semibold text-[#191A16] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={atsOnly}
                    onChange={(e) => setAtsOnly(e.target.checked)}
                  />
                  ATS-Friendly Only
                </label>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#8E907E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search templates..."
                  className="w-full rounded-full border border-[#E7E0D0] bg-[#FFFDF7] pl-9 pr-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] overflow-hidden flex flex-col justify-between shadow-sm hover:border-[#777B52] transition-colors"
                >
                  {/* Real Scaled Document Preview — Zero Unrelated Stock Photos */}
                  <div className="h-72 bg-[#F5EFE0] overflow-hidden p-4 border-b border-[#E7E0D0] relative group">
                    <div className="origin-top-left scale-[0.42] w-[238%] pointer-events-none select-none">
                      <ResumeRenderer
                        templateId={tpl.id}
                        style={tpl.defaultStyle}
                        content={tpl.previewSample}
                        compactThumbnail
                      />
                    </div>
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#191A16] text-[#F4D76B] text-[10px] font-semibold uppercase tracking-wide">
                        {tpl.category}
                      </span>
                      {tpl.atsFriendly && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[10px] font-semibold">
                          ATS Ready
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-5 space-y-3">
                    <div>
                      <h3 className="font-semibold text-base text-[#191A16]">{tpl.name}</h3>
                      <p className="text-xs text-[#4D4F40] mt-1 line-clamp-2">{tpl.description}</p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {tpl.styleTags.map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] px-2 py-0.5 rounded-full bg-[#FFF8E8] border border-[#E7E0D0] text-[#4D4F40]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setPreviewTemplate(tpl)}
                        className="px-3.5 py-2 rounded-full border border-[#E7E0D0] text-xs font-semibold text-[#191A16] inline-flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" /> Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => openUseTemplate(tpl)}
                        className="flex-1 px-4 py-2 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5" /> Use Template
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Live Preview Modal */}
      {previewTemplate && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FFF8E8] border border-[#E7E0D0] rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="p-4 border-b border-[#E7E0D0] flex items-center justify-between bg-[#FFFDF7]">
              <div>
                <h2 className="font-editorial text-xl text-[#191A16]">{previewTemplate.name}</h2>
                <p className="text-xs text-[#6B6D5E]">
                  {previewTemplate.category.toUpperCase()} · {previewTemplate.layoutMode}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const t = previewTemplate;
                    setPreviewTemplate(null);
                    openUseTemplate(t);
                  }}
                  className="px-4 py-1.5 rounded-full bg-[#F4D76B] text-[#191A16] text-xs font-semibold"
                >
                  Use This Template
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTemplate(null)}
                  className="p-2 rounded-full hover:bg-[#F5EFE0]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-6 overflow-y-auto bg-[#F5EFE0]">
              <ResumeRenderer
                templateId={previewTemplate.id}
                style={previewTemplate.defaultStyle}
                content={previewTemplate.previewSample}
              />
            </div>
          </div>
        </div>
      )}

      {/* Create From Template Modal */}
      {createTargetTemplate && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateResume}
            className="bg-[#FFFDF7] border border-[#E7E0D0] rounded-3xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl text-[#191A16]">Create Resume</h2>
              <button type="button" onClick={() => setCreateTargetTemplate(null)}>
                <X className="w-4 h-4 text-[#6B6D5E]" />
              </button>
            </div>
            <p className="text-xs text-[#4D4F40]">
              Template: <span className="font-semibold text-[#191A16]">{createTargetTemplate.name}</span>
            </p>
            <label className="block space-y-1">
              <span className="text-xs font-semibold">Resume Title</span>
              <input
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Backend Engineer — Summer 2026"
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold">Target Role (Optional)</span>
              <input
                value={newTargetRole}
                onChange={(e) => setNewTargetRole(e.target.value)}
                placeholder="e.g., Staff Backend Engineer"
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-sm"
              />
            </label>
            <label className="flex items-start gap-2.5 p-3 rounded-2xl border border-[#E7E0D0] bg-[#FFF8E8]/60 cursor-pointer">
              <input
                type="checkbox"
                checked={seedFromProfile}
                onChange={(e) => setSeedFromProfile(e.target.checked)}
                className="mt-0.5"
              />
              <div>
                <div className="text-xs font-semibold text-[#191A16]">Seed content from Professional Profile</div>
                <div className="text-[11px] text-[#6B6D5E]">
                  Copies your stored experience, education, skills, and projects into an independent resume copy.
                </div>
              </div>
            </label>
            {createError && (
              <div
                role="alert"
                data-testid="resume-create-error"
                className="rounded-2xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 space-y-1.5"
              >
                <p className="font-semibold">Could not create resume ({createError.code})</p>
                <p>{createError.message}</p>
                {createError.code === 'AUTH_EXPIRED' && (
                  <Link to="/login" className="inline-block font-bold underline text-rose-800">
                    Sign in again →
                  </Link>
                )}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={creating}
                onClick={() => {
                  setCreateError(null);
                  setCreateTargetTemplate(null);
                }}
                className="px-4 py-2 rounded-full border border-[#E7E0D0] text-xs font-semibold disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating || !newTitle.trim()}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] disabled:opacity-50 text-[#191A16] text-xs font-semibold"
              >
                {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>{creating ? 'Creating Resume...' : 'Open Resume Editor'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
};
