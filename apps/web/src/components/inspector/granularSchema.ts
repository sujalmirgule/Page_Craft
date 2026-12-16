import type { BlockSchema } from '@pagecraft/types';

export const INSPECTOR_INPUT_CLASS =
  'w-full rounded-lg border border-[#E7E0D0] bg-[#FFFDF7] px-2.5 py-1.5 text-xs text-[#191A16] placeholder:text-[#8E8B7A] focus:border-[#777B52] focus:outline-none';

export const INSPECTOR_LABEL_CLASS =
  'block text-[11px] font-semibold text-[#615F52] mb-1';

export interface BreadcrumbNode {
  label: string;
  path: string | null;
}

export interface OutlineElementItem {
  path: string;
  label: string;
  preview: string;
}

export interface RepeatableItemSummary {
  index: number;
  path: string;
  label: string;
  sublabel?: string;
}

export interface RepeatableGroupDescriptor {
  listPath: string;
  groupLabel: string;
  addButtonLabel: string;
  items: RepeatableItemSummary[];
  createItem: () => any;
}

export interface BlockStructureDescriptor {
  sectionLabel: string;
  staticElements: OutlineElementItem[];
  repeatableGroups: RepeatableGroupDescriptor[];
}

export function getCanonicalBlockType(type: BlockSchema['type']): string {
  return type === 'header' ? 'hero' : type;
}

const SECTION_LABELS: Record<string, string> = {
  hero: 'Hero Section',
  about: 'About Section',
  projects: 'Projects Section',
  skills: 'Skills Section',
  experience: 'Experience Section',
  contact: 'Contact Section',
  education: 'Education Section',
  certifications: 'Certifications Section',
  services: 'Services Section',
  testimonials: 'Testimonials Section',
  'social-links': 'Social Links Section',
  'image-gallery': 'Image Gallery Section',
  achievements: 'Achievements Section',
  'rich-text': 'Rich Text Section',
};

function newItemId(prefix: string): string {
  const suffix =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 8)
      : Date.now().toString(36);
  return `${prefix}-${suffix}`;
}

export function validateOptionalUrl(val: string | undefined): string | null {
  if (!val || !val.trim()) return null;
  const trimmed = val.trim();
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return null;
  try {
    const parsed = new URL(trimmed);
    if (['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol)) return null;
    return 'Use http://, https://, mailto:, tel:, or a relative / path.';
  } catch {
    return 'Enter a valid URL (for example https://github.com/...).';
  }
}

export function validateEmailValue(val: string | undefined): string | null {
  if (!val || !val.trim()) return 'Email is required.';
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim())
    ? null
    : 'Enter a valid email address.';
}

export function getBlockStructure(block: BlockSchema): BlockStructureDescriptor {
  const kind = getCanonicalBlockType(block.type);
  const c = ((block as any).content || {}) as Record<string, any>;
  const sectionLabel = SECTION_LABELS[kind] || `${block.type} Section`;

  switch (kind) {
    case 'hero': {
      const staticElements: OutlineElementItem[] = [
        { path: 'fullName', label: 'Name', preview: c.fullName || '(Required)' },
        { path: 'headline', label: 'Professional Role', preview: c.headline || 'Click to add role' },
        { path: 'bioShort', label: 'Short Description', preview: c.bioShort || 'Click to add intro' },
        { path: 'avatarUrl', label: 'Avatar Image', preview: c.avatarUrl ? 'Image set' : 'Optional image' },
        {
          path: 'ctaButton',
          label: 'CTA Button',
          preview: c.ctaButton?.label ? `${c.ctaButton.label} →` : 'Not configured',
        },
      ];
      const socialLinks = Array.isArray(c.socialLinks) ? c.socialLinks : [];
      return {
        sectionLabel,
        staticElements,
        repeatableGroups: [
          {
            listPath: 'socialLinks',
            groupLabel: 'Social & Profile Links',
            addButtonLabel: 'Add Social Link',
            items: socialLinks.map((lnk: any, index: number) => ({
              index,
              path: `socialLinks.${index}`,
              label: `${lnk.platform || `Link ${index + 1}`} Link`,
              sublabel: lnk.url,
            })),
            createItem: () => ({
              platform: socialLinks.length === 0 ? 'GitHub' : 'LinkedIn',
              url:
                socialLinks.length === 0
                  ? 'https://github.com/username'
                  : 'https://linkedin.com/in/username',
            }),
          },
        ],
      };
    }

    case 'about': {
      const bioParagraphs = Array.isArray(c.bioParagraphs) ? c.bioParagraphs : [];
      const highlights = Array.isArray(c.highlights) ? c.highlights : [];
      return {
        sectionLabel,
        staticElements: [{ path: 'title', label: 'Section Heading', preview: c.title || 'About' }],
        repeatableGroups: [
          {
            listPath: 'bioParagraphs',
            groupLabel: 'Paragraphs',
            addButtonLabel: 'Add Paragraph',
            items: bioParagraphs.map((p: string, index: number) => ({
              index,
              path: `bioParagraphs.${index}`,
              label: `Paragraph ${index + 1}`,
              sublabel: p,
            })),
            createItem: () => 'Write a concise paragraph about your focus and expertise.',
          },
          {
            listPath: 'highlights',
            groupLabel: 'Highlights',
            addButtonLabel: 'Add Highlight',
            items: highlights.map((h: string, index: number) => ({
              index,
              path: `highlights.${index}`,
              label: `Highlight ${index + 1}`,
              sublabel: h,
            })),
            createItem: () => 'Key Highlight',
          },
        ],
      };
    }

    case 'projects': {
      const projects = Array.isArray(c.projectsList) ? c.projectsList : [];
      return {
        sectionLabel,
        staticElements: [{ path: 'title', label: 'Section Heading', preview: c.title || 'Projects' }],
        repeatableGroups: [
          {
            listPath: 'projectsList',
            groupLabel: 'Projects',
            addButtonLabel: 'Add Project',
            items: projects.map((p: any, index: number) => ({
              index,
              path: `projectsList.${index}`,
              label: p.title || `Project ${index + 1}`,
              sublabel: Array.isArray(p.tags) ? p.tags.join(', ') : '',
            })),
            createItem: () => ({
              id: newItemId('proj'),
              title: 'New Project',
              description: 'Describe what you built and the measurable impact.',
              imageUrl: '',
              tags: ['TypeScript', 'React'],
              demoUrl: 'https://example.com',
              repoUrl: 'https://github.com/username/repo',
            }),
          },
        ],
      };
    }

    case 'skills': {
      const categories = Array.isArray(c.categories) ? c.categories : [];
      return {
        sectionLabel,
        staticElements: [{ path: 'title', label: 'Section Heading', preview: c.title || 'Skills' }],
        repeatableGroups: [
          {
            listPath: 'categories',
            groupLabel: 'Skill Categories',
            addButtonLabel: 'Add Category',
            items: categories.map((cat: any, index: number) => ({
              index,
              path: `categories.${index}`,
              label: cat.categoryName || `Category ${index + 1}`,
              sublabel: `${(cat.skillsList || []).length} skills`,
            })),
            createItem: () => ({
              categoryName: 'Core Stack',
              skillsList: ['TypeScript'],
            }),
          },
        ],
      };
    }

    case 'experience': {
      const timeline = Array.isArray(c.timeline) ? c.timeline : [];
      return {
        sectionLabel,
        staticElements: [{ path: 'title', label: 'Section Heading', preview: c.title || 'Experience' }],
        repeatableGroups: [
          {
            listPath: 'timeline',
            groupLabel: 'Roles & Timeline',
            addButtonLabel: 'Add Experience',
            items: timeline.map((item: any, index: number) => ({
              index,
              path: `timeline.${index}`,
              label: item.role || `Role ${index + 1}`,
              sublabel: item.company,
            })),
            createItem: () => ({
              role: 'Software Engineer',
              company: 'Acme Studio',
              location: 'Remote',
              startDate: '2024-01',
              endDate: 'Present',
              isCurrent: true,
              achievements: ['Shipped reliable user-facing features.'],
            }),
          },
        ],
      };
    }

    case 'contact':
      return {
        sectionLabel,
        staticElements: [
          { path: 'title', label: 'Section Heading', preview: c.title || 'Contact' },
          { path: 'email', label: 'Email Address', preview: c.email || '(Required)' },
          { path: 'phone', label: 'Phone Number', preview: c.phone || 'Optional' },
          { path: 'location', label: 'Location', preview: c.location || 'Optional' },
          {
            path: 'showContactForm',
            label: 'Inquiry Notice',
            preview: c.showContactForm ? 'Enabled' : 'Disabled',
          },
        ],
        repeatableGroups: [],
      };

    case 'education': {
      const entries = Array.isArray(c.entries) ? c.entries : [];
      return {
        sectionLabel,
        staticElements: [{ path: 'title', label: 'Section Heading', preview: c.title || 'Education' }],
        repeatableGroups: [
          {
            listPath: 'entries',
            groupLabel: 'Education Entries',
            addButtonLabel: 'Add Education',
            items: entries.map((e: any, index: number) => ({
              index,
              path: `entries.${index}`,
              label: e.degree || `Degree ${index + 1}`,
              sublabel: e.institution,
            })),
            createItem: () => ({
              id: newItemId('edu'),
              institution: 'University Name',
              degree: 'B.S. Computer Science',
              fieldOfStudy: '',
              startDate: '2020-09',
              endDate: '2024-05',
              grade: '',
              highlights: [],
            }),
          },
        ],
      };
    }

    case 'certifications': {
      const items = Array.isArray(c.items) ? c.items : [];
      return {
        sectionLabel,
        staticElements: [
          { path: 'title', label: 'Section Heading', preview: c.title || 'Certifications' },
        ],
        repeatableGroups: [
          {
            listPath: 'items',
            groupLabel: 'Certifications',
            addButtonLabel: 'Add Certification',
            items: items.map((item: any, index: number) => ({
              index,
              path: `items.${index}`,
              label: item.name || `Certification ${index + 1}`,
              sublabel: item.issuer,
            })),
            createItem: () => ({
              id: newItemId('cert'),
              name: 'New Certification',
              issuer: 'Issuing Organization',
              issueDate: '2025-01',
              expiryDate: '',
              credentialId: '',
              credentialUrl: '',
            }),
          },
        ],
      };
    }

    case 'services': {
      const list = Array.isArray(c.servicesList) ? c.servicesList : [];
      return {
        sectionLabel,
        staticElements: [{ path: 'title', label: 'Section Heading', preview: c.title || 'Services' }],
        repeatableGroups: [
          {
            listPath: 'servicesList',
            groupLabel: 'Services',
            addButtonLabel: 'Add Service',
            items: list.map((s: any, index: number) => ({
              index,
              path: `servicesList.${index}`,
              label: s.name || `Service ${index + 1}`,
              sublabel: s.priceLabel || 'Flexible pricing',
            })),
            createItem: () => ({
              id: newItemId('srv'),
              name: 'New Service',
              description: 'End-to-end architecture, implementation, and launch.',
              priceLabel: '$1,500',
              deliverables: ['Kickoff workshop', 'Production delivery'],
            }),
          },
        ],
      };
    }

    case 'testimonials': {
      const items = Array.isArray(c.items) ? c.items : [];
      return {
        sectionLabel,
        staticElements: [
          { path: 'title', label: 'Section Heading', preview: c.title || 'Testimonials' },
        ],
        repeatableGroups: [
          {
            listPath: 'items',
            groupLabel: 'Testimonials',
            addButtonLabel: 'Add Testimonial',
            items: items.map((item: any, index: number) => ({
              index,
              path: `items.${index}`,
              label: item.authorName || `Testimonial ${index + 1}`,
              sublabel: item.authorRole,
            })),
            createItem: () => ({
              id: newItemId('test'),
              authorName: 'Client Name',
              authorRole: 'Product Director',
              company: 'Studio Co.',
              quote: 'Thoughtful execution and crisp engineering delivery.',
              avatarUrl: '',
              rating: 5,
            }),
          },
        ],
      };
    }

    case 'social-links': {
      const links = Array.isArray(c.links) ? c.links : [];
      return {
        sectionLabel,
        staticElements: [{ path: 'title', label: 'Section Heading', preview: c.title || 'Social Links' }],
        repeatableGroups: [
          {
            listPath: 'links',
            groupLabel: 'Social Links',
            addButtonLabel: 'Add Social Link',
            items: links.map((l: any, index: number) => ({
              index,
              path: `links.${index}`,
              label: l.label || l.platform || `Link ${index + 1}`,
              sublabel: l.url,
            })),
            createItem: () => ({
              platform: 'GitHub',
              url: 'https://github.com/username',
              label: 'GitHub',
            }),
          },
        ],
      };
    }

    case 'image-gallery': {
      const images = Array.isArray(c.images) ? c.images : [];
      return {
        sectionLabel,
        staticElements: [{ path: 'title', label: 'Section Heading', preview: c.title || 'Gallery' }],
        repeatableGroups: [
          {
            listPath: 'images',
            groupLabel: 'Gallery Images',
            addButtonLabel: 'Add Image',
            items: images.map((img: any, index: number) => ({
              index,
              path: `images.${index}`,
              label: img.alt || `Image ${index + 1}`,
              sublabel: img.caption || img.url,
            })),
            createItem: () => ({
              id: newItemId('img'),
              url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800',
              alt: 'Showcase photo',
              caption: 'Featured visual',
            }),
          },
        ],
      };
    }

    case 'achievements': {
      const items = Array.isArray(c.items) ? c.items : [];
      return {
        sectionLabel,
        staticElements: [
          { path: 'title', label: 'Section Heading', preview: c.title || 'Achievements' },
        ],
        repeatableGroups: [
          {
            listPath: 'items',
            groupLabel: 'Achievements',
            addButtonLabel: 'Add Achievement',
            items: items.map((a: any, index: number) => ({
              index,
              path: `items.${index}`,
              label: a.title || `Achievement ${index + 1}`,
              sublabel: a.issuer || a.date,
            })),
            createItem: () => ({
              id: newItemId('ach'),
              title: 'New Achievement',
              issuer: 'Awarding Body',
              date: '2025',
              description: 'Summary of recognition or impact.',
            }),
          },
        ],
      };
    }

    case 'rich-text':
    default:
      return {
        sectionLabel,
        staticElements: [
          { path: 'title', label: 'Section Heading', preview: c.title || 'Optional heading' },
          { path: 'body', label: 'Rich Text Content', preview: c.body || '(Required)' },
        ],
        repeatableGroups: [],
      };
  }
}

const LEAF_LABELS: Record<string, string> = {
  title: 'Section Heading',
  fullName: 'Name',
  headline: 'Professional Role',
  bioShort: 'Short Description',
  avatarUrl: 'Avatar Image',
  ctaButton: 'CTA Button',
  email: 'Email Address',
  phone: 'Phone Number',
  location: 'Location',
  showContactForm: 'Inquiry Notice',
  body: 'Rich Text Content',
  imageUrl: 'Project Image',
  description: 'Description',
  tags: 'Technologies',
  demoUrl: 'Live Project URL',
  repoUrl: 'Source Code URL',
  categoryName: 'Category Name',
  role: 'Job Title',
  company: 'Company & Location',
  period: 'Period & Dates',
  degree: 'Degree & Field',
  institution: 'Institution & Grade',
  name: 'Name / Title',
  issuer: 'Issuing Organization',
  dates: 'Dates',
  credentialId: 'Credential ID',
  credentialUrl: 'Credential URL',
  priceLabel: 'Pricing',
  quote: 'Testimonial Quote',
  authorName: 'Client Name',
  authorRole: 'Client Role',
  rating: 'Rating',
  url: 'Image & Alt Text',
  caption: 'Caption',
  date: 'Date',
};

export function getElementBreadcrumbs(
  block: BlockSchema,
  elementPath: string | null
): BreadcrumbNode[] {
  const structure = getBlockStructure(block);
  const crumbs: BreadcrumbNode[] = [{ label: structure.sectionLabel, path: null }];
  if (!elementPath) return crumbs;

  const c = ((block as any).content || {}) as Record<string, any>;
  const parts = elementPath.split('.');

  if (parts.length === 1) {
    const found = structure.staticElements.find((s) => s.path === elementPath);
    crumbs.push({
      label: found?.label || LEAF_LABELS[elementPath] || elementPath,
      path: elementPath,
    });
    return crumbs;
  }

  const listKey = parts[0];
  const itemIdx = Number(parts[1]);
  const listArr = Array.isArray(c[listKey]) ? c[listKey] : [];
  const item = listArr[itemIdx];
  const itemPath = `${listKey}.${itemIdx}`;

  let itemLabel = `Item #${itemIdx + 1}`;
  if (listKey === 'socialLinks') {
    itemLabel = `${item?.platform || `Link ${itemIdx + 1}`} Link`;
  } else if (listKey === 'links') {
    itemLabel = `${item?.label || item?.platform || `Link ${itemIdx + 1}`} Link`;
  } else if (listKey === 'bioParagraphs') {
    itemLabel = `Paragraph ${itemIdx + 1}`;
  } else if (listKey === 'highlights') {
    itemLabel = `Highlight ${itemIdx + 1}`;
  } else if (listKey === 'projectsList') {
    itemLabel = item?.title || `Project #${itemIdx + 1}`;
  } else if (listKey === 'categories') {
    itemLabel = item?.categoryName || `Category #${itemIdx + 1}`;
  } else if (listKey === 'timeline') {
    itemLabel = item?.role || `Role #${itemIdx + 1}`;
  } else if (listKey === 'entries') {
    itemLabel = item?.degree || `Education #${itemIdx + 1}`;
  } else if (listKey === 'servicesList') {
    itemLabel = item?.name || `Service #${itemIdx + 1}`;
  } else if (listKey === 'images') {
    itemLabel = item?.alt || `Image #${itemIdx + 1}`;
  } else if (item?.name || item?.title || item?.authorName) {
    itemLabel = item.name || item.title || item.authorName;
  }

  crumbs.push({ label: itemLabel, path: itemPath });

  if (parts.length === 3) {
    const field = parts[2];
    const kind = getCanonicalBlockType(block.type);
    const label =
      kind === 'projects' && field === 'title'
        ? 'Project Title'
        : kind === 'achievements' && field === 'title'
          ? 'Achievement Title'
          : LEAF_LABELS[field] || field;
    crumbs.push({ label, path: elementPath });
  } else if (parts.length === 4) {
    const subIdx = Number(parts[3]);
    const subKey = parts[2];
    const subLabelMap: Record<string, string> = {
      skillsList: item?.skillsList?.[subIdx] || `Skill #${subIdx + 1}`,
      achievements: `Responsibility #${subIdx + 1}`,
      highlights: `Highlight #${subIdx + 1}`,
      deliverables: `Deliverable #${subIdx + 1}`,
    };
    crumbs.push({
      label: subLabelMap[subKey] || `Item #${subIdx + 1}`,
      path: elementPath,
    });
  }

  return crumbs;
}
