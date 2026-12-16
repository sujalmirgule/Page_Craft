import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  FileUp,
  Layers,
  Loader2,
  SkipForward,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { ResumeImportExtraction } from '@pagecraft/types';
import { AppShell } from '../components/AppShell';
import { apiRequest } from '../lib/api';
import { useAuthStore } from '../stores/authStore';
import { useToast } from '../components/ToastProvider';

const ROLE_PRESETS = [
  'Software Engineer',
  'Product Designer',
  'Product Manager',
  'Data / ML Engineer',
  'Student / Recent Graduate',
  'Consultant / Freelancer',
];

export const OnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, refreshSessionUser } = useAuthStore();
  const { notify } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState(1);

  const [fullName, setFullName] = useState(user?.name || '');
  const [roleCategory, setRoleCategory] = useState('Software Engineer');
  const [experienceLevel, setExperienceLevel] = useState('Mid-Level (2–5 yrs)');
  const [headline, setHeadline] = useState('');
  const [location, setLocation] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [summary, setSummary] = useState('');
  const [documentIntent, setDocumentIntent] = useState<'portfolio' | 'resume' | 'both'>('both');

  // Optional Import & Review inside Onboarding
  const [uploading, setUploading] = useState(false);
  const [extraction, setExtraction] = useState<ResumeImportExtraction | null>(null);
  const [reviewedHeadline, setReviewedHeadline] = useState('');
  const [reviewedSummary, setReviewedSummary] = useState('');
  const [reviewedName, setReviewedName] = useState('');
  const [importApplied, setImportApplied] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<any>('/onboarding/status');
        if (!active) return;
        const d = res?.onboardingData || {};
        const draft = d.profileDraft || {};
        if (typeof res?.onboardingStep === 'number') setStep(Math.min(Math.max(1, res.onboardingStep), 5));
        if (draft.fullName) setFullName(draft.fullName);
        if (d.roleCategory) setRoleCategory(d.roleCategory);
        if (d.experienceLevel) setExperienceLevel(d.experienceLevel);
        if (draft.headline) setHeadline(draft.headline);
        if (draft.location) setLocation(draft.location);
        if (Array.isArray(draft.skills)) setSkillsText(draft.skills.join(', '));
        if (draft.summary) setSummary(draft.summary);
        if (d.documentIntent) setDocumentIntent(d.documentIntent);
      } catch {
        // Fallback to user defaults
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const persistProgress = async (nextStep: number, complete = false, dismiss = false) => {
    setSaving(true);
    try {
      const skills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await apiRequest('/onboarding', {
        method: 'PATCH',
        body: {
          onboardingStep: nextStep,
          onboardingCompleted: complete,
          onboardingDismissed: dismiss,
          roleCategory,
          experienceLevel,
          documentIntent,
          profileDraft: {
            fullName: fullName.trim() || user?.name,
            headline: headline.trim(),
            location: location.trim(),
            summary: summary.trim(),
            skills,
          },
        },
      });
      await refreshSessionUser();
      setStep(nextStep);
    } catch (err: any) {
      notify('error', 'Could not save progress', err?.message);
      throw err;
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    setUploading(true);
    try {
      const arrayBuf = await file.arrayBuffer();
      const bytes = new Uint8Array(arrayBuf);
      let binary = '';
      for (let i = 0; i < bytes.length; i += 8192) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      }
      const fileBase64 = btoa(binary);
      const parsed = await apiRequest<ResumeImportExtraction>('/import-resume/parse', {
        method: 'POST',
        body: {
          fileName: file.name,
          mimeType: file.type,
          fileBase64,
        },
      });
      setExtraction(parsed);
      setReviewedName(parsed.extractedData.personalInfo.fullName || fullName);
      setReviewedHeadline(parsed.extractedData.headline || headline);
      setReviewedSummary(parsed.extractedData.summary || summary);
      setImportApplied(false);
      notify(
        'success',
        `Extracted via ${parsed.extractionMethod.replace('_', ' ')}`,
        'Review the extracted fields before saving to your Professional Profile.'
      );
    } catch (err: any) {
      notify('error', 'Resume extraction failed', err?.message);
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!extraction) return;
    setSaving(true);
    try {
      await apiRequest(`/import-resume/${extraction.importId}/confirm`, {
        method: 'POST',
        body: {
          target: 'profile',
          mergeStrategy: 'merge',
          reviewedData: {
            ...extraction.extractedData,
            personalInfo: {
              ...extraction.extractedData.personalInfo,
              fullName: reviewedName || fullName,
            },
            headline: reviewedHeadline,
            summary: reviewedSummary,
          },
        },
      });
      if (reviewedHeadline) setHeadline(reviewedHeadline);
      if (reviewedSummary) setSummary(reviewedSummary);
      setImportApplied(true);
      notify('success', 'Saved to Professional Profile', 'Reviewed resume fields were merged cleanly.');
    } catch (err: any) {
      notify('error', 'Could not apply import', err?.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    await persistProgress(step, false, true);
    navigate('/dashboard');
  };

  const handleFinish = async (dest: string) => {
    await persistProgress(5, true, false);
    notify('success', 'Studio ready', 'Your Professional Profile and preferences are saved.');
    navigate(dest);
  };

  if (loading) {
    return (
      <AppShell>
        <div className="min-h-[60vh] flex items-center justify-center text-sm text-[#4D4F40] gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#777B52]" /> Loading your onboarding state...
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-3xl w-full mx-auto px-4 py-10 pb-28 space-y-6">
        {/* Progress Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full bg-[#F4D76B]/50 text-[#191A16]">
              <Sparkles className="w-3.5 h-3.5 text-[#777B52]" /> Step {step} of 5 · Save & Resume Anytime
            </span>
            <h1 className="font-editorial text-3xl text-[#191A16] mt-2">
              Set up your Pagecraft career workspace
            </h1>
          </div>
          <button
            type="button"
            onClick={handleSkip}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4D4F40] hover:text-[#191A16] px-3 py-1.5 rounded-full border border-[#E7E0D0] bg-[#FFFDF7]"
          >
            <SkipForward className="w-3.5 h-3.5" /> Skip for now
          </button>
        </div>

        <div className="w-full h-2 rounded-full bg-[#E7E0D0] overflow-hidden">
          <div
            className="h-full bg-[#777B52] transition-all duration-300"
            style={{ width: `${(step / 5) * 100}%` }}
          />
        </div>

        <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 sm:p-8 shadow-sm space-y-6">
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="font-editorial text-2xl text-[#191A16]">1. Who are we building for?</h2>
              <p className="text-xs text-[#4D4F40]">
                Pagecraft maintains one reusable Professional Profile that powers your Portfolios and tailored Resumes cleanly.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1.5">
                  <span className="text-xs font-semibold text-[#191A16]">Full Name</span>
                  <input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3.5 py-2.5 text-sm"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-xs font-semibold text-[#191A16]">Location</span>
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Bengaluru, India"
                    className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3.5 py-2.5 text-sm"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-semibold text-[#191A16]">Primary Discipline</span>
                <div className="flex flex-wrap gap-2">
                  {ROLE_PRESETS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRoleCategory(r)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                        roleCategory === r
                          ? 'bg-[#777B52] text-[#FFF8E8] border-[#777B52]'
                          : 'bg-[#FFF8E8] text-[#4D4F40] border-[#E7E0D0]'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="font-editorial text-2xl text-[#191A16]">2. Headline, Experience & Skills</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1.5">
                  <span className="text-xs font-semibold text-[#191A16]">Professional Headline</span>
                  <input
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="Full-Stack Engineer & UI Architect"
                    className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3.5 py-2.5 text-sm"
                  />
                </label>
                <label className="space-y-1.5">
                  <span className="text-xs font-semibold text-[#191A16]">Experience Level</span>
                  <select
                    value={experienceLevel}
                    onChange={(e) => setExperienceLevel(e.target.value)}
                    className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3.5 py-2.5 text-sm"
                  >
                    <option>Student / Entry Level</option>
                    <option>Mid-Level (2–5 yrs)</option>
                    <option>Senior / Lead (5+ yrs)</option>
                    <option>Executive / Director</option>
                  </select>
                </label>
              </div>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#191A16]">Core Skills (comma-separated)</span>
                <input
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  placeholder="TypeScript, React, Node.js, MongoDB Atlas, System Design"
                  className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3.5 py-2.5 text-sm"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#191A16]">Short Bio / Career Summary</span>
                <textarea
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Write 2-3 honest sentences about what you build and impact you deliver."
                  className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3.5 py-2.5 text-sm"
                />
              </label>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="font-editorial text-2xl text-[#191A16]">3. What do you want to create?</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { id: 'both', title: 'Portfolio & Resume', desc: 'Build a public portfolio website and tailored PDF resumes synced from your profile.', icon: Layers },
                  { id: 'resume', title: 'Resumes & ATS PDFs', desc: 'Create job-specific resumes with real previews and validated ATS exports.', icon: FileText },
                  { id: 'portfolio', title: 'Portfolio Website', desc: 'Design and publish a live multi-page interactive portfolio showcase.', icon: UserCheck },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = documentIntent === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDocumentIntent(opt.id as any)}
                      className={`text-left p-4 rounded-2xl border transition-all space-y-2 ${
                        active
                          ? 'border-[#777B52] bg-[#777B52]/10 shadow-sm'
                          : 'border-[#E7E0D0] bg-[#FFF8E8]/50 hover:border-[#777B52]/60'
                      }`}
                    >
                      <Icon className="w-5 h-5 text-[#777B52]" />
                      <div className="font-semibold text-sm text-[#191A16]">{opt.title}</div>
                      <p className="text-xs text-[#4D4F40]">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h2 className="font-editorial text-2xl text-[#191A16]">4. Optional: Import an existing Resume (PDF or DOCX)</h2>
              <p className="text-xs text-[#4D4F40]">
                Upload a digital PDF, scanned PDF (OCR), or DOCX file. We extract only what is inside your document and let you review every field before saving.
              </p>

              <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-[#777B52]/40 bg-[#FFF8E8]/60 hover:bg-[#FFF8E8] p-6 text-center space-y-2">
                <input
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  className="hidden"
                  disabled={uploading}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFileUpload(f);
                  }}
                />
                {uploading ? (
                  <div className="flex items-center justify-center gap-2 text-xs font-semibold text-[#777B52]">
                    <Loader2 className="w-4 h-4 animate-spin" /> Running document parsing & OCR extraction...
                  </div>
                ) : (
                  <>
                    <FileUp className="w-7 h-7 text-[#777B52] mx-auto" />
                    <div className="text-sm font-semibold text-[#191A16]">Click to select PDF or DOCX (max 10 MB)</div>
                    <div className="text-[11px] text-[#6B6D5E]">Private processing · Never published automatically</div>
                  </>
                )}
              </label>

              {extraction && (
                <div className="rounded-2xl border border-[#E7E0D0] bg-[#FAF7EE] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-[#191A16]">
                      Extracted from {extraction.fileName} ({extraction.extractionMethod.replace('_', ' ')}, {extraction.pageCount} page{extraction.pageCount > 1 ? 's' : ''})
                    </div>
                    {importApplied && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Saved to Profile
                      </span>
                    )}
                  </div>
                  {extraction.warnings?.length > 0 && (
                    <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                      {extraction.warnings.join(' · ')}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1">
                      <span className="text-[11px] font-semibold text-[#4D4F40]">Reviewed Full Name</span>
                      <input
                        value={reviewedName}
                        onChange={(e) => setReviewedName(e.target.value)}
                        className="w-full rounded-lg border border-[#E7E0D0] bg-white px-3 py-1.5 text-xs"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] font-semibold text-[#4D4F40]">Reviewed Headline</span>
                      <input
                        value={reviewedHeadline}
                        onChange={(e) => setReviewedHeadline(e.target.value)}
                        className="w-full rounded-lg border border-[#E7E0D0] bg-white px-3 py-1.5 text-xs"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-[#4D4F40]">Reviewed Summary</span>
                    <textarea
                      rows={2}
                      value={reviewedSummary}
                      onChange={(e) => setReviewedSummary(e.target.value)}
                      className="w-full rounded-lg border border-[#E7E0D0] bg-white px-3 py-1.5 text-xs"
                    />
                  </label>
                  <div className="text-[11px] text-[#4D4F40]">
                    Detected entries: {extraction.extractedData.workExperience.length} experience · {extraction.extractedData.education.length} education · {extraction.extractedData.skills.length} skills · {extraction.extractedData.projects.length} projects
                  </div>
                  <button
                    type="button"
                    disabled={saving || importApplied}
                    onClick={handleConfirmImport}
                    className="px-4 py-2 rounded-full bg-[#777B52] text-[#FFF8E8] text-xs font-semibold disabled:opacity-60"
                  >
                    {importApplied ? 'Approved & Saved to Profile' : 'Approve & Save to Professional Profile'}
                  </button>
                </div>
              )}
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <h2 className="font-editorial text-2xl text-[#191A16]">5. Ready to build! Where would you like to start?</h2>
              <p className="text-xs text-[#4D4F40]">
                Your Professional Profile is stored privately under your account and can be edited, synced, or rolled back anytime.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => void handleFinish('/profile')}
                  className="p-4 rounded-2xl border border-[#E7E0D0] hover:border-[#777B52] bg-[#FFF8E8]/60 text-left space-y-1.5"
                >
                  <div className="font-semibold text-sm text-[#191A16]">Review Professional Profile</div>
                  <p className="text-xs text-[#4D4F40]">Manage full work history, skills, projects & education.</p>
                </button>
                <button
                  type="button"
                  onClick={() => void handleFinish('/resumes/templates')}
                  className="p-4 rounded-2xl border border-[#777B52] bg-[#F4D76B]/30 text-left space-y-1.5"
                >
                  <div className="font-semibold text-sm text-[#191A16]">Build a Tailored Resume</div>
                  <p className="text-xs text-[#4D4F40]">Pick from 12 Creative, Modern, Basic & Executive templates.</p>
                </button>
                <button
                  type="button"
                  onClick={() => void handleFinish('/dashboard')}
                  className="p-4 rounded-2xl border border-[#E7E0D0] hover:border-[#777B52] bg-[#FFF8E8]/60 text-left space-y-1.5"
                >
                  <div className="font-semibold text-sm text-[#191A16]">Open Studio Dashboard</div>
                  <p className="text-xs text-[#4D4F40]">See portfolios, resumes, recommendations & analytics.</p>
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-[#E7E0D0]">
            <button
              type="button"
              disabled={step <= 1 || saving}
              onClick={() => void persistProgress(Math.max(1, step - 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#E7E0D0] text-xs font-semibold text-[#4D4F40] disabled:opacity-40"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
            {step < 5 && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void persistProgress(step + 1)}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold shadow-sm disabled:opacity-50"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save & Continue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
};
