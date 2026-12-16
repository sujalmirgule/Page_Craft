import React from 'react';
import type {
  HeroBlock,
  HeaderBlock,
  AboutBlock,
  ProjectsBlock,
  SkillsBlock,
  ExperienceBlock,
  ContactBlock,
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

export const HeroBlockView: React.FC<BlockRendererProps<HeroBlock | HeaderBlock>> = ({
  block,
  interactive,
  selectedElementPath,
  onSelectElement,
  onReorderChild,
  showHiddenElements,
}) => {
  const { avatarUrl, fullName, headline, bioShort, socialLinks, ctaButton } = block.content;
  const safeAvatar = sanitizeSafeUrl(avatarUrl);
  const safeCtaUrl = sanitizeSafeUrl(ctaButton?.url);
  const ctx: GranularContextProps = {
    block,
    interactive,
    selectedElementPath,
    onSelectElement,
    onReorderChild,
    showHiddenElements,
  };

  const avatarEl = getGranularElementProps(ctx, 'avatarUrl', 'Avatar Image', {
    baseStyle: {
      borderRadius: 'var(--pc-border-radius, 8px)',
      borderColor: 'var(--pc-color-primary, #0ea5e9)',
    },
  });
  const nameEl = getGranularElementProps(ctx, 'fullName', 'Name', {
    baseStyle: { color: 'var(--pc-color-text, #f8fafc)' },
  });
  const roleEl = getGranularElementProps(ctx, 'headline', 'Professional Role', {
    baseStyle: { color: 'var(--pc-color-primary, #0ea5e9)' },
  });
  const bioEl = getGranularElementProps(ctx, 'bioShort', 'Short Description', {
    baseStyle: { color: 'var(--pc-color-text, #f8fafc)', opacity: 0.85 },
  });
  const ctaEl = getGranularElementProps(ctx, 'ctaButton', 'CTA Button', {
    baseStyle: {
      backgroundColor: 'var(--pc-color-primary, #0ea5e9)',
      borderRadius: 'var(--pc-border-radius, 8px)',
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        {safeAvatar && !avatarEl.hidden && (
          <img
            src={safeAvatar}
            alt={fullName}
            className="w-20 h-20 object-cover border"
            {...avatarEl.props}
          />
        )}
        <div className="space-y-1">
          {!nameEl.hidden && (
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight" {...nameEl.props}>
              {fullName}
            </h1>
          )}
          {headline && !roleEl.hidden && (
            <p className="text-lg font-medium" {...roleEl.props}>
              {headline}
            </p>
          )}
        </div>
      </div>

      {bioShort && !bioEl.hidden && (
        <p className="text-base leading-relaxed max-w-2xl" {...bioEl.props}>
          {bioShort}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-2">
        {ctaButton && safeCtaUrl && !ctaEl.hidden && (
          <a
            href={safeCtaUrl}
            target={safeCtaUrl.startsWith('#') ? undefined : '_blank'}
            rel={safeCtaUrl.startsWith('#') ? undefined : 'noopener noreferrer'}
            className="inline-flex items-center px-4 py-2 text-sm font-medium text-white"
            {...ctaEl.props}
          >
            {ctaButton.label}
          </a>
        )}
        {socialLinks.map((link, idx) => {
          const safeUrl = sanitizeSafeUrl(link.url);
          if (!safeUrl) return null;
          const socialEl = getGranularElementProps(
            ctx,
            `socialLinks.${idx}`,
            `${link.platform || 'Social'} Link`,
            {
              baseStyle: { color: 'var(--pc-color-secondary, #64748b)' },
              dragListKey: 'socialLinks',
              dragIndex: idx,
            }
          );
          if (socialEl.hidden) return null;
          return (
            <a
              key={`${link.platform}-${idx}`}
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm underline-offset-4 hover:underline"
              {...socialEl.props}
            >
              {link.platform}
            </a>
          );
        })}
      </div>
    </div>
  );
};

export const AboutBlockView: React.FC<BlockRendererProps<AboutBlock>> = ({
  block,
  interactive,
  selectedElementPath,
  onSelectElement,
  onReorderChild,
  showHiddenElements,
}) => {
  const { title, bioParagraphs, highlights } = block.content;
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
      <div className="space-y-3">
        {bioParagraphs.map((paragraph, idx) => {
          const pEl = getGranularElementProps(ctx, `bioParagraphs.${idx}`, `Paragraph ${idx + 1}`, {
            baseStyle: { color: 'var(--pc-color-text, #f8fafc)', opacity: 0.9 },
            dragListKey: 'bioParagraphs',
            dragIndex: idx,
          });
          if (pEl.hidden) return null;
          return (
            <p key={idx} className="text-base leading-relaxed" {...pEl.props}>
              {paragraph}
            </p>
          );
        })}
      </div>
      {highlights.length > 0 && (
        <ul className="flex flex-wrap gap-2 mt-4">
          {highlights.map((item, idx) => {
            const hEl = getGranularElementProps(ctx, `highlights.${idx}`, `Highlight ${idx + 1}`, {
              baseStyle: {
                borderRadius: 'var(--pc-border-radius, 8px)',
                borderColor: 'var(--pc-color-primary, #0ea5e9)',
                color: 'var(--pc-color-primary, #0ea5e9)',
              },
              dragListKey: 'highlights',
              dragIndex: idx,
            });
            if (hEl.hidden) return null;
            return (
              <li key={idx} className="text-xs px-3 py-1 border font-medium" {...hEl.props}>
                {item}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export const ProjectsBlockView: React.FC<BlockRendererProps<ProjectsBlock>> = ({
  block,
  breakpoint,
  interactive,
  selectedElementPath,
  onSelectElement,
  onReorderChild,
  showHiddenElements,
}) => {
  const { title, layout, projectsList } = block.content;
  const cols = layout === 'compact' ? 1 : resolveGridColumns(2, breakpoint, block.responsive?.columns);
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
      {projectsList.length === 0 ? (
        <EmptySectionState label="Projects" />
      ) : (
        <div
          className="grid gap-4"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          data-layout={layout}
        >
          {projectsList.map((project, idx) => {
            const cardEl = getGranularElementProps(
              ctx,
              `projectsList.${idx}`,
              project.title || `Project ${idx + 1}`,
              { dragListKey: 'projectsList', dragIndex: idx, isContainer: true }
            );
            if (cardEl.hidden) return null;

            const safeImg = sanitizeSafeUrl(project.imageUrl);
            const safeDemo = sanitizeSafeUrl(project.demoUrl);
            const safeRepo = sanitizeSafeUrl(project.repoUrl);
            const imgEl = getGranularElementProps(ctx, `projectsList.${idx}.imageUrl`, 'Project Image', {
              baseStyle: { borderRadius: 'var(--pc-border-radius, 8px)' },
            });
            const titleEl = getGranularElementProps(ctx, `projectsList.${idx}.title`, 'Project Title', {
              baseStyle: { color: 'var(--pc-color-text, #f8fafc)' },
            });
            const descEl = getGranularElementProps(
              ctx,
              `projectsList.${idx}.description`,
              'Project Description'
            );
            const tagsEl = getGranularElementProps(ctx, `projectsList.${idx}.tags`, 'Technologies');
            const demoEl = getGranularElementProps(ctx, `projectsList.${idx}.demoUrl`, 'Live Project URL', {
              baseStyle: { color: 'var(--pc-color-primary, #0ea5e9)' },
            });
            const repoEl = getGranularElementProps(ctx, `projectsList.${idx}.repoUrl`, 'Source Code URL', {
              baseStyle: { color: 'var(--pc-color-secondary, #64748b)' },
            });

            return (
              <BlockCard key={project.id} className="space-y-3" {...cardEl.props}>
                {safeImg && !imgEl.hidden && (
                  <img
                    src={safeImg}
                    alt={project.title}
                    className="w-full h-40 object-cover"
                    {...imgEl.props}
                  />
                )}
                {!titleEl.hidden && (
                  <h3 className="text-lg font-semibold" {...titleEl.props}>
                    {project.title}
                  </h3>
                )}
                {!descEl.hidden && (
                  <p className="text-sm leading-relaxed opacity-85" {...descEl.props}>
                    {project.description}
                  </p>
                )}
                {project.tags.length > 0 && !tagsEl.hidden && (
                  <div className="flex flex-wrap gap-1.5" {...tagsEl.props}>
                    {project.tags.map((tag, tIdx) => (
                      <span
                        key={tIdx}
                        className="text-xs px-2 py-0.5 bg-slate-800/70 rounded"
                        style={{ color: 'var(--pc-color-primary, #0ea5e9)' }}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                {(safeDemo || safeRepo) && (
                  <div className="flex gap-4 text-xs pt-1">
                    {safeDemo && !demoEl.hidden && (
                      <a
                        href={safeDemo}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium hover:underline"
                        {...demoEl.props}
                      >
                        Live Demo
                      </a>
                    )}
                    {safeRepo && !repoEl.hidden && (
                      <a
                        href={safeRepo}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium hover:underline"
                        {...repoEl.props}
                      >
                        Source Code
                      </a>
                    )}
                  </div>
                )}
              </BlockCard>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const SkillsBlockView: React.FC<BlockRendererProps<SkillsBlock>> = ({
  block,
  breakpoint,
  interactive,
  selectedElementPath,
  onSelectElement,
  onReorderChild,
  showHiddenElements,
}) => {
  const { title, categories } = block.content;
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
      {categories.length === 0 ? (
        <EmptySectionState label="Skills" />
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {categories.map((cat, idx) => {
            const catCardEl = getGranularElementProps(
              ctx,
              `categories.${idx}`,
              cat.categoryName || `Category ${idx + 1}`,
              { dragListKey: 'categories', dragIndex: idx, isContainer: true }
            );
            if (catCardEl.hidden) return null;
            const catTitleEl = getGranularElementProps(
              ctx,
              `categories.${idx}.categoryName`,
              'Category Name'
            );

            return (
              <BlockCard key={`${cat.categoryName}-${idx}`} className="space-y-3" {...catCardEl.props}>
                {!catTitleEl.hidden && (
                  <h3 className="text-sm font-semibold uppercase tracking-wider opacity-80" {...catTitleEl.props}>
                    {cat.categoryName}
                  </h3>
                )}
                <div className="flex flex-wrap gap-2">
                  {cat.skillsList.map((skill, sIdx) => {
                    const skillEl = getGranularElementProps(
                      ctx,
                      `categories.${idx}.skillsList.${sIdx}`,
                      skill || `Skill ${sIdx + 1}`,
                      {
                        baseStyle: {
                          borderRadius: 'var(--pc-border-radius, 8px)',
                          borderColor: 'rgba(148, 163, 184, 0.25)',
                        },
                        dragListKey: `categories.${idx}.skillsList`,
                        dragIndex: sIdx,
                      }
                    );
                    if (skillEl.hidden) return null;
                    return (
                      <span key={sIdx} className="text-xs px-2.5 py-1 border" {...skillEl.props}>
                        {skill}
                      </span>
                    );
                  })}
                </div>
              </BlockCard>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const ExperienceBlockView: React.FC<BlockRendererProps<ExperienceBlock>> = ({
  block,
  interactive,
  selectedElementPath,
  onSelectElement,
  onReorderChild,
  showHiddenElements,
}) => {
  const { title, timeline } = block.content;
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
      {timeline.length === 0 ? (
        <EmptySectionState label="Experience entries" />
      ) : (
        <div className="space-y-4">
          {timeline.map((item, idx) => {
            const cardEl = getGranularElementProps(
              ctx,
              `timeline.${idx}`,
              `${item.role || 'Role'} @ ${item.company || 'Company'}`,
              { dragListKey: 'timeline', dragIndex: idx, isContainer: true }
            );
            if (cardEl.hidden) return null;
            const roleEl = getGranularElementProps(ctx, `timeline.${idx}.role`, 'Job Title');
            const companyEl = getGranularElementProps(ctx, `timeline.${idx}.company`, 'Company Name', {
              baseStyle: { color: 'var(--pc-color-primary, #0ea5e9)' },
            });
            const periodEl = getGranularElementProps(ctx, `timeline.${idx}.period`, 'Employment Period');

            return (
              <BlockCard key={`${item.company}-${idx}`} className="space-y-2" {...cardEl.props}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    {!roleEl.hidden && (
                      <h3 className="text-lg font-semibold" {...roleEl.props}>
                        {item.role}
                      </h3>
                    )}
                    {!companyEl.hidden && (
                      <p className="text-sm" {...companyEl.props}>
                        {item.company}
                        {item.location ? ` • ${item.location}` : ''}
                      </p>
                    )}
                  </div>
                  {!periodEl.hidden && (
                    <span className="text-xs font-mono opacity-75" {...periodEl.props}>
                      {item.startDate} — {item.isCurrent ? 'Present' : item.endDate}
                    </span>
                  )}
                </div>
                {item.achievements.length > 0 && (
                  <ul className="list-disc list-inside space-y-1 text-sm opacity-85 pt-1">
                    {item.achievements.map((ach, aIdx) => {
                      const achEl = getGranularElementProps(
                        ctx,
                        `timeline.${idx}.achievements.${aIdx}`,
                        `Responsibility ${aIdx + 1}`,
                        { dragListKey: `timeline.${idx}.achievements`, dragIndex: aIdx }
                      );
                      if (achEl.hidden) return null;
                      return (
                        <li key={aIdx} {...achEl.props}>
                          {ach}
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

export const ContactBlockView: React.FC<BlockRendererProps<ContactBlock>> = ({
  block,
  interactive,
  selectedElementPath,
  onSelectElement,
  onReorderChild,
  showHiddenElements,
}) => {
  const { title, email, phone, location, showContactForm } = block.content;
  const safeEmailUrl = sanitizeSafeUrl(`mailto:${email}`);
  const ctx: GranularContextProps = {
    block,
    interactive,
    selectedElementPath,
    onSelectElement,
    onReorderChild,
    showHiddenElements,
  };
  const emailEl = getGranularElementProps(ctx, 'email', 'Email Address', {
    baseStyle: safeEmailUrl ? { color: 'var(--pc-color-primary, #0ea5e9)' } : undefined,
  });
  const phoneEl = getGranularElementProps(ctx, 'phone', 'Phone Number');
  const locationEl = getGranularElementProps(ctx, 'location', 'Location');
  const formEl = getGranularElementProps(ctx, 'showContactForm', 'Inquiry Notice');

  return (
    <div>
      <BlockHeading title={title} ctx={ctx} />
      <BlockCard className="space-y-3">
        <div className="flex flex-wrap gap-6 text-sm">
          {!emailEl.hidden && (
            <div {...emailEl.props}>
              <span className="block text-xs uppercase opacity-60">Email</span>
              {safeEmailUrl ? (
                <a
                  href={safeEmailUrl}
                  onClick={interactive ? (e) => e.preventDefault() : undefined}
                  className="font-medium hover:underline"
                  style={{ color: emailEl.props.style?.color || 'var(--pc-color-primary, #0ea5e9)' }}
                >
                  {email}
                </a>
              ) : (
                <span>{email}</span>
              )}
            </div>
          )}
          {phone && !phoneEl.hidden && (
            <div {...phoneEl.props}>
              <span className="block text-xs uppercase opacity-60">Phone</span>
              <span>{phone}</span>
            </div>
          )}
          {location && !locationEl.hidden && (
            <div {...locationEl.props}>
              <span className="block text-xs uppercase opacity-60">Location</span>
              <span>{location}</span>
            </div>
          )}
        </div>
        {showContactForm && !formEl.hidden && (
          <div className="pt-2 border-t border-slate-800/60 text-xs opacity-75" {...formEl.props}>
            Direct contact messaging enabled for inquiries to {email}.
          </div>
        )}
      </BlockCard>
    </div>
  );
};
