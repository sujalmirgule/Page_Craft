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
} from './shared';

export const EducationBlockView: React.FC<BlockRendererProps<EducationBlock>> = ({ block }) => {
  const { title, entries } = block.content;

  return (
    <div>
      <BlockHeading title={title} />
      {entries.length === 0 ? (
        <EmptySectionState label="Education entries" />
      ) : (
        <div className="space-y-4">
          {entries.map((entry) => (
            <BlockCard key={entry.id} className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-lg font-semibold">
                    {entry.degree}
                    {entry.fieldOfStudy ? ` in ${entry.fieldOfStudy}` : ''}
                  </h3>
                  <p className="text-sm" style={{ color: 'var(--pc-color-primary, #0ea5e9)' }}>
                    {entry.institution}
                    {entry.grade ? ` • ${entry.grade}` : ''}
                  </p>
                </div>
                <span className="text-xs font-mono opacity-75">
                  {entry.startDate} — {entry.endDate}
                </span>
              </div>
              {entry.highlights.length > 0 && (
                <ul className="list-disc list-inside space-y-1 text-sm opacity-85">
                  {entry.highlights.map((h, idx) => (
                    <li key={idx}>{h}</li>
                  ))}
                </ul>
              )}
            </BlockCard>
          ))}
        </div>
      )}
    </div>
  );
};

export const CertificationsBlockView: React.FC<BlockRendererProps<CertificationsBlock>> = ({
  block,
  breakpoint,
}) => {
  const { title, items } = block.content;
  const cols = resolveGridColumns(2, breakpoint, block.responsive?.columns);

  return (
    <div>
      <BlockHeading title={title} />
      {items.length === 0 ? (
        <EmptySectionState label="Certifications" />
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {items.map((item) => {
            const safeCredUrl = sanitizeSafeUrl(item.credentialUrl);
            return (
              <BlockCard key={item.id} className="space-y-1.5">
                <h3 className="text-base font-semibold">{item.name}</h3>
                <p className="text-sm opacity-80">{item.issuer}</p>
                <p className="text-xs font-mono opacity-70">
                  Issued {item.issueDate}
                  {item.expiryDate ? ` • Expires ${item.expiryDate}` : ''}
                </p>
                {item.credentialId && (
                  <p className="text-xs font-mono opacity-65">ID: {item.credentialId}</p>
                )}
                {safeCredUrl && (
                  <a
                    href={safeCredUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-xs hover:underline pt-1"
                    style={{ color: 'var(--pc-color-primary, #0ea5e9)' }}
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
}) => {
  const { title, servicesList } = block.content;
  const cols = resolveGridColumns(2, breakpoint, block.responsive?.columns);

  return (
    <div>
      <BlockHeading title={title} />
      {servicesList.length === 0 ? (
        <EmptySectionState label="Services" />
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {servicesList.map((service) => (
            <BlockCard key={service.id} className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-lg font-semibold">{service.name}</h3>
                {service.priceLabel && (
                  <span
                    className="text-xs font-mono px-2 py-0.5 rounded"
                    style={{ color: 'var(--pc-color-primary, #0ea5e9)' }}
                  >
                    {service.priceLabel}
                  </span>
                )}
              </div>
              <p className="text-sm opacity-85 leading-relaxed">{service.description}</p>
              {service.deliverables.length > 0 && (
                <ul className="list-disc list-inside text-xs space-y-1 opacity-75">
                  {service.deliverables.map((deliv, idx) => (
                    <li key={idx}>{deliv}</li>
                  ))}
                </ul>
              )}
            </BlockCard>
          ))}
        </div>
      )}
    </div>
  );
};

export const TestimonialsBlockView: React.FC<BlockRendererProps<TestimonialsBlock>> = ({
  block,
  breakpoint,
}) => {
  const { title, items } = block.content;
  const cols = resolveGridColumns(2, breakpoint, block.responsive?.columns);

  return (
    <div>
      <BlockHeading title={title} />
      {items.length === 0 ? (
        <EmptySectionState label="Testimonials" />
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {items.map((item) => {
            const safeAvatar = sanitizeSafeUrl(item.avatarUrl);
            return (
              <BlockCard key={item.id} className="space-y-3">
                <blockquote className="text-sm leading-relaxed italic opacity-90">
                  “{item.quote}”
                </blockquote>
                <div className="flex items-center justify-between pt-2">
                  <div className="flex items-center gap-2.5">
                    {safeAvatar && (
                      <img
                        src={safeAvatar}
                        alt={item.authorName}
                        className="w-8 h-8 rounded-full object-cover"
                      />
                    )}
                    <div>
                      <p className="text-sm font-semibold">{item.authorName}</p>
                      <p className="text-xs opacity-75">
                        {item.authorRole}
                        {item.company ? `, ${item.company}` : ''}
                      </p>
                    </div>
                  </div>
                  {typeof item.rating === 'number' && (
                    <span
                      className="text-xs font-mono"
                      aria-label={`Rated ${item.rating} out of 5`}
                      style={{ color: 'var(--pc-color-primary, #0ea5e9)' }}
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
}) => {
  const { title, layout, links } = block.content;

  return (
    <div>
      <BlockHeading title={title} />
      {links.length === 0 ? (
        <EmptySectionState label="Social links" />
      ) : (
        <div className="flex flex-wrap gap-3" data-layout={layout}>
          {links.map((link, idx) => {
            const safeUrl = sanitizeSafeUrl(link.url);
            if (!safeUrl) return null;
            return (
              <a
                key={`${link.platform}-${idx}`}
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 border text-sm font-medium hover:opacity-90"
                style={{
                  borderRadius: 'var(--pc-border-radius, 8px)',
                  borderColor: 'var(--pc-color-primary, #0ea5e9)',
                  color: 'var(--pc-color-text, #f8fafc)',
                }}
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
}) => {
  const { title, columns, images } = block.content;
  const cols = resolveGridColumns(columns, breakpoint, block.responsive?.columns);

  return (
    <div>
      <BlockHeading title={title} />
      {images.length === 0 ? (
        <EmptySectionState label="Images" />
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {images.map((img) => {
            const safeUrl = sanitizeSafeUrl(img.url);
            if (!safeUrl) return null;
            return (
              <figure key={img.id} className="space-y-1.5">
                <img
                  src={safeUrl}
                  alt={img.alt}
                  className="w-full h-48 object-cover border border-slate-800/60"
                  style={{ borderRadius: 'var(--pc-border-radius, 8px)' }}
                />
                {img.caption && <figcaption className="text-xs opacity-75">{img.caption}</figcaption>}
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
}) => {
  const { title, items } = block.content;

  return (
    <div>
      <BlockHeading title={title} />
      {items.length === 0 ? (
        <EmptySectionState label="Achievements" />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <BlockCard key={item.id} className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold">{item.title}</h3>
                {item.date && <span className="text-xs font-mono opacity-70">{item.date}</span>}
              </div>
              {item.issuer && (
                <p className="text-xs font-medium" style={{ color: 'var(--pc-color-primary, #0ea5e9)' }}>
                  {item.issuer}
                </p>
              )}
              <p className="text-sm opacity-85 leading-relaxed">{item.description}</p>
            </BlockCard>
          ))}
        </div>
      )}
    </div>
  );
};

export const RichTextBlockView: React.FC<BlockRendererProps<RichTextBlock>> = ({ block }) => {
  const { title, body, format } = block.content;
  const paragraphs = body.split(/\n{2,}/).filter((p) => p.trim().length > 0);

  return (
    <div>
      <BlockHeading title={title} />
      <div className="space-y-3" data-format={format}>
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
    </div>
  );
};
