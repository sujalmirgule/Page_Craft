import React, { useEffect, useState } from 'react';
import type { ResumeContentData, ResumeIntegrationBlock, ResumeSectionConfig, ResumeStyleConfig } from '@pagecraft/types';
import type { BlockRendererProps } from '../registry/types';

function resolvePublicApiBase(): string {
  try {
    const env = (import.meta as any).env;
    if (env?.VITE_API_URL) return env.VITE_API_URL;
  } catch {
    // SSR / Node verification fallback
  }
  return 'http://localhost:4000/api/v1';
}

interface PublicSharePayload {
  shareSlug: string;
  title: string;
  allowedModes: Array<'download' | 'online' | 'embedded'>;
  snapshot: {
    title: string;
    targetRole?: string;
    templateId: string;
    style: ResumeStyleConfig;
    sectionOrder: ResumeSectionConfig[];
    content: ResumeContentData;
  };
}

const CompactReadOnlyResumeSheet: React.FC<{ snapshot: PublicSharePayload['snapshot'] }> = ({
  snapshot,
}) => {
  const c = snapshot.content || ({} as ResumeContentData);
  const p = c.personalInfo || { fullName: 'Candidate', headline: '', socialLinks: [] };
  const accent = snapshot.style?.accentColor || '#191A16';
  const contactParts = [p.email, p.phone, p.location, p.website].filter(Boolean);
  const visibleSections = (snapshot.sectionOrder || [])
    .filter((s) => s.visible !== false)
    .sort((a, b) => a.order - b.order);

  return (
    <div className="rounded-xl border border-[#E7E0D0] bg-white text-[#191A16] p-6 space-y-4 text-left shadow-sm">
      <div className="border-b border-[#E7E0D0] pb-3">
        <div className="h-1 w-10 rounded-full mb-2" style={{ backgroundColor: accent }} />
        <h3 className="text-xl font-bold text-[#191A16]">{p.fullName || snapshot.title}</h3>
        {p.headline && <p className="text-xs font-semibold mt-0.5" style={{ color: accent }}>{p.headline}</p>}
        {contactParts.length > 0 && (
          <p className="text-[11px] text-[#5A5C4D] mt-1">{contactParts.join('  •  ')}</p>
        )}
      </div>

      {visibleSections.map((sec) => {
        if (sec.type === 'summary' && c.summary) {
          return (
            <div key={sec.id} className="space-y-1">
              <h4 className="text-[11px] font-bold uppercase tracking-wider border-b border-[#E7E0D0] pb-0.5" style={{ color: accent }}>
                {sec.title}
              </h4>
              <p className="text-xs text-[#2D2F27] leading-relaxed">{c.summary}</p>
            </div>
          );
        }
        if (sec.type === 'experience' && c.experience?.length) {
          return (
            <div key={sec.id} className="space-y-2">
              <h4 className="text-[11px] font-bold uppercase tracking-wider border-b border-[#E7E0D0] pb-0.5" style={{ color: accent }}>
                {sec.title}
              </h4>
              {c.experience.map((e) => (
                <div key={e.id} className="text-xs space-y-0.5">
                  <div className="font-semibold text-[#191A16]">
                    {e.role} — <span className="font-normal text-[#4D4F40]">{e.company}</span>
                  </div>
                  <div className="text-[11px] text-[#6B6D5E]">
                    {e.startDate} – {e.current ? 'Present' : e.endDate || 'Present'}
                  </div>
                  {e.bullets?.length > 0 && (
                    <ul className="list-disc pl-4 space-y-0.5 text-[#2D2F27]">
                      {e.bullets.map((b, i) => <li key={i}>{b}</li>)}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          );
        }
        if (sec.type === 'skills' && c.skills?.length) {
          return (
            <div key={sec.id} className="space-y-1.5">
              <h4 className="text-[11px] font-bold uppercase tracking-wider border-b border-[#E7E0D0] pb-0.5" style={{ color: accent }}>
                {sec.title}
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {c.skills.map((s) => (
                  <span key={s.id} className="text-[11px] px-2 py-0.5 rounded bg-[#FAF7EE] border border-[#E7E0D0]">
                    {s.name}
                  </span>
                ))}
              </div>
            </div>
          );
        }
        if (sec.type === 'education' && c.education?.length) {
          return (
            <div key={sec.id} className="space-y-1">
              <h4 className="text-[11px] font-bold uppercase tracking-wider border-b border-[#E7E0D0] pb-0.5" style={{ color: accent }}>
                {sec.title}
              </h4>
              {c.education.map((ed) => (
                <div key={ed.id} className="text-xs">
                  <span className="font-semibold">{ed.degree}</span> — {ed.institution}
                </div>
              ))}
            </div>
          );
        }
        if (sec.type === 'projects' && c.projects?.length) {
          return (
            <div key={sec.id} className="space-y-1.5">
              <h4 className="text-[11px] font-bold uppercase tracking-wider border-b border-[#E7E0D0] pb-0.5" style={{ color: accent }}>
                {sec.title}
              </h4>
              {c.projects.map((pr) => (
                <div key={pr.id} className="text-xs">
                  <div className="font-semibold">{pr.name}</div>
                  {pr.description && <p className="text-[#4D4F40]">{pr.description}</p>}
                </div>
              ))}
            </div>
          );
        }
        return null;
      })}
    </div>
  );
};

export const ResumeIntegrationBlockView: React.FC<BlockRendererProps<ResumeIntegrationBlock>> = ({
  block,
  interactive,
  selectedElementPath,
  onSelectElement,
}) => {
  const c = block.content;
  const shareSlug = (c.shareSlug || '').trim();
  const [shareData, setShareData] = useState<PublicSharePayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);

  const apiBase = resolvePublicApiBase();
  const pdfUrl = shareSlug ? `${apiBase}/public/resumes/${encodeURIComponent(shareSlug)}/pdf` : '';
  const onlineUrl = shareSlug ? `/r/${encodeURIComponent(shareSlug)}` : '';

  useEffect(() => {
    if (!shareSlug) {
      setShareData(null);
      setUnavailable(false);
      return;
    }
    if (typeof fetch !== 'function' || typeof window === 'undefined') return;
    let active = true;
    setLoading(true);
    setUnavailable(false);

    fetch(`${apiBase}/public/resumes/${encodeURIComponent(shareSlug)}`)
      .then(async (resp) => {
        if (!active) return;
        if (!resp.ok) {
          setShareData(null);
          setUnavailable(true);
          return;
        }
        const json = await resp.json();
        setShareData(json?.data || null);
      })
      .catch(() => {
        if (active) setUnavailable(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [apiBase, shareSlug]);

  const titleRing =
    interactive && selectedElementPath === 'title' ? 'ring-2 ring-cyan-400 rounded px-1' : '';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            onClick={
              interactive && onSelectElement
                ? (e) => {
                    e.stopPropagation();
                    onSelectElement('title');
                  }
                : undefined
            }
            className={`text-2xl font-bold tracking-tight ${titleRing}`}
          >
            {c.title || 'Resume'}
          </h2>
          {c.description && <p className="text-sm opacity-80 mt-1">{c.description}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {shareSlug && !unavailable && (c.mode === 'download' || c.allowDownloadInEmbed !== false) && (
            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: c.accentColor || 'var(--pc-color-primary, #F4D76B)',
                color: '#191A16',
              }}
            >
              {c.buttonLabel || 'Download Resume PDF'}
            </a>
          )}
          {shareSlug && !unavailable && c.mode === 'online' && (
            <a
              href={onlineUrl}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-current text-xs font-semibold hover:opacity-80"
            >
              Open Online Resume Page →
            </a>
          )}
        </div>
      </div>

      {!shareSlug && (
        <div className="rounded-xl border border-dashed border-slate-600/50 p-6 text-xs opacity-75">
          No public resume share is linked yet. Select an authorized Resume Share in the Resume Integration Inspector.
        </div>
      )}

      {shareSlug && unavailable && (
        <div className="rounded-xl border border-amber-600/40 bg-amber-950/20 p-5 text-xs">
          This resume is currently private or sharing has been revoked by the owner.
        </div>
      )}

      {shareSlug && loading && (
        <div className="rounded-xl border border-slate-700/30 p-6 text-xs opacity-70">
          Loading verified public resume preview...
        </div>
      )}

      {shareSlug && !loading && !unavailable && shareData && c.mode === 'embedded' && (
        <div className="space-y-2">
          {c.allowFullScreen !== false && (
            <div className="flex justify-end gap-2 text-xs">
              <a href={onlineUrl} className="underline opacity-80">
                Open Full Online View
              </a>
              <button
                type="button"
                onClick={() => setFullScreen((v) => !v)}
                className="px-3 py-1 rounded-full border border-current text-[11px] font-semibold"
              >
                {fullScreen ? 'Exit Full View' : 'Expand Inline View'}
              </button>
            </div>
          )}
          <div className={fullScreen ? 'max-h-none' : 'max-h-[680px] overflow-y-auto rounded-xl'}>
            <CompactReadOnlyResumeSheet snapshot={shareData.snapshot} />
          </div>
        </div>
      )}
    </div>
  );
};
