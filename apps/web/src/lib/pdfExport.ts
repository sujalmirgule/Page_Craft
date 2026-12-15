import { jsPDF } from 'jspdf';
import type { PortfolioDocument } from '@pagecraft/types';

/**
 * Generates a client-side formatted Normal PDF portfolio summary directly from the
 * canonical PortfolioDocument using jsPDF (available on every plan).
 */
export function downloadClientNormalPdf(portfolio: PortfolioDocument): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (neededHeight = 28) => {
    if (y + neededHeight > pageHeight - 44) {
      doc.addPage();
      y = 48;
    }
  };

  const writeWrapped = (text: string, fontSize = 10, color: [number, number, number] = [30, 41, 59], bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(String(text || ''), maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(fontSize * 1.45);
      doc.text(line, margin, y);
      y += fontSize * 1.35;
    }
  };

  writeWrapped(portfolio.title, 20, [15, 23, 42], true);
  if (portfolio.seo?.metaDescription) {
    writeWrapped(portfolio.seo.metaDescription, 10, [100, 116, 139]);
  }
  y += 10;

  for (const page of portfolio.pages.filter((p) => p.isVisible !== false)) {
    const blocks = [...page.blocks].filter((b) => !b.hidden).sort((a, b) => a.order - b.order);
    if (blocks.length === 0) continue;

    for (const block of blocks) {
      y += 6;
      if (block.type === 'hero' || block.type === 'header') {
        writeWrapped(block.content.fullName, 17, [13, 148, 136], true);
        if (block.content.headline) writeWrapped(block.content.headline, 11, [51, 65, 85]);
        if (block.content.bioShort) writeWrapped(block.content.bioShort, 10);
      } else if (block.type === 'about') {
        writeWrapped(block.content.title, 13, [15, 23, 42], true);
        block.content.bioParagraphs.forEach((p) => writeWrapped(p, 10));
        block.content.highlights.forEach((h) => writeWrapped(`• ${h}`, 9.5));
      } else if (block.type === 'projects') {
        writeWrapped(block.content.title, 13, [15, 23, 42], true);
        block.content.projectsList.forEach((p) => {
          writeWrapped(`${p.title} (${p.tags.join(', ')})`, 10.5, [15, 23, 42], true);
          writeWrapped(p.description, 9.5);
        });
      } else if (block.type === 'skills') {
        writeWrapped(block.content.title, 13, [15, 23, 42], true);
        block.content.categories.forEach((c) => {
          writeWrapped(`${c.categoryName}: ${c.skillsList.join(', ')}`, 10);
        });
      } else if (block.type === 'experience') {
        writeWrapped(block.content.title, 13, [15, 23, 42], true);
        block.content.timeline.forEach((e) => {
          writeWrapped(`${e.role} at ${e.company} (${e.startDate} – ${e.isCurrent ? 'Present' : e.endDate})`, 10.5, [15, 23, 42], true);
          e.achievements.forEach((a) => writeWrapped(`• ${a}`, 9.5));
        });
      } else if (block.type === 'education') {
        writeWrapped(block.content.title, 13, [15, 23, 42], true);
        block.content.entries.forEach((e) => {
          writeWrapped(`${e.degree} — ${e.institution} (${e.startDate} – ${e.endDate})`, 10, [15, 23, 42], true);
        });
      } else if (block.type === 'contact') {
        writeWrapped(block.content.title, 13, [15, 23, 42], true);
        writeWrapped([block.content.email, block.content.phone, block.content.location].filter(Boolean).join(' • '), 10);
      } else if (block.type === 'certifications') {
        writeWrapped(block.content.title, 13, [15, 23, 42], true);
        block.content.items.forEach((c) => writeWrapped(`• ${c.name} — ${c.issuer} (${c.issueDate})`, 10));
      } else if (block.type === 'services') {
        writeWrapped(block.content.title, 13, [15, 23, 42], true);
        block.content.servicesList.forEach((s) => writeWrapped(`${s.name}${s.priceLabel ? ` (${s.priceLabel})` : ''}: ${s.description}`, 10));
      } else if (block.type === 'testimonials') {
        writeWrapped(block.content.title, 13, [15, 23, 42], true);
        block.content.items.forEach((t) => writeWrapped(`"${t.quote}" — ${t.authorName}, ${t.authorRole}`, 10));
      } else if (block.type === 'achievements') {
        writeWrapped(block.content.title, 13, [15, 23, 42], true);
        block.content.items.forEach((a) => writeWrapped(`• ${a.title}: ${a.description}`, 10));
      } else if (block.type === 'rich-text') {
        if (block.content.title) writeWrapped(block.content.title, 13, [15, 23, 42], true);
        writeWrapped(block.content.body, 10);
      }
    }
  }

  doc.save(`${portfolio.slug || 'portfolio'}.pdf`);
}
