import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ResumeDocument, ResumeIntegrationBlock, ResumeShareDocument } from '@pagecraft/types';
import { CheckCircle2, FileText, Lock, ShieldAlert, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useToast } from './ToastProvider';

export const ResumeIntegrationInspector: React.FC<{
  block: ResumeIntegrationBlock;
  onUpdateContent: (patch: Record<string, any>) => void;
}> = ({ block, onUpdateContent }) => {
  const { notify } = useToast();
  const c = block.content;

  const sharesQuery = useQuery({
    queryKey: ['my-resume-shares'],
    queryFn: () => apiRequest<ResumeShareDocument[]>('/resume-shares'),
  });

  const resumesQuery = useQuery({
    queryKey: ['my-resumes-for-integration'],
    queryFn: () => apiRequest<ResumeDocument[]>('/resumes'),
  });

  const [selectedResumeId, setSelectedResumeId] = useState(c.resumeId || '');
  const [hideEmail, setHideEmail] = useState(true);
  const [hidePhone, setHidePhone] = useState(true);
  const [hideLocation, setHideLocation] = useState(false);
  const [hideWebsite, setHideWebsite] = useState(false);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [creatingShare, setCreatingShare] = useState(false);

  const activeShares = (sharesQuery.data || []).filter((s) => s.isActive);

  const handleAuthorizeShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResumeId || !consentConfirmed) return;
    setCreatingShare(true);
    try {
      const share = await apiRequest<ResumeShareDocument>('/resume-shares', {
        method: 'POST',
        body: {
          resumeId: selectedResumeId,
          allowedModes: ['download', 'online', 'embedded'],
          consentConfirmed: true,
          redactionSettings: { hideEmail, hidePhone, hideLocation, hideWebsite },
        },
      });
      onUpdateContent({ resumeId: share.resumeId, shareSlug: share.publicSlug });
      await sharesQuery.refetch();
      notify('success', 'Resume connected cleanly', `Public redacted share /r/${share.publicSlug} authorized.`);
    } catch (err: any) {
      notify('error', 'Could not authorize share', err?.message);
    } finally {
      setCreatingShare(false);
    }
  };

  const handleRevokeShare = async (shareId: string) => {
    try {
      await apiRequest(`/resume-shares/${shareId}`, { method: 'DELETE' });
      onUpdateContent({ shareSlug: '' });
      await sharesQuery.refetch();
      notify('success', 'Public resume access revoked', 'Portfolio now displays safe private fallback.');
    } catch (err: any) {
      notify('error', 'Revoke failed', err?.message);
    }
  };

  return (
    <div className="space-y-4 text-xs text-[#191A16]">
      <div className="rounded-xl border border-[#E7E0D0] bg-[#FAF7EE] p-3 space-y-1.5">
        <div className="flex items-center gap-1.5 font-semibold">
          <Lock className="w-3.5 h-3.5 text-[#777B52]" /> Privacy-Protected Resume Integration
        </div>
        <p className="text-[11px] text-[#4D4F40]">
          Resumes remain private by default. Authorizing here builds a separate, contact-redacted public snapshot that revokes immediately if deleted or disabled.
        </p>
      </div>

      <label className="block space-y-1">
        <span className="font-semibold text-[11px]">Section Heading</span>
        <input
          value={c.title || ''}
          onChange={(e) => onUpdateContent({ title: e.target.value })}
          className="w-full rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/60 px-2.5 py-1.5"
        />
      </label>

      <label className="block space-y-1">
        <span className="font-semibold text-[11px]">Display Mode</span>
        <select
          value={c.mode}
          onChange={(e) => onUpdateContent({ mode: e.target.value })}
          className="w-full rounded-lg border border-[#E7E0D0] bg-white px-2.5 py-1.5"
        >
          <option value="download">Mode 1 — Downloadable PDF Button</option>
          <option value="online">Mode 2 — Online Public Resume Link</option>
          <option value="embedded">Mode 3 — Embedded Live Resume Preview</option>
        </select>
      </label>

      <label className="block space-y-1">
        <span className="font-semibold text-[11px]">Button Label</span>
        <input
          value={c.buttonLabel || 'Download Verified Resume PDF'}
          onChange={(e) => onUpdateContent({ buttonLabel: e.target.value })}
          className="w-full rounded-lg border border-[#E7E0D0] bg-[#FFF8E8]/60 px-2.5 py-1.5"
        />
      </label>

      {/* Active Shares Selector */}
      <div className="space-y-1.5 pt-2 border-t border-[#E7E0D0]">
        <span className="font-semibold text-[11px]">Select Authorized Resume Share</span>
        <select
          value={c.shareSlug || ''}
          onChange={(e) => {
            const slug = e.target.value;
            const found = activeShares.find((s) => s.publicSlug === slug);
            onUpdateContent({ shareSlug: slug, resumeId: found?.resumeId || '' });
          }}
          className="w-full rounded-lg border border-[#E7E0D0] bg-white px-2.5 py-1.5"
        >
          <option value="">-- Select or authorize below --</option>
          {activeShares.map((s) => (
            <option key={s.id} value={s.publicSlug}>
              {s.title} (/r/{s.publicSlug})
            </option>
          ))}
        </select>
        {c.shareSlug && activeShares.find((s) => s.publicSlug === c.shareSlug) && (
          <button
            type="button"
            onClick={() => {
              const found = activeShares.find((s) => s.publicSlug === c.shareSlug);
              if (found) void handleRevokeShare(found.id);
            }}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 hover:underline"
          >
            <Trash2 className="w-3 h-3" /> Revoke Public Sharing for this Link
          </button>
        )}
      </div>

      {/* Inline Authorization Form */}
      <form onSubmit={handleAuthorizeShare} className="space-y-2.5 pt-2 border-t border-[#E7E0D0]">
        <div className="font-semibold text-[11px] flex items-center gap-1">
          <FileText className="w-3.5 h-3.5 text-[#777B52]" /> Authorize a Resume for this Portfolio
        </div>
        <select
          required
          value={selectedResumeId}
          onChange={(e) => setSelectedResumeId(e.target.value)}
          className="w-full rounded-lg border border-[#E7E0D0] bg-white px-2.5 py-1.5"
        >
          <option value="">Choose private resume...</option>
          {(resumesQuery.data || []).map((r) => (
            <option key={r.id} value={r.id}>
              {r.title}
            </option>
          ))}
        </select>
        <div className="space-y-1 text-[11px]">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={hideEmail} onChange={(e) => setHideEmail(e.target.checked)} /> Redact Email
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={hidePhone} onChange={(e) => setHidePhone(e.target.checked)} /> Redact Phone
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={hideLocation} onChange={(e) => setHideLocation(e.target.checked)} /> Redact Location
          </label>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={hideWebsite} onChange={(e) => setHideWebsite(e.target.checked)} /> Redact Website
          </label>
        </div>
        <label className="flex items-start gap-1.5 text-[11px]">
          <input
            type="checkbox"
            required
            checked={consentConfirmed}
            onChange={(e) => setConsentConfirmed(e.target.checked)}
            className="mt-0.5"
          />
          <span>I consent to sharing this contact-redacted resume snapshot publicly when integrated.</span>
        </label>
        <button
          type="submit"
          disabled={creatingShare || !selectedResumeId || !consentConfirmed}
          className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-full bg-[#777B52] text-[#FFF8E8] font-semibold disabled:opacity-50"
        >
          <CheckCircle2 className="w-3.5 h-3.5" /> {creatingShare ? 'Authorizing...' : 'Authorize & Connect Resume'}
        </button>
      </form>
    </div>
  );
};
