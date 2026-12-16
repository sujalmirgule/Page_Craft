import { z } from 'zod';

export const OfficialBlockTypeSchema = z.enum([
  'hero',
  'about',
  'projects',
  'skills',
  'experience',
  'contact',
  'education',
  'certifications',
  'services',
  'testimonials',
  'social-links',
  'image-gallery',
  'achievements',
  'rich-text',
]);

export const BlockTypeSchema = z.enum([
  'hero',
  'header',
  'about',
  'projects',
  'skills',
  'experience',
  'contact',
  'education',
  'certifications',
  'services',
  'testimonials',
  'social-links',
  'image-gallery',
  'achievements',
  'rich-text',
]);

export const BlockStylesValidator = z.object({
  backgroundColor: z.string().max(40).optional(),
  textColor: z.string().max(40).optional(),
  textAlign: z.enum(['left', 'center', 'right']).optional(),
  maxWidth: z.string().max(20).optional(),
  borderRadius: z.enum(['none', 'sm', 'md', 'lg', 'full']).optional(),
});

const responsiveNumberSchema = z.object({
  desktop: z.number().min(0).max(400).optional(),
  tablet: z.number().min(0).max(400).optional(),
  mobile: z.number().min(0).max(400).optional(),
});

const responsiveStringSchema = z.object({
  desktop: z.string().max(30).optional(),
  tablet: z.string().max(30).optional(),
  mobile: z.string().max(30).optional(),
});

export const BlockResponsiveValidator = z.object({
  paddingTop: responsiveNumberSchema.optional(),
  paddingBottom: responsiveNumberSchema.optional(),
  fontSize: responsiveStringSchema.optional(),
  columns: z.object({
    desktop: z.number().int().min(1).max(6).optional(),
    tablet: z.number().int().min(1).max(4).optional(),
    mobile: z.number().int().min(1).max(2).optional(),
  }).optional(),
});

export const BlockVisibilityValidator = z.object({
  desktop: z.boolean().optional(),
  tablet: z.boolean().optional(),
  mobile: z.boolean().optional(),
});

export const ElementStyleOverrideValidator = z.object({
  color: z.string().regex(/^#[0-9A-Fa-f]{3,8}$/, 'Color must be a hex string').optional(),
  fontSize: z.enum(['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl']).optional(),
  fontWeight: z.enum(['normal', 'medium', 'semibold', 'bold']).optional(),
  textAlign: z.enum(['left', 'center', 'right']).optional(),
  marginTop: z.number().min(0).max(120).optional(),
  marginBottom: z.number().min(0).max(120).optional(),
  hidden: z.boolean().optional(),
});

export const ElementStylesMapValidator = z.record(
  z.string().min(1),
  ElementStyleOverrideValidator
);

export const BaseBlockSchema = z.object({
  id: z.string().min(1),
  type: BlockTypeSchema,
  order: z.number().int().min(0),
  padding: z.object({
    top: z.number().min(0).max(200),
    bottom: z.number().min(0).max(200),
  }),
  hidden: z.boolean().default(false),
  styles: BlockStylesValidator.optional(),
  responsive: BlockResponsiveValidator.optional(),
  visibility: BlockVisibilityValidator.optional(),
  elementStyles: ElementStylesMapValidator.optional(),
});

export const SafeMediaUrlSchema = z
  .string()
  .url()
  .or(z.string().regex(/^\/(?!\/)[a-zA-Z0-9_./-]+$/, 'Local asset path must start with / and avoid protocol-relative //'));

export const HeroContentValidator = z.object({
  avatarUrl: SafeMediaUrlSchema.optional().or(z.literal('')),
  fullName: z.string().min(1, 'Full name is required').max(100),
  headline: z.string().max(200),
  bioShort: z.string().max(500),
  socialLinks: z.array(z.object({
    platform: z.string().min(1),
    url: z.string().url(),
  })),
  ctaButton: z.object({
    label: z.string().min(1),
    url: z.string().min(1),
  }).optional(),
});

export const HeroBlockSchema = BaseBlockSchema.extend({
  type: z.literal('hero'),
  content: HeroContentValidator,
});

export const HeaderBlockSchema = BaseBlockSchema.extend({
  type: z.literal('header'),
  content: HeroContentValidator,
});

export const AboutBlockSchema = BaseBlockSchema.extend({
  type: z.literal('about'),
  content: z.object({
    title: z.string().min(1).max(100),
    bioParagraphs: z.array(z.string().max(2000)),
    highlights: z.array(z.string().max(100)),
  }),
});

export const ProjectItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(150),
  description: z.string().max(1000),
  imageUrl: SafeMediaUrlSchema.optional().or(z.literal('')),
  tags: z.array(z.string().max(40)),
  demoUrl: z.string().url().optional().or(z.literal('')),
  repoUrl: z.string().url().optional().or(z.literal('')),
});

export const ProjectsBlockSchema = BaseBlockSchema.extend({
  type: z.literal('projects'),
  content: z.object({
    title: z.string().min(1).max(100),
    layout: z.enum(['grid', 'cards', 'compact']).default('grid'),
    projectsList: z.array(ProjectItemSchema),
  }),
});

export const SkillsBlockSchema = BaseBlockSchema.extend({
  type: z.literal('skills'),
  content: z.object({
    title: z.string().min(1).max(100),
    categories: z.array(z.object({
      categoryName: z.string().min(1).max(60),
      skillsList: z.array(z.string().min(1).max(50)),
    })),
  }),
});

export const ExperienceBlockSchema = BaseBlockSchema.extend({
  type: z.literal('experience'),
  content: z.object({
    title: z.string().min(1).max(100),
    timeline: z.array(z.object({
      role: z.string().min(1).max(100),
      company: z.string().min(1).max(100),
      location: z.string().max(100).optional(),
      startDate: z.string().min(1),
      endDate: z.string().min(1),
      isCurrent: z.boolean(),
      achievements: z.array(z.string().max(500)),
    })),
  }),
});

export const ContactBlockSchema = BaseBlockSchema.extend({
  type: z.literal('contact'),
  content: z.object({
    title: z.string().min(1).max(100),
    email: z.string().email(),
    phone: z.string().max(30).optional(),
    location: z.string().max(100).optional(),
    showContactForm: z.boolean().default(true),
  }),
});

export const EducationBlockSchema = BaseBlockSchema.extend({
  type: z.literal('education'),
  content: z.object({
    title: z.string().min(1).max(100),
    entries: z.array(z.object({
      id: z.string().min(1),
      institution: z.string().min(1).max(150),
      degree: z.string().min(1).max(150),
      fieldOfStudy: z.string().max(150).optional(),
      startDate: z.string().min(1),
      endDate: z.string().min(1),
      grade: z.string().max(40).optional(),
      highlights: z.array(z.string().max(300)),
    })),
  }),
});

export const CertificationsBlockSchema = BaseBlockSchema.extend({
  type: z.literal('certifications'),
  content: z.object({
    title: z.string().min(1).max(100),
    items: z.array(z.object({
      id: z.string().min(1),
      name: z.string().min(1).max(150),
      issuer: z.string().min(1).max(150),
      issueDate: z.string().min(1),
      expiryDate: z.string().optional(),
      credentialId: z.string().max(100).optional(),
      credentialUrl: z.string().url().optional().or(z.literal('')),
    })),
  }),
});

export const ServicesBlockSchema = BaseBlockSchema.extend({
  type: z.literal('services'),
  content: z.object({
    title: z.string().min(1).max(100),
    servicesList: z.array(z.object({
      id: z.string().min(1),
      name: z.string().min(1).max(120),
      description: z.string().max(1000),
      priceLabel: z.string().max(60).optional(),
      deliverables: z.array(z.string().max(200)),
    })),
  }),
});

export const TestimonialsBlockSchema = BaseBlockSchema.extend({
  type: z.literal('testimonials'),
  content: z.object({
    title: z.string().min(1).max(100),
    items: z.array(z.object({
      id: z.string().min(1),
      authorName: z.string().min(1).max(100),
      authorRole: z.string().min(1).max(100),
      company: z.string().max(100).optional(),
      quote: z.string().min(1).max(1000),
      avatarUrl: SafeMediaUrlSchema.optional().or(z.literal('')),
      rating: z.number().int().min(1).max(5).optional(),
    })),
  }),
});

export const SocialLinksBlockSchema = BaseBlockSchema.extend({
  type: z.literal('social-links'),
  content: z.object({
    title: z.string().min(1).max(100),
    layout: z.enum(['row', 'grid', 'pills']).default('pills'),
    links: z.array(z.object({
      platform: z.string().min(1).max(50),
      url: z.string().url(),
      label: z.string().max(60).optional(),
    })),
  }),
});

export const ImageGalleryBlockSchema = BaseBlockSchema.extend({
  type: z.literal('image-gallery'),
  content: z.object({
    title: z.string().min(1).max(100),
    columns: z.union([z.literal(2), z.literal(3), z.literal(4)]).default(3),
    images: z.array(z.object({
      id: z.string().min(1),
      url: SafeMediaUrlSchema,
      alt: z.string().max(200),
      caption: z.string().max(300).optional(),
    })),
  }),
});

export const AchievementsBlockSchema = BaseBlockSchema.extend({
  type: z.literal('achievements'),
  content: z.object({
    title: z.string().min(1).max(100),
    items: z.array(z.object({
      id: z.string().min(1),
      title: z.string().min(1).max(150),
      issuer: z.string().max(120).optional(),
      date: z.string().max(40).optional(),
      description: z.string().max(600),
    })),
  }),
});

export const RichTextBlockSchema = BaseBlockSchema.extend({
  type: z.literal('rich-text'),
  content: z.object({
    title: z.string().max(100).optional(),
    body: z.string().min(1).max(20000),
    format: z.enum(['markdown', 'plain']).default('markdown'),
  }),
});

export const BlockSchemaValidator = z.discriminatedUnion('type', [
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
]);

export const PageSchemaValidator = z.object({
  id: z.string().min(1),
  slug: z.string().max(80),
  title: z.string().min(1).max(100),
  isHomePage: z.boolean(),
  isVisible: z.boolean().default(true),
  seoDescription: z.string().max(300).optional(),
  blocks: z.array(BlockSchemaValidator),
});

export const PortfolioDocumentValidator = z.object({
  id: z.string().min(1),
  schemaVersion: z.number().int().min(1),
  ownerId: z.string().min(1),
  workspaceId: z.string().min(1),
  slug: z.string().regex(/^[a-z0-9-]+$/, 'Slug must only contain lowercase alphanumeric characters and hyphens'),
  title: z.string().min(1).max(120),
  isPublished: z.boolean(),
  publishedAt: z.string().datetime().optional(),
  settings: z.object({
    faviconUrl: z.string().url().optional(),
    googleAnalyticsId: z.string().max(40).optional(),
    allowSearchIndexing: z.boolean().default(true),
  }),
  seo: z.object({
    metaTitle: z.string().max(120),
    metaDescription: z.string().max(300),
    ogImageUrl: z.string().url().optional(),
  }),
  theme: z.object({
    fontFamily: z.string(),
    colorPalette: z.object({
      primary: z.string(),
      secondary: z.string(),
      background: z.string(),
      surface: z.string(),
      text: z.string(),
    }),
    borderRadius: z.enum(['none', 'sm', 'md', 'lg', 'full']),
    darkMode: z.boolean(),
  }),
  navigation: z.object({
    showNavbar: z.boolean(),
    sticky: z.boolean(),
    links: z.array(z.object({
      label: z.string(),
      pageId: z.string(),
    })),
  }),
  pages: z.array(PageSchemaValidator),
  createdAt: z.string(),
  updatedAt: z.string(),
});

// Auth Validators
export const UserRegisterValidator = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128, 'Password cannot exceed 128 characters'),
  name: z.string().min(2, 'Name must be at least 2 characters').max(60),
});

export const UserLoginValidator = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required').max(128, 'Password cannot exceed 128 characters'),
});

export const SLUG_MIN_LENGTH = 3;
export const SLUG_MAX_LENGTH = 50;
export const PORTFOLIO_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const RESERVED_SLUGS = [
  'api',
  'auth',
  'admin',
  'app',
  'login',
  'register',
  'dashboard',
  'settings',
  'portfolio',
  'portfolios',
  'workspace',
  'workspaces',
  'health',
  'version',
  'static',
  'assets',
  'public',
  'showcase',
  'pricing',
  'templates',
  'designs',
  'themes',
  'billing',
  'preview',
  'explore',
  'docs',
  'support',
  'terms',
  'privacy',
  'favicon.ico',
  'robots.txt',
  'sitemap.xml',
] as const;

export function isReservedSlug(slug: string): boolean {
  const normalized = slug.toLowerCase().trim();
  return (RESERVED_SLUGS as readonly string[]).includes(normalized);
}

/**
 * Normalizes user-provided slug input into a canonical URL-safe lowercase hyphenated slug.
 */
export function normalizeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export interface SlugValidationResult {
  valid: boolean;
  normalized: string;
  code?: 'INVALID_SLUG' | 'RESERVED_SLUG';
  error?: string;
}

/**
 * Validates and normalizes a portfolio slug against format, length, and reserved-route rules.
 */
export function validatePortfolioSlug(raw: string): SlugValidationResult {
  const trimmed = raw.toLowerCase().trim();
  if (trimmed.length < SLUG_MIN_LENGTH || trimmed.length > SLUG_MAX_LENGTH) {
    return {
      valid: false,
      normalized: trimmed,
      code: 'INVALID_SLUG',
      error: `Slug must be between ${SLUG_MIN_LENGTH} and ${SLUG_MAX_LENGTH} characters`,
    };
  }

  if (!PORTFOLIO_SLUG_REGEX.test(trimmed)) {
    return {
      valid: false,
      normalized: trimmed,
      code: 'INVALID_SLUG',
      error: 'Slug must contain lowercase alphanumeric segments separated by single hyphens',
    };
  }

  if (isReservedSlug(trimmed)) {
    return {
      valid: false,
      normalized: trimmed,
      code: 'RESERVED_SLUG',
      error: `Slug '${trimmed}' is a reserved system path and cannot be used for a portfolio`,
    };
  }

  return {
    valid: true,
    normalized: trimmed,
  };
}

/**
 * Deterministically builds a valid, bounded (< 50 chars) duplicate slug candidate.
 */
export function buildUniqueSlugCandidate(baseSlug: string, attempt = 0): string {
  const cleanBase = normalizeSlug(baseSlug) || 'portfolio';
  const suffix = attempt <= 0 ? '-copy' : `-copy-${attempt + 1}`;
  const maxBaseLength = Math.max(1, SLUG_MAX_LENGTH - suffix.length);
  const clippedBase = cleanBase.slice(0, maxBaseLength).replace(/-+$/g, '') || 'p';
  return `${clippedBase}${suffix}`;
}

export const HexColorSchema = z
  .string()
  .regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/, 'Must be a valid hex color (e.g. #0ea5e9)');

export const FontFamilySchema = z
  .string()
  .min(1, 'Font family cannot be empty')
  .max(100, 'Font family cannot exceed 100 characters')
  .regex(/^[a-zA-Z0-9\s,'"-]+$/, 'Font family contains unsupported characters');

export const ColorPalettePatchValidator = z.object({
  primary: HexColorSchema.optional(),
  secondary: HexColorSchema.optional(),
  background: HexColorSchema.optional(),
  surface: HexColorSchema.optional(),
  text: HexColorSchema.optional(),
});

export const ColorPaletteFullValidator = z.object({
  primary: HexColorSchema,
  secondary: HexColorSchema,
  background: HexColorSchema,
  surface: HexColorSchema,
  text: HexColorSchema,
});

export const ThemePatchValidator = z.object({
  fontFamily: FontFamilySchema.optional(),
  colorPalette: ColorPaletteFullValidator.optional(),
  borderRadius: z.enum(['none', 'sm', 'md', 'lg', 'full']).optional(),
  darkMode: z.boolean().optional(),
});

export const ThemeApplyValidator = z
  .object({
    presetId: z.string().min(1).max(60).optional(),
    fontFamily: FontFamilySchema.optional(),
    colorPalette: ColorPalettePatchValidator.optional(),
    borderRadius: z.enum(['none', 'sm', 'md', 'lg', 'full']).optional(),
    darkMode: z.boolean().optional(),
  })
  .refine(
    (val) =>
      val.presetId !== undefined ||
      val.fontFamily !== undefined ||
      val.colorPalette !== undefined ||
      val.borderRadius !== undefined ||
      val.darkMode !== undefined,
    { message: 'At least one theme field or presetId must be provided' }
  );

export const PortfolioSlugFieldSchema = z
  .string()
  .min(SLUG_MIN_LENGTH, `Slug must be at least ${SLUG_MIN_LENGTH} characters`)
  .max(SLUG_MAX_LENGTH, `Slug cannot exceed ${SLUG_MAX_LENGTH} characters`)
  .regex(
    PORTFOLIO_SLUG_REGEX,
    'Slug must contain lowercase alphanumeric characters separated by single hyphens'
  );

export const PortfolioCreateValidator = z.object({
  workspaceId: z.string().min(1, 'Workspace ID is required'),
  title: z.string().min(1, 'Title is required').max(120),
  slug: PortfolioSlugFieldSchema,
  theme: ThemePatchValidator.optional(),
  seo: z
    .object({
      metaTitle: z.string().max(120).optional(),
      metaDescription: z.string().max(300).optional(),
      ogImageUrl: z.string().url().optional().or(z.literal('')),
    })
    .optional(),
});

export const PortfolioUpdateValidator = z.object({
  title: z.string().min(1).max(120).optional(),
  slug: PortfolioSlugFieldSchema.optional(),
  seo: z
    .object({
      metaTitle: z.string().max(120).optional(),
      metaDescription: z.string().max(300).optional(),
      ogImageUrl: SafeMediaUrlSchema.optional().or(z.literal('')),
    })
    .optional(),
  settings: z
    .object({
      faviconUrl: SafeMediaUrlSchema.optional().or(z.literal('')),
      googleAnalyticsId: z.string().max(40).optional().or(z.literal('')),
      allowSearchIndexing: z.boolean().optional(),
    })
    .optional(),
  theme: ThemePatchValidator.optional(),
});

export const PortfolioDuplicateValidator = z.object({
  title: z.string().min(1, 'Title cannot be empty').max(120, 'Title cannot exceed 120 characters').optional(),
  slug: PortfolioSlugFieldSchema.optional(),
  workspaceId: z.string().min(1, 'Workspace ID cannot be empty').optional(),
});

export const SlugReservationValidator = z.object({
  slug: PortfolioSlugFieldSchema,
});

export const PageCreateValidator = z.object({
  title: z.string().min(1, 'Page title is required').max(100, 'Page title cannot exceed 100 characters'),
  slug: z
    .string()
    .max(80, 'Page slug cannot exceed 80 characters')
    .regex(/^[a-z0-9-]*$/, 'Slug must only contain lowercase alphanumeric characters and hyphens')
    .optional()
    .default(''),
  isHomePage: z.boolean().optional().default(false),
  isVisible: z.boolean().optional().default(true),
  seoDescription: z.string().max(300, 'SEO description cannot exceed 300 characters').optional(),
});

export const PageUpdateValidator = z.object({
  title: z.string().min(1, 'Page title cannot be empty').max(100, 'Page title cannot exceed 100 characters').optional(),
  slug: z
    .string()
    .max(80, 'Page slug cannot exceed 80 characters')
    .regex(/^[a-z0-9-]*$/, 'Slug must only contain lowercase alphanumeric characters and hyphens')
    .optional(),
  isHomePage: z.boolean().optional(),
  isVisible: z.boolean().optional(),
  seoDescription: z.string().max(300, 'SEO description cannot exceed 300 characters').optional(),
});

export const PageReorderValidator = z.object({
  pageIds: z.array(z.string().min(1)).min(1, 'pageIds array cannot be empty'),
});

export const NavigationLinkValidator = z.object({
  label: z.string().min(1, 'Navigation label is required').max(50, 'Navigation label cannot exceed 50 characters'),
  pageId: z.string().min(1, 'pageId is required'),
});

export const NavigationUpdateValidator = z.object({
  showNavbar: z.boolean().optional(),
  sticky: z.boolean().optional(),
  links: z.array(NavigationLinkValidator).optional(),
});

export const NavigationReorderValidator = z.object({
  links: z.array(NavigationLinkValidator).optional(),
  pageIds: z.array(z.string().min(1)).optional(),
});

export const BlockCreateValidator = z.object({
  type: BlockTypeSchema,
  content: z.record(z.any()).optional(),
  padding: z.object({
    top: z.number().min(0).max(200),
    bottom: z.number().min(0).max(200),
  }).optional(),
  hidden: z.boolean().optional().default(false),
  styles: BlockStylesValidator.optional(),
  responsive: BlockResponsiveValidator.optional(),
  visibility: BlockVisibilityValidator.optional(),
  elementStyles: ElementStylesMapValidator.optional(),
  position: z.number().int().min(0).optional(),
});

export const BlockUpdateValidator = z.object({
  content: z.record(z.any()).optional(),
  padding: z.object({
    top: z.number().min(0).max(200).optional(),
    bottom: z.number().min(0).max(200).optional(),
  }).optional(),
  hidden: z.boolean().optional(),
  styles: BlockStylesValidator.optional(),
  responsive: BlockResponsiveValidator.optional(),
  visibility: BlockVisibilityValidator.optional(),
  elementStyles: ElementStylesMapValidator.optional(),
});

export const BlockReorderValidator = z.object({
  blockIds: z.array(z.string().min(1)).min(1).optional(),
  startIndex: z.number().int().min(0).optional(),
  endIndex: z.number().int().min(0).optional(),
}).refine(
  (data) => Boolean(data.blockIds) || (typeof data.startIndex === 'number' && typeof data.endIndex === 'number'),
  { message: 'Either blockIds array or startIndex and endIndex must be provided' }
);


