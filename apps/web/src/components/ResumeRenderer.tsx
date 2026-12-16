import React from 'react';
import type {
  ResumeContentData,
  ResumeSectionConfig,
  ResumeStyleConfig,
} from '@pagecraft/types';
import { DEFAULT_RESUME_SECTION_ORDER, getResumeTemplateById } from '@pagecraft/schema';

export interface ResumeRendererProps {
  templateId: string;
  style?: Partial<ResumeStyleConfig>;
  sectionOrder?: ResumeSectionConfig[];
  content: ResumeContentData;
  compactThumbnail?: boolean;
  paginated?: boolean;
}

const FONT_MAP: Record<ResumeStyleConfig['fontFamily'], string> = {
  Inter: "'Inter', system-ui, -apple-system, sans-serif",
  Georgia: "Georgia, 'Times New Roman', serif",
  Merriweather: "'Playfair Display', Georgia, serif",
  'IBM Plex Sans': "'IBM Plex Sans', 'Inter', system-ui, sans-serif",
  'Roboto Slab': "Georgia, serif",
};

export const ResumeRenderer: React.FC<ResumeRendererProps> = ({
  templateId,
  style: styleOverride,
  sectionOrder,
  content: rawContent,
  compactThumbnail = false,
  paginated = false,
}) => {
  const tpl = getResumeTemplateById(templateId);
  const style: ResumeStyleConfig = { ...tpl.defaultStyle, ...(styleOverride || {}) };
  const accent = style.accentColor || '#191A16';
  const fontFamily = FONT_MAP[style.fontFamily] || FONT_MAP.Inter;
  const marginPx = typeof style.marginMm === 'number' ? Math.round(style.marginMm * 2.2) : 28;
  const sectionGapPx = typeof style.sectionGapPx === 'number' ? style.sectionGapPx : 14;
  const sections = [...(sectionOrder && sectionOrder.length ? sectionOrder : DEFAULT_RESUME_SECTION_ORDER)]
    .filter((s) => s.visible !== false)
    .sort((a, b) => a.order - b.order);

  const fontSizeClass =
    style.fontSize === 'compact'
      ? 'text-[11px]'
      : style.fontSize === 'comfortable'
        ? 'text-[13px]'
        : 'text-[12px]';
  const lineHeightClass =
    style.lineHeight === 'tight'
      ? 'leading-snug'
      : style.lineHeight === 'relaxed'
        ? 'leading-relaxed'
        : 'leading-normal';

  const content: ResumeContentData = rawContent || {
    personalInfo: { fullName: '', headline: '', socialLinks: [] },
    summary: '',
    experience: [],
    education: [],
    skills: [],
    projects: [],
    certifications: [],
    achievements: [],
    languages: [],
    publications: [],
    volunteerExperience: [],
    customSections: [],
  };
  const p = content.personalInfo || { fullName: '', headline: '', socialLinks: [] };
  const contactItems = [
    p.email,
    p.phone,
    p.location,
    p.website,
    ...(p.socialLinks || []).map((s) => (s.url ? `${s.platform}: ${s.url.replace(/^https?:\/\//, '')}` : '')),
  ].filter(Boolean);

  const isSidebarTemplate = tpl.id === 'modern-slate-sidebar' || tpl.id === 'creative-atelier-photo';
  const isTwoColumn = style.layoutMode === 'two-column' || tpl.layoutMode === 'two-column';
  const isCenteredExecutive = tpl.id === 'executive-boardroom';
  const isInkRibbon = tpl.id === 'creative-botanical-ink';

  const sidebarSectionTypes = new Set(['skills', 'education', 'certifications', 'languages']);
  const primarySections = isTwoColumn
    ? sections.filter((s) => !sidebarSectionTypes.has(s.type))
    : sections;
  const secondarySections = isTwoColumn
    ? sections.filter((s) => sidebarSectionTypes.has(s.type))
    : [];

  const renderSectionContent = (sec: ResumeSectionConfig) => {
    const { type, title, customContent } = sec;
    if (type === 'summary') {
      if (!content.summary?.trim()) return null;
      return (
        <section key="summary" className="space-y-1.5">
          <h3
            className="text-[11px] font-bold uppercase tracking-wider border-b pb-0.5"
            style={{ color: accent, borderColor: `${accent}33` }}
          >
            {title}
          </h3>
          <p className="text-[#2D2F27] whitespace-pre-line">{content.summary}</p>
        </section>
      );
    }

    if (type === 'experience') {
      if (!content.experience?.length) return null;
      return (
        <section key="experience" className="space-y-2.5">
          <h3
            className="text-[11px] font-bold uppercase tracking-wider border-b pb-0.5"
            style={{ color: accent, borderColor: `${accent}33` }}
          >
            {title}
          </h3>
          <div className="space-y-2.5">
            {content.experience.map((exp) => (
              <div key={exp.id} className={tpl.id === 'modern-split-timeline' ? 'pl-3 border-l-2' : ''} style={tpl.id === 'modern-split-timeline' ? { borderColor: `${accent}66` } : undefined}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="font-bold text-[#191A16]">
                    {exp.role} <span className="font-medium text-[#5A5C4D]">— {exp.company}</span>
                  </div>
                  <div className="text-[10.5px] text-[#5A5C4D] shrink-0">
                    {exp.startDate} – {exp.current ? 'Present' : exp.endDate || 'Present'}
                  </div>
                </div>
                {exp.location && <div className="text-[10.5px] text-[#6B6D5E]">{exp.location}</div>}
                {exp.bullets?.length > 0 && (
                  <ul className="mt-1 space-y-0.5 list-disc list-outside pl-4 text-[#2D2F27]">
                    {exp.bullets.filter(Boolean).map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (type === 'projects') {
      if (!content.projects?.length) return null;
      return (
        <section key="projects" className="space-y-2">
          <h3
            className="text-[11px] font-bold uppercase tracking-wider border-b pb-0.5"
            style={{ color: accent, borderColor: `${accent}33` }}
          >
            {title}
          </h3>
          <div className={tpl.id === 'creative-studio-grid' ? 'grid grid-cols-1 gap-2' : 'space-y-2'}>
            {content.projects.map((pr) => (
              <div
                key={pr.id}
                className={
                  tpl.id === 'creative-studio-grid'
                    ? 'rounded-lg border border-[#E7E0D0] bg-[#FAF7EE] p-2'
                    : ''
                }
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-bold text-[#191A16]">
                    {pr.name}
                    {pr.role ? <span className="font-normal text-[#5A5C4D]"> ({pr.role})</span> : null}
                  </span>
                </div>
                {pr.description && <p className="text-[#2D2F27] mt-0.5">{pr.description}</p>}
                {pr.technologies?.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {pr.technologies.map((tech, idx) => (
                      <span
                        key={idx}
                        className="text-[10px] px-1.5 py-0.5 rounded bg-[#F0ECE1] text-[#3A3C31] font-medium"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                )}
                {pr.highlights?.length > 0 && (
                  <ul className="mt-1 space-y-0.5 list-disc pl-4 text-[#2D2F27]">
                    {pr.highlights.filter(Boolean).map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (type === 'skills') {
      if (!content.skills?.length) return null;
      return (
        <section key="skills" className="space-y-1.5">
          <h3
            className="text-[11px] font-bold uppercase tracking-wider border-b pb-0.5"
            style={{ color: accent, borderColor: `${accent}33` }}
          >
            {title}
          </h3>
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {content.skills.map((sk) => (
              <span
                key={sk.id}
                className="text-[10.5px] px-2 py-0.5 rounded-md border"
                style={{
                  borderColor: `${accent}35`,
                  backgroundColor: `${accent}0D`,
                  color: '#191A16',
                }}
              >
                {sk.name}
              </span>
            ))}
          </div>
        </section>
      );
    }

    if (type === 'education') {
      if (!content.education?.length) return null;
      return (
        <section key="education" className="space-y-1.5">
          <h3
            className="text-[11px] font-bold uppercase tracking-wider border-b pb-0.5"
            style={{ color: accent, borderColor: `${accent}33` }}
          >
            {title}
          </h3>
          <div className="space-y-1.5">
            {content.education.map((ed) => (
              <div key={ed.id}>
                <div className="font-semibold text-[#191A16]">
                  {ed.degree}
                  {ed.fieldOfStudy ? `, ${ed.fieldOfStudy}` : ''}
                </div>
                <div className="text-[10.5px] text-[#5A5C4D]">
                  {ed.institution}
                  {ed.startDate || ed.endDate ? ` · ${[ed.startDate, ed.endDate].filter(Boolean).join('–')}` : ''}
                  {ed.gpa ? ` · ${ed.gpa}` : ''}
                </div>
                {ed.description && <p className="text-[#2D2F27] text-[10.5px]">{ed.description}</p>}
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (type === 'certifications') {
      if (!content.certifications?.length) return null;
      return (
        <section key="certifications" className="space-y-1">
          <h3
            className="text-[11px] font-bold uppercase tracking-wider border-b pb-0.5"
            style={{ color: accent, borderColor: `${accent}33` }}
          >
            {title}
          </h3>
          <ul className="space-y-1 text-[#2D2F27]">
            {content.certifications.map((c) => (
              <li key={c.id}>
                <span className="font-semibold">{c.name}</span> — {c.issuer}
                {c.issueDate ? ` (${c.issueDate})` : ''}
              </li>
            ))}
          </ul>
        </section>
      );
    }

    if (type === 'achievements') {
      if (!content.achievements?.length) return null;
      return (
        <section key="achievements" className="space-y-1">
          <h3
            className="text-[11px] font-bold uppercase tracking-wider border-b pb-0.5"
            style={{ color: accent, borderColor: `${accent}33` }}
          >
            {title}
          </h3>
          <ul className="space-y-1 text-[#2D2F27]">
            {content.achievements.map((a) => (
              <li key={a.id}>
                <span className="font-semibold">{a.title}</span>
                {a.issuer ? ` — ${a.issuer}` : ''}
                {a.date ? ` (${a.date})` : ''}
              </li>
            ))}
          </ul>
        </section>
      );
    }

    if (type === 'languages') {
      if (!content.languages?.length) return null;
      return (
        <section key={sec.id} className="space-y-1">
          <h3
            className="text-[11px] font-bold uppercase tracking-wider border-b pb-0.5"
            style={{ color: accent, borderColor: `${accent}33` }}
          >
            {title}
          </h3>
          <div className="flex flex-wrap gap-2 text-[#2D2F27]">
            {content.languages.map((l) => (
              <span key={l.id}>
                {l.name} <span className="text-[#6B6D5E]">({l.proficiency})</span>
              </span>
            ))}
          </div>
        </section>
      );
    }

    if (type === 'publications') {
      if (!content.publications?.length) return null;
      return (
        <section key={sec.id} className="space-y-1.5">
          <h3
            className="text-[11px] font-bold uppercase tracking-wider border-b pb-0.5"
            style={{ color: accent, borderColor: `${accent}33` }}
          >
            {title}
          </h3>
          <div className="space-y-1.5">
            {content.publications.map((pub) => (
              <div key={pub.id}>
                <div className="font-semibold text-[#191A16]">{pub.title}</div>
                {(pub.venue || pub.date) && (
                  <div className="text-[10.5px] text-[#5A5C4D]">
                    {[pub.venue, pub.date].filter(Boolean).join(' · ')}
                  </div>
                )}
                {pub.summary && <p className="text-[#2D2F27]">{pub.summary}</p>}
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (type === 'volunteer') {
      if (!content.volunteerExperience?.length) return null;
      return (
        <section key={sec.id} className="space-y-1.5">
          <h3
            className="text-[11px] font-bold uppercase tracking-wider border-b pb-0.5"
            style={{ color: accent, borderColor: `${accent}33` }}
          >
            {title}
          </h3>
          <div className="space-y-1.5">
            {content.volunteerExperience.map((v) => (
              <div key={v.id}>
                <div className="font-semibold text-[#191A16]">
                  {v.role} — <span className="font-normal text-[#5A5C4D]">{v.organization}</span>
                </div>
                {(v.startDate || v.endDate) && (
                  <div className="text-[10.5px] text-[#6B6D5E]">
                    {[v.startDate, v.endDate || 'Present'].filter(Boolean).join(' – ')}
                  </div>
                )}
                {v.description && <p className="text-[#2D2F27]">{v.description}</p>}
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (type === 'custom') {
      if (!customContent?.trim()) return null;
      return (
        <section key={sec.id} className="space-y-1">
          <h3
            className="text-[11px] font-bold uppercase tracking-wider border-b pb-0.5"
            style={{ color: accent, borderColor: `${accent}33` }}
          >
            {title}
          </h3>
          <p className="text-[#2D2F27] whitespace-pre-line">{customContent}</p>
        </section>
      );
    }

    return null;
  };

  const estimateSectionHeight = (sec: ResumeSectionConfig): number => {
    if (sec.type === 'summary') return content.summary?.trim() ? 64 + Math.ceil(content.summary.length / 80) * 18 : 0;
    if (sec.type === 'experience') return (content.experience?.length || 0) * 90 + (content.experience?.length ? 30 : 0);
    if (sec.type === 'projects') return (content.projects?.length || 0) * 75 + (content.projects?.length ? 30 : 0);
    if (sec.type === 'skills') return content.skills?.length ? 64 : 0;
    if (sec.type === 'education') return (content.education?.length || 0) * 48 + (content.education?.length ? 30 : 0);
    if (sec.type === 'certifications') return (content.certifications?.length || 0) * 24 + (content.certifications?.length ? 30 : 0);
    if (sec.type === 'achievements') return (content.achievements?.length || 0) * 24 + (content.achievements?.length ? 30 : 0);
    if (sec.type === 'languages') return content.languages?.length ? 48 : 0;
    if (sec.type === 'publications') return (content.publications?.length || 0) * 52 + (content.publications?.length ? 30 : 0);
    if (sec.type === 'volunteer') return (content.volunteerExperience?.length || 0) * 52 + (content.volunteerExperience?.length ? 30 : 0);
    if (sec.type === 'custom') return sec.customContent?.trim() ? 70 : 0;
    return 0;
  };

  // Document pagination flow (prevents splitting headings from content & surfaces realistic page breaks)
  const renderPaginatedSheets = () => {
    const pageUsableHeight = style.pageSize === 'Letter' ? 880 : 940;
    const headerBudget = 120;
    const pages: ResumeSectionConfig[][] = [[]];
    let currentY = headerBudget;

    for (const sec of sections) {
      const h = estimateSectionHeight(sec);
      if (h === 0) continue;
      if (currentY + h > pageUsableHeight && pages[pages.length - 1].length > 0) {
        pages.push([sec]);
        currentY = h + 40;
      } else {
        pages[pages.length - 1].push(sec);
        currentY += h + sectionGapPx;
      }
    }

    return (
      <div className="space-y-6">
        {pages.map((pageSections, pageIndex) => (
          <div
            key={`page-${pageIndex + 1}`}
            data-resume-page={pageIndex + 1}
            className={`bg-white text-[#191A16] shadow-md border border-[#E7E0D0] rounded-xl overflow-hidden flex flex-col justify-between ${fontSizeClass} ${lineHeightClass}`}
            style={{
              fontFamily,
              minHeight: style.pageSize === 'Letter' ? '760px' : '820px',
              textAlign: style.textAlignment === 'justify' ? 'justify' : 'left',
            }}
          >
            <div>
              {pageIndex === 0 && renderHeaderBand()}
              <div style={{ padding: compactThumbnail ? '18px' : `${marginPx}px` }}>
                {isTwoColumn && pageIndex === 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                    <div
                      className={`md:col-span-4 ${
                        isSidebarTemplate ? 'bg-[#F8F6F0] p-3.5 rounded-lg border border-[#E7E0D0]' : ''
                      }`}
                      style={{ display: 'flex', flexDirection: 'column', gap: `${sectionGapPx}px` }}
                    >
                      {pageSections.filter((s) => sidebarSectionTypes.has(s.type)).map((s) => renderSectionContent(s))}
                    </div>
                    <div
                      className="md:col-span-8"
                      style={{ display: 'flex', flexDirection: 'column', gap: `${sectionGapPx}px` }}
                    >
                      {pageSections.filter((s) => !sidebarSectionTypes.has(s.type)).map((s) => renderSectionContent(s))}
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: `${sectionGapPx}px` }}>
                    {pageSections.map((s) => renderSectionContent(s))}
                  </div>
                )}
              </div>
            </div>
            {style.showPageNumbers !== false && (
              <div className="px-6 py-2.5 border-t border-[#E7E0D0]/60 text-[10px] text-[#6B6D5E] flex items-center justify-between">
                <span>{p.fullName || 'Resume'}</span>
                <span>Page {pageIndex + 1} of {pages.length}</span>
              </div>
            )}
          </div>
        ))}
      </div>
    );
  };

  const renderHeaderBand = () =>
    isInkRibbon ? (
      <div className="px-7 py-5 bg-[#191A16] text-[#FFF8E8]">
        <h1 className="text-xl font-bold tracking-tight">{p.fullName || 'Your Name'}</h1>
        {p.headline && <p className="text-xs text-[#F4D76B] font-medium mt-0.5">{p.headline}</p>}
        {contactItems.length > 0 && (
          <p className="text-[10.5px] text-[#E7E0D0] mt-2 flex flex-wrap gap-x-2 gap-y-0.5">
            {contactItems.join('  •  ')}
          </p>
        )}
      </div>
    ) : (
      <div
        className={`px-7 pt-6 pb-4 border-b ${isCenteredExecutive ? 'text-center' : 'flex items-start justify-between gap-4'}`}
        style={{ borderColor: `${accent}30` }}
      >
        <div className="space-y-1 min-w-0 flex-1">
          <div
            className="h-1 w-12 rounded-full mb-2"
            style={{
              backgroundColor: accent,
              marginLeft: isCenteredExecutive ? 'auto' : undefined,
              marginRight: isCenteredExecutive ? 'auto' : undefined,
            }}
          />
          <h1 className="text-xl font-bold tracking-tight text-[#191A16]">
            {p.fullName || 'Your Name'}
          </h1>
          {p.headline && (
            <p className="text-xs font-semibold" style={{ color: accent }}>
              {p.headline}
            </p>
          )}
          {contactItems.length > 0 && (
            <p className="text-[10.5px] text-[#5A5C4D] pt-1 break-words">
              {contactItems.join('  •  ')}
            </p>
          )}
        </div>
        {style.showPhoto && p.avatarUrl && (
          <img
            src={p.avatarUrl}
            alt={p.fullName}
            className="w-14 h-14 rounded-xl object-cover border border-[#E7E0D0] shrink-0"
          />
        )}
      </div>
    );

  if (paginated && !compactThumbnail) {
    return renderPaginatedSheets();
  }

  return (
    <div
      className={`bg-white text-[#191A16] shadow-sm border border-[#E7E0D0] rounded-xl overflow-hidden ${fontSizeClass} ${lineHeightClass}`}
      style={{
        fontFamily,
        textAlign: style.textAlignment === 'justify' ? 'justify' : 'left',
      }}
    >
      {renderHeaderBand()}
      <div style={{ padding: compactThumbnail ? '18px' : `${marginPx}px` }}>
        {isTwoColumn ? (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <div
              className={`md:col-span-4 ${
                isSidebarTemplate ? 'bg-[#F8F6F0] p-3.5 rounded-lg border border-[#E7E0D0]' : ''
              }`}
              style={{ display: 'flex', flexDirection: 'column', gap: `${sectionGapPx}px` }}
            >
              {secondarySections.map((sec) => renderSectionContent(sec))}
            </div>
            <div
              className="md:col-span-8"
              style={{ display: 'flex', flexDirection: 'column', gap: `${sectionGapPx}px` }}
            >
              {primarySections.map((sec) => renderSectionContent(sec))}
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: `${sectionGapPx}px` }}>
            {sections.map((sec) => renderSectionContent(sec))}
          </div>
        )}
      </div>
    </div>
  );
};
