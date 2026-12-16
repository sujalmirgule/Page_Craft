import type {
  PortfolioDocument,
  PageSchema,
  BlockType,
  OfficialBlockType,
  BlockSchema,
  HeroBlock,
  HeaderBlock,
  AboutBlock,
  ProjectsBlock,
  SkillsBlock,
  ExperienceBlock,
  ContactBlock,
  EducationBlock,
  CertificationsBlock,
  ServicesBlock,
  TestimonialsBlock,
  SocialLinksBlock,
  ImageGalleryBlock,
  AchievementsBlock,
  RichTextBlock,
  ResumeIntegrationBlock
} from '@pagecraft/types';
import { createDefaultResumeIntegrationBlock } from './freeform.js';

export const CURRENT_SCHEMA_VERSION = 1;

export const SUPPORTED_BLOCK_TYPES: readonly BlockType[] = [
  'header',
  'about',
  'projects',
  'skills',
  'experience',
  'contact'
] as const;

export const OFFICIAL_BLOCK_TYPES: readonly OfficialBlockType[] = [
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
  'rich-text'
] as const;

export const DEFAULT_THEME = {
  fontFamily: 'Inter',
  colorPalette: {
    primary: '#0ea5e9',
    secondary: '#64748b',
    background: '#090d16',
    surface: '#0f172a',
    text: '#f8fafc',
  },
  borderRadius: 'md' as const,
  darkMode: true,
};

export function createDefaultHeroBlock(id: string): HeroBlock {
  return {
    id,
    type: 'hero',
    order: 0,
    padding: { top: 48, bottom: 48 },
    hidden: false,
    content: {
      fullName: 'Alex Morgan',
      headline: 'Full-Stack Software Engineer & System Architect',
      bioShort: 'Building resilient web platforms and real-time distributed applications.',
      socialLinks: [
        { platform: 'GitHub', url: 'https://github.com' },
        { platform: 'LinkedIn', url: 'https://linkedin.com' }
      ]
    }
  };
}

export function createDefaultHeaderBlock(id: string): HeaderBlock {
  return {
    id,
    type: 'header',
    order: 0,
    padding: { top: 48, bottom: 48 },
    hidden: false,
    content: {
      fullName: 'Alex Morgan',
      headline: 'Full-Stack Software Engineer & System Architect',
      bioShort: 'Building resilient web platforms and real-time distributed applications.',
      socialLinks: [
        { platform: 'GitHub', url: 'https://github.com' },
        { platform: 'LinkedIn', url: 'https://linkedin.com' }
      ]
    }
  };
}

export function createDefaultAboutBlock(id: string): AboutBlock {
  return {
    id,
    type: 'about',
    order: 1,
    padding: { top: 40, bottom: 40 },
    hidden: false,
    content: {
      title: 'About Me',
      bioParagraphs: [
        'I am a passionate software engineer focused on developing accessible, responsive, and performance-oriented products.',
        'Experienced in modern TypeScript ecosystems, cloud architectures, and user-centric design.'
      ],
      highlights: ['5+ Years Experience', 'TypeScript / Node.js', 'Distributed Systems']
    }
  };
}

export function createDefaultProjectsBlock(id: string): ProjectsBlock {
  return {
    id,
    type: 'projects',
    order: 2,
    padding: { top: 40, bottom: 40 },
    hidden: false,
    content: {
      title: 'Featured Projects',
      layout: 'grid',
      projectsList: [
        {
          id: 'proj-1',
          title: 'Distributed Real-Time Engine',
          description: 'A scalable CRDT-based synchronization service with sub-50ms latency.',
          tags: ['Node.js', 'WebSocket', 'Redis', 'TypeScript'],
          repoUrl: 'https://github.com'
        }
      ]
    }
  };
}

export function createDefaultSkillsBlock(id: string): SkillsBlock {
  return {
    id,
    type: 'skills',
    order: 3,
    padding: { top: 40, bottom: 40 },
    hidden: false,
    content: {
      title: 'Technical Skills',
      categories: [
        {
          categoryName: 'Frontend',
          skillsList: ['React', 'TypeScript', 'Tailwind CSS', 'Zustand']
        },
        {
          categoryName: 'Backend & Data',
          skillsList: ['Node.js', 'Express', 'MongoDB Atlas', 'Redis', 'BullMQ']
        }
      ]
    }
  };
}

export function createDefaultExperienceBlock(id: string): ExperienceBlock {
  return {
    id,
    type: 'experience',
    order: 4,
    padding: { top: 40, bottom: 40 },
    hidden: false,
    content: {
      title: 'Work Experience',
      timeline: [
        {
          role: 'Senior Software Engineer',
          company: 'Acme Systems',
          location: 'San Francisco, CA',
          startDate: '2023-01',
          endDate: 'Present',
          isCurrent: true,
          achievements: [
            'Architected high-throughput ingestion microservices handling 20k req/sec.',
            'Mentored junior developers and instituted strict static analysis pipelines.'
          ]
        }
      ]
    }
  };
}

export function createDefaultContactBlock(id: string): ContactBlock {
  return {
    id,
    type: 'contact',
    order: 5,
    padding: { top: 40, bottom: 40 },
    hidden: false,
    content: {
      title: 'Get in Touch',
      email: 'alex.morgan@example.com',
      location: 'San Francisco, CA',
      showContactForm: true
    }
  };
}

export function createDefaultEducationBlock(id: string): EducationBlock {
  return {
    id,
    type: 'education',
    order: 6,
    padding: { top: 40, bottom: 40 },
    hidden: false,
    content: {
      title: 'Education',
      entries: [
        {
          id: 'edu-1',
          institution: 'State University of Technology',
          degree: 'B.S. in Computer Science',
          fieldOfStudy: 'Distributed Systems',
          startDate: '2018-09',
          endDate: '2022-05',
          grade: '3.9 GPA',
          highlights: ['Dean’s List Honors', 'Distributed Systems Capstone Award']
        }
      ]
    }
  };
}

export function createDefaultCertificationsBlock(id: string): CertificationsBlock {
  return {
    id,
    type: 'certifications',
    order: 7,
    padding: { top: 40, bottom: 40 },
    hidden: false,
    content: {
      title: 'Certifications',
      items: [
        {
          id: 'cert-1',
          name: 'MongoDB Certified Developer Associate',
          issuer: 'MongoDB University',
          issueDate: '2024-06',
          credentialId: 'MDB-DEV-1042'
        }
      ]
    }
  };
}

export function createDefaultServicesBlock(id: string): ServicesBlock {
  return {
    id,
    type: 'services',
    order: 8,
    padding: { top: 40, bottom: 40 },
    hidden: false,
    content: {
      title: 'Services',
      servicesList: [
        {
          id: 'srv-1',
          name: 'Full-Stack Architecture & MVP Delivery',
          description: 'End-to-end design and implementation of scalable React + Node.js web platforms.',
          priceLabel: 'Project-based',
          deliverables: ['System Architecture', 'REST / WebSocket API', 'Responsive Frontend']
        }
      ]
    }
  };
}

export function createDefaultTestimonialsBlock(id: string): TestimonialsBlock {
  return {
    id,
    type: 'testimonials',
    order: 9,
    padding: { top: 40, bottom: 40 },
    hidden: false,
    content: {
      title: 'Testimonials',
      items: [
        {
          id: 'test-1',
          authorName: 'Jordan Lee',
          authorRole: 'VP of Engineering',
          company: 'Acme Systems',
          quote: 'Alex consistently delivers clean, resilient architecture ahead of schedule.',
          rating: 5
        }
      ]
    }
  };
}

export function createDefaultSocialLinksBlock(id: string): SocialLinksBlock {
  return {
    id,
    type: 'social-links',
    order: 10,
    padding: { top: 32, bottom: 32 },
    hidden: false,
    content: {
      title: 'Connect',
      layout: 'pills',
      links: [
        { platform: 'GitHub', url: 'https://github.com', label: 'GitHub' },
        { platform: 'LinkedIn', url: 'https://linkedin.com', label: 'LinkedIn' }
      ]
    }
  };
}

export function createDefaultImageGalleryBlock(id: string): ImageGalleryBlock {
  return {
    id,
    type: 'image-gallery',
    order: 11,
    padding: { top: 40, bottom: 40 },
    hidden: false,
    content: {
      title: 'Gallery',
      columns: 3,
      images: [
        {
          id: 'img-1',
          url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800',
          alt: 'Workspace setup',
          caption: 'Engineering studio showcase'
        }
      ]
    }
  };
}

export function createDefaultAchievementsBlock(id: string): AchievementsBlock {
  return {
    id,
    type: 'achievements',
    order: 12,
    padding: { top: 40, bottom: 40 },
    hidden: false,
    content: {
      title: 'Achievements & Awards',
      items: [
        {
          id: 'ach-1',
          title: 'Open Source Maintainer Award',
          issuer: 'TypeScript Community',
          date: '2025-03',
          description: 'Recognized for 10,000+ stars and contributions to developer tooling.'
        }
      ]
    }
  };
}

export function createDefaultRichTextBlock(id: string): RichTextBlock {
  return {
    id,
    type: 'rich-text',
    order: 13,
    padding: { top: 32, bottom: 32 },
    hidden: false,
    content: {
      title: 'Notes',
      body: 'Write custom formatted notes, essays, or technical overview content here.',
      format: 'markdown'
    }
  };
}

const BLOCK_FACTORY_MAP: Record<BlockType, (id: string) => BlockSchema> = {
  hero: createDefaultHeroBlock,
  header: createDefaultHeaderBlock,
  about: createDefaultAboutBlock,
  projects: createDefaultProjectsBlock,
  skills: createDefaultSkillsBlock,
  experience: createDefaultExperienceBlock,
  contact: createDefaultContactBlock,
  education: createDefaultEducationBlock,
  certifications: createDefaultCertificationsBlock,
  services: createDefaultServicesBlock,
  testimonials: createDefaultTestimonialsBlock,
  'social-links': createDefaultSocialLinksBlock,
  'image-gallery': createDefaultImageGalleryBlock,
  achievements: createDefaultAchievementsBlock,
  'rich-text': createDefaultRichTextBlock,
  'resume-integration': createDefaultResumeIntegrationBlock,
};

export function createDefaultBlock(type: BlockType, id: string, order?: number): BlockSchema {
  const factory = BLOCK_FACTORY_MAP[type];
  if (!factory) {
    throw new Error(`Unsupported block type: ${type}`);
  }
  const block = factory(id);
  if (typeof order === 'number') {
    return { ...block, order };
  }
  return block;
}

export function createStarterPortfolio(ownerId: string, workspaceId: string, slug: string): PortfolioDocument {
  const homePage: PageSchema = {
    id: 'page-home',
    slug: '',
    title: 'Home',
    isHomePage: true,
    isVisible: true,
    blocks: [
      createDefaultHeaderBlock('block-header-1'),
      createDefaultAboutBlock('block-about-1'),
      createDefaultProjectsBlock('block-projects-1'),
      createDefaultSkillsBlock('block-skills-1'),
      createDefaultExperienceBlock('block-experience-1'),
      createDefaultContactBlock('block-contact-1')
    ]
  };

  return {
    id: 'portfolio-init',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    ownerId,
    workspaceId,
    slug,
    title: 'My Portfolio',
    isPublished: false,
    settings: {
      allowSearchIndexing: true
    },
    seo: {
      metaTitle: 'Alex Morgan | Portfolio',
      metaDescription: 'Personal portfolio and resume built with Pagecraft.'
    },
    theme: DEFAULT_THEME,
    navigation: {
      showNavbar: true,
      sticky: true,
      links: [{ label: 'Home', pageId: 'page-home' }]
    },
    pages: [homePage],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

export * from './templates.js';
export * from './resumeTemplates.js';
export * from './freeform.js';
