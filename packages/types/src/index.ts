// ==========================================
// PAGECRAFT AUTHORITATIVE TYPE SYSTEM
// ==========================================

export type PlanTier = 'free' | 'pro' | 'business';

export type WorkspaceRole = 'owner' | 'editor' | 'viewer';

export type UserRole = 'user' | 'super_admin' | 'admin';

export interface OAuthProviders {
  googleId?: string;
  githubId?: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  plan: PlanTier;
  role: UserRole;
  tokenVersion?: number;
  oauthProviders?: OAuthProviders;
  razorpayCustomerId?: string;
  subscriptionExpiresAt?: string;
  onboardingCompleted?: boolean;
  onboardingDismissed?: boolean;
  onboardingStep?: number;
  preferredLanguage?: 'auto' | 'en' | 'hi' | 'hinglish';
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  userId: string;
  role: WorkspaceRole;
  joinedAt: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  members: WorkspaceMember[];
  createdAt: string;
  updatedAt: string;
}

// ------------------------------------------
// Portfolio Document Structure
// ------------------------------------------

export interface ThemeConfig {
  fontFamily: string;
  colorPalette: {
    primary: string;
    secondary: string;
    background: string;
    surface: string;
    text: string;
  };
  borderRadius: 'none' | 'sm' | 'md' | 'lg' | 'full';
  darkMode: boolean;
}

export interface SeoConfig {
  metaTitle: string;
  metaDescription: string;
  ogImageUrl?: string;
}

export interface SettingsConfig {
  faviconUrl?: string;
  googleAnalyticsId?: string;
  allowSearchIndexing: boolean;
}

export interface NavigationConfig {
  showNavbar: boolean;
  sticky: boolean;
  links: Array<{ label: string; pageId: string }>;
}

export interface CustomDomainConfig {
  domain: string;
  verified: boolean;
  sslActive: boolean;
}

// ------------------------------------------
// Polymorphic Content Blocks
// ------------------------------------------

export type OfficialBlockType =
  | 'hero'
  | 'about'
  | 'projects'
  | 'skills'
  | 'experience'
  | 'contact'
  | 'education'
  | 'certifications'
  | 'services'
  | 'testimonials'
  | 'social-links'
  | 'image-gallery'
  | 'achievements'
  | 'rich-text';

export type BlockType = OfficialBlockType | 'header';

export type BreakpointKey = 'desktop' | 'tablet' | 'mobile';

export type ResponsiveValue<T> = {
  desktop?: T;
  tablet?: T;
  mobile?: T;
};

export interface BlockStyles {
  backgroundColor?: string;
  textColor?: string;
  textAlign?: 'left' | 'center' | 'right';
  maxWidth?: string;
  borderRadius?: 'none' | 'sm' | 'md' | 'lg' | 'full';
}

export interface BlockResponsiveConfig {
  paddingTop?: ResponsiveValue<number>;
  paddingBottom?: ResponsiveValue<number>;
  fontSize?: ResponsiveValue<string>;
  columns?: ResponsiveValue<number>;
}

export interface BlockVisibilityConfig {
  desktop?: boolean;
  tablet?: boolean;
  mobile?: boolean;
}

export interface ElementStyleOverride {
  color?: string;
  fontSize?: 'xs' | 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl';
  fontWeight?: 'normal' | 'medium' | 'semibold' | 'bold';
  textAlign?: 'left' | 'center' | 'right';
  marginTop?: number;
  marginBottom?: number;
  hidden?: boolean;
}

export interface BaseBlock {
  id: string;
  type: BlockType;
  order: number;
  padding: { top: number; bottom: number };
  hidden: boolean;
  styles?: BlockStyles;
  responsive?: BlockResponsiveConfig;
  visibility?: BlockVisibilityConfig;
  elementStyles?: Record<string, ElementStyleOverride>;
}

export interface HeroContent {
  avatarUrl?: string;
  fullName: string;
  headline: string;
  bioShort: string;
  socialLinks: Array<{ platform: string; url: string }>;
  ctaButton?: { label: string; url: string };
}

export interface HeroBlock extends BaseBlock {
  type: 'hero';
  content: HeroContent;
}

export interface HeaderBlock extends BaseBlock {
  type: 'header';
  content: HeroContent;
}

export interface AboutBlock extends BaseBlock {
  type: 'about';
  content: {
    title: string;
    bioParagraphs: string[];
    highlights: string[];
  };
}

export interface ProjectItem {
  id: string;
  title: string;
  description: string;
  imageUrl?: string;
  tags: string[];
  demoUrl?: string;
  repoUrl?: string;
}

export interface ProjectsBlock extends BaseBlock {
  type: 'projects';
  content: {
    title: string;
    layout: 'grid' | 'cards' | 'compact';
    projectsList: ProjectItem[];
  };
}

export interface SkillCategory {
  categoryName: string;
  skillsList: string[];
}

export interface SkillsBlock extends BaseBlock {
  type: 'skills';
  content: {
    title: string;
    categories: SkillCategory[];
  };
}

export interface ExperienceItem {
  role: string;
  company: string;
  location?: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  achievements: string[];
}

export interface ExperienceBlock extends BaseBlock {
  type: 'experience';
  content: {
    title: string;
    timeline: ExperienceItem[];
  };
}

export interface ContactBlock extends BaseBlock {
  type: 'contact';
  content: {
    title: string;
    email: string;
    phone?: string;
    location?: string;
    showContactForm: boolean;
  };
}

export interface EducationItem {
  id: string;
  institution: string;
  degree: string;
  fieldOfStudy?: string;
  startDate: string;
  endDate: string;
  grade?: string;
  highlights: string[];
}

export interface EducationBlock extends BaseBlock {
  type: 'education';
  content: {
    title: string;
    entries: EducationItem[];
  };
}

export interface CertificationItem {
  id: string;
  name: string;
  issuer: string;
  issueDate: string;
  expiryDate?: string;
  credentialId?: string;
  credentialUrl?: string;
}

export interface CertificationsBlock extends BaseBlock {
  type: 'certifications';
  content: {
    title: string;
    items: CertificationItem[];
  };
}

export interface ServiceItem {
  id: string;
  name: string;
  description: string;
  priceLabel?: string;
  deliverables: string[];
}

export interface ServicesBlock extends BaseBlock {
  type: 'services';
  content: {
    title: string;
    servicesList: ServiceItem[];
  };
}

export interface TestimonialItem {
  id: string;
  authorName: string;
  authorRole: string;
  company?: string;
  quote: string;
  avatarUrl?: string;
  rating?: number;
}

export interface TestimonialsBlock extends BaseBlock {
  type: 'testimonials';
  content: {
    title: string;
    items: TestimonialItem[];
  };
}

export interface SocialLinkItem {
  platform: string;
  url: string;
  label?: string;
}

export interface SocialLinksBlock extends BaseBlock {
  type: 'social-links';
  content: {
    title: string;
    layout: 'row' | 'grid' | 'pills';
    links: SocialLinkItem[];
  };
}

export interface GalleryImageItem {
  id: string;
  url: string;
  alt: string;
  caption?: string;
}

export interface ImageGalleryBlock extends BaseBlock {
  type: 'image-gallery';
  content: {
    title: string;
    columns: 2 | 3 | 4;
    images: GalleryImageItem[];
  };
}

export interface AchievementItem {
  id: string;
  title: string;
  issuer?: string;
  date?: string;
  description: string;
}

export interface AchievementsBlock extends BaseBlock {
  type: 'achievements';
  content: {
    title: string;
    items: AchievementItem[];
  };
}

export interface RichTextBlock extends BaseBlock {
  type: 'rich-text';
  content: {
    title?: string;
    body: string;
    format: 'markdown' | 'plain';
  };
}

export type BlockSchema =
  | HeroBlock
  | HeaderBlock
  | AboutBlock
  | ProjectsBlock
  | SkillsBlock
  | ExperienceBlock
  | ContactBlock
  | EducationBlock
  | CertificationsBlock
  | ServicesBlock
  | TestimonialsBlock
  | SocialLinksBlock
  | ImageGalleryBlock
  | AchievementsBlock
  | RichTextBlock;

export interface PageSchema {
  id: string;
  slug: string;
  title: string;
  isHomePage: boolean;
  isVisible: boolean;
  seoDescription?: string;
  blocks: BlockSchema[];
}

export interface PortfolioDocument {
  id: string;
  schemaVersion: number;
  ownerId: string;
  workspaceId: string;
  slug: string;
  title: string;
  isPublished: boolean;
  publishedAt?: string;
  customDomain?: CustomDomainConfig;
  settings: SettingsConfig;
  seo: SeoConfig;
  theme: ThemeConfig;
  navigation: NavigationConfig;
  pages: PageSchema[];
  createdAt: string;
  updatedAt: string;
}

// ------------------------------------------
// Ecosystem & Telemetry Domain Models
// ------------------------------------------

export type ShowcaseCategory =
  | 'software-engineer'
  | 'designer'
  | 'product-manager'
  | 'student'
  | 'other';

export interface ShowcaseTemplate {
  id: string;
  title: string;
  slug: string;
  description: string;
  thumbnailUrl?: string;
  authorId: string;
  authorName: string;
  category: ShowcaseCategory;
  tags: string[];
  portfolioSnapshot: PortfolioDocument;
  isFeatured: boolean;
  cloneCount: number;
  upvotes: number;
  createdAt: string;
  updatedAt: string;
}

export type AuditStatus = 'success' | 'failure';

export interface AuditLog {
  id: string;
  userId?: string;
  workspaceId?: string;
  action: string;
  targetEntity: string;
  targetId: string;
  ipAddress?: string;
  userAgent?: string;
  diff?: Record<string, any>;
  status: AuditStatus;
  createdAt: string;
}

export interface AnalyticsRollup {
  id: string;
  portfolioId: string;
  date: string; // YYYY-MM-DD
  views: number;
  uniqueVisitors: number;
  referrers: Array<{ source: string; count: number }>;
  countries: Array<{ country: string; count: number }>;
  devices: {
    desktop: number;
    mobile: number;
    tablet: number;
  };
  createdAt: string;
  updatedAt: string;
}

// ------------------------------------------
// API Envelope & Standard Responses
// ------------------------------------------

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  meta?: {
    timestamp: string;
    version: string;
  };
}

// ------------------------------------------
// Professional Profile & Onboarding Domain
// ------------------------------------------

export type ProfileProvenance =
  | 'manual'
  | 'onboarding'
  | 'import_pdf'
  | 'import_docx'
  | 'import_ocr'
  | 'ai_assisted'
  | 'portfolio_sync'
  | 'resume_sync';

export interface ProfilePersonalInfo {
  fullName: string;
  email?: string;
  phone?: string;
  location?: string;
  website?: string;
  avatarUrl?: string;
}

export interface ProfileWorkExperience {
  id: string;
  role: string;
  company: string;
  location?: string;
  startDate: string;
  endDate?: string;
  current?: boolean;
  summary?: string;
  bullets: string[];
  order: number;
  provenance: ProfileProvenance;
  sourceFileId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileEducation {
  id: string;
  degree: string;
  institution: string;
  fieldOfStudy?: string;
  startDate?: string;
  endDate?: string;
  gpa?: string;
  description?: string;
  order: number;
  provenance: ProfileProvenance;
  sourceFileId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileSkill {
  id: string;
  name: string;
  category?: string;
  level?: 'beginner' | 'intermediate' | 'advanced' | 'expert';
  order: number;
  provenance: ProfileProvenance;
}

export interface ProfileProject {
  id: string;
  name: string;
  role?: string;
  description: string;
  technologies: string[];
  liveUrl?: string;
  repoUrl?: string;
  startDate?: string;
  endDate?: string;
  highlights: string[];
  order: number;
  provenance: ProfileProvenance;
  sourceFileId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileCertification {
  id: string;
  name: string;
  issuer: string;
  issueDate?: string;
  expiryDate?: string;
  credentialUrl?: string;
  order: number;
  provenance: ProfileProvenance;
}

export interface ProfileAchievement {
  id: string;
  title: string;
  issuer?: string;
  date?: string;
  description?: string;
  order: number;
  provenance: ProfileProvenance;
}

export interface ProfileLanguage {
  id: string;
  name: string;
  proficiency: 'native' | 'fluent' | 'professional' | 'conversational' | 'basic';
  order: number;
}

export interface ProfileSocialLink {
  id: string;
  platform: string;
  url: string;
  label?: string;
  order: number;
}

export interface ProfileImportedSource {
  id: string;
  fileName: string;
  fileType: 'pdf' | 'docx';
  extractionMethod: 'digital_pdf' | 'scanned_ocr' | 'docx' | 'ai_assisted';
  importedAt: string;
  status: 'pending_review' | 'applied' | 'discarded';
  extractedFieldsCount: number;
}

export interface ProfileFieldProvenance {
  source: ProfileProvenance;
  updatedAt: string;
}

export interface ProfessionalProfileDocument {
  id: string;
  userId: string;
  personalInfo: ProfilePersonalInfo;
  headline: string;
  summary: string;
  workExperience: ProfileWorkExperience[];
  education: ProfileEducation[];
  skills: ProfileSkill[];
  projects: ProfileProject[];
  certifications: ProfileCertification[];
  achievements: ProfileAchievement[];
  languages: ProfileLanguage[];
  socialLinks: ProfileSocialLink[];
  contactInfo: {
    email?: string;
    phone?: string;
    location?: string;
    website?: string;
    availability?: string;
  };
  importedSources: ProfileImportedSource[];
  fieldProvenance: Record<string, ProfileFieldProvenance>;
  completenessScore: number;
  missingRecommendedFields: string[];
  createdAt: string;
  updatedAt: string;
}

// ------------------------------------------
// Dedicated Resume Builder Domain (Separate from Portfolio)
// ------------------------------------------

export type ResumeTemplateCategory = 'creative' | 'basic' | 'modern' | 'executive';

export type ResumeSectionType =
  | 'summary'
  | 'experience'
  | 'education'
  | 'skills'
  | 'projects'
  | 'certifications'
  | 'achievements'
  | 'languages';

export interface ResumeSectionConfig {
  id: string;
  type: ResumeSectionType;
  title: string;
  visible: boolean;
  order: number;
}

export interface ResumeStyleConfig {
  templateId: string;
  accentColor: string;
  fontFamily: 'Inter' | 'Georgia' | 'Merriweather' | 'IBM Plex Sans' | 'Roboto Slab';
  fontSize: 'compact' | 'standard' | 'comfortable';
  lineHeight: 'tight' | 'normal' | 'relaxed';
  layoutMode: 'single-column' | 'two-column';
  showPhoto: boolean;
  pageSize: 'A4' | 'Letter';
}

export interface ResumeContentData {
  personalInfo: {
    fullName: string;
    headline: string;
    email?: string;
    phone?: string;
    location?: string;
    website?: string;
    avatarUrl?: string;
    socialLinks: Array<{ platform: string; url: string }>;
  };
  summary: string;
  experience: Array<{
    id: string;
    sourceEntryId?: string;
    role: string;
    company: string;
    location?: string;
    startDate: string;
    endDate?: string;
    current?: boolean;
    bullets: string[];
  }>;
  education: Array<{
    id: string;
    sourceEntryId?: string;
    degree: string;
    institution: string;
    fieldOfStudy?: string;
    startDate?: string;
    endDate?: string;
    gpa?: string;
    description?: string;
  }>;
  skills: Array<{
    id: string;
    sourceEntryId?: string;
    name: string;
    category?: string;
    level?: string;
  }>;
  projects: Array<{
    id: string;
    sourceEntryId?: string;
    name: string;
    role?: string;
    description: string;
    technologies: string[];
    liveUrl?: string;
    repoUrl?: string;
    highlights: string[];
  }>;
  certifications: Array<{
    id: string;
    sourceEntryId?: string;
    name: string;
    issuer: string;
    issueDate?: string;
    credentialUrl?: string;
  }>;
  achievements: Array<{
    id: string;
    sourceEntryId?: string;
    title: string;
    issuer?: string;
    date?: string;
    description?: string;
  }>;
  languages: Array<{
    id: string;
    sourceEntryId?: string;
    name: string;
    proficiency: string;
  }>;
}

export interface ResumeSyncMetadata {
  linkedToProfile: boolean;
  lastSyncedAt?: string;
  customizedFields: string[];
  pendingConflicts: SyncConflict[];
}

export interface ResumeDocument {
  id: string;
  userId: string;
  title: string;
  targetRole?: string;
  templateId: string;
  style: ResumeStyleConfig;
  sectionOrder: ResumeSectionConfig[];
  content: ResumeContentData;
  isPrivate: boolean;
  syncStatus: ResumeSyncMetadata;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeTemplateDefinition {
  id: string;
  name: string;
  category: ResumeTemplateCategory;
  styleTags: string[];
  description: string;
  atsFriendly: boolean;
  layoutMode: 'single-column' | 'two-column';
  defaultStyle: ResumeStyleConfig;
  previewSample: ResumeContentData;
}

// ------------------------------------------
// Reversible Cross-Entity Sync & Resume Import
// ------------------------------------------

export type SyncDirection =
  | 'profile_to_resume'
  | 'profile_to_portfolio'
  | 'resume_to_profile'
  | 'portfolio_to_profile';

export interface SyncConflict {
  fieldPath: string;
  label: string;
  sourceValue: unknown;
  targetValue: unknown;
  resolution?: 'keep_target' | 'overwrite_with_source';
}

export interface ResumeImportExtraction {
  importId: string;
  fileName: string;
  fileType: 'pdf' | 'docx';
  extractionMethod: 'digital_pdf' | 'scanned_ocr' | 'docx';
  pageCount: number;
  warnings: string[];
  extractedTextPreview: string;
  confidenceBySection: Record<string, 'high' | 'medium' | 'low' | 'empty'>;
  extractedData: {
    personalInfo: ProfilePersonalInfo;
    headline: string;
    summary: string;
    workExperience: Array<Omit<ProfileWorkExperience, 'id' | 'order' | 'provenance' | 'createdAt' | 'updatedAt'>>;
    education: Array<Omit<ProfileEducation, 'id' | 'order' | 'provenance' | 'createdAt' | 'updatedAt'>>;
    skills: Array<{ name: string; category?: string }>;
    projects: Array<Omit<ProfileProject, 'id' | 'order' | 'provenance' | 'createdAt' | 'updatedAt'>>;
    certifications: Array<{ name: string; issuer: string; issueDate?: string; credentialUrl?: string }>;
    achievements: Array<{ title: string; issuer?: string; date?: string; description?: string }>;
    languages: Array<{ name: string; proficiency?: string }>;
    socialLinks: Array<{ platform: string; url: string }>;
  };
}

export type ShowcaseEntryType = 'portfolio' | 'resume';

export interface ResumeShowcaseRedaction {
  hideEmail: boolean;
  hidePhone: boolean;
  hideLocation: boolean;
  hideWebsite: boolean;
}
