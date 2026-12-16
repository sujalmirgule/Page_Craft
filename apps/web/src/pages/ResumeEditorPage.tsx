import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  History,
  Loader2,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type { ResumeDocument, ResumeSectionConfig, SyncConflict } from '@pagecraft/types';
import { RESUME_TEMPLATES } from '@pagecraft/schema';
import { ResumeRenderer } from '../components/ResumeRenderer';
import { apiRequest, downloadProtectedBinary } from '../lib/api';
import { useToast } from '../components/ToastProvider';

export const ResumeEditorPage: React.FC = () => {
  const { resumeId } = useParams<{ resumeId: string }>();
  const { notify } = useToast();

  const [resume, setResume] = useState<ResumeDocument | null>(null);
  const [versions, setVersions] = useState<Array<{ id: string; versionNumber: number; label: string; createdAt: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'dirty'>('saved');

  // Local Undo / Redo Stacks
  const [undoStack, setUndoStack] = useState<ResumeDocument[]>([]);
  const [redoStack, setRedoStack] = useState<ResumeDocument[]>([]);
  const autosaveTimerRef = useRef<number | null>(null);
  const dirtyFieldsRef = useRef<Set<string>>(new Set());

  // Feature Drawers
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [jobDescription, setJobDescription] = useState('');
  const [tailoring, setTailoring] = useState(false);
  const [tailorResult, setTailorResult] = useState<any>(null);

  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [syncDirection, setSyncDirection] = useState<'profile_to_resume' | 'resume_to_profile'>('profile_to_resume');
  const [syncPreviewData, setSyncPreviewData] = useState<{
    autoSyncableFields: any[];
    conflicts: SyncConflict[];
  } | null>(null);
  const [syncResolutions, setSyncResolutions] = useState<Record<string, 'keep_target' | 'overwrite_with_source'>>({});
  const [syncEvents, setSyncEvents] = useState<any[]>([]);
  const [versionsOpen, setVersionsOpen] = useState(false);

  const loadResume = useCallback(async () => {
    if (!resumeId) return;
    setLoading(true);
    try {
      const data = await apiRequest<{ resume: ResumeDocument; versions: any[] }>(`/resumes/${resumeId}`);
      setResume(data.resume);
      setVersions(data.versions || []);
      setSaveState('saved');
    } catch (err: any) {
      notify('error', 'Failed to load resume', err?.message);
    } finally {
      setLoading(false);
    }
  }, [notify, resumeId]);

  useEffect(() => {
    void loadResume();
  }, [loadResume]);

  const flushSave = useCallback(
    async (doc: ResumeDocument, checkpointLabel?: string) => {
      if (!resumeId) return;
      setSaveState('saving');
      try {
        const updated = await apiRequest<ResumeDocument>(`/resumes/${resumeId}`, {
          method: 'PATCH',
          body: {
            title: doc.title,
            targetRole: doc.targetRole,
            templateId: doc.templateId,
            style: doc.style,
            sectionOrder: doc.sectionOrder,
            content: doc.content,
            customizedFields: Array.from(dirtyFieldsRef.current),
            ...(checkpointLabel ? { createSnapshotLabel: checkpointLabel } : {}),
          },
        });
        dirtyFieldsRef.current.clear();
        setResume(updated);
        setSaveState('saved');
        if (checkpointLabel) {
          const refreshed = await apiRequest<{ versions: any[] }>(`/resumes/${resumeId}`);
          setVersions(refreshed.versions || []);
        }
      } catch (err: any) {
        setSaveState('dirty');
        notify('error', 'Autosave failed', err?.message);
      }
    },
    [notify, resumeId]
  );

  const mutateResume = (updater: (prev: ResumeDocument) => ResumeDocument, fieldKey?: string) => {
    setResume((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      setUndoStack((s) => [...s.slice(-24), prev]);
      setRedoStack([]);
      if (fieldKey) dirtyFieldsRef.current.add(fieldKey);
      setSaveState('dirty');
      if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = window.setTimeout(() => {
        void flushSave(next);
      }, 900);
      return next;
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0 || !resume) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, resume]);
    setResume(prev);
    void flushSave(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0 || !resume) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, resume]);
    setResume(next);
    void flushSave(next);
  };

  const handleTemplateSwitch = (templateId: string) => {
    const tpl = RESUME_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    // Non-destructive template switch preserves 100% of user content & sectionOrder
    mutateResume((prev) => ({
      ...prev,
      templateId: tpl.id,
      style: {
        ...prev.style,
        templateId: tpl.id,
        accentColor: tpl.defaultStyle.accentColor,
        fontFamily: tpl.defaultStyle.fontFamily,
        layoutMode: tpl.layoutMode,
      },
    }));
  };

  const moveSection = (index: number, dir: -1 | 1) => {
    if (!resume) return;
    const nextIndex = index + dir;
    if (nextIndex < 0 || nextIndex >= resume.sectionOrder.length) return;
    const nextOrder = [...resume.sectionOrder];
    const [item] = nextOrder.splice(index, 1);
    nextOrder.splice(nextIndex, 0, item);
    mutateResume((prev) => ({
      ...prev,
      sectionOrder: nextOrder.map((s, idx) => ({ ...s, order: idx })),
    }));
  };

  const handleExportPdf = async (ats: boolean) => {
    if (!resume) return;
    try {
      if (saveState !== 'saved') await flushSave(resume);
      await downloadProtectedBinary(
        `/resumes/${resume.id}/export/${ats ? 'ats-pdf' : 'pdf'}`,
        `${resume.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'resume'}${ats ? '-ats' : ''}.pdf`
      );
      notify('success', ats ? 'Validated ATS PDF downloaded' : 'Validated PDF downloaded');
    } catch (err: any) {
      notify('error', 'PDF export failed', err?.message);
    }
  };

  const handleRunAiTailor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resume || !jobDescription.trim()) return;
    setTailoring(true);
    try {
      const suggestion = await apiRequest(`/resumes/${resume.id}/ai-tailor`, {
        method: 'POST',
        body: { jobDescription: jobDescription.trim(), targetRole: resume.targetRole },
      });
      setTailorResult(suggestion);
    } catch (err: any) {
      notify('error', 'AI Tailoring failed', err?.message);
    } finally {
      setTailoring(false);
    }
  };

  const openSyncModal = async (dir: 'profile_to_resume' | 'resume_to_profile') => {
    if (!resume) return;
    setSyncDirection(dir);
    setSyncModalOpen(true);
    try {
      const [preview, history] = await Promise.all([
        apiRequest<any>('/sync/preview', {
          method: 'POST',
          body: { direction: dir, targetId: resume.id },
        }),
        apiRequest<any[]>('/sync/history'),
      ]);
      setSyncPreviewData(preview);
      setSyncEvents(history || []);
      const defaultRes: Record<string, 'keep_target' | 'overwrite_with_source'> = {};
      for (const c of preview.conflicts || []) {
        defaultRes[c.fieldPath] = 'keep_target';
      }
      setSyncResolutions(defaultRes);
    } catch (err: any) {
      notify('error', 'Sync preview error', err?.message);
    }
  };

  const handleApplySync = async () => {
    if (!resume) return;
    try {
      const result = await apiRequest<{ appliedFields: string[] }>('/sync/apply', {
        method: 'POST',
        body: {
          direction: syncDirection,
          targetId: resume.id,
          resolutions: syncResolutions,
        },
      });
      notify('success', 'Sync applied', `Updated ${result.appliedFields.length} field(s) with rollback snapshot.`);
      setSyncModalOpen(false);
      await loadResume();
    } catch (err: any) {
      notify('error', 'Sync failed', err?.message);
    }
  };

  const handleRollbackSync = async (eventId: string) => {
    try {
      await apiRequest(`/sync/history/${eventId}/rollback`, { method: 'POST' });
      notify('success', 'Sync rolled back safely');
      await loadResume();
      setSyncModalOpen(false);
    } catch (err: any) {
      notify('error', 'Rollback failed', err?.message);
    }
  };

  const handleRestoreVersion = async (versionId: string) => {
    if (!resume) return;
    try {
      const restored = await apiRequest<ResumeDocument>(`/resumes/${resume.id}/versions/${versionId}/restore`, {
        method: 'POST',
      });
      setResume(restored);
      setVersionsOpen(false);
      await loadResume();
      notify('success', 'Resume version restored');
    } catch (err: any) {
      notify('error', 'Restore failed', err?.message);
    }
  };

  if (loading || !resume) {
    return (
      <div className="min-h-screen bg-[#FFF8E8] flex items-center justify-center text-sm text-[#4D4F40] gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-[#777B52]" /> Opening Resume Studio...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF8E8] text-[#191A16] flex flex-col">
      {/* Studio Topbar */}
      <header className="sticky top-0 z-30 min-h-16 py-2 border-b border-[#E7E0D0] bg-[#FFFDF7] px-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link to="/resumes" className="p-2 rounded-full border border-[#E7E0D0] hover:bg-[#F5EFE0] shrink-0">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <input
            value={resume.title}
            onChange={(e) => mutateResume((p) => ({ ...p, title: e.target.value }))}
            className="font-semibold text-sm bg-transparent border-b border-transparent focus:border-[#777B52] focus:outline-none truncate max-w-[160px] sm:max-w-xs"
            aria-label="Resume title"
          />
          <span className="hidden md:inline-block text-[11px] text-[#6B6D5E] px-2.5 py-0.5 rounded-full bg-[#FFF8E8] border border-[#E7E0D0] shrink-0">
            {saveState === 'saving' ? 'Saving...' : saveState === 'dirty' ? 'Unsaved changes' : 'Saved'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            to={`/resumes/${resume.id}/preview`}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-[#E7E0D0] bg-white text-xs font-semibold hover:border-[#777B52]"
          >
            <Eye className="w-3.5 h-3.5 text-[#777B52]" /> Preview
          </Link>
          <button type="button" onClick={handleUndo} disabled={undoStack.length === 0} className="p-2 rounded-full border border-[#E7E0D0] disabled:opacity-40" title="Undo">
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={handleRedo} disabled={redoStack.length === 0} className="p-2 rounded-full border border-[#E7E0D0] disabled:opacity-40" title="Redo">
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void flushSave(resume, `Manual Save ${new Date().toLocaleTimeString()}`)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#E7E0D0] bg-white text-xs font-semibold"
          >
            <Save className="w-3.5 h-3.5 text-[#777B52]" /> Checkpoint
          </button>
          <button
            type="button"
            onClick={() => setVersionsOpen(true)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#E7E0D0] bg-white text-xs font-semibold"
          >
            <History className="w-3.5 h-3.5" /> History ({versions.length})
          </button>
          <button
            type="button"
            onClick={() => void openSyncModal('profile_to_resume')}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#777B52] text-[#777B52] text-xs font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Sync Profile
          </button>
          <button
            type="button"
            onClick={() => setAiModalOpen(true)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#191A16] text-[#F4D76B] text-xs font-semibold"
          >
            <Sparkles className="w-3.5 h-3.5" /> AI Tailor
          </button>
          <button
            type="button"
            onClick={() => void handleExportPdf(false)}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#F4D76B] text-[#191A16] text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
          <button
            type="button"
            onClick={() => void handleExportPdf(true)}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#777B52] text-[#FFF8E8] text-xs font-semibold"
          >
            ATS PDF
          </button>
        </div>
      </header>

      {/* Main 3-Pane Studio */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 max-w-[1600px] w-full mx-auto">
        {/* Left Sidebar: Template, Styling & Section Order */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-4 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#6B6D5E]">Template & Layout</h2>
            <select
              value={resume.templateId}
              onChange={(e) => handleTemplateSwitch(e.target.value)}
              className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-xs font-semibold"
            >
              {RESUME_TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.category})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="space-y-1">
                <span className="text-[11px] font-semibold">Accent</span>
                <input
                  type="color"
                  value={resume.style.accentColor}
                  onChange={(e) => mutateResume((p) => ({ ...p, style: { ...p.style, accentColor: e.target.value } }))}
                  className="w-full h-8 rounded-lg border border-[#E7E0D0] cursor-pointer"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold">Font</span>
                <select
                  value={resume.style.fontFamily}
                  onChange={(e) =>
                    mutateResume((p) => ({ ...p, style: { ...p.style, fontFamily: e.target.value as any } }))
                  }
                  className="w-full rounded-lg border border-[#E7E0D0] bg-white px-2 py-1.5 text-xs"
                >
                  <option>Inter</option>
                  <option>Georgia</option>
                  <option>Merriweather</option>
                  <option>IBM Plex Sans</option>
                  <option>Roboto Slab</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold">Layout</span>
                <select
                  value={resume.style.layoutMode}
                  onChange={(e) =>
                    mutateResume((p) => ({ ...p, style: { ...p.style, layoutMode: e.target.value as any } }))
                  }
                  className="w-full rounded-lg border border-[#E7E0D0] bg-white px-2 py-1.5 text-xs"
                >
                  <option value="single-column">Single Column</option>
                  <option value="two-column">Two Column</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold">Paper Size</span>
                <select
                  value={resume.style.pageSize}
                  onChange={(e) =>
                    mutateResume((p) => ({ ...p, style: { ...p.style, pageSize: e.target.value as any } }))
                  }
                  className="w-full rounded-lg border border-[#E7E0D0] bg-white px-2 py-1.5 text-xs"
                >
                  <option value="A4">A4</option>
                  <option value="Letter">US Letter</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold">Font Size</span>
                <select
                  value={resume.style.fontSize}
                  onChange={(e) =>
                    mutateResume((p) => ({ ...p, style: { ...p.style, fontSize: e.target.value as any } }))
                  }
                  className="w-full rounded-lg border border-[#E7E0D0] bg-white px-2 py-1.5 text-xs"
                >
                  <option value="compact">Compact</option>
                  <option value="standard">Standard</option>
                  <option value="comfortable">Comfortable</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold">Margins ({resume.style.marginMm ?? 16}mm)</span>
                <input
                  type="range"
                  min={8}
                  max={30}
                  value={resume.style.marginMm ?? 16}
                  onChange={(e) =>
                    mutateResume((p) => ({ ...p, style: { ...p.style, marginMm: Number(e.target.value) } }))
                  }
                  className="w-full"
                />
              </label>
              <label className="space-y-1 col-span-2">
                <span className="text-[11px] font-semibold">Section Gap ({resume.style.sectionGapPx ?? 14}px)</span>
                <input
                  type="range"
                  min={6}
                  max={28}
                  value={resume.style.sectionGapPx ?? 14}
                  onChange={(e) =>
                    mutateResume((p) => ({ ...p, style: { ...p.style, sectionGapPx: Number(e.target.value) } }))
                  }
                  className="w-full"
                />
              </label>
              <label className="col-span-2 inline-flex items-center gap-2 text-[11px] font-semibold pt-1">
                <input
                  type="checkbox"
                  checked={resume.style.showPageNumbers !== false}
                  onChange={(e) =>
                    mutateResume((p) => ({ ...p, style: { ...p.style, showPageNumbers: e.target.checked } }))
                  }
                />
                Show page numbers & headers
              </label>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#6B6D5E]">Sections (Order & Custom)</h2>
              <button
                type="button"
                onClick={() =>
                  mutateResume((p) => ({
                    ...p,
                    sectionOrder: [
                      ...p.sectionOrder,
                      {
                        id: `sec-custom-${Date.now().toString(36)}`,
                        type: 'custom',
                        title: 'Custom Section',
                        visible: true,
                        order: p.sectionOrder.length,
                        customContent: 'Add custom honors, open-source contributions, or speaking notes.',
                      },
                    ],
                  }))
                }
                className="text-[11px] font-semibold text-[#777B52] hover:underline"
              >
                + Custom
              </button>
            </div>
            <div className="space-y-1.5">
              {resume.sectionOrder.map((sec: ResumeSectionConfig, idx: number) => (
                <div
                  key={sec.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-2.5 py-1.5 text-xs"
                >
                  <button
                    type="button"
                    onClick={() =>
                      mutateResume((p) => ({
                        ...p,
                        sectionOrder: p.sectionOrder.map((s) =>
                          s.id === sec.id ? { ...s, visible: !s.visible } : s
                        ),
                      }))
                    }
                    className="flex items-center gap-1.5 font-medium truncate"
                  >
                    {sec.visible ? <Eye className="w-3.5 h-3.5 text-[#777B52]" /> : <EyeOff className="w-3.5 h-3.5 text-[#8E907E]" />}
                    <span className={sec.visible ? 'text-[#191A16]' : 'text-[#8E907E] line-through'}>{sec.title}</span>
                  </button>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button type="button" onClick={() => moveSection(idx, -1)} className="p-1 hover:bg-white rounded">
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button type="button" onClick={() => moveSection(idx, 1)} className="p-1 hover:bg-white rounded">
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Center Content Form */}
        <section className="lg:col-span-4 space-y-4 overflow-y-auto max-h-[calc(100vh-6rem)] pr-1">
          <div className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-4 space-y-3">
            <h2 className="font-editorial text-lg text-[#191A16]">Contact & Header</h2>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <input
                placeholder="Full Name"
                value={resume.content.personalInfo.fullName}
                onChange={(e) =>
                  mutateResume(
                    (p) => ({ ...p, content: { ...p.content, personalInfo: { ...p.content.personalInfo, fullName: e.target.value } } }),
                    'personalInfo.fullName'
                  )
                }
                className="rounded-xl border border-[#E7E0D0] px-3 py-2"
              />
              <input
                placeholder="Target Headline"
                value={resume.content.personalInfo.headline}
                onChange={(e) =>
                  mutateResume(
                    (p) => ({ ...p, content: { ...p.content, personalInfo: { ...p.content.personalInfo, headline: e.target.value } } }),
                    'personalInfo.headline'
                  )
                }
                className="rounded-xl border border-[#E7E0D0] px-3 py-2"
              />
              <input
                placeholder="Email"
                value={resume.content.personalInfo.email || ''}
                onChange={(e) =>
                  mutateResume(
                    (p) => ({ ...p, content: { ...p.content, personalInfo: { ...p.content.personalInfo, email: e.target.value } } }),
                    'personalInfo.email'
                  )
                }
                className="rounded-xl border border-[#E7E0D0] px-3 py-2"
              />
              <input
                placeholder="Phone"
                value={resume.content.personalInfo.phone || ''}
                onChange={(e) =>
                  mutateResume((p) => ({
                    ...p,
                    content: { ...p.content, personalInfo: { ...p.content.personalInfo, phone: e.target.value } },
                  }))
                }
                className="rounded-xl border border-[#E7E0D0] px-3 py-2"
              />
              <input
                placeholder="Location"
                value={resume.content.personalInfo.location || ''}
                onChange={(e) =>
                  mutateResume(
                    (p) => ({ ...p, content: { ...p.content, personalInfo: { ...p.content.personalInfo, location: e.target.value } } }),
                    'personalInfo.location'
                  )
                }
                className="rounded-xl border border-[#E7E0D0] px-3 py-2 col-span-2"
              />
            </div>
            <textarea
              rows={3}
              placeholder="Professional summary..."
              value={resume.content.summary}
              onChange={(e) =>
                mutateResume((p) => ({ ...p, content: { ...p.content, summary: e.target.value } }), 'summary')
              }
              className="w-full rounded-xl border border-[#E7E0D0] px-3 py-2 text-xs"
            />
          </div>

          {/* Experience */}
          <div className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-lg text-[#191A16]">Experience</h2>
              <button
                type="button"
                onClick={() =>
                  mutateResume((p) => ({
                    ...p,
                    content: {
                      ...p.content,
                      experience: [
                        ...(p.content.experience || []),
                        { id: `exp-${Date.now()}`, role: 'Role Title', company: 'Company', startDate: '2024', current: true, bullets: [] },
                      ],
                    },
                  }), 'experience')
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#777B52] text-[#FFF8E8] text-[11px] font-semibold"
              >
                <Plus className="w-3 h-3" /> Add Role
              </button>
            </div>
            <div className="space-y-3">
              {(resume.content.experience || []).map((exp, idx) => (
                <div key={exp.id} className="rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/50 p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      value={exp.role}
                      onChange={(e) =>
                        mutateResume((p) => {
                          const list = [...p.content.experience];
                          list[idx] = { ...list[idx], role: e.target.value };
                          return { ...p, content: { ...p.content, experience: list } };
                        }, 'experience')
                      }
                      className="font-semibold flex-1 bg-white rounded-lg border border-[#E7E0D0] px-2.5 py-1"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        mutateResume((p) => ({
                          ...p,
                          content: { ...p.content, experience: p.content.experience.filter((_, i) => i !== idx) },
                        }), 'experience')
                      }
                      className="text-rose-700 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      placeholder="Company"
                      value={exp.company}
                      onChange={(e) =>
                        mutateResume((p) => {
                          const list = [...p.content.experience];
                          list[idx] = { ...list[idx], company: e.target.value };
                          return { ...p, content: { ...p.content, experience: list } };
                        }, 'experience')
                      }
                      className="bg-white rounded-lg border border-[#E7E0D0] px-2.5 py-1"
                    />
                    <input
                      placeholder="Start Date"
                      value={exp.startDate}
                      onChange={(e) =>
                        mutateResume((p) => {
                          const list = [...p.content.experience];
                          list[idx] = { ...list[idx], startDate: e.target.value };
                          return { ...p, content: { ...p.content, experience: list } };
                        }, 'experience')
                      }
                      className="bg-white rounded-lg border border-[#E7E0D0] px-2.5 py-1"
                    />
                  </div>
                  <textarea
                    rows={3}
                    placeholder="Achievement bullets (one per line)"
                    value={(exp.bullets || []).join('\n')}
                    onChange={(e) =>
                      mutateResume((p) => {
                        const list = [...p.content.experience];
                        list[idx] = {
                          ...list[idx],
                          bullets: e.target.value.split('\n'),
                        };
                        return { ...p, content: { ...p.content, experience: list } };
                      }, 'experience')
                    }
                    className="w-full bg-white rounded-lg border border-[#E7E0D0] px-2.5 py-1"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Skills */}
          <div className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-4 space-y-2.5">
            <h2 className="font-editorial text-lg text-[#191A16]">Skills (comma-separated)</h2>
            <textarea
              rows={2}
              value={(resume.content.skills || []).map((s) => s.name).join(', ')}
              onChange={(e) => {
                const names = e.target.value.split(',').map((s) => s.trim()).filter(Boolean);
                mutateResume(
                  (p) => ({
                    ...p,
                    content: {
                      ...p.content,
                      skills: names.map((name, i) => ({ id: `sk-${i + 1}`, name, level: 'advanced' })),
                    },
                  }),
                  'skills'
                );
              }}
              className="w-full rounded-xl border border-[#E7E0D0] px-3 py-2 text-xs"
            />
          </div>

          {/* Education */}
          <div className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-lg text-[#191A16]">Education</h2>
              <button
                type="button"
                onClick={() =>
                  mutateResume((p) => ({
                    ...p,
                    content: {
                      ...p.content,
                      education: [
                        ...(p.content.education || []),
                        { id: `edu-${Date.now()}`, degree: 'B.S. Computer Science', institution: 'University', endDate: '2024' },
                      ],
                    },
                  }))
                }
                className="text-xs font-semibold text-[#777B52]"
              >
                + Add
              </button>
            </div>
            {(resume.content.education || []).map((ed, idx) => (
              <div key={ed.id} className="grid grid-cols-2 gap-2 text-xs border border-[#E7E0D0] rounded-xl p-2.5 bg-[#FFF8E8]/50">
                <input
                  value={ed.degree}
                  onChange={(e) =>
                    mutateResume((p) => {
                      const list = [...(p.content.education || [])];
                      list[idx] = { ...list[idx], degree: e.target.value };
                      return { ...p, content: { ...p.content, education: list } };
                    })
                  }
                  placeholder="Degree"
                  className="bg-white rounded-lg border border-[#E7E0D0] px-2 py-1"
                />
                <input
                  value={ed.institution}
                  onChange={(e) =>
                    mutateResume((p) => {
                      const list = [...(p.content.education || [])];
                      list[idx] = { ...list[idx], institution: e.target.value };
                      return { ...p, content: { ...p.content, education: list } };
                    })
                  }
                  placeholder="Institution"
                  className="bg-white rounded-lg border border-[#E7E0D0] px-2 py-1"
                />
              </div>
            ))}
          </div>

          {/* Publications & Volunteer Experience & Custom Sections */}
          <div className="rounded-2xl border border-[#E7E0D0] bg-[#FFFDF7] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-lg text-[#191A16]">Publications & Volunteer</h2>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    mutateResume((p) => ({
                      ...p,
                      sectionOrder: p.sectionOrder.map((s) => (s.type === 'publications' ? { ...s, visible: true } : s)),
                      content: {
                        ...p.content,
                        publications: [...(p.content.publications || []), { id: `pub-${Date.now()}`, title: 'Publication Title', venue: 'Journal / Conference', date: '2025' }],
                      },
                    }))
                  }
                  className="text-xs font-semibold text-[#777B52]"
                >
                  + Publication
                </button>
                <button
                  type="button"
                  onClick={() =>
                    mutateResume((p) => ({
                      ...p,
                      sectionOrder: p.sectionOrder.map((s) => (s.type === 'volunteer' ? { ...s, visible: true } : s)),
                      content: {
                        ...p.content,
                        volunteerExperience: [...(p.content.volunteerExperience || []), { id: `vol-${Date.now()}`, role: 'Mentor', organization: 'Community Org', startDate: '2024' }],
                      },
                    }))
                  }
                  className="text-xs font-semibold text-[#777B52]"
                >
                  + Volunteer
                </button>
              </div>
            </div>
            {(resume.content.publications || []).map((pub, idx) => (
              <div key={pub.id} className="grid grid-cols-2 gap-2 text-xs border border-[#E7E0D0] rounded-xl p-2 bg-[#FFF8E8]/50">
                <input
                  value={pub.title}
                  onChange={(e) =>
                    mutateResume((p) => {
                      const list = [...(p.content.publications || [])];
                      list[idx] = { ...list[idx], title: e.target.value };
                      return { ...p, content: { ...p.content, publications: list } };
                    })
                  }
                  className="bg-white rounded-lg border border-[#E7E0D0] px-2 py-1"
                />
                <input
                  value={pub.venue || ''}
                  onChange={(e) =>
                    mutateResume((p) => {
                      const list = [...(p.content.publications || [])];
                      list[idx] = { ...list[idx], venue: e.target.value };
                      return { ...p, content: { ...p.content, publications: list } };
                    })
                  }
                  className="bg-white rounded-lg border border-[#E7E0D0] px-2 py-1"
                />
              </div>
            ))}
            {(resume.content.volunteerExperience || []).map((v, idx) => (
              <div key={v.id} className="grid grid-cols-2 gap-2 text-xs border border-[#E7E0D0] rounded-xl p-2 bg-[#FFF8E8]/50">
                <input
                  value={v.role}
                  onChange={(e) =>
                    mutateResume((p) => {
                      const list = [...(p.content.volunteerExperience || [])];
                      list[idx] = { ...list[idx], role: e.target.value };
                      return { ...p, content: { ...p.content, volunteerExperience: list } };
                    })
                  }
                  className="bg-white rounded-lg border border-[#E7E0D0] px-2 py-1"
                />
                <input
                  value={v.organization}
                  onChange={(e) =>
                    mutateResume((p) => {
                      const list = [...(p.content.volunteerExperience || [])];
                      list[idx] = { ...list[idx], organization: e.target.value };
                      return { ...p, content: { ...p.content, volunteerExperience: list } };
                    })
                  }
                  className="bg-white rounded-lg border border-[#E7E0D0] px-2 py-1"
                />
              </div>
            ))}
            {resume.sectionOrder
              .filter((s) => s.type === 'custom')
              .map((sec) => (
                <div key={sec.id} className="space-y-1.5 border border-[#E7E0D0] rounded-xl p-2.5 bg-[#FFF8E8]/50 text-xs">
                  <input
                    value={sec.title}
                    onChange={(e) =>
                      mutateResume((p) => ({
                        ...p,
                        sectionOrder: p.sectionOrder.map((x) => (x.id === sec.id ? { ...x, title: e.target.value } : x)),
                      }))
                    }
                    className="w-full font-semibold bg-white rounded-lg border border-[#E7E0D0] px-2 py-1"
                  />
                  <textarea
                    rows={2}
                    value={sec.customContent || ''}
                    onChange={(e) =>
                      mutateResume((p) => ({
                        ...p,
                        sectionOrder: p.sectionOrder.map((x) => (x.id === sec.id ? { ...x, customContent: e.target.value } : x)),
                      }))
                    }
                    className="w-full bg-white rounded-lg border border-[#E7E0D0] px-2 py-1"
                  />
                </div>
              ))}
          </div>
        </section>

        {/* Right Live Paginated Preview */}
        <main className="lg:col-span-5 bg-[#EFE8D6] rounded-3xl border border-[#E7E0D0] p-4 sm:p-6 overflow-y-auto max-h-[calc(100vh-6rem)]">
          <ResumeRenderer
            templateId={resume.templateId}
            style={resume.style}
            sectionOrder={resume.sectionOrder}
            content={resume.content}
            paginated
          />
        </main>
      </div>

      {/* AI Tailoring Modal */}
      {aiModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FFFDF7] border border-[#E7E0D0] rounded-3xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl text-[#191A16]">AI Job Description Tailoring</h2>
              <button type="button" onClick={() => setAiModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#4D4F40]">
              Paste a target job description. AI rewrites only your real existing experience and lists missing keywords separately—never fabricating experience.
            </p>
            <form onSubmit={handleRunAiTailor} className="space-y-3">
              <textarea
                required
                rows={4}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste job responsibilities & qualifications..."
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 p-3 text-xs"
              />
              <button
                type="submit"
                disabled={tailoring}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#191A16] text-[#F4D76B] text-xs font-semibold"
              >
                {tailoring ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>Analyze & Suggest Tailoring</span>
              </button>
            </form>

            {tailorResult && (
              <div className="space-y-3 pt-3 border-t border-[#E7E0D0]">
                {tailorResult.honestyWarnings?.length > 0 && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                    {tailorResult.honestyWarnings.join(' ')}
                  </div>
                )}
                {tailorResult.missingKeywords?.length > 0 && (
                  <div className="text-xs">
                    <span className="font-semibold">Keywords in Job Description not in Resume: </span>
                    <span className="text-[#4D4F40]">{tailorResult.missingKeywords.join(', ')}</span>
                  </div>
                )}
                <div className="rounded-xl border border-[#E7E0D0] bg-[#FAF7EE] p-3 space-y-2 text-xs">
                  <div className="font-semibold">Suggested Tailored Summary:</div>
                  <p className="text-[#2D2F27]">{tailorResult.summarySuggestion}</p>
                  <button
                    type="button"
                    onClick={() => {
                      mutateResume(
                        (p) => ({
                          ...p,
                          content: {
                            ...p.content,
                            summary: tailorResult.summarySuggestion,
                            personalInfo: {
                              ...p.content.personalInfo,
                              headline: tailorResult.headlineSuggestion || p.content.personalInfo.headline,
                            },
                          },
                        }),
                        'summary'
                      );
                      setAiModalOpen(false);
                      notify('success', 'Tailored summary applied', 'You can undo or adjust anytime.');
                    }}
                    className="px-4 py-1.5 rounded-full bg-[#777B52] text-[#FFF8E8] font-semibold"
                  >
                    Apply Approved Summary & Headline
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Profile Sync Modal */}
      {syncModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FFFDF7] border border-[#E7E0D0] rounded-3xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl text-[#191A16]">Reversible Profile Sync</h2>
              <button type="button" onClick={() => setSyncModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void openSyncModal('profile_to_resume')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                  syncDirection === 'profile_to_resume' ? 'bg-[#777B52] text-[#FFF8E8]' : 'border border-[#E7E0D0]'
                }`}
              >
                Profile → This Resume
              </button>
              <button
                type="button"
                onClick={() => void openSyncModal('resume_to_profile')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${
                  syncDirection === 'resume_to_profile' ? 'bg-[#777B52] text-[#FFF8E8]' : 'border border-[#E7E0D0]'
                }`}
              >
                This Resume → Profile
              </button>
            </div>

            {syncPreviewData && (
              <div className="space-y-3 text-xs">
                <div className="font-semibold">
                  Safe Auto-Updates ({syncPreviewData.autoSyncableFields.length}):
                </div>
                {syncPreviewData.autoSyncableFields.length === 0 ? (
                  <p className="text-[#6B6D5E]">No empty-target fields need auto-fill.</p>
                ) : (
                  <ul className="list-disc pl-5 space-y-0.5 text-[#2D2F27]">
                    {syncPreviewData.autoSyncableFields.map((f) => (
                      <li key={f.fieldPath}>{f.label}</li>
                    ))}
                  </ul>
                )}

                <div className="font-semibold pt-2">
                  Conflicts / Customized Fields ({syncPreviewData.conflicts.length}):
                </div>
                {syncPreviewData.conflicts.map((c) => (
                  <div key={c.fieldPath} className="rounded-xl border border-[#E7E0D0] bg-[#FAF7EE] p-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold">{c.label}</div>
                      <div className="text-[11px] text-[#6B6D5E]">Both target & source differ</div>
                    </div>
                    <select
                      value={syncResolutions[c.fieldPath] || 'keep_target'}
                      onChange={(e) =>
                        setSyncResolutions({ ...syncResolutions, [c.fieldPath]: e.target.value as any })
                      }
                      className="rounded-lg border border-[#E7E0D0] bg-white px-2.5 py-1 text-xs"
                    >
                      <option value="keep_target">Preserve Target Custom Edit</option>
                      <option value="overwrite_with_source">Overwrite with Source</option>
                    </select>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={handleApplySync}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#F4D76B] text-[#191A16] font-semibold"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Apply Approved Sync
                </button>
              </div>
            )}

            {syncEvents.length > 0 && (
              <div className="pt-3 border-t border-[#E7E0D0] space-y-2 text-xs">
                <div className="font-semibold">Recent Sync History (Reversible)</div>
                {syncEvents.slice(0, 4).map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#E7E0D0] px-3 py-2">
                    <div>
                      <span className="font-medium">{ev.direction.replace(/_/g, ' ')}</span> · {ev.appliedFields?.length || 0} fields
                    </div>
                    {ev.rolledBackAt ? (
                      <span className="text-[11px] text-[#6B6D5E]">Rolled back</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleRollbackSync(ev.id)}
                        className="inline-flex items-center gap-1 text-[#777B52] font-semibold hover:underline"
                      >
                        <RotateCcw className="w-3 h-3" /> Rollback
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Version History Modal */}
      {versionsOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FFFDF7] border border-[#E7E0D0] rounded-3xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl text-[#191A16]">Version History</h2>
              <button type="button" onClick={() => setVersionsOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {versions.map((v) => (
                <div key={v.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#E7E0D0] p-3 text-xs">
                  <div>
                    <div className="font-semibold">v{v.versionNumber} · {v.label}</div>
                    <div className="text-[11px] text-[#6B6D5E]">{new Date(v.createdAt).toLocaleString()}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleRestoreVersion(v.id)}
                    className="px-3 py-1 rounded-full bg-[#777B52] text-[#FFF8E8] font-semibold"
                  >
                    Restore
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
