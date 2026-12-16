import type React from 'react';
import type { z } from 'zod';
import type { BlockSchema, BlockType } from '@pagecraft/types';
import {
  HeroBlockSchema,
  HeaderBlockSchema,
  AboutBlockSchema,
  ProjectsBlockSchema,
  SkillsBlockSchema,
  ExperienceBlockSchema,
  ContactBlockSchema,
  EducationBlockSchema,
  CertificationsBlockSchema,
  ServicesBlockSchema,
  TestimonialsBlockSchema,
  SocialLinksBlockSchema,
  ImageGalleryBlockSchema,
  AchievementsBlockSchema,
  RichTextBlockSchema,
  ResumeIntegrationBlockSchema,
} from '@pagecraft/validation';
import {
  createDefaultHeroBlock,
  createDefaultHeaderBlock,
  createDefaultAboutBlock,
  createDefaultProjectsBlock,
  createDefaultSkillsBlock,
  createDefaultExperienceBlock,
  createDefaultContactBlock,
  createDefaultEducationBlock,
  createDefaultCertificationsBlock,
  createDefaultServicesBlock,
  createDefaultTestimonialsBlock,
  createDefaultSocialLinksBlock,
  createDefaultImageGalleryBlock,
  createDefaultAchievementsBlock,
  createDefaultRichTextBlock,
  createDefaultResumeIntegrationBlock,
} from '@pagecraft/schema';
import {
  HeroBlockView,
  AboutBlockView,
  ProjectsBlockView,
  SkillsBlockView,
  ExperienceBlockView,
  ContactBlockView,
} from '../blocks/CoreBlocks';
import {
  EducationBlockView,
  CertificationsBlockView,
  ServicesBlockView,
  TestimonialsBlockView,
  SocialLinksBlockView,
  ImageGalleryBlockView,
  AchievementsBlockView,
  RichTextBlockView,
} from '../blocks/ExtendedBlocks';
import { ResumeIntegrationBlockView } from '../blocks/ResumeIntegrationBlock';
import type {
  BlockCategory,
  BlockRendererProps,
  BlockValidationResult,
  ComponentDefinition,
  ResponsiveRules,
} from './types';

export * from './types';

const STANDARD_RESPONSIVE_RULES: ResponsiveRules = {
  supportedBreakpoints: ['desktop', 'tablet', 'mobile'],
  supportsHideOnBreakpoint: true,
};

function makeZodValidator(schema: z.ZodTypeAny) {
  return (block: unknown): BlockValidationResult => {
    const parsed = schema.safeParse(block);
    if (parsed.success) {
      return { valid: true, errors: [] };
    }
    return {
      valid: false,
      errors: parsed.error.issues.map((issue) =>
        issue.path.length > 0 ? `${issue.path.join('.')}: ${issue.message}` : issue.message
      ),
    };
  };
}

function defineComponent<TBlock extends BlockSchema>(config: {
  type: TBlock['type'];
  version?: number;
  label: string;
  description: string;
  category: BlockCategory;
  isAlias?: boolean;
  isExtension?: boolean;
  defaultProps: (id: string, order?: number) => TBlock;
  schema: z.ZodTypeAny;
  renderer: React.ComponentType<BlockRendererProps<TBlock>>;
  responsiveRules?: ResponsiveRules;
}): ComponentDefinition<TBlock> {
  const withOrder = (id: string, order?: number): TBlock => {
    const base = config.defaultProps(id);
    return typeof order === 'number' ? { ...base, order } : base;
  };

  return {
    type: config.type,
    version: config.version ?? 1,
    label: config.label,
    description: config.description,
    category: config.category,
    isAlias: config.isAlias,
    isExtension: config.isExtension,
    defaultProps: withOrder,
    schema: config.schema,
    renderer: config.renderer,
    responsiveRules: config.responsiveRules ?? STANDARD_RESPONSIVE_RULES,
    validation: makeZodValidator(config.schema),
  };
}

export const COMPONENT_REGISTRY: Record<BlockType, ComponentDefinition<any>> = {
  hero: defineComponent({
    type: 'hero',
    label: 'Hero',
    description: 'Primary profile banner with name, headline, bio, social links, and CTA.',
    category: 'header',
    defaultProps: createDefaultHeroBlock,
    schema: HeroBlockSchema,
    renderer: HeroBlockView,
  }),
  header: defineComponent({
    type: 'header',
    label: 'Hero (Legacy Header)',
    description: 'Backwards-compatible header block rendered through the Hero renderer.',
    category: 'header',
    isAlias: true,
    defaultProps: createDefaultHeaderBlock,
    schema: HeaderBlockSchema,
    renderer: HeroBlockView,
  }),
  about: defineComponent({
    type: 'about',
    label: 'About',
    description: 'Personal narrative paragraphs and key career highlights.',
    category: 'profile',
    defaultProps: createDefaultAboutBlock,
    schema: AboutBlockSchema,
    renderer: AboutBlockView,
  }),
  projects: defineComponent({
    type: 'projects',
    label: 'Projects',
    description: 'Showcase of engineering, product, or creative projects.',
    category: 'showcase',
    defaultProps: createDefaultProjectsBlock,
    schema: ProjectsBlockSchema,
    renderer: ProjectsBlockView,
    responsiveRules: {
      supportedBreakpoints: ['desktop', 'tablet', 'mobile'],
      supportsHideOnBreakpoint: true,
      defaultColumns: { desktop: 2, tablet: 2, mobile: 1 },
    },
  }),
  skills: defineComponent({
    type: 'skills',
    label: 'Skills',
    description: 'Categorized technical and domain skill matrix.',
    category: 'profile',
    defaultProps: createDefaultSkillsBlock,
    schema: SkillsBlockSchema,
    renderer: SkillsBlockView,
    responsiveRules: {
      supportedBreakpoints: ['desktop', 'tablet', 'mobile'],
      supportsHideOnBreakpoint: true,
      defaultColumns: { desktop: 2, tablet: 2, mobile: 1 },
    },
  }),
  experience: defineComponent({
    type: 'experience',
    label: 'Experience',
    description: 'Chronological work history and measurable achievements.',
    category: 'credentials',
    defaultProps: createDefaultExperienceBlock,
    schema: ExperienceBlockSchema,
    renderer: ExperienceBlockView,
  }),
  contact: defineComponent({
    type: 'contact',
    label: 'Contact',
    description: 'Direct contact details, location, and inquiry prompt.',
    category: 'engagement',
    defaultProps: createDefaultContactBlock,
    schema: ContactBlockSchema,
    renderer: ContactBlockView,
  }),
  education: defineComponent({
    type: 'education',
    label: 'Education',
    description: 'Academic degrees, institutions, and honors.',
    category: 'credentials',
    defaultProps: createDefaultEducationBlock,
    schema: EducationBlockSchema,
    renderer: EducationBlockView,
  }),
  certifications: defineComponent({
    type: 'certifications',
    label: 'Certifications',
    description: 'Verified professional certifications and credential links.',
    category: 'credentials',
    defaultProps: createDefaultCertificationsBlock,
    schema: CertificationsBlockSchema,
    renderer: CertificationsBlockView,
    responsiveRules: {
      supportedBreakpoints: ['desktop', 'tablet', 'mobile'],
      supportsHideOnBreakpoint: true,
      defaultColumns: { desktop: 2, tablet: 2, mobile: 1 },
    },
  }),
  services: defineComponent({
    type: 'services',
    label: 'Services',
    description: 'Consulting offerings, pricing labels, and deliverables.',
    category: 'showcase',
    defaultProps: createDefaultServicesBlock,
    schema: ServicesBlockSchema,
    renderer: ServicesBlockView,
    responsiveRules: {
      supportedBreakpoints: ['desktop', 'tablet', 'mobile'],
      supportsHideOnBreakpoint: true,
      defaultColumns: { desktop: 2, tablet: 2, mobile: 1 },
    },
  }),
  testimonials: defineComponent({
    type: 'testimonials',
    label: 'Testimonials',
    description: 'Client and peer endorsements with optional star ratings.',
    category: 'engagement',
    defaultProps: createDefaultTestimonialsBlock,
    schema: TestimonialsBlockSchema,
    renderer: TestimonialsBlockView,
    responsiveRules: {
      supportedBreakpoints: ['desktop', 'tablet', 'mobile'],
      supportsHideOnBreakpoint: true,
      defaultColumns: { desktop: 2, tablet: 2, mobile: 1 },
    },
  }),
  'social-links': defineComponent({
    type: 'social-links',
    label: 'Social Links',
    description: 'Dedicated directory of external developer and social profiles.',
    category: 'engagement',
    defaultProps: createDefaultSocialLinksBlock,
    schema: SocialLinksBlockSchema,
    renderer: SocialLinksBlockView,
  }),
  'image-gallery': defineComponent({
    type: 'image-gallery',
    label: 'Image Gallery',
    description: 'Responsive multi-column visual gallery with captions.',
    category: 'showcase',
    defaultProps: createDefaultImageGalleryBlock,
    schema: ImageGalleryBlockSchema,
    renderer: ImageGalleryBlockView,
    responsiveRules: {
      supportedBreakpoints: ['desktop', 'tablet', 'mobile'],
      supportsHideOnBreakpoint: true,
      defaultColumns: { desktop: 3, tablet: 2, mobile: 1 },
    },
  }),
  achievements: defineComponent({
    type: 'achievements',
    label: 'Achievements',
    description: 'Awards, honors, speaking engagements, and milestones.',
    category: 'credentials',
    defaultProps: createDefaultAchievementsBlock,
    schema: AchievementsBlockSchema,
    renderer: AchievementsBlockView,
  }),
  'rich-text': defineComponent({
    type: 'rich-text',
    label: 'Rich Text',
    description: 'Flexible long-form essays, technical notes, and custom prose.',
    category: 'content',
    defaultProps: createDefaultRichTextBlock,
    schema: RichTextBlockSchema,
    renderer: RichTextBlockView,
  }),
  'resume-integration': defineComponent({
    type: 'resume-integration',
    label: 'Resume Integration',
    description: 'Connect an authorized Download, Online, or Embedded resume preview.',
    category: 'integrations',
    isExtension: true,
    defaultProps: createDefaultResumeIntegrationBlock,
    schema: ResumeIntegrationBlockSchema,
    renderer: ResumeIntegrationBlockView,
  }),
};

/**
 * Authoritative ordered list of the 14 official Pagecraft block definitions (excludes legacy alias & product extensions)
 */
export const OFFICIAL_COMPONENT_LIST: readonly ComponentDefinition[] = Object.values(
  COMPONENT_REGISTRY
).filter((def) => !def.isAlias && !def.isExtension);

export const EXTENDED_COMPONENT_LIST: readonly ComponentDefinition[] = Object.values(
  COMPONENT_REGISTRY
).filter((def) => !def.isAlias);

export function hasComponentDefinition(type: string): type is BlockType {
  return Object.prototype.hasOwnProperty.call(COMPONENT_REGISTRY, type);
}

export function getComponentDefinition(type: string): ComponentDefinition | undefined {
  if (!hasComponentDefinition(type)) return undefined;
  return COMPONENT_REGISTRY[type];
}

export function validateRegisteredBlock(block: unknown): BlockValidationResult {
  if (!block || typeof block !== 'object') {
    return { valid: false, errors: ['Block must be a non-null object'] };
  }
  const type = (block as { type?: unknown }).type;
  if (typeof type !== 'string') {
    return { valid: false, errors: ['Block type must be a string'] };
  }
  const def = getComponentDefinition(type);
  if (!def) {
    return { valid: false, errors: [`Unsupported block type: ${type}`] };
  }
  return def.validation(block);
}

export function createRegisteredBlock(type: BlockType, id: string, order?: number): BlockSchema {
  const def = getComponentDefinition(type);
  if (!def) {
    throw new Error(`Unsupported block type: ${type}`);
  }
  return def.defaultProps(id, order);
}
