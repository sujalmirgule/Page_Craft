import PDFDocument from 'pdfkit';
import type { BlockSchema, PortfolioDocument } from '@pagecraft/types';
import { verifyGeneratedPdfBuffer } from './pdfValidator.js';

/**
 * Generates a single-column, selectable-text ATS-compatible PDF directly from the
 * canonical PortfolioDocument using PDFKit (no screenshots or image-flattened text).
 */
export async function generateAtsPdfBuffer(portfolio: PortfolioDocument): Promise<Buffer> {
  const buffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 48,
      info: {
        Title: portfolio.seo?.metaTitle || portfolio.title,
        Author: portfolio.title,
        Creator: 'PAGECRAFT ATS Resume Engine',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const writeHeading = (heading: string) => {
      doc.moveDown(0.7);
      doc.font('Helvetica-Bold').fontSize(12).fillColor('#111827').text(heading.toUpperCase());
      doc.moveTo(doc.x, doc.y + 2).lineTo(doc.page.width - 48, doc.y + 2).strokeColor('#cbd5e1').stroke();
      doc.moveDown(0.35);
    };

    const allBlocks: BlockSchema[] = portfolio.pages
      .filter((p) => p.isVisible !== false)
      .flatMap((page) =>
        [...page.blocks].filter((b) => !b.hidden).sort((a, b) => a.order - b.order)
      );

    if (allBlocks.length === 0) {
      doc.font('Helvetica-Bold').fontSize(18).fillColor('#111827').text(portfolio.title);
      doc.moveDown(0.5);
      doc.font('Helvetica').fontSize(10).fillColor('#475569').text('No visible resume blocks have been added to this portfolio.');
      doc.end();
      return;
    }

    for (const block of allBlocks) {
      if (block.type === 'hero' || block.type === 'header') {
        const c = block.content;
        doc.font('Helvetica-Bold').fontSize(20).fillColor('#0f172a').text(c.fullName);
        if (c.headline) {
          doc.font('Helvetica').fontSize(11).fillColor('#334155').text(c.headline);
        }
        if (c.bioShort) {
          doc.moveDown(0.25);
          doc.font('Helvetica').fontSize(10).fillColor('#1e293b').text(c.bioShort);
        }
        if (c.socialLinks?.length) {
          doc.moveDown(0.2);
          doc
            .font('Helvetica')
            .fontSize(9)
            .fillColor('#475569')
            .text(c.socialLinks.map((s) => `${s.platform}: ${s.url}`).join(' | '));
        }
      } else if (block.type === 'contact') {
        const c = block.content;
        writeHeading(c.title || 'Contact');
        const contactParts = [c.email, c.phone, c.location].filter(Boolean);
        doc.font('Helvetica').fontSize(10).fillColor('#1e293b').text(contactParts.join('  •  '));
      } else if (block.type === 'about') {
        const c = block.content;
        writeHeading(c.title || 'Summary');
        for (const p of c.bioParagraphs) {
          doc.font('Helvetica').fontSize(10).fillColor('#1e293b').text(p);
          doc.moveDown(0.25);
        }
        for (const h of c.highlights) {
          doc.font('Helvetica').fontSize(10).fillColor('#1e293b').text(`• ${h}`);
        }
      } else if (block.type === 'experience') {
        const c = block.content;
        writeHeading(c.title || 'Experience');
        for (const exp of c.timeline) {
          doc.font('Helvetica-Bold').fontSize(10.5).fillColor('#0f172a').text(`${exp.role} — ${exp.company}`);
          doc
            .font('Helvetica')
            .fontSize(9)
            .fillColor('#475569')
            .text(`${exp.startDate} – ${exp.isCurrent ? 'Present' : exp.endDate}${exp.location ? ` | ${exp.location}` : ''}`);
          for (const ach of exp.achievements) {
            doc.font('Helvetica').fontSize(9.5).fillColor('#1e293b').text(`• ${ach}`, { indent: 12 });
          }
          doc.moveDown(0.35);
        }
      } else if (block.type === 'projects') {
        const c = block.content;
        writeHeading(c.title || 'Projects');
        for (const proj of c.projectsList) {
          doc.font('Helvetica-Bold').fontSize(10.5).fillColor('#0f172a').text(proj.title);
          if (proj.description) {
            doc.font('Helvetica').fontSize(9.5).fillColor('#1e293b').text(proj.description);
          }
          if (proj.tags?.length) {
            doc.font('Helvetica').fontSize(9).fillColor('#475569').text(`Stack: ${proj.tags.join(', ')}`);
          }
          if (proj.repoUrl || proj.demoUrl) {
            doc
              .font('Helvetica')
              .fontSize(8.5)
              .fillColor('#334155')
              .text([proj.demoUrl, proj.repoUrl].filter(Boolean).join(' | '));
          }
          doc.moveDown(0.3);
        }
      } else if (block.type === 'skills') {
        const c = block.content;
        writeHeading(c.title || 'Skills');
        for (const cat of c.categories) {
          doc.font('Helvetica-Bold').fontSize(10).fillColor('#0f172a').text(`${cat.categoryName}: `, { continued: true });
          doc.font('Helvetica').fontSize(10).fillColor('#1e293b').text(cat.skillsList.join(', '));
        }
      } else if (block.type === 'education') {
        const c = block.content;
        writeHeading(c.title || 'Education');
        for (const edu of c.entries) {
          doc
            .font('Helvetica-Bold')
            .fontSize(10.5)
            .fillColor('#0f172a')
            .text(`${edu.degree}${edu.fieldOfStudy ? ` in ${edu.fieldOfStudy}` : ''} — ${edu.institution}`);
          doc.font('Helvetica').fontSize(9).fillColor('#475569').text(`${edu.startDate} – ${edu.endDate}${edu.grade ? ` | Grade: ${edu.grade}` : ''}`);
          for (const h of edu.highlights) {
            doc.font('Helvetica').fontSize(9.5).fillColor('#1e293b').text(`• ${h}`, { indent: 12 });
          }
          doc.moveDown(0.25);
        }
      } else if (block.type === 'certifications') {
        const c = block.content;
        writeHeading(c.title || 'Certifications');
        for (const cert of c.items) {
          doc.font('Helvetica').fontSize(10).fillColor('#1e293b').text(`• ${cert.name} (${cert.issuer}, ${cert.issueDate})`);
        }
      } else if (block.type === 'achievements') {
        const c = block.content;
        writeHeading(c.title || 'Achievements');
        for (const ach of c.items) {
          doc.font('Helvetica-Bold').fontSize(10).fillColor('#0f172a').text(`• ${ach.title}${ach.date ? ` (${ach.date})` : ''}`);
          if (ach.description) {
            doc.font('Helvetica').fontSize(9.5).fillColor('#1e293b').text(ach.description, { indent: 12 });
          }
        }
      } else if (block.type === 'rich-text') {
        const c = block.content;
        if (c.title) writeHeading(c.title);
        doc.font('Helvetica').fontSize(10).fillColor('#1e293b').text(c.body);
      }
    }

    doc.end();
  });

  const heroBlock = portfolio.pages
    ?.flatMap((p) => p.blocks || [])
    .find((b: any) => (b.type === 'hero' || b.type === 'header') && !b.hidden) as any;

  const expectedTerms = [
    heroBlock?.content?.fullName,
    heroBlock?.content?.headline,
  ].filter((t): t is string => typeof t === 'string' && t.trim().length >= 3);

  await verifyGeneratedPdfBuffer(buffer, {
    minBytes: 700,
    expectedTerms: expectedTerms.length > 0 ? expectedTerms : [],
  });
  return buffer;
}
