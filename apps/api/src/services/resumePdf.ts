import PDFDocument from 'pdfkit';
import type { ResumeDocument, ResumeSectionConfig } from '@pagecraft/types';
import { getResumeTemplateById } from '@pagecraft/schema';
import { verifyGeneratedPdfBuffer, type PdfInspectionResult } from './pdfValidator.js';

function mapPdfFont(fontFamily: ResumeDocument['style']['fontFamily']): {
  regular: string;
  bold: string;
  italic: string;
} {
  if (fontFamily === 'Georgia' || fontFamily === 'Merriweather' || fontFamily === 'Roboto Slab') {
    return { regular: 'Times-Roman', bold: 'Times-Bold', italic: 'Times-Italic' };
  }
  return { regular: 'Helvetica', bold: 'Helvetica-Bold', italic: 'Helvetica-Oblique' };
}

function getFontScale(size: ResumeDocument['style']['fontSize']): number {
  if (size === 'compact') return 0.92;
  if (size === 'comfortable') return 1.07;
  return 1;
}

function getLineGap(lh: ResumeDocument['style']['lineHeight']): number {
  if (lh === 'tight') return 1.5;
  if (lh === 'relaxed') return 4.2;
  return 2.6;
}

export async function generateResumePdfBuffer(
  resume: ResumeDocument,
  options: { atsMode?: boolean } = {}
): Promise<{ buffer: Buffer; inspection: PdfInspectionResult }> {
  const template = getResumeTemplateById(resume.templateId);
  const atsMode = Boolean(options.atsMode);
  const style = resume.style || template.defaultStyle;
  const pageSize = style.pageSize === 'Letter' ? 'LETTER' : 'A4';
  const fonts = atsMode
    ? { regular: 'Helvetica', bold: 'Helvetica-Bold', italic: 'Helvetica-Oblique' }
    : mapPdfFont(style.fontFamily);
  const scale = getFontScale(style.fontSize);
  const lineGap = getLineGap(style.lineHeight);
  const accentColor = atsMode ? '#111827' : style.accentColor || '#191A16';

  const buffer = await new Promise<Buffer>((resolve, reject) => {
    const marginMm = typeof style.marginMm === 'number' ? Math.max(8, Math.min(32, style.marginMm)) : 16;
    const margin = Math.round(marginMm * 2.8346);
    const sectionGapRatio =
      typeof style.sectionGapPx === 'number' ? Math.max(0.35, Math.min(1.4, style.sectionGapPx / 20)) : 0.55;
    const doc = new PDFDocument({
      size: pageSize,
      margin,
      bufferPages: true,
      info: {
        Title: resume.title || `${resume.content.personalInfo.fullName} Resume`,
        Author: resume.content.personalInfo.fullName || 'Pagecraft User',
        Creator: atsMode ? 'PAGECRAFT ATS Resume Engine' : 'PAGECRAFT Resume Studio',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const contentWidth = doc.page.width - margin * 2;
    const bottomLimit = doc.page.height - margin - 24;

    const ensureSpace = (needed = 52) => {
      if (doc.y + needed > bottomLimit) {
        doc.addPage();
        doc.y = margin;
      }
    };

    const writeSectionHeading = (title: string) => {
      // Prevent orphan section headings by ensuring at least 64pt for heading + first block item
      ensureSpace(64);
      doc.moveDown(sectionGapRatio);
      doc
        .font(fonts.bold)
        .fontSize(Math.round(10.5 * scale))
        .fillColor(accentColor)
        .text(title.toUpperCase(), margin, doc.y, { width: contentWidth, lineGap });
      const ruleY = doc.y + 2;
      doc
        .moveTo(margin, ruleY)
        .lineTo(margin + contentWidth, ruleY)
        .lineWidth(0.8)
        .strokeColor(atsMode ? '#CBD5E1' : accentColor)
        .stroke();
      doc.y = ruleY + 6;
    };

    // Header
    const p = resume.content.personalInfo;
    if (!atsMode && template.id === 'creative-botanical-ink') {
      doc.rect(margin, margin - 6, contentWidth, 4).fill(accentColor);
      doc.y = margin + 8;
    }

    doc
      .font(fonts.bold)
      .fontSize(Math.round(20 * scale))
      .fillColor('#111827')
      .text(p.fullName || resume.title || 'Candidate Resume', margin, doc.y, {
        width: contentWidth,
      });

    if (p.headline) {
      doc.moveDown(0.15);
      doc
        .font(fonts.regular)
        .fontSize(Math.round(11 * scale))
        .fillColor(accentColor)
        .text(p.headline, margin, doc.y, { width: contentWidth, lineGap });
    }

    const contactLine = [
      p.email,
      p.phone,
      p.location,
      p.website,
      ...(p.socialLinks || []).slice(0, 3).map((s) => `${s.platform}: ${s.url}`),
    ]
      .filter(Boolean)
      .join('  |  ');

    if (contactLine) {
      doc.moveDown(0.2);
      doc
        .font(fonts.regular)
        .fontSize(Math.round(9 * scale))
        .fillColor('#475569')
        .text(contactLine, margin, doc.y, { width: contentWidth, lineGap });
    }

    // Two-column or Single-column render order (ATS mode always uses clean linear single-column order)
    const sections: ResumeSectionConfig[] = [...(resume.sectionOrder || [])]
      .filter((s) => s.visible !== false)
      .sort((a, b) => a.order - b.order);

    for (const section of sections) {
      if (section.type === 'summary' && resume.content.summary?.trim()) {
        writeSectionHeading(section.title || 'Summary');
        doc
          .font(fonts.regular)
          .fontSize(Math.round(10 * scale))
          .fillColor('#1E293B')
          .text(resume.content.summary.trim(), margin, doc.y, {
            width: contentWidth,
            lineGap,
          });
      } else if (section.type === 'experience' && resume.content.experience?.length) {
        writeSectionHeading(section.title || 'Experience');
        for (const exp of resume.content.experience) {
          ensureSpace(58);
          doc
            .font(fonts.bold)
            .fontSize(Math.round(10.5 * scale))
            .fillColor('#0F172A')
            .text(`${exp.role} — ${exp.company}`, margin, doc.y, {
              width: contentWidth,
              lineGap,
            });
          const dateLine = `${exp.startDate || ''} – ${exp.current ? 'Present' : exp.endDate || ''}${exp.location ? ` | ${exp.location}` : ''}`;
          if (dateLine.trim()) {
            doc
              .font(fonts.italic)
              .fontSize(Math.round(8.8 * scale))
              .fillColor('#475569')
              .text(dateLine, margin, doc.y, { width: contentWidth, lineGap });
          }
          for (const bullet of exp.bullets || []) {
            if (!bullet.trim()) continue;
            ensureSpace(22);
            doc
              .font(fonts.regular)
              .fontSize(Math.round(9.5 * scale))
              .fillColor('#1E293B')
              .text(`•  ${bullet.trim()}`, margin + 10, doc.y, {
                width: contentWidth - 10,
                lineGap,
              });
          }
          doc.moveDown(0.35);
        }
      } else if (section.type === 'projects' && resume.content.projects?.length) {
        writeSectionHeading(section.title || 'Projects');
        for (const proj of resume.content.projects) {
          ensureSpace(50);
          doc
            .font(fonts.bold)
            .fontSize(Math.round(10.2 * scale))
            .fillColor('#0F172A')
            .text(proj.name + (proj.role ? ` (${proj.role})` : ''), margin, doc.y, {
              width: contentWidth,
              lineGap,
            });
          if (proj.description) {
            doc
              .font(fonts.regular)
              .fontSize(Math.round(9.5 * scale))
              .fillColor('#1E293B')
              .text(proj.description, margin, doc.y, { width: contentWidth, lineGap });
          }
          if (proj.technologies?.length) {
            doc
              .font(fonts.italic)
              .fontSize(Math.round(8.8 * scale))
              .fillColor('#475569')
              .text(`Technologies: ${proj.technologies.join(', ')}`, margin, doc.y, {
                width: contentWidth,
                lineGap,
              });
          }
          for (const h of proj.highlights || []) {
            if (!h.trim()) continue;
            ensureSpace(20);
            doc
              .font(fonts.regular)
              .fontSize(Math.round(9.2 * scale))
              .fillColor('#1E293B')
              .text(`•  ${h.trim()}`, margin + 10, doc.y, {
                width: contentWidth - 10,
                lineGap,
              });
          }
          doc.moveDown(0.3);
        }
      } else if (section.type === 'skills' && resume.content.skills?.length) {
        writeSectionHeading(section.title || 'Skills');
        const byCat = new Map<string, string[]>();
        for (const sk of resume.content.skills) {
          const cat = sk.category?.trim() || 'Core';
          if (!byCat.has(cat)) byCat.set(cat, []);
          byCat.get(cat)!.push(sk.name);
        }
        for (const [cat, names] of byCat.entries()) {
          ensureSpace(22);
          doc
            .font(fonts.bold)
            .fontSize(Math.round(9.5 * scale))
            .fillColor('#0F172A')
            .text(`${cat}: `, margin, doc.y, { continued: true, width: contentWidth });
          doc
            .font(fonts.regular)
            .fillColor('#1E293B')
            .text(names.join(', '), { width: contentWidth, lineGap });
        }
      } else if (section.type === 'education' && resume.content.education?.length) {
        writeSectionHeading(section.title || 'Education');
        for (const ed of resume.content.education) {
          ensureSpace(36);
          doc
            .font(fonts.bold)
            .fontSize(Math.round(10 * scale))
            .fillColor('#0F172A')
            .text(`${ed.degree}${ed.fieldOfStudy ? `, ${ed.fieldOfStudy}` : ''}`, margin, doc.y, {
              width: contentWidth,
              lineGap,
            });
          const sub = [ed.institution, [ed.startDate, ed.endDate].filter(Boolean).join('–'), ed.gpa ? `GPA: ${ed.gpa}` : '']
            .filter(Boolean)
            .join('  •  ');
          if (sub) {
            doc
              .font(fonts.regular)
              .fontSize(Math.round(9 * scale))
              .fillColor('#475569')
              .text(sub, margin, doc.y, { width: contentWidth, lineGap });
          }
          if (ed.description) {
            doc
              .font(fonts.regular)
              .fontSize(Math.round(9.2 * scale))
              .fillColor('#1E293B')
              .text(ed.description, margin, doc.y, { width: contentWidth, lineGap });
          }
          doc.moveDown(0.25);
        }
      } else if (section.type === 'certifications' && resume.content.certifications?.length) {
        writeSectionHeading(section.title || 'Certifications');
        for (const c of resume.content.certifications) {
          ensureSpace(20);
          doc
            .font(fonts.regular)
            .fontSize(Math.round(9.5 * scale))
            .fillColor('#1E293B')
            .text(`•  ${c.name} — ${c.issuer}${c.issueDate ? ` (${c.issueDate})` : ''}`, margin, doc.y, {
              width: contentWidth,
              lineGap,
            });
        }
      } else if (section.type === 'achievements' && resume.content.achievements?.length) {
        writeSectionHeading(section.title || 'Achievements');
        for (const a of resume.content.achievements) {
          ensureSpace(22);
          doc
            .font(fonts.regular)
            .fontSize(Math.round(9.5 * scale))
            .fillColor('#1E293B')
            .text(`•  ${a.title}${a.issuer ? ` — ${a.issuer}` : ''}${a.date ? ` (${a.date})` : ''}`, margin, doc.y, {
              width: contentWidth,
              lineGap,
            });
        }
      } else if (section.type === 'languages' && resume.content.languages?.length) {
        writeSectionHeading(section.title || 'Languages');
        doc
          .font(fonts.regular)
          .fontSize(Math.round(9.5 * scale))
          .fillColor('#1E293B')
          .text(
            resume.content.languages.map((l) => `${l.name} (${l.proficiency})`).join('  •  '),
            margin,
            doc.y,
            { width: contentWidth, lineGap }
          );
      } else if (section.type === 'publications' && resume.content.publications?.length) {
        writeSectionHeading(section.title || 'Publications');
        for (const pub of resume.content.publications) {
          ensureSpace(26);
          doc
            .font(fonts.bold)
            .fontSize(Math.round(9.8 * scale))
            .fillColor('#0F172A')
            .text(pub.title, margin, doc.y, { width: contentWidth, lineGap });
          const sub = [pub.venue, pub.date, pub.url].filter(Boolean).join(' · ');
          if (sub) {
            doc.font(fonts.regular).fontSize(Math.round(8.8 * scale)).fillColor('#475569').text(sub, margin, doc.y, { width: contentWidth, lineGap });
          }
          if (pub.summary) {
            doc.font(fonts.regular).fontSize(Math.round(9.2 * scale)).fillColor('#1E293B').text(pub.summary, margin, doc.y, { width: contentWidth, lineGap });
          }
        }
      } else if (section.type === 'volunteer' && resume.content.volunteerExperience?.length) {
        writeSectionHeading(section.title || 'Volunteer Experience');
        for (const vol of resume.content.volunteerExperience) {
          ensureSpace(26);
          doc
            .font(fonts.bold)
            .fontSize(Math.round(9.8 * scale))
            .fillColor('#0F172A')
            .text(`${vol.role} — ${vol.organization}`, margin, doc.y, { width: contentWidth, lineGap });
          if (vol.description) {
            doc.font(fonts.regular).fontSize(Math.round(9.2 * scale)).fillColor('#1E293B').text(vol.description, margin, doc.y, { width: contentWidth, lineGap });
          }
        }
      } else if (section.type === 'custom' && section.customContent?.trim()) {
        writeSectionHeading(section.title || 'Additional Information');
        doc
          .font(fonts.regular)
          .fontSize(Math.round(9.5 * scale))
          .fillColor('#1E293B')
          .text(section.customContent.trim(), margin, doc.y, { width: contentWidth, lineGap });
      }
    }

    if (style.showPageNumbers !== false) {
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        doc
          .font(fonts.regular)
          .fontSize(8)
          .fillColor('#64748B')
          .text(`Page ${i + 1} of ${range.count}`, margin, doc.page.height - margin + 6, {
            width: contentWidth,
            align: 'right',
          });
      }
    }

    doc.end();
  });

  const expectedTerms = [
    resume.content.personalInfo.fullName,
    resume.content.experience?.[0]?.company || '',
    resume.content.skills?.[0]?.name || '',
    resume.title,
  ].filter(Boolean);

  const inspection = await verifyGeneratedPdfBuffer(buffer, {
    minBytes: 1000,
    expectedTerms,
  });

  return { buffer, inspection };
}
