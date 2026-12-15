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
} from './shared';

export const HeroBlockView: React.FC<BlockRendererProps<HeroBlock | HeaderBlock>> = ({
  block,
}) => {
  const { avatarUrl, fullName, headline, bioShort, socialLinks, ctaButton } = block.content;
  const safeAvatar = sanitizeSafeUrl(avatarUrl);
  const safeCtaUrl = sanitizeSafeUrl(ctaButton?.url);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        {safeAvatar && (
          <img
            src={safeAvatar}
            alt={fullName}
            className="w-20 h-20 object-cover border"
            style={{
              borderRadius: 'var(--pc-border-radius, 8px)',
              borderColor: 'var(--pc-color-primary, #0ea5e9)',
            }}
          />
        )}
        <div className="space-y-1">
          <h1
            className="text-3xl sm:text-4xl font-bold tracking-tight"
            style={{ color: 'var(--pc-color-text, #f8fafc)' }}
          >
            {fullName}
          </h1>
          {headline && (
            <p
              className="text-lg font-medium"
              style={{ color: 'var(--pc-color-primary, #0ea5e9)' }}
            >
              {headline}
            </p>
          )}
        </div>
      </div>

      {bioShort && (
        <p
          className="text-base leading-relaxed max-w-2xl"
          style={{ color: 'var(--pc-color-text, #f8fafc)', opacity: 0.85 }}
        >
          {bioShort}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-2">
        {ctaButton && safeCtaUrl && (
          <a
            href={safeCtaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center px-4 py-2 text-sm font-medium text-white"
            style={{
              backgroundColor: 'var(--pc-color-primary, #0ea5e9)',
              borderRadius: 'var(--pc-border-radius, 8px)',
            }}
          >
            {ctaButton.label}
          </a>
        )}
        {socialLinks.map((link, idx) => {
          const safeUrl = sanitizeSafeUrl(link.url);
          if (!safeUrl) return null;
          return (
            <a
              key={`${link.platform}-${idx}`}
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm underline-offset-4 hover:underline"
              style={{ color: 'var(--pc-color-secondary, #64748b)' }}
            >
              {link.platform}
            </a>
          );
        })}
      </div>
    </div>
  );
};

export const AboutBlockView: React.FC<BlockRendererProps<AboutBlock>> = ({ block }) => {
  const { title, bioParagraphs, highlights } = block.content;

  return (
    <div>
      <BlockHeading title={title} />
      <div className="space-y-3">
        {bioParagraphs.map((paragraph, idx) => (
          <p
            key={idx}
            className="text-base leading-relaxed"
            style={{ color: 'var(--pc-color-text, #f8fafc)', opacity: 0.9 }}
          >
            {paragraph}
          </p>
        ))}
      </div>
      {highlights.length > 0 && (
        <ul className="flex flex-wrap gap-2 mt-4">
          {highlights.map((item, idx) => (
            <li
              key={idx}
              className="text-xs px-3 py-1 border font-medium"
              style={{
                borderRadius: 'var(--pc-border-radius, 8px)',
                borderColor: 'var(--pc-color-primary, #0ea5e9)',
                color: 'var(--pc-color-primary, #0ea5e9)',
              }}
            >
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export const ProjectsBlockView: React.FC<BlockRendererProps<ProjectsBlock>> = ({
  block,
  breakpoint,
}) => {
  const { title, layout, projectsList } = block.content;
  const cols = layout === 'compact' ? 1 : resolveGridColumns(2, breakpoint, block.responsive?.columns);

  return (
    <div>
      <BlockHeading title={title} />
      {projectsList.length === 0 ? (
        <EmptySectionState label="Projects" />
      ) : (
        <div
          className="grid gap-4"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          data-layout={layout}
        >
          {projectsList.map((project) => {
            const safeImg = sanitizeSafeUrl(project.imageUrl);
            const safeDemo = sanitizeSafeUrl(project.demoUrl);
            const safeRepo = sanitizeSafeUrl(project.repoUrl);
            return (
              <BlockCard key={project.id} className="space-y-3">
                {safeImg && (
                  <img
                    src={safeImg}
                    alt={project.title}
                    className="w-full h-40 object-cover"
                    style={{ borderRadius: 'var(--pc-border-radius, 8px)' }}
                  />
                )}
                <h3 className="text-lg font-semibold" style={{ color: 'var(--pc-color-text, #f8fafc)' }}>
                  {project.title}
                </h3>
                <p className="text-sm leading-relaxed opacity-85">{project.description}</p>
                {project.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {project.tags.map((tag, idx) => (
                      <span
                        key={idx}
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
                    {safeDemo && (
                      <a
                        href={safeDemo}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium hover:underline"
                        style={{ color: 'var(--pc-color-primary, #0ea5e9)' }}
                      >
                        Live Demo
                      </a>
                    )}
                    {safeRepo && (
                      <a
                        href={safeRepo}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium hover:underline"
                        style={{ color: 'var(--pc-color-secondary, #64748b)' }}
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
}) => {
  const { title, categories } = block.content;
  const cols = resolveGridColumns(2, breakpoint, block.responsive?.columns);

  return (
    <div>
      <BlockHeading title={title} />
      {categories.length === 0 ? (
        <EmptySectionState label="Skills" />
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {categories.map((cat, idx) => (
            <BlockCard key={`${cat.categoryName}-${idx}`} className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wider opacity-80">
                {cat.categoryName}
              </h3>
              <div className="flex flex-wrap gap-2">
                {cat.skillsList.map((skill, sIdx) => (
                  <span
                    key={sIdx}
                    className="text-xs px-2.5 py-1 border"
                    style={{
                      borderRadius: 'var(--pc-border-radius, 8px)',
                      borderColor: 'rgba(148, 163, 184, 0.25)',
                    }}
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </BlockCard>
          ))}
        </div>
      )}
    </div>
  );
};

export const ExperienceBlockView: React.FC<BlockRendererProps<ExperienceBlock>> = ({ block }) => {
  const { title, timeline } = block.content;

  return (
    <div>
      <BlockHeading title={title} />
      {timeline.length === 0 ? (
        <EmptySectionState label="Experience entries" />
      ) : (
        <div className="space-y-4">
          {timeline.map((item, idx) => (
            <BlockCard key={`${item.company}-${idx}`} className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="text-lg font-semibold">{item.role}</h3>
                  <p className="text-sm" style={{ color: 'var(--pc-color-primary, #0ea5e9)' }}>
                    {item.company}
                    {item.location ? ` • ${item.location}` : ''}
                  </p>
                </div>
                <span className="text-xs font-mono opacity-75">
                  {item.startDate} — {item.isCurrent ? 'Present' : item.endDate}
                </span>
              </div>
              {item.achievements.length > 0 && (
                <ul className="list-disc list-inside space-y-1 text-sm opacity-85 pt-1">
                  {item.achievements.map((ach, aIdx) => (
                    <li key={aIdx}>{ach}</li>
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

export const ContactBlockView: React.FC<BlockRendererProps<ContactBlock>> = ({ block }) => {
  const { title, email, phone, location, showContactForm } = block.content;
  const safeEmailUrl = sanitizeSafeUrl(`mailto:${email}`);

  return (
    <div>
      <BlockHeading title={title} />
      <BlockCard className="space-y-3">
        <div className="flex flex-wrap gap-6 text-sm">
          <div>
            <span className="block text-xs uppercase opacity-60">Email</span>
            {safeEmailUrl ? (
              <a
                href={safeEmailUrl}
                className="font-medium hover:underline"
                style={{ color: 'var(--pc-color-primary, #0ea5e9)' }}
              >
                {email}
              </a>
            ) : (
              <span>{email}</span>
            )}
          </div>
          {phone && (
            <div>
              <span className="block text-xs uppercase opacity-60">Phone</span>
              <span>{phone}</span>
            </div>
          )}
          {location && (
            <div>
              <span className="block text-xs uppercase opacity-60">Location</span>
              <span>{location}</span>
            </div>
          )}
        </div>
        {showContactForm && (
          <div className="pt-2 border-t border-slate-800/60 text-xs opacity-75">
            Direct contact messaging enabled for inquiries to {email}.
          </div>
        )}
      </BlockCard>
    </div>
  );
};
