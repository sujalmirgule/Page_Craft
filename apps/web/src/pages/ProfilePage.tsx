import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  FileText,
  FileUp,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react';
import type { ProfessionalProfileDocument, ResumeImportExtraction } from '@pagecraft/types';
import { AppShell } from '../components/AppShell';
import { apiRequest } from '../lib/api';
import { useToast } from '../components/ToastProvider';

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { notify } = useToast();

  const profileQuery = useQuery({
    queryKey: ['professional-profile'],
    queryFn: () => apiRequest<ProfessionalProfileDocument>('/profile'),
  });

  const [form, setForm] = useState<ProfessionalProfileDocument | null>(null);
  const [saving, setSaving] = useState(false);

  // Quick Entry Inputs
  const [newExp, setNewExp] = useState({ role: '', company: '', startDate: '', endDate: '', current: false, bulletsText: '' });
  const [newEdu, setNewEdu] = useState({ degree: '', institution: '', startDate: '', endDate: '', gpa: '' });
  const [newSkill, setNewSkill] = useState({ name: '', category: 'Core' });
  const [newProj, setNewProj] = useState({ name: '', role: '', description: '', techText: '' });

  // Import & Mandatory Review Drawer State
  const [uploading, setUploading] = useState(false);
  const [importReview, setImportReview] = useState<ResumeImportExtraction | null>(null);
  const [mergeStrategy, setMergeStrategy] = useState<'merge' | 'replace'>('merge');
  const [importTarget, setImportTarget] = useState<'profile' | 'both'>('profile');

  useEffect(() => {
    if (profileQuery.data) {
      setForm(JSON.parse(JSON.stringify(profileQuery.data)));
    }
  }, [profileQuery.data]);

  const handleSaveProfile = async () => {
    if (!form) return;
    setSaving(true);
    try {
      const updated = await apiRequest<ProfessionalProfileDocument>('/profile', {
        method: 'PUT',
        body: {
          personalInfo: form.personalInfo,
          headline: form.headline,
          summary: form.summary,
          contactInfo: form.contactInfo,
          workExperience: form.workExperience,
          education: form.education,
          skills: form.skills,
          projects: form.projects,
          certifications: form.certifications,
          achievements: form.achievements,
          languages: form.languages,
          socialLinks: form.socialLinks,
        },
      });
      setForm(updated);
      await profileQuery.refetch();
      notify('success', 'Professional Profile saved', `Completeness: ${updated.completenessScore}%`);
    } catch (err: any) {
      notify('error', 'Failed to save profile', err?.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAddExperience = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExp.role.trim() || !newExp.company.trim() || !newExp.startDate.trim()) return;
    try {
      const res = await apiRequest<{ profile: ProfessionalProfileDocument }>('/profile/entries/workExperience', {
        method: 'POST',
        body: {
          role: newExp.role.trim(),
          company: newExp.company.trim(),
          startDate: newExp.startDate.trim(),
          endDate: newExp.endDate.trim(),
          current: newExp.current,
          bullets: newExp.bulletsText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
        },
      });
      setForm(res.profile);
      setNewExp({ role: '', company: '', startDate: '', endDate: '', current: false, bulletsText: '' });
      notify('success', 'Experience added');
    } catch (err: any) {
      notify('error', 'Validation error', err?.message);
    }
  };

  const handleAddEducation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEdu.degree.trim() || !newEdu.institution.trim()) return;
    try {
      const res = await apiRequest<{ profile: ProfessionalProfileDocument }>('/profile/entries/education', {
        method: 'POST',
        body: newEdu,
      });
      setForm(res.profile);
      setNewEdu({ degree: '', institution: '', startDate: '', endDate: '', gpa: '' });
      notify('success', 'Education added');
    } catch (err: any) {
      notify('error', 'Validation error', err?.message);
    }
  };

  const handleAddSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSkill.name.trim()) return;
    try {
      const res = await apiRequest<{ profile: ProfessionalProfileDocument }>('/profile/entries/skills', {
        method: 'POST',
        body: { name: newSkill.name.trim(), category: newSkill.category.trim() || 'Core', level: 'advanced' },
      });
      setForm(res.profile);
      setNewSkill({ name: '', category: 'Core' });
    } catch (err: any) {
      notify('error', 'Skill error', err?.message);
    }
  };

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProj.name.trim()) return;
    try {
      const res = await apiRequest<{ profile: ProfessionalProfileDocument }>('/profile/entries/projects', {
        method: 'POST',
        body: {
          name: newProj.name.trim(),
          role: newProj.role.trim(),
          description: newProj.description.trim(),
          technologies: newProj.techText
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          highlights: [],
        },
      });
      setForm(res.profile);
      setNewProj({ name: '', role: '', description: '', techText: '' });
      notify('success', 'Project added');
    } catch (err: any) {
      notify('error', 'Project error', err?.message);
    }
  };

  const handleDeleteEntry = async (section: string, entryId: string) => {
    try {
      const updated = await apiRequest<ProfessionalProfileDocument>(`/profile/entries/${section}/${entryId}`, {
        method: 'DELETE',
      });
      setForm(updated);
    } catch (err: any) {
      notify('error', 'Delete failed', err?.message);
    }
  };

  const handleUploadResume = async (file: File) => {
    setUploading(true);
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 8192) {
        bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
      }
      const parsed = await apiRequest<ResumeImportExtraction>('/import-resume/parse', {
        method: 'POST',
        body: { fileName: file.name, mimeType: file.type, fileBase64: btoa(bin) },
      });
      setImportReview(parsed);
      notify('success', 'Document parsed cleanly', `Method: ${parsed.extractionMethod.replace('_', ' ')}. Review before saving.`);
    } catch (err: any) {
      notify('error', 'Import failed', err?.message);
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!importReview) return;
    setSaving(true);
    try {
      const res = await apiRequest<{ createdResumeId?: string | null }>(
        `/import-resume/${importReview.importId}/confirm`,
        {
          method: 'POST',
          body: {
            target: importTarget,
            mergeStrategy,
            reviewedData: importReview.extractedData,
          },
        }
      );
      setImportReview(null);
      await profileQuery.refetch();
      notify('success', 'Imported data saved to Professional Profile');
      if (res.createdResumeId) {
        navigate(`/resumes/${res.createdResumeId}`);
      }
    } catch (err: any) {
      notify('error', 'Failed to apply extracted fields', err?.message);
    } finally {
      setSaving(false);
    }
  };

  if (profileQuery.isLoading || !form) {
    return (
      <AppShell>
        <div className="min-h-[60vh] flex items-center justify-center text-sm text-[#4D4F40] gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#777B52]" /> Loading your private Professional Profile...
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-0.5 rounded-full bg-[#777B52]/15 text-[#777B52]">
              Private Career Source of Truth · Never Public by Default
            </span>
            <h1 className="font-editorial text-3xl sm:text-4xl text-[#191A16] mt-1">
              Professional Profile
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] hover:border-[#777B52] text-xs font-semibold text-[#191A16]">
              <input
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                disabled={uploading}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUploadResume(f);
                }}
              />
              {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileUp className="w-3.5 h-3.5 text-[#777B52]" />}
              <span>{uploading ? 'Extracting...' : 'Import PDF / DOCX'}</span>
            </label>
            <Link
              to="/resumes/templates"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#777B52] text-[#777B52] hover:bg-[#777B52] hover:text-[#FFF8E8] text-xs font-semibold transition-colors"
            >
              <FileText className="w-3.5 h-3.5" /> Create Resume from Profile
            </Link>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveProfile}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold shadow-sm"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Save Profile</span>
            </button>
          </div>
        </div>

        {/* Completeness Bar */}
        <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-5 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#191A16]">
              Profile Completeness: {form.completenessScore}%
            </span>
            <span className="text-[#6B6D5E]">
              {form.missingRecommendedFields?.length
                ? `Missing: ${form.missingRecommendedFields.slice(0, 4).join(', ')}`
                : 'Complete — ready for Portfolio & Resume seeding!'}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#E7E0D0] overflow-hidden">
            <div
              className="h-full bg-[#777B52] transition-all"
              style={{ width: `${form.completenessScore}%` }}
            />
          </div>
        </div>

        {/* Mandatory Review Drawer After PDF/DOCX Upload */}
        {importReview && (
          <div className="rounded-3xl border-2 border-[#777B52] bg-[#FAF7EE] p-6 space-y-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-editorial text-xl text-[#191A16]">
                  Review Extracted Resume Data — {importReview.fileName}
                </h2>
                <p className="text-xs text-[#4D4F40]">
                  Method: {importReview.extractionMethod.replace('_', ' ')} · {importReview.pageCount} page(s). Edit before saving.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportReview(null)}
                className="text-xs font-semibold text-[#4D4F40] hover:text-[#191A16]"
              >
                Discard
              </button>
            </div>
            {importReview.warnings?.length > 0 && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                {importReview.warnings.join(' · ')}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="text-[11px] font-semibold">Full Name</span>
                <input
                  value={importReview.extractedData.personalInfo.fullName || ''}
                  onChange={(e) =>
                    setImportReview({
                      ...importReview,
                      extractedData: {
                        ...importReview.extractedData,
                        personalInfo: { ...importReview.extractedData.personalInfo, fullName: e.target.value },
                      },
                    })
                  }
                  className="w-full rounded-lg border border-[#E7E0D0] bg-white px-3 py-1.5 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold">Headline</span>
                <input
                  value={importReview.extractedData.headline || ''}
                  onChange={(e) =>
                    setImportReview({
                      ...importReview,
                      extractedData: { ...importReview.extractedData, headline: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-[#E7E0D0] bg-white px-3 py-1.5 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold">Email</span>
                <input
                  value={importReview.extractedData.personalInfo.email || ''}
                  onChange={(e) =>
                    setImportReview({
                      ...importReview,
                      extractedData: {
                        ...importReview.extractedData,
                        personalInfo: { ...importReview.extractedData.personalInfo, email: e.target.value },
                      },
                    })
                  }
                  className="w-full rounded-lg border border-[#E7E0D0] bg-white px-3 py-1.5 text-xs"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold">Extracted Summary</span>
              <textarea
                rows={2}
                value={importReview.extractedData.summary || ''}
                onChange={(e) =>
                  setImportReview({
                    ...importReview,
                    extractedData: { ...importReview.extractedData, summary: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-[#E7E0D0] bg-white px-3 py-1.5 text-xs"
              />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label className="inline-flex items-center gap-1.5">
                  <span className="font-semibold">Mode:</span>
                  <select
                    value={mergeStrategy}
                    onChange={(e) => setMergeStrategy(e.target.value as any)}
                    className="rounded-lg border border-[#E7E0D0] bg-white px-2.5 py-1 text-xs"
                  >
                    <option value="merge">Merge with existing profile</option>
                    <option value="replace">Replace structured sections</option>
                  </select>
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <span className="font-semibold">Also create Resume?</span>
                  <select
                    value={importTarget}
                    onChange={(e) => setImportTarget(e.target.value as any)}
                    className="rounded-lg border border-[#E7E0D0] bg-white px-2.5 py-1 text-xs"
                  >
                    <option value="profile">Save to Profile only</option>
                    <option value="both">Save to Profile + Create Resume</option>
                  </select>
                </label>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleConfirmImport}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#777B52] text-[#FFF8E8] text-xs font-semibold"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Confirm & Save Extracted Data
              </button>
            </div>
          </div>
        )}

        {/* Personal Identity & Summary */}
        <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-4">
          <h2 className="font-editorial text-xl text-[#191A16]">Personal Info & Headline</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="space-y-1">
              <span className="text-xs font-semibold">Full Name</span>
              <input
                value={form.personalInfo.fullName || ''}
                onChange={(e) =>
                  setForm({ ...form, personalInfo: { ...form.personalInfo, fullName: e.target.value } })
                }
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold">Email</span>
              <input
                value={form.personalInfo.email || ''}
                onChange={(e) =>
                  setForm({ ...form, personalInfo: { ...form.personalInfo, email: e.target.value } })
                }
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold">Phone</span>
              <input
                value={form.personalInfo.phone || ''}
                onChange={(e) =>
                  setForm({ ...form, personalInfo: { ...form.personalInfo, phone: e.target.value } })
                }
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-semibold">Location</span>
              <input
                value={form.personalInfo.location || ''}
                onChange={(e) =>
                  setForm({ ...form, personalInfo: { ...form.personalInfo, location: e.target.value } })
                }
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-sm"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-xs font-semibold">Professional Headline</span>
              <input
                value={form.headline || ''}
                onChange={(e) => setForm({ ...form, headline: e.target.value })}
                className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-sm"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold">Career Summary</span>
            <textarea
              rows={3}
              value={form.summary || ''}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className="w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3 py-2 text-sm"
            />
          </label>
        </div>

        {/* Work Experience & Education Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-4">
            <h2 className="font-editorial text-xl text-[#191A16]">
              Work Experience ({form.workExperience.length})
            </h2>
            <div className="space-y-2.5">
              {form.workExperience.map((exp) => (
                <div key={exp.id} className="rounded-2xl border border-[#E7E0D0] bg-[#FFF8E8]/50 p-3.5 flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-[#191A16]">{exp.role} · {exp.company}</div>
                    <div className="text-xs text-[#6B6D5E]">{exp.startDate} – {exp.current ? 'Present' : exp.endDate || 'Present'}</div>
                    {exp.bullets?.length > 0 && (
                      <ul className="list-disc pl-4 mt-1 text-xs text-[#2D2F27]">
                        {exp.bullets.map((b, i) => <li key={i}>{b}</li>)}
                      </ul>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteEntry('workExperience', exp.id)}
                    className="p-1.5 text-[#6B6D5E] hover:text-rose-700"
                    title="Delete entry"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <form onSubmit={handleAddExperience} className="space-y-2.5 pt-2 border-t border-[#E7E0D0]">
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Role title"
                  value={newExp.role}
                  onChange={(e) => setNewExp({ ...newExp, role: e.target.value })}
                  className="rounded-xl border border-[#E7E0D0] px-3 py-2 text-xs"
                />
                <input
                  required
                  placeholder="Company"
                  value={newExp.company}
                  onChange={(e) => setNewExp({ ...newExp, company: e.target.value })}
                  className="rounded-xl border border-[#E7E0D0] px-3 py-2 text-xs"
                />
                <input
                  required
                  placeholder="Start (e.g. 2023-01)"
                  value={newExp.startDate}
                  onChange={(e) => setNewExp({ ...newExp, startDate: e.target.value })}
                  className="rounded-xl border border-[#E7E0D0] px-3 py-2 text-xs"
                />
                <input
                  placeholder="End (or leave empty)"
                  value={newExp.endDate}
                  onChange={(e) => setNewExp({ ...newExp, endDate: e.target.value })}
                  className="rounded-xl border border-[#E7E0D0] px-3 py-2 text-xs"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Key bullets (one per line)"
                value={newExp.bulletsText}
                onChange={(e) => setNewExp({ ...newExp, bulletsText: e.target.value })}
                className="w-full rounded-xl border border-[#E7E0D0] px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#777B52] text-[#FFF8E8] text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Add Experience
              </button>
            </form>
          </div>

          <div className="space-y-6">
            {/* Education */}
            <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-4">
              <h2 className="font-editorial text-xl text-[#191A16]">
                Education ({form.education.length})
              </h2>
              <div className="space-y-2">
                {form.education.map((ed) => (
                  <div key={ed.id} className="rounded-2xl border border-[#E7E0D0] bg-[#FFF8E8]/50 p-3 flex items-start justify-between">
                    <div>
                      <div className="text-sm font-bold text-[#191A16]">{ed.degree}</div>
                      <div className="text-xs text-[#6B6D5E]">{ed.institution} {ed.endDate ? `(${ed.endDate})` : ''}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteEntry('education', ed.id)}
                      className="p-1.5 text-[#6B6D5E] hover:text-rose-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <form onSubmit={handleAddEducation} className="space-y-2 pt-2 border-t border-[#E7E0D0]">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    placeholder="Degree"
                    value={newEdu.degree}
                    onChange={(e) => setNewEdu({ ...newEdu, degree: e.target.value })}
                    className="rounded-xl border border-[#E7E0D0] px-3 py-2 text-xs"
                  />
                  <input
                    required
                    placeholder="Institution"
                    value={newEdu.institution}
                    onChange={(e) => setNewEdu({ ...newEdu, institution: e.target.value })}
                    className="rounded-xl border border-[#E7E0D0] px-3 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#777B52] text-[#FFF8E8] text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Education
                </button>
              </form>
            </div>

            {/* Skills */}
            <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-4">
              <h2 className="font-editorial text-xl text-[#191A16]">Skills ({form.skills.length})</h2>
              <div className="flex flex-wrap gap-2">
                {form.skills.map((sk) => (
                  <span
                    key={sk.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5EFE0] border border-[#E7E0D0] text-xs font-medium text-[#191A16]"
                  >
                    {sk.name}
                    <button
                      type="button"
                      onClick={() => void handleDeleteEntry('skills', sk.id)}
                      className="text-[#6B6D5E] hover:text-rose-700"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <form onSubmit={handleAddSkill} className="flex gap-2 pt-2 border-t border-[#E7E0D0]">
                <input
                  placeholder="Add skill (e.g. TypeScript)"
                  value={newSkill.name}
                  onChange={(e) => setNewSkill({ ...newSkill, name: e.target.value })}
                  className="flex-1 rounded-xl border border-[#E7E0D0] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-full bg-[#777B52] text-[#FFF8E8] text-xs font-semibold"
                >
                  Add
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Projects */}
        <div className="rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-6 space-y-4">
          <h2 className="font-editorial text-xl text-[#191A16]">Projects ({form.projects.length})</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {form.projects.map((pr) => (
              <div key={pr.id} className="rounded-2xl border border-[#E7E0D0] bg-[#FFF8E8]/50 p-4 flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-[#191A16]">{pr.name}</div>
                  {pr.description && <p className="text-xs text-[#4D4F40] mt-1">{pr.description}</p>}
                  {pr.technologies?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {pr.technologies.map((t, idx) => (
                        <span key={idx} className="text-[10px] px-2 py-0.5 rounded-full bg-white border border-[#E7E0D0]">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteEntry('projects', pr.id)}
                  className="p-1.5 text-[#6B6D5E] hover:text-rose-700"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddProject} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[#E7E0D0]">
            <input
              required
              placeholder="Project name"
              value={newProj.name}
              onChange={(e) => setNewProj({ ...newProj, name: e.target.value })}
              className="rounded-xl border border-[#E7E0D0] px-3 py-2 text-xs"
            />
            <input
              placeholder="Technologies (comma-separated)"
              value={newProj.techText}
              onChange={(e) => setNewProj({ ...newProj, techText: e.target.value })}
              className="rounded-xl border border-[#E7E0D0] px-3 py-2 text-xs"
            />
            <div className="flex gap-2">
              <input
                placeholder="Short description"
                value={newProj.description}
                onChange={(e) => setNewProj({ ...newProj, description: e.target.value })}
                className="flex-1 rounded-xl border border-[#E7E0D0] px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#777B52] text-[#FFF8E8] text-xs font-semibold"
              >
                Add
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppShell>
  );
};
