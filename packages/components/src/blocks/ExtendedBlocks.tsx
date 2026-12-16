import React from 'react';
import type {
  EducationBlock,
  CertificationsBlock,
  ServicesBlock,
  TestimonialsBlock,
  SocialLinksBlock,
  ImageGalleryBlock,
  AchievementsBlock,
  RichTextBlock,
} from '@pagecraft/types';
import type { BlockRendererProps } from '../registry/types';
import {
  sanitizeSafeUrl,
  resolveGridColumns,
  BlockHeading,
  BlockCard,
  EmptySectionState,
  getGranularElementProps,
  type GranularContextProps,
} from './shared';

export const EducationBlockView: React.FC<BlockRendererProps<EducationBlock>> = ({
  block,
  interactive,
  selectedElementPath,
  onSelectElement,
  onReorderChild,
  showHiddenElements,
}) => {
  const { title, entries } = block.content;
  const ctx: GranularContextProps = {
    block,
    interactive,
    selectedElementPath,
    onSelectElement,
    onReorderChild,
    showHiddenElements,
  };

  return (
    <div>
      <BlockHeading title={title} ctx={ctx} />
      {entries.length === 0 ? (
        <EmptySectionState label="Education entries" />
      ) : (
        <div className="space-y-4">
          {entries.map((entry, idx) => {
            const cardEl = getGranularElementProps(
              ctx,
              `entries.${idx}`,
              entry.degree || `Education ${idx + 1}`,
              { dragListKey: 'entries', dragIndex: idx, isContainer: true }
            );
            if (cardEl.hidden) return null;
            const degreeEl = getGranularElementProps(ctx, `entries.${idx}.degree`, 'Degree & Field');
            const instEl = getGranularElementProps(ctx, `entries.${idx}.institution`, 'Institution', {
              baseStyle: { color: 'var(--pc-color-primary, #0ea5e9)' },
            });
            const periodEl = getGranularElementProps(ctx, `entries.${idx}.period`, 'Duration');

            return (
              <BlockCard key={entry.id} className="space-y-2" {...cardEl.props}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    {!degreeEl.hidden && (
                      <h3 className="text-lg font-semibold" {...degreeEl.props}>
                        {entry.degree}
                        {entry.fieldOfStudy ? ` in ${entry.fieldOfStudy}` : ''}
                      </h3>
                    )}
                    {!instEl.hidden && (
                      <p className="text-sm" {...instEl.props}>
                        {entry.institution}
                        {entry.grade ? ` • ${entry.grade}` : ''}
                      </p>
                    )}
                  </div>
                  {!periodEl.hidden && (
                    <span className="text-xs font-mono opacity-75" {...periodEl.props}>
                      {entry.startDate} — {entry.endDate}
                    </span>
                  )}
                </div>
                {entry.highlights.length > 0 && (
                  <ul className="list-disc list-inside space-y-1 text-sm opacity-85">
                    {entry.highlights.map((h, hIdx) => {
                      const hlEl = getGranularElementProps(
                        ctx,
                        `entries.${idx}.highlights.${hIdx}`,
                        `Highlight ${hIdx + 1}`,
                        { dragListKey: `entries.${idx}.highlights`, dragIndex: hIdx }
                      );
                      if (hlEl.hidden) return null;
                      return (
                        <li key={hIdx} {...hlEl.props}>
                          {h}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </BlockCard>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const CertificationsBlockView: React.FC<BlockRendererProps<CertificationsBlock>> = ({
  block,
  breakpoint,
  interactive,
  selectedElementPath,
  onSelectElement,
  onReorderChild,
  showHiddenElements,
}) => {
  const { title, items } = block.content;
  const cols = resolveGridColumns(2, breakpoint, block.responsive?.columns);
  const ctx: GranularContextProps = {
    block,
    interactive,
    selectedElementPath,
    onSelectElement,
    onReorderChild,
    showHiddenElements,
  };

  return (
    <div>
      <BlockHeading title={title} ctx={ctx} />
      {items.length === 0 ? (
        <EmptySectionState label="Certifications" />
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {items.map((item, idx) => {
            const cardEl = getGranularElementProps(
              ctx,
              `items.${idx}`,
              item.name || `Certification ${idx + 1}`,
              { dragListKey: 'items', dragIndex: idx, isContainer: true }
            );
            if (cardEl.hidden) return null;
            const safeCredUrl = sanitizeSafeUrl(item.credentialUrl);
            const nameEl = getGranularElementProps(ctx, `items.${idx}.name`, 'Certification Name');
            const issuerEl = getGranularElementProps(ctx, `items.${idx}.issuer`, 'Issuing Organization');
            const dateEl = getGranularElementProps(ctx, `items.${idx}.dates`, 'Issue Date');
            const idEl = getGranularElementProps(ctx, `items.${idx}.credentialId`, 'Credential ID');
            const urlEl = getGranularElementProps(ctx, `items.${idx}.credentialUrl`, 'Credential URL', {
              baseStyle: { color: 'var(--pc-color-primary, #0ea5e9)' },
            });

            return (
              <BlockCard key={item.id} className="space-y-1.5" {...cardEl.props}>
                {!nameEl.hidden && (
                  <h3 className="text-base font-semibold" {...nameEl.props}>
                    {item.name}
                  </h3>
                )}
                {!issuerEl.hidden && (
                  <p className="text-sm opacity-80" {...issuerEl.props}>
                    {item.issuer}
                  </p>
                )}
                {!dateEl.hidden && (
                  <p className="text-xs font-mono opacity-70" {...dateEl.props}>
                    Issued {item.issueDate}
                    {item.expiryDate ? ` • Expires ${item.expiryDate}` : ''}
                  </p>
                )}
                {item.credentialId && !idEl.hidden && (
                  <p className="text-xs font-mono opacity-65" {...idEl.props}>
                    ID: {item.credentialId}
                  </p>
                )}
                {safeCredUrl && !urlEl.hidden && (
                  <a
                    href={safeCredUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-xs hover:underline pt-1"
                    {...urlEl.props}
                  >
                    Verify Credential
                  </a>
                )}
              </BlockCard>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const ServicesBlockView: React.FC<BlockRendererProps<ServicesBlock>> = ({
  block,
  breakpoint,
  interactive,
  selectedElementPath,
  onSelectElement,
  onReorderChild,
  showHiddenElements,
}) => {
  const { title, servicesList } = block.content;
  const cols = resolveGridColumns(2, breakpoint, block.responsive?.columns);
  const ctx: GranularContextProps = {
    block,
    interactive,
    selectedElementPath,
    onSelectElement,
    onReorderChild,
    showHiddenElements,
  };

  return (
    <div>
      <BlockHeading title={title} ctx={ctx} />
      {servicesList.length === 0 ? (
        <EmptySectionState label="Services" />
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {servicesList.map((service, idx) => {
            const cardEl = getGranularElementProps(
              ctx,
              `servicesList.${idx}`,
              service.name || `Service ${idx + 1}`,
              { dragListKey: 'servicesList', dragIndex: idx, isContainer: true }
            );
            if (cardEl.hidden) return null;
            const nameEl = getGranularElementProps(ctx, `servicesList.${idx}.name`, 'Service Title');
            const priceEl = getGranularElementProps(ctx, `servicesList.${idx}.priceLabel`, 'Pricing', {
              baseStyle: { color: 'var(--pc-color-primary, #0ea5e9)' },
            });
            const descEl = getGranularElementProps(
              ctx,
              `servicesList.${idx}.description`,
              'Service Description'
            );

            return (
              <BlockCard key={service.id} className="space-y-2.5" {...cardEl.props}>
                <div className="flex items-baseline justify-between gap-2">
                  {!nameEl.hidden && (
                    <h3 className="text-lg font-semibold" {...nameEl.props}>
                      {service.name}
                    </h3>
                  )}
                  {service.priceLabel && !priceEl.hidden && (
                    <span className="text-xs font-mono px-2 py-0.5 rounded" {...priceEl.props}>
                      {service.priceLabel}
                    </span>
                  )}
                </div>
                {!descEl.hidden && (
                  <p className="text-sm opacity-85 leading-relaxed" {...descEl.props}>
                    {service.description}
                  </p>
                )}
                {service.deliverables.length > 0 && (
                  <ul className="list-disc list-inside text-xs space-y-1 opacity-75">
                    {service.deliverables.map((deliv, dIdx) => {
                      const dEl = getGranularElementProps(
                        ctx,
                        `servicesList.${idx}.deliverables.${dIdx}`,
                        `Deliverable ${dIdx + 1}`,
                        { dragListKey: `servicesList.${idx}.deliverables`, dragIndex: dIdx }
                      );
                      if (dEl.hidden) return null;
                      return (
                        <li key={dIdx} {...dEl.props}>
                          {deliv}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </BlockCard>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const TestimonialsBlockView: React.FC<BlockRendererProps<TestimonialsBlock>> = ({
  block,
  breakpoint,
  interactive,
  selectedElementPath,
  onSelectElement,
  onReorderChild,
  showHiddenElements,
}) => {
  const { title, items } = block.content;
  const cols = resolveGridColumns(2, breakpoint, block.responsive?.columns);
  const ctx: GranularContextProps = {
    block,
    interactive,
    selectedElementPath,
    onSelectElement,
    onReorderChild,
    showHiddenElements,
  };

  return (
    <div>
      <BlockHeading title={title} ctx={ctx} />
      {items.length === 0 ? (
        <EmptySectionState label="Testimonials" />
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {items.map((item, idx) => {
            const cardEl = getGranularElementProps(
              ctx,
              `items.${idx}`,
              item.authorName || `Testimonial ${idx + 1}`,
              { dragListKey: 'items', dragIndex: idx, isContainer: true }
            );
            if (cardEl.hidden) return null;
            const safeAvatar = sanitizeSafeUrl(item.avatarUrl);
            const quoteEl = getGranularElementProps(ctx, `items.${idx}.quote`, 'Testimonial Quote');
            const avatarEl = getGranularElementProps(ctx, `items.${idx}.avatarUrl`, 'Client Image');
            const nameEl = getGranularElementProps(ctx, `items.${idx}.authorName`, 'Client Name');
            const roleEl = getGranularElementProps(ctx, `items.${idx}.authorRole`, 'Client Role');
            const ratingEl = getGranularElementProps(ctx, `items.${idx}.rating`, 'Rating', {
              baseStyle: { color: 'var(--pc-color-primary, #0ea5e9)' },
            });

            return (
              <BlockCard key={item.id} className="space-y-3" {...cardEl.props}>
                {!quoteEl.hidden && (
                  <blockquote className="text-sm leading-relaxed italic opacity-90" {...quoteEl.props}>
                    “{item.quote}”
                  </blockquote>
                )}
                <div className="flex items-center justify-between pt-2">
                  <div className="flex items-center gap-2.5">
                    {safeAvatar && !avatarEl.hidden && (
                      <img
                        src={safeAvatar}
                        alt={item.authorName}
                        className="w-8 h-8 rounded-full object-cover"
                        {...avatarEl.props}
                      />
                    )}
                    <div>
                      {!nameEl.hidden && (
                        <p className="text-sm font-semibold" {...nameEl.props}>
                          {item.authorName}
                        </p>
                      )}
                      {!roleEl.hidden && (
                        <p className="text-xs opacity-75" {...roleEl.props}>
                          {item.authorRole}
                          {item.company ? `, ${item.company}` : ''}
                        </p>
                      )}
                    </div>
                  </div>
                  {typeof item.rating === 'number' && !ratingEl.hidden && (
                    <span
                      className="text-xs font-mono"
                      aria-label={`Rated ${item.rating} out of 5`}
                      {...ratingEl.props}
                    >
                      {item.rating}/5
                    </span>
                  )}
                </div>
              </BlockCard>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const SocialLinksBlockView: React.FC<BlockRendererProps<SocialLinksBlock>> = ({
  block,
  interactive,
  selectedElementPath,
  onSelectElement,
  onReorderChild,
  showHiddenElements,
}) => {
  const { title, layout, links } = block.content;
  const ctx: GranularContextProps = {
    block,
    interactive,
    selectedElementPath,
    onSelectElement,
    onReorderChild,
    showHiddenElements,
  };

  return (
    <div>
      <BlockHeading title={title} ctx={ctx} />
      {links.length === 0 ? (
        <EmptySectionState label="Social links" />
      ) : (
        <div className="flex flex-wrap gap-3" data-layout={layout}>
          {links.map((link, idx) => {
            const safeUrl = sanitizeSafeUrl(link.url);
            if (!safeUrl) return null;
            const linkEl = getGranularElementProps(
              ctx,
              `links.${idx}`,
              `${link.label || link.platform || 'Social'} Link`,
              {
                baseStyle: {
                  borderRadius: 'var(--pc-border-radius, 8px)',
                  borderColor: 'var(--pc-color-primary, #0ea5e9)',
                  color: 'var(--pc-color-text, #f8fafc)',
                },
                dragListKey: 'links',
                dragIndex: idx,
              }
            );
            if (linkEl.hidden) return null;
            return (
              <a
                key={`${link.platform}-${idx}`}
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 border text-sm font-medium hover:opacity-90"
                {...linkEl.props}
              >
                {link.label || link.platform}
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const ImageGalleryBlockView: React.FC<BlockRendererProps<ImageGalleryBlock>> = ({
  block,
  breakpoint,
  interactive,
  selectedElementPath,
  onSelectElement,
  onReorderChild,
  showHiddenElements,
}) => {
  const { title, columns, images } = block.content;
  const cols = resolveGridColumns(columns, breakpoint, block.responsive?.columns);
  const ctx: GranularContextProps = {
    block,
    interactive,
    selectedElementPath,
    onSelectElement,
    onReorderChild,
    showHiddenElements,
  };

  return (
    <div>
      <BlockHeading title={title} ctx={ctx} />
      {images.length === 0 ? (
        <EmptySectionState label="Images" />
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {images.map((img, idx) => {
            const safeUrl = sanitizeSafeUrl(img.url);
            if (!safeUrl) return null;
            const figEl = getGranularElementProps(
              ctx,
              `images.${idx}`,
              img.alt || `Image ${idx + 1}`,
              { dragListKey: 'images', dragIndex: idx, isContainer: true }
            );
            if (figEl.hidden) return null;
            const imgEl = getGranularElementProps(ctx, `images.${idx}.url`, 'Gallery Image', {
              baseStyle: { borderRadius: 'var(--pc-border-radius, 8px)' },
            });
            const captionEl = getGranularElementProps(ctx, `images.${idx}.caption`, 'Image Caption');

            return (
              <figure key={img.id} className="space-y-1.5" {...figEl.props}>
                {!imgEl.hidden && (
                  <img
                    src={safeUrl}
                    alt={img.alt}
                    className="w-full h-48 object-cover border border-slate-800/60"
                    {...imgEl.props}
                  />
                )}
                {img.caption && !captionEl.hidden && (
                  <figcaption className="text-xs opacity-75" {...captionEl.props}>
                    {img.caption}
                  </figcaption>
                )}
              </figure>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const AchievementsBlockView: React.FC<BlockRendererProps<AchievementsBlock>> = ({
  block,
  interactive,
  selectedElementPath,
  onSelectElement,
  onReorderChild,
  showHiddenElements,
}) => {
  const { title, items } = block.content;
  const ctx: GranularContextProps = {
    block,
    interactive,
    selectedElementPath,
    onSelectElement,
    onReorderChild,
    showHiddenElements,
  };

  return (
    <div>
      <BlockHeading title={title} ctx={ctx} />
      {items.length === 0 ? (
        <EmptySectionState label="Achievements" />
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => {
            const cardEl = getGranularElementProps(
              ctx,
              `items.${idx}`,
              item.title || `Achievement ${idx + 1}`,
              { dragListKey: 'items', dragIndex: idx, isContainer: true }
            );
            if (cardEl.hidden) return null;
            const titleEl = getGranularElementProps(ctx, `items.${idx}.title`, 'Achievement Title');
            const dateEl = getGranularElementProps(ctx, `items.${idx}.date`, 'Date');
            const issuerEl = getGranularElementProps(ctx, `items.${idx}.issuer`, 'Issuer', {
              baseStyle: { color: 'var(--pc-color-primary, #0ea5e9)' },
            });
            const descEl = getGranularElementProps(ctx, `items.${idx}.description`, 'Description');

            return (
              <BlockCard key={item.id} className="space-y-1.5" {...cardEl.props}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  {!titleEl.hidden && (
                    <h3 className="text-base font-semibold" {...titleEl.props}>
                      {item.title}
                    </h3>
                  )}
                  {item.date && !dateEl.hidden && (
                    <span className="text-xs font-mono opacity-70" {...dateEl.props}>
                      {item.date}
                    </span>
                  )}
                </div>
                {item.issuer && !issuerEl.hidden && (
                  <p className="text-xs font-medium" {...issuerEl.props}>
                    {item.issuer}
                  </p>
                )}
                {!descEl.hidden && (
                  <p className="text-sm opacity-85 leading-relaxed" {...descEl.props}>
                    {item.description}
                  </p>
                )}
              </BlockCard>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const RichTextBlockView: React.FC<BlockRendererProps<RichTextBlock>> = ({
  block,
  interactive,
  selectedElementPath,
  onSelectElement,
  onReorderChild,
  showHiddenElements,
}) => {
  const { title, body, format } = block.content;
  const paragraphs = body.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  const ctx: GranularContextProps = {
    block,
    interactive,
    selectedElementPath,
    onSelectElement,
    onReorderChild,
    showHiddenElements,
  };
  const bodyEl = getGranularElementProps(ctx, 'body', 'Rich Text Content');

  return (
    <div>
      <BlockHeading title={title} ctx={ctx} />
      {!bodyEl.hidden && (
        <div className="space-y-3" data-format={format} {...bodyEl.props}>
          {paragraphs.length === 0 ? (
            <p className="text-base leading-relaxed whitespace-pre-wrap">{body}</p>
          ) : (
            paragraphs.map((p, idx) => (
              <p key={idx} className="text-base leading-relaxed whitespace-pre-wrap opacity-90">
                {p}
              </p>
            ))
          )}
        </div>
      )}
    </div>
  );
};
