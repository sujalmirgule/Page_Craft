import type {
  BlockSchema,
  NavigationConfig,
  PageSchema,
  PortfolioDocument,
  ShowcaseCategory,
  ThemeConfig,
} from '@pagecraft/types';
import { CURRENT_SCHEMA_VERSION } from './index.js';

export interface OfficialTemplateDefinition {
  templateKey: string;
  slug: string;
  title: string;
  description: string;
  audience: string;
  category: ShowcaseCategory;
  styleTags: string[];
  tags: string[];
  thumbnailUrl: string;
  visibility: 'free';
  priceInr: number;
  version: number;
  theme: ThemeConfig;
  navigation: NavigationConfig;
  pages: PageSchema[];
}

function mkBlock<T extends BlockSchema['type']>(
  id: string,
  type: T,
  order: number,
  content: Extract<BlockSchema, { type: T }>['content'],
  extras?: Partial<Omit<BlockSchema, 'id' | 'type' | 'order' | 'content'>>
): Extract<BlockSchema, { type: T }> {
  return {
    id,
    type,
    order,
    padding: extras?.padding ?? { top: 48, bottom: 48 },
    hidden: false,
    ...extras,
    content,
  } as Extract<BlockSchema, { type: T }>;
}

const mkHome = (id: string, title: string, blocks: BlockSchema[]): PageSchema => ({
  id,
  title,
  slug: '',
  isHomePage: true,
  isVisible: true,
  blocks,
});

export const OFFICIAL_PORTFOLIO_TEMPLATES: readonly OfficialTemplateDefinition[] = [
  // 1. Minimal Professional
  {
    templateKey: 'tpl-01-minimal-professional',
    slug: 'minimal-professional',
    title: 'Minimal Professional',
    description:
      'Airy architectural white canvas with generous spacing, large crisp sans typography, and a focused single-column flow.',
    audience: 'Developers, consultants, and corporate professionals',
    category: 'software-engineer',
    styleTags: ['minimal', 'light', 'professional', 'developer'],
    tags: ['minimal', 'light', 'clean', 'consultant', 'developer'],
    thumbnailUrl: '/assets/templates/scandinavian-workspace.jpg',
    visibility: 'free',
    priceInr: 0,
    version: 1,
    theme: {
      fontFamily: 'Inter, system-ui, sans-serif',
      colorPalette: {
        primary: '#2563EB',
        secondary: '#64748B',
        background: '#FFFFFF',
        surface: '#F8FAFC',
        text: '#0F172A',
      },
      borderRadius: 'sm',
      darkMode: false,
    },
    navigation: { showNavbar: true, sticky: false, links: [{ label: 'Overview', pageId: 'tpl01-home' }] },
    pages: [
      mkHome('tpl01-home', 'Overview', [
        mkBlock(
          'tpl01-hero',
          'hero',
          0,
          {
            avatarUrl: '',
            fullName: 'Daniel Mercer',
            headline: 'Principal Systems Consultant & Software Architect',
            bioShort:
              'Partnering with product teams to design resilient web platforms, simplify distributed workflows, and ship maintainable software.',
            socialLinks: [
              { platform: 'GitHub', url: 'https://github.com/example-mercer' },
              { platform: 'LinkedIn', url: 'https://linkedin.com/in/example-mercer' },
            ],
            ctaButton: { label: 'Book Consultation', url: '#tpl01-contact' },
          },
          {
            padding: { top: 72, bottom: 56 },
            styles: { textAlign: 'center', maxWidth: '820px' },
            elementStyles: {
              fullName: { fontSize: '4xl', fontWeight: 'bold', textAlign: 'center' },
              headline: { fontSize: 'lg', fontWeight: 'medium', textAlign: 'center' },
              bioShort: { textAlign: 'center' },
            },
          }
        ),
        mkBlock('tpl01-about', 'about', 1, {
          title: 'Approach',
          bioParagraphs: [
            'Over the past decade I have advised B2B SaaS engineering organizations on architecture simplification, frontend modularity, and measurable reliability improvements.',
          ],
          highlights: ['10+ Years Experience', 'Cloud & API Systems', 'Design Systems'],
        }),
        mkBlock('tpl01-projects', 'projects', 2, {
          title: 'Selected Engagements',
          layout: 'compact',
          projectsList: [
            {
              id: 'tpl01-p1',
              title: 'Northstar Ledger Engine',
              description:
                'Re-architected reconciliation pipeline reducing settlement latency by 64% across multi-region queues.',
              imageUrl: '/assets/templates/scandinavian-workspace.jpg',
              tags: ['TypeScript', 'Node.js', 'MongoDB'],
              demoUrl: 'https://example.com/northstar',
              repoUrl: 'https://github.com/example/northstar',
            },
            {
              id: 'tpl01-p2',
              title: 'Clarion Design Foundation',
              description:
                'Unified React token and component architecture serving 14 internal enterprise applications.',
              imageUrl: '',
              tags: ['React', 'Design Tokens', 'Accessibility'],
              demoUrl: 'https://example.com/clarion',
              repoUrl: '',
            },
          ],
        }),
        mkBlock('tpl01-skills', 'skills', 3, {
          title: 'Core Capabilities',
          categories: [
            { categoryName: 'Architecture', skillsList: ['TypeScript', 'REST & WebSockets', 'MongoDB'] },
            { categoryName: 'Delivery', skillsList: ['React', 'Technical Strategy', 'CI/CD'] },
          ],
        }),
        mkBlock('tpl01-contact', 'contact', 4, {
          title: 'Get in Touch',
          email: 'daniel.mercer@example.com',
          phone: '+1 (555) 204-8890',
          location: 'Boston, MA',
          showContactForm: true,
        }),
      ]),
    ],
  },

  // 2. Modern Developer
  {
    templateKey: 'tpl-02-modern-developer',
    slug: 'modern-developer',
    title: 'Modern Developer',
    description:
      'High-contrast technical layout featuring JetBrains Mono typography, sharp grid edges, and multi-page project & stack navigation.',
    audience: 'Software engineers, backend & full-stack developers',
    category: 'software-engineer',
    styleTags: ['dark', 'developer'],
    tags: ['developer', 'engineering', 'dark', 'monospace', 'github'],
    thumbnailUrl: '/assets/tpl-tech.jpg',
    visibility: 'free',
    priceInr: 0,
    version: 1,
    theme: {
      fontFamily: 'JetBrains Mono, monospace',
      colorPalette: {
        primary: '#38BDF8',
        secondary: '#94A3B8',
        background: '#090D16',
        surface: '#0F172A',
        text: '#F1F5F9',
      },
      borderRadius: 'none',
      darkMode: true,
    },
    navigation: {
      showNavbar: true,
      sticky: true,
      links: [
        { label: '~/home', pageId: 'tpl02-home' },
        { label: '~/projects', pageId: 'tpl02-work' },
      ],
    },
    pages: [
      mkHome('tpl02-home', 'Home', [
        mkBlock(
          'tpl02-hero',
          'hero',
          0,
          {
            avatarUrl: '/assets/tpl-tech.jpg',
            fullName: 'Rohan Kulkarni',
            headline: 'Senior Full-Stack Engineer // Distributed Web & Realtime Systems',
            bioShort:
              'Building low-latency TypeScript backends, event pipelines, and developer tooling with observability baked in.',
            socialLinks: [
              { platform: 'GitHub', url: 'https://github.com/example-rohan' },
              { platform: 'LinkedIn', url: 'https://linkedin.com/in/example-rohan' },
            ],
            ctaButton: { label: 'Inspect Repositories', url: '#tpl02-projects' },
          },
          { padding: { top: 56, bottom: 44 }, styles: { textAlign: 'left', maxWidth: '1040px' } }
        ),
        mkBlock('tpl02-skills', 'skills', 1, {
          title: 'Tech Stack & Tooling',
          categories: [
            { categoryName: 'Backend & Runtime', skillsList: ['Node.js', 'TypeScript', 'Express', 'Redis / BullMQ'] },
            { categoryName: 'Frontend & Data', skillsList: ['React', 'MongoDB Atlas', 'WebSockets / CRDT'] },
          ],
        }),
        mkBlock('tpl02-exp', 'experience', 2, {
          title: 'Engineering Experience',
          timeline: [
            {
              role: 'Staff Software Engineer',
              company: 'Helix Cloud Telemetry',
              location: 'Bengaluru (Hybrid)',
              startDate: '2022-04',
              endDate: 'Present',
              isCurrent: true,
              achievements: [
                'Architected multi-tenant ingestion gateway handling 45k events/sec.',
                'Reduced API P99 latency from 420ms to 78ms via index tuning and worker offloading.',
              ],
            },
            {
              role: 'Full-Stack Developer',
              company: 'Vektor Labs',
              location: 'Pune',
              startDate: '2019-06',
              endDate: '2022-03',
              isCurrent: false,
              achievements: [
                'Built browser-based schema debugger and automated deployment checks.',
              ],
            },
          ],
        }),
        mkBlock('tpl02-projects', 'projects', 3, {
          title: 'Open Source & Featured Builds',
          layout: 'grid',
          projectsList: [
            {
              id: 'tpl02-p1',
              title: 'PulseCRDT Sync Server',
              description: 'Deterministic state synchronization bridge over WebSockets with presence tracking.',
              imageUrl: '/assets/tpl-tech.jpg',
              tags: ['TypeScript', 'Yjs', 'WebSockets', 'Redis'],
              demoUrl: 'https://example.com/pulsecrdt',
              repoUrl: 'https://github.com/example/pulsecrdt',
            },
            {
              id: 'tpl02-p2',
              title: 'QueryGuard CLI',
              description: 'Static Mongoose & MongoDB index analyzer preventing full collection scans in CI.',
              imageUrl: '/assets/templates/dark-studio-object.jpg',
              tags: ['Node.js', 'MongoDB', 'AST'],
              demoUrl: 'https://example.com/queryguard',
              repoUrl: 'https://github.com/example/queryguard',
            },
          ],
        }),
        mkBlock('tpl02-contact', 'contact', 4, {
          title: 'Connect',
          email: 'rohan.kulkarni@example.com',
          location: 'Bengaluru, India',
          showContactForm: true,
        }),
      ]),
      {
        id: 'tpl02-work',
        title: 'Repositories',
        slug: 'projects',
        isHomePage: false,
        isVisible: true,
        blocks: [
          mkBlock('tpl02-work-list', 'projects', 0, {
            title: 'Extended Engineering Portfolio',
            layout: 'cards',
            projectsList: [
              {
                id: 'tpl02-p3',
                title: 'QueueMonitor',
                description: 'Real-time BullMQ worker dashboard with retry replay and dead-letter alerts.',
                imageUrl: '/assets/tpl-tech.jpg',
                tags: ['BullMQ', 'React', 'Redis'],
                demoUrl: 'https://example.com/queuemonitor',
                repoUrl: 'https://github.com/example/queuemonitor',
              },
            ],
          }),
          mkBlock('tpl02-work-notes', 'rich-text', 1, {
            title: 'Engineering Principles',
            format: 'markdown',
            body: 'Prefer explicit schemas over implicit runtime assumptions.\n\nMeasure latency at P95/P99 before optimizing.',
          }),
        ],
      },
    ],
  },

  // 3. Creative Designer
  {
    templateKey: 'tpl-03-creative-designer',
    slug: 'creative-designer',
    title: 'Creative Designer',
    description:
      'Editorial terracotta-and-linen art direction with bold serif display headings, large gallery frames, and expressive case studies.',
    audience: 'UI/UX designers, art directors, and brand illustrators',
    category: 'designer',
    styleTags: ['creative', 'designer', 'light'],
    tags: ['editorial', 'creative', 'ui-ux', 'art-direction', 'serif'],
    thumbnailUrl: '/assets/tpl-editorial.jpg',
    visibility: 'free',
    priceInr: 0,
    version: 1,
    theme: {
      fontFamily: 'Playfair Display, Georgia, serif',
      colorPalette: {
        primary: '#C2410C',
        secondary: '#78716C',
        background: '#FAF7F2',
        surface: '#F1EAE0',
        text: '#1C1917',
      },
      borderRadius: 'lg',
      darkMode: false,
    },
    navigation: { showNavbar: true, sticky: true, links: [{ label: 'Portfolio', pageId: 'tpl03-home' }] },
    pages: [
      mkHome('tpl03-home', 'Portfolio', [
        mkBlock(
          'tpl03-hero',
          'hero',
          0,
          {
            avatarUrl: '/assets/tpl-editorial.jpg',
            fullName: 'Clara Lindqvist',
            headline: 'Visual Designer & Editorial Art Director',
            bioShort:
              'Shaping tactile digital identities, typography-led campaigns, and expressive interactive experiences.',
            socialLinks: [
              { platform: 'Behance', url: 'https://example.com/clara-behance' },
              { platform: 'Instagram', url: 'https://example.com/clara-studio' },
            ],
            ctaButton: { label: 'Commission Work', url: '#tpl03-contact' },
          },
          {
            padding: { top: 64, bottom: 48 },
            elementStyles: {
              fullName: { fontSize: '4xl', fontWeight: 'bold' },
              headline: { fontSize: 'xl', color: '#C2410C' },
            },
          }
        ),
        mkBlock('tpl03-gallery', 'image-gallery', 1, {
          title: 'Visual Studies & Campaigns',
          columns: 2,
          images: [
            {
              id: 'tpl03-img1',
              url: '/assets/tpl-editorial.jpg',
              alt: 'Editorial monograph desk spread',
              caption: 'Monograph Identity System — Copenhagen',
            },
            {
              id: 'tpl03-img2',
              url: '/assets/tpl-architect.jpg',
              alt: 'Warm architectural space study',
              caption: 'Atelier Spatial Web Direction',
            },
          ],
        }),
        mkBlock('tpl03-projects', 'projects', 2, {
          title: 'Featured Brand & Interface Case Studies',
          layout: 'cards',
          projectsList: [
            {
              id: 'tpl03-p1',
              title: 'Solvik Botanical House',
              description: 'Complete digital flagship, editorial lookbook system, and custom packaging typography.',
              imageUrl: '/assets/tpl-casebook.jpg',
              tags: ['Art Direction', 'Web Design', 'Typography'],
              demoUrl: 'https://example.com/solvik',
              repoUrl: '',
            },
            {
              id: 'tpl03-p2',
              title: 'Kino Cultural Archive',
              description: 'Asymmetric exhibition grid and interactive curation reader for independent cinema.',
              imageUrl: '/assets/templates/photo-coastal-arches.jpg',
              tags: ['UI Design', 'Editorial Grid'],
              demoUrl: 'https://example.com/kino',
              repoUrl: '',
            },
          ],
        }),
        mkBlock('tpl03-about', 'about', 3, {
          title: 'Practice',
          bioParagraphs: [
            'Working between print editorial heritage and modern web craft, I collaborate with cultural institutions and design-forward founders.',
          ],
          highlights: ['Brand Identity', 'Art Direction', 'Editorial Web'],
        }),
        mkBlock('tpl03-contact', 'contact', 4, {
          title: 'Studio Inquiries',
          email: 'clara.studio@example.com',
          location: 'Stockholm / Remote',
          showContactForm: true,
        }),
      ]),
    ],
  },

  // 4. Executive Professional
  {
    templateKey: 'tpl-04-executive-professional',
    slug: 'executive-professional',
    title: 'Executive Professional',
    description:
      'Authoritative corporate layout pairing structured achievement cards, governance credentials, and an executive career narrative.',
    audience: 'Managers, VPs, executives, and senior directors',
    category: 'product-manager',
    styleTags: ['professional', 'business', 'light'],
    tags: ['executive', 'leadership', 'corporate', 'strategy', 'achievements'],
    thumbnailUrl: '/assets/tpl-casebook.jpg',
    visibility: 'free',
    priceInr: 0,
    version: 1,
    theme: {
      fontFamily: 'Playfair Display, Georgia, serif',
      colorPalette: {
        primary: '#B45309',
        secondary: '#475569',
        background: '#F8F9FB',
        surface: '#FFFFFF',
        text: '#0F1E36',
      },
      borderRadius: 'sm',
      darkMode: false,
    },
    navigation: { showNavbar: true, sticky: true, links: [{ label: 'Executive Brief', pageId: 'tpl04-home' }] },
    pages: [
      mkHome('tpl04-home', 'Executive Brief', [
        mkBlock(
          'tpl04-hero',
          'hero',
          0,
          {
            avatarUrl: '',
            fullName: 'Vikramaditya Sen',
            headline: 'Chief Product Officer & Enterprise Transformation Leader',
            bioShort:
              'Scaling multi-product SaaS businesses from $15M to $140M ARR through disciplined portfolio strategy and global team alignment.',
            socialLinks: [
              { platform: 'LinkedIn', url: 'https://linkedin.com/in/example-vsen' },
            ],
            ctaButton: { label: 'Board & Advisory Inquiries', url: '#tpl04-contact' },
          },
          { padding: { top: 64, bottom: 48 }, styles: { maxWidth: '960px' } }
        ),
        mkBlock('tpl04-ach', 'achievements', 1, {
          title: 'Executive Outcomes & Milestones',
          items: [
            {
              id: 'tpl04-a1',
              title: 'Enterprise ARR Expansion (3.8x)',
              issuer: 'Meridian Enterprise Cloud',
              date: '2021–2025',
              description: 'Led product portfolio expansion into Fortune 500 financial workflows across North America and EMEA.',
            },
            {
              id: 'tpl04-a2',
              title: 'Post-Merger Platform Unification',
              issuer: 'CoreBridge Holdings',
              date: '2020',
              description: 'Integrated three acquired analytics subsidiaries onto a unified commercial licensing model.',
            },
          ],
        }),
        mkBlock('tpl04-exp', 'experience', 2, {
          title: 'Leadership Track Record',
          timeline: [
            {
              role: 'Chief Product Officer',
              company: 'Meridian Enterprise Cloud',
              location: 'New York, NY',
              startDate: '2021-02',
              endDate: 'Present',
              isCurrent: true,
              achievements: [
                'Direct global organization of 85 product managers, researchers, and platform leads.',
                'Established quarterly capital allocation framework improving gross margin by 9 pts.',
              ],
            },
            {
              role: 'VP of Product Strategy',
              company: 'CoreBridge Holdings',
              location: 'Chicago, IL',
              startDate: '2017-05',
              endDate: '2021-01',
              isCurrent: false,
              achievements: [
                'Launched enterprise compliance suite generating $28M net-new annual bookings.',
              ],
            },
          ],
        }),
        mkBlock('tpl04-certs', 'certifications', 3, {
          title: 'Board Credentials & Executive Education',
          items: [
            {
              id: 'tpl04-c1',
              name: 'Executive Program in Corporate Governance',
              issuer: 'Wharton Executive Education',
              issueDate: '2022-09',
              credentialId: 'EXEC-8841',
              credentialUrl: '',
            },
          ],
        }),
        mkBlock('tpl04-contact', 'contact', 4, {
          title: 'Executive Office',
          email: 'vikram.sen@example.com',
          location: 'New York, NY',
          showContactForm: false,
        }),
      ]),
    ],
  },

  // 5. Freelancer Portfolio
  {
    templateKey: 'tpl-05-freelancer-portfolio',
    slug: 'freelancer-portfolio',
    title: 'Freelancer Portfolio',
    description:
      'Conversion-oriented consulting showcase pairing packaged service tiers, client testimonials, and curated freelance deliverables.',
    audience: 'Independent consultants, freelancers, and solo specialists',
    category: 'designer',
    styleTags: ['business', 'creative', 'light', 'designer'],
    tags: ['freelancer', 'services', 'pricing', 'testimonials', 'consulting'],
    thumbnailUrl: '/assets/hero-environment.jpg',
    visibility: 'free',
    priceInr: 0,
    version: 1,
    theme: {
      fontFamily: 'Plus Jakarta Sans, sans-serif',
      colorPalette: {
        primary: '#4D6B45',
        secondary: '#6B7280',
        background: '#FFFBF2',
        surface: '#F5EFE6',
        text: '#1F241D',
      },
      borderRadius: 'full',
      darkMode: false,
    },
    navigation: { showNavbar: true, sticky: true, links: [{ label: 'Services & Work', pageId: 'tpl05-home' }] },
    pages: [
      mkHome('tpl05-home', 'Services & Work', [
        mkBlock('tpl05-hero', 'hero', 0, {
          avatarUrl: '/assets/templates/scandinavian-workspace.jpg',
          fullName: 'Nadia Alvarez',
          headline: 'Independent Product & Webflow/React Partner for Growing Teams',
          bioShort:
            'Fixed-scope design sprints and conversion-focused web builds delivered in weeks—without agency overhead.',
          socialLinks: [
            { platform: 'LinkedIn', url: 'https://linkedin.com/in/example-nadia' },
            { platform: 'Dribbble', url: 'https://dribbble.com/example-nadia' },
          ],
          ctaButton: { label: 'View Service Packages', url: '#tpl05-services' },
        }),
        mkBlock('tpl05-services', 'services', 1, {
          title: 'Freelance Packages',
          servicesList: [
            {
              id: 'tpl05-s1',
              name: '2-Week Landing & Brand Sprint',
              priceLabel: '$2,800 flat',
              description: 'Positioning workshop, responsive UI design, copy polish, and production handoff.',
              deliverables: ['Messaging wireframe', 'Mobile + desktop design', 'Interactive prototype'],
            },
            {
              id: 'tpl05-s2',
              name: 'Monthly Product Design Retainer',
              priceLabel: '$4,500 / mo',
              description: 'Ongoing feature design, usability reviews, and design-system upkeep alongside your devs.',
              deliverables: ['Weekly Loom critiques', 'Figma tokens & specs', 'Async Slack channel'],
            },
          ],
        }),
        mkBlock('tpl05-projects', 'projects', 2, {
          title: 'Recent Client Launches',
          layout: 'grid',
          projectsList: [
            {
              id: 'tpl05-p1',
              title: 'Bramble Financial Onboarding',
              description: 'Streamlined 5-step SMB verification flow increasing day-1 activation by 31%.',
              imageUrl: '/assets/templates/scandinavian-workspace.jpg',
              tags: ['UX Audit', 'Figma', 'Conversion'],
              demoUrl: 'https://example.com/bramble',
              repoUrl: '',
            },
            {
              id: 'tpl05-p2',
              title: 'Fieldnote Climate Analytics',
              description: 'Marketing site, interactive calculator, and investor data room interface.',
              imageUrl: '/assets/tpl-architect.jpg',
              tags: ['Brand Web', 'Responsive UI'],
              demoUrl: 'https://example.com/fieldnote',
              repoUrl: '',
            },
          ],
        }),
        mkBlock('tpl05-testimonials', 'testimonials', 3, {
          title: 'Client Feedback (Sample Copy — Replace With Verified Quotes)',
          items: [
            {
              id: 'tpl05-t1',
              authorName: 'Jordan Lee (Sample Client)',
              authorRole: 'Co-Founder',
              company: 'Sample Ventures',
              quote: 'Clear communication, sharp product instincts, and zero hand-holding required from kickoff to ship.',
              avatarUrl: '',
            },
          ],
        }),
        mkBlock('tpl05-contact', 'contact', 4, {
          title: 'Book Discovery Call',
          email: 'nadia.alvarez@example.com',
          location: 'Austin, TX (Worldwide)',
          showContactForm: true,
        }),
      ]),
    ],
  },

  // 6. Academic & Researcher
  {
    templateKey: 'tpl-06-academic-researcher',
    slug: 'academic-researcher',
    title: 'Academic & Researcher',
    description:
      'Structured academic CV featuring research statement prose, degrees & fellowships, peer-reviewed publications, and grant credentials.',
    audience: 'University researchers, PhD candidates, and faculty',
    category: 'student',
    styleTags: ['professional', 'student', 'light'],
    tags: ['academic', 'research', 'publications', 'cv', 'education'],
    thumbnailUrl: '/assets/tpl-architect.jpg',
    visibility: 'free',
    priceInr: 0,
    version: 1,
    theme: {
      fontFamily: 'Playfair Display, Georgia, serif',
      colorPalette: {
        primary: '#1D4ED8',
        secondary: '#4B5563',
        background: '#FCFCFA',
        surface: '#F3F4F6',
        text: '#111827',
      },
      borderRadius: 'sm',
      darkMode: false,
    },
    navigation: {
      showNavbar: true,
      sticky: false,
      links: [
        { label: 'Curriculum Vitae', pageId: 'tpl06-home' },
        { label: 'Publications & Teaching', pageId: 'tpl06-pubs' },
      ],
    },
    pages: [
      mkHome('tpl06-home', 'Curriculum Vitae', [
        mkBlock('tpl06-hero', 'hero', 0, {
          avatarUrl: '',
          fullName: 'Dr. Elena Voronova',
          headline: 'Postdoctoral Fellow in Human-Centered Machine Intelligence',
          bioShort:
            'Investigating interpretable decision interfaces, algorithmic fairness audits, and collaborative scientific visualization.',
          socialLinks: [
            { platform: 'Google Scholar', url: 'https://example.com/voronova-scholar' },
            { platform: 'ORCID', url: 'https://example.com/voronova-orcid' },
          ],
          ctaButton: { label: 'Read Publications', url: '#tpl06-pubs' },
        }),
        mkBlock('tpl06-statement', 'rich-text', 1, {
          title: 'Research Interests & Statement',
          format: 'markdown',
          body: 'My research bridges formal statistical explainability with interactive human-computer interfaces. Specifically, I study how domain scientists calibrate trust when inspecting probabilistic forecasts.\n\nCurrent focus areas: Causal audit visualizations, reproducible lab benchmarks, and open-source scientific notebooks.',
        }),
        mkBlock('tpl06-edu', 'education', 2, {
          title: 'Academic Degrees',
          entries: [
            {
              id: 'tpl06-e1',
              institution: 'Technical University of Zurich',
              degree: 'Ph.D. in Computer Science',
              fieldOfStudy: 'Interactive Machine Learning',
              startDate: '2019-09',
              endDate: '2024-06',
              grade: 'Summa Cum Laude',
              highlights: [
                'Dissertation: Interactive Calibration Diagnostics for High-Stakes Clinical Models',
              ],
            },
            {
              id: 'tpl06-e2',
              institution: 'University of Waterloo',
              degree: 'B.Math in Applied Mathematics',
              fieldOfStudy: 'Statistics & Computing',
              startDate: '2015-09',
              endDate: '2019-05',
              grade: '3.94 / 4.0',
              highlights: [],
            },
          ],
        }),
        mkBlock('tpl06-certs', 'certifications', 3, {
          title: 'Fellowships & Grants',
          items: [
            {
              id: 'tpl06-c1',
              name: 'Open Science Reproducibility Fellowship',
              issuer: 'European Data Institute',
              issueDate: '2024-01',
              credentialUrl: '',
            },
          ],
        }),
        mkBlock('tpl06-contact', 'contact', 4, {
          title: 'Lab Contact',
          email: 'e.voronova@example.edu',
          location: 'Department of Informatics, Zurich',
          showContactForm: false,
        }),
      ]),
      {
        id: 'tpl06-pubs',
        title: 'Publications & Teaching',
        slug: 'publications',
        isHomePage: false,
        isVisible: true,
        blocks: [
          mkBlock('tpl06-pubs-list', 'projects', 0, {
            title: 'Selected Peer-Reviewed Publications',
            layout: 'compact',
            projectsList: [
              {
                id: 'tpl06-p1',
                title: 'Calibration Lenses for Domain Experts (CHI 2024)',
                description: 'Empirical evaluation with 48 clinicians comparing interactive uncertainty bands.',
                imageUrl: '',
                tags: ['Human-AI', 'CHI', 'Empirical Study'],
                demoUrl: 'https://example.com/chi2024-paper',
                repoUrl: 'https://github.com/example/calibration-lenses',
              },
              {
                id: 'tpl06-p2',
                title: 'FairAudit Benchmarks (NeurIPS Datasets 2023)',
                description: 'Open benchmark suite for subgroup drift across longitudinal tabular cohorts.',
                imageUrl: '',
                tags: ['Fairness', 'Open Data', 'Benchmarks'],
                demoUrl: 'https://example.com/fairaudit',
                repoUrl: 'https://github.com/example/fairaudit',
              },
            ],
          }),
          mkBlock('tpl06-teaching', 'experience', 1, {
            title: 'Teaching & Appointments',
            timeline: [
              {
                role: 'Lecturer — Data Visualization Systems',
                company: 'ETH Informatics Seminar',
                startDate: '2023-02',
                endDate: 'Present',
                isCurrent: true,
                achievements: ['Designed graduate lab curriculum completed by 110 students.'],
              },
            ],
          }),
        ],
      },
    ],
  },

  // 7. Photography Portfolio
  {
    templateKey: 'tpl-07-photography-portfolio',
    slug: 'photography-portfolio',
    title: 'Photography Portfolio',
    description:
      'Gallery-first dark exhibition layout showcasing local fine-art photography, minimal captions, and museum exhibition credits.',
    audience: 'Photographers, directors of photography, and visual artists',
    category: 'designer',
    styleTags: ['creative', 'dark', 'designer'],
    tags: ['photography', 'gallery', 'monochrome', 'exhibitions', 'visual'],
    thumbnailUrl: '/assets/templates/photo-coastal-arches.jpg',
    visibility: 'free',
    priceInr: 0,
    version: 1,
    theme: {
      fontFamily: 'Playfair Display, Georgia, serif',
      colorPalette: {
        primary: '#D4A373',
        secondary: '#A3A3A3',
        background: '#111111',
        surface: '#1A1A1A',
        text: '#F5F5F5',
      },
      borderRadius: 'none',
      darkMode: true,
    },
    navigation: { showNavbar: true, sticky: true, links: [{ label: 'Exhibition', pageId: 'tpl07-home' }] },
    pages: [
      mkHome('tpl07-home', 'Exhibition', [
        mkBlock(
          'tpl07-hero',
          'hero',
          0,
          {
            avatarUrl: '',
            fullName: 'Soren Halvorsen',
            headline: 'Architectural & Fine-Art Photographer',
            bioShort:
              'Documenting brutalist coastline concrete, natural light geometry, and quiet interiors on medium format film.',
            socialLinks: [
              { platform: 'Instagram', url: 'https://example.com/soren-photo' },
            ],
          },
          { padding: { top: 56, bottom: 32 }, styles: { maxWidth: '1120px' } }
        ),
        mkBlock(
          'tpl07-gallery',
          'image-gallery',
          1,
          {
            title: 'Selected Plates',
            columns: 3,
            images: [
              {
                id: 'tpl07-g1',
                url: '/assets/templates/photo-coastal-arches.jpg',
                alt: 'Coastal concrete arches in warm light',
                caption: 'Plate I — Coastal Pavilion, Jutland',
              },
              {
                id: 'tpl07-g2',
                url: '/assets/templates/dark-studio-object.jpg',
                alt: 'Dark studio still life with brass and ceramic',
                caption: 'Plate II — Studio Still Life No. 4',
              },
              {
                id: 'tpl07-g3',
                url: '/assets/tpl-architect.jpg',
                alt: 'Minimal travertine arch interior',
                caption: 'Plate III — Morning Courtyard Study',
              },
            ],
          },
          { styles: { maxWidth: '1120px' } }
        ),
        mkBlock('tpl07-series', 'projects', 2, {
          title: 'Published Monographs',
          layout: 'compact',
          projectsList: [
            {
              id: 'tpl07-p1',
              title: 'Concrete & Tide (2024)',
              description: '24 silver-gelatin prints examining coastal windbreakers across Scandinavia.',
              imageUrl: '/assets/templates/photo-coastal-arches.jpg',
              tags: ['Medium Format', 'Monograph'],
              demoUrl: 'https://example.com/concrete-tide',
              repoUrl: '',
            },
          ],
        }),
        mkBlock('tpl07-exhibitions', 'achievements', 3, {
          title: 'Selected Exhibitions',
          items: [
            {
              id: 'tpl07-a1',
              title: 'Nordic Light Biennial — Solo Room',
              issuer: 'Kunsthal Aarhus',
              date: '2024',
              description: 'Twelve large-format archival pigment prints curated for the East Pavilion.',
            },
          ],
        }),
        mkBlock('tpl07-contact', 'contact', 4, {
          title: 'Prints & Commissions',
          email: 'studio@halvorsen.example.com',
          location: 'Oslo / Copenhagen',
          showContactForm: false,
        }),
      ]),
    ],
  },

  // 8. Product Designer
  {
    templateKey: 'tpl-08-product-designer',
    slug: 'product-designer',
    title: 'Product Designer',
    description:
      'Crisp studio layout built around UX case-study cards, design research tooling, product leadership timeline, and client feedback.',
    audience: 'Product designers, UX researchers, and design systems leads',
    category: 'designer',
    styleTags: ['designer', 'minimal', 'light'],
    tags: ['product-design', 'ux', 'case-study', 'figma', 'design-systems'],
    thumbnailUrl: '/assets/templates/dark-studio-object.jpg',
    visibility: 'free',
    priceInr: 0,
    version: 1,
    theme: {
      fontFamily: 'Plus Jakarta Sans, sans-serif',
      colorPalette: {
        primary: '#4F46E5',
        secondary: '#6B7280',
        background: '#FAFAFA',
        surface: '#FFFFFF',
        text: '#18181B',
      },
      borderRadius: 'lg',
      darkMode: false,
    },
    navigation: { showNavbar: true, sticky: true, links: [{ label: 'Case Studies', pageId: 'tpl08-home' }] },
    pages: [
      mkHome('tpl08-home', 'Case Studies', [
        mkBlock('tpl08-hero', 'hero', 0, {
          avatarUrl: '',
          fullName: 'Maya Chen',
          headline: 'Senior Product Designer — Workflow & Developer UX',
          bioShort:
            'Turning complex technical workflows into calm, measurable product interfaces across web and mobile.',
          socialLinks: [
            { platform: 'LinkedIn', url: 'https://linkedin.com/in/example-mchen' },
            { platform: 'Figma', url: 'https://example.com/mchen-figma' },
          ],
          ctaButton: { label: 'Explore Case Studies', url: '#tpl08-projects' },
        }),
        mkBlock('tpl08-projects', 'projects', 1, {
          title: 'Product Case Studies',
          layout: 'grid',
          projectsList: [
            {
              id: 'tpl08-p1',
              title: 'Kestrel Incident Command Workspace',
              description: 'Redesigned multi-pane triage timeline, reducing average responder resolution time by 27%.',
              imageUrl: '/assets/templates/dark-studio-object.jpg',
              tags: ['Product UX', 'Design System', 'Usability Study'],
              demoUrl: 'https://example.com/kestrel-case',
              repoUrl: '',
            },
            {
              id: 'tpl08-p2',
              title: 'Atlas Permissions Matrix UX',
              description: 'Simplified role-based policy editing for non-technical workspace administrators.',
              imageUrl: '/assets/tpl-editorial.jpg',
              tags: ['Information Architecture', 'B2B SaaS'],
              demoUrl: 'https://example.com/atlas-rbac',
              repoUrl: '',
            },
          ],
        }),
        mkBlock('tpl08-skills', 'skills', 2, {
          title: 'Design & Research Toolkit',
          categories: [
            { categoryName: 'Product Craft', skillsList: ['Figma', 'Interaction Prototyping', 'Design Tokens'] },
            { categoryName: 'Research', skillsList: ['Concept Testing', 'Journey Mapping', 'WCAG Accessibility'] },
          ],
        }),
        mkBlock('tpl08-exp', 'experience', 3, {
          title: 'Experience',
          timeline: [
            {
              role: 'Staff Product Designer',
              company: 'Kestrel Reliability',
              location: 'Seattle, WA',
              startDate: '2022-01',
              endDate: 'Present',
              isCurrent: true,
              achievements: ['Led 0-to-1 mobile incident companion launch for 18k engineers.'],
            },
          ],
        }),
        mkBlock('tpl08-contact', 'contact', 4, {
          title: 'Collaborate',
          email: 'maya.chen@example.com',
          location: 'Seattle, WA',
          showContactForm: true,
        }),
      ]),
    ],
  },

  // 9. Creative Agency
  {
    templateKey: 'tpl-09-creative-agency',
    slug: 'creative-agency',
    title: 'Creative Agency',
    description:
      'High-impact studio showcase pairing bold agency positioning, capability tiers, visual gallery spreads, and multi-page navigation.',
    audience: 'Design studios, boutique agencies, and digital collectives',
    category: 'product-manager',
    styleTags: ['creative', 'business', 'light'],
    tags: ['agency', 'studio', 'branding', 'services', 'multi-page'],
    thumbnailUrl: '/assets/tpl-architect.jpg',
    visibility: 'free',
    priceInr: 0,
    version: 1,
    theme: {
      fontFamily: 'Plus Jakarta Sans, sans-serif',
      colorPalette: {
        primary: '#D97706',
        secondary: '#57534E',
        background: '#F4F1EA',
        surface: '#FFFFFF',
        text: '#191A16',
      },
      borderRadius: 'md',
      darkMode: false,
    },
    navigation: {
      showNavbar: true,
      sticky: true,
      links: [
        { label: 'Studio', pageId: 'tpl09-home' },
        { label: 'Capabilities', pageId: 'tpl09-caps' },
      ],
    },
    pages: [
      mkHome('tpl09-home', 'Studio', [
        mkBlock(
          'tpl09-hero',
          'hero',
          0,
          {
            avatarUrl: '',
            fullName: 'Atelier Koma',
            headline: 'Independent Brand & Digital Product Studio',
            bioShort:
              'We craft iconic visual systems, interactive launches, and high-converting digital flagships for ambitious companies.',
            socialLinks: [
              { platform: 'Behance', url: 'https://example.com/atelier-koma' },
              { platform: 'LinkedIn', url: 'https://linkedin.com/company/example-koma' },
            ],
            ctaButton: { label: 'Start a Project Brief', url: '#tpl09-contact' },
          },
          { padding: { top: 72, bottom: 56 }, styles: { maxWidth: '1080px' } }
        ),
        mkBlock('tpl09-services', 'services', 1, {
          title: 'Studio Capabilities',
          servicesList: [
            {
              id: 'tpl09-s1',
              name: 'Brand Identity & Guidelines',
              priceLabel: 'From $8,000',
              description: 'Visual positioning, custom typography pairing, color systems, and digital launch kit.',
              deliverables: ['Brand strategy deck', 'Visual identity system', 'Social & web templates'],
            },
            {
              id: 'tpl09-s2',
              name: 'Flagship Web Experience',
              priceLabel: 'From $14,000',
              description: 'Custom interactive product marketing website engineered for speed and clarity.',
              deliverables: ['Art direction & motion', 'Responsive production build', 'SEO & analytics setup'],
            },
          ],
        }),
        mkBlock('tpl09-projects', 'projects', 2, {
          title: 'Selected Studio Releases',
          layout: 'grid',
          projectsList: [
            {
              id: 'tpl09-p1',
              title: 'Ochre Botanical Skincare',
              description: 'Reimagined direct-to-consumer digital storefront and editorial journal.',
              imageUrl: '/assets/tpl-architect.jpg',
              tags: ['Rebrand', 'E-commerce UI'],
              demoUrl: 'https://example.com/ochre',
              repoUrl: '',
            },
            {
              id: 'tpl09-p2',
              title: 'Verge Audio Hardware',
              description: 'Launch campaign and interactive configurator for studio reference monitors.',
              imageUrl: '/assets/templates/dark-studio-object.jpg',
              tags: ['Campaign', '3D Web'],
              demoUrl: 'https://example.com/verge',
              repoUrl: '',
            },
          ],
        }),
        mkBlock('tpl09-contact', 'contact', 3, {
          title: 'New Business',
          email: 'hello@atelierkoma.example.com',
          phone: '+44 20 7946 0192',
          location: 'London & Berlin',
          showContactForm: true,
        }),
      ]),
      {
        id: 'tpl09-caps',
        title: 'Capabilities',
        slug: 'capabilities',
        isHomePage: false,
        isVisible: true,
        blocks: [
          mkBlock('tpl09-gallery', 'image-gallery', 0, {
            title: 'Studio Mood & Environment',
            columns: 2,
            images: [
              { id: 'tpl09-g1', url: '/assets/tpl-architect.jpg', alt: 'Studio interior', caption: 'Architecture' },
              { id: 'tpl09-g2', url: '/assets/tpl-casebook.jpg', alt: 'Editorial print archive', caption: 'Print & Identity' },
            ],
          }),
          mkBlock('tpl09-about', 'about', 1, {
            title: 'How We Partner',
            bioParagraphs: [
              'Every engagement pairs one Creative Director with a Lead Product Engineer from discovery through launch.',
            ],
            highlights: ['Fixed Milestone Pricing', 'Senior-Only Team'],
          }),
        ],
      },
    ],
  },

  // 10. Elegant Personal Brand
  {
    templateKey: 'tpl-10-elegant-personal-brand',
    slug: 'elegant-personal-brand',
    title: 'Elegant Personal Brand',
    description:
      'Light Editorial signature in Vanilla Cream, Butter Yellow accents, and Sage Olive ink paired with serif essays and refined spacing.',
    audience: 'Writers, independent advisors, and thoughtful personal brands',
    category: 'other',
    styleTags: ['minimal', 'creative', 'light', 'professional'],
    tags: ['editorial', 'cream', 'writer', 'personal-brand', 'serif'],
    thumbnailUrl: '/assets/tpl-casebook.jpg',
    visibility: 'free',
    priceInr: 0,
    version: 1,
    theme: {
      fontFamily: 'Playfair Display, Georgia, serif',
      colorPalette: {
        primary: '#777B52',
        secondary: '#615F52',
        background: '#FFF8E8',
        surface: '#F5EFE0',
        text: '#191A16',
      },
      borderRadius: 'md',
      darkMode: false,
    },
    navigation: { showNavbar: true, sticky: false, links: [{ label: 'Journal & Work', pageId: 'tpl10-home' }] },
    pages: [
      mkHome('tpl10-home', 'Journal & Work', [
        mkBlock(
          'tpl10-hero',
          'hero',
          0,
          {
            avatarUrl: '/assets/tpl-casebook.jpg',
            fullName: 'Ananya Deshmukh',
            headline: 'Author, Design Essayist & Strategic Advisor',
            bioShort:
              'Writing on enduring software craft, creative discipline, and calm organizational leadership.',
            socialLinks: [
              { platform: 'Substack', url: 'https://example.com/ananya-notes' },
              { platform: 'LinkedIn', url: 'https://linkedin.com/in/example-ananya' },
            ],
          },
          { padding: { top: 72, bottom: 48 }, styles: { textAlign: 'center', maxWidth: '780px' } }
        ),
        mkBlock('tpl10-essay', 'rich-text', 1, {
          title: 'Current Note',
          format: 'markdown',
          body: 'Good tools disappear into the cadence of thinking. Whether writing an essay or shaping a software canvas, restraint creates space for real attention.\n\nEach quarter I partner with two founder teams on narrative clarity and publish long-form essays in Quiet Systems.',
        }),
        mkBlock('tpl10-projects', 'projects', 2, {
          title: 'Selected Essays & Books',
          layout: 'compact',
          projectsList: [
            {
              id: 'tpl10-p1',
              title: 'Quiet Systems (Collected Essays)',
              description: 'Twelve illustrated monographs on software longevity and creative studios.',
              imageUrl: '/assets/tpl-editorial.jpg',
              tags: ['Publishing', 'Essays'],
              demoUrl: 'https://example.com/quiet-systems',
              repoUrl: '',
            },
          ],
        }),
        mkBlock('tpl10-social', 'social-links', 3, {
          title: 'Elsewhere',
          layout: 'row',
          links: [
            { platform: 'Newsletter', label: 'Weekly Dispatch', url: 'https://example.com/dispatch' },
            { platform: 'Speaking', label: 'Talk Archive', url: 'https://example.com/talks' },
          ],
        }),
        mkBlock('tpl10-contact', 'contact', 4, {
          title: 'Correspondence',
          email: 'ananya@example.com',
          location: 'Mumbai, India',
          showContactForm: false,
        }),
      ]),
    ],
  },

  // 11. Student Portfolio
  {
    templateKey: 'tpl-11-student-portfolio',
    slug: 'student-portfolio',
    title: 'Student Portfolio',
    description:
      'Approachable sky-toned academic & early-career layout highlighting university coursework, hackathons, skills, and verified certifications.',
    audience: 'Students, interns, and recent computer science or design graduates',
    category: 'student',
    styleTags: ['student', 'developer', 'light'],
    tags: ['student', 'graduate', 'internship', 'education', 'hackathon'],
    thumbnailUrl: '/assets/hero-environment.jpg',
    visibility: 'free',
    priceInr: 0,
    version: 1,
    theme: {
      fontFamily: 'Plus Jakarta Sans, sans-serif',
      colorPalette: {
        primary: '#0284C7',
        secondary: '#64748B',
        background: '#F8FAFC',
        surface: '#EFF6FF',
        text: '#0F172A',
      },
      borderRadius: 'lg',
      darkMode: false,
    },
    navigation: { showNavbar: true, sticky: true, links: [{ label: 'Portfolio', pageId: 'tpl11-home' }] },
    pages: [
      mkHome('tpl11-home', 'Portfolio', [
        mkBlock('tpl11-hero', 'hero', 0, {
          avatarUrl: '',
          fullName: 'Kabir Sharma',
          headline: 'B.Tech Computer Science Student • Seeking 2027 SWE Internships',
          bioShort:
            'Curious builder passionate about web applications, open-source tooling, and intuitive developer interfaces.',
          socialLinks: [
            { platform: 'GitHub', url: 'https://github.com/example-kabir' },
            { platform: 'LinkedIn', url: 'https://linkedin.com/in/example-kabir' },
          ],
          ctaButton: { label: 'View Class & Hackathon Projects', url: '#tpl11-projects' },
        }),
        mkBlock('tpl11-edu', 'education', 1, {
          title: 'Education',
          entries: [
            {
              id: 'tpl11-e1',
              institution: 'National Institute of Engineering',
              degree: 'B.Tech in Computer Science & Engineering',
              startDate: '2023-08',
              endDate: '2027-05',
              grade: 'CGPA 9.1 / 10',
              highlights: [
                'Relevant Coursework: Data Structures, Operating Systems, Database Systems, Web Architecture',
                'Lead Coordinator — Campus Open Source Collective',
              ],
            },
          ],
        }),
        mkBlock('tpl11-skills', 'skills', 2, {
          title: 'Technical Skills',
          categories: [
            { categoryName: 'Languages & Frameworks', skillsList: ['TypeScript', 'Python', 'React', 'Node.js'] },
            { categoryName: 'Databases & Tools', skillsList: ['MongoDB', 'Git & GitHub', 'Docker Basics'] },
          ],
        }),
        mkBlock('tpl11-projects', 'projects', 3, {
          title: 'Academic & Hackathon Projects',
          layout: 'grid',
          projectsList: [
            {
              id: 'tpl11-p1',
              title: 'StudySync Timetable Solver',
              description: 'Conflict-free semester planner built in 36 hours using constraint propagation and React.',
              imageUrl: '/assets/tpl-tech.jpg',
              tags: ['React', 'TypeScript', 'Algorithms'],
              demoUrl: 'https://example.com/studysync',
              repoUrl: 'https://github.com/example/studysync',
            },
            {
              id: 'tpl11-p2',
              title: 'Campus Transit Live Tracker',
              description: 'Lightweight WebSocket shuttle tracker serving 1,400 daily campus commuters.',
              imageUrl: '/assets/templates/scandinavian-workspace.jpg',
              tags: ['Node.js', 'WebSockets', 'MongoDB'],
              demoUrl: 'https://example.com/transit',
              repoUrl: 'https://github.com/example/transit',
            },
          ],
        }),
        mkBlock('tpl11-certs', 'certifications', 4, {
          title: 'Certifications',
          items: [
            {
              id: 'tpl11-c1',
              name: 'MongoDB Associate Developer Track',
              issuer: 'MongoDB University',
              issueDate: '2025-08',
              credentialUrl: 'https://example.com/cert-mongo',
            },
          ],
        }),
        mkBlock('tpl11-contact', 'contact', 5, {
          title: 'Reach Out',
          email: 'kabir.sharma@example.edu',
          location: 'Hyderabad, India',
          showContactForm: true,
        }),
      ]),
    ],
  },

  // 12. Dark Premium
  {
    templateKey: 'tpl-12-dark-premium',
    slug: 'dark-premium',
    title: 'Dark Premium',
    description:
      'Deep obsidian showcase illuminated by warm champagne-gold accents, spacious luxury dark framing, and crisp executive engineering polish.',
    audience: 'Senior engineers, staff designers, and creative technologists',
    category: 'software-engineer',
    styleTags: ['dark', 'developer', 'designer', 'minimal'],
    tags: ['dark', 'luxury', 'gold', 'senior', 'engineering'],
    thumbnailUrl: '/assets/templates/dark-studio-object.jpg',
    visibility: 'free',
    priceInr: 0,
    version: 1,
    theme: {
      fontFamily: 'Inter, system-ui, sans-serif',
      colorPalette: {
        primary: '#F4D76B',
        secondary: '#A1A1AA',
        background: '#07080D',
        surface: '#10121C',
        text: '#F4F4F5',
      },
      borderRadius: 'md',
      darkMode: true,
    },
    navigation: { showNavbar: true, sticky: true, links: [{ label: 'Index', pageId: 'tpl12-home' }] },
    pages: [
      mkHome('tpl12-home', 'Index', [
        mkBlock(
          'tpl12-hero',
          'hero',
          0,
          {
            avatarUrl: '/assets/templates/dark-studio-object.jpg',
            fullName: 'Julian Vance',
            headline: 'Principal Frontend Architect & Design Engineer',
            bioShort:
              'Crafting sub-16ms interactive canvas engines, design systems, and flagship developer workspaces.',
            socialLinks: [
              { platform: 'GitHub', url: 'https://github.com/example-jvance' },
              { platform: 'LinkedIn', url: 'https://linkedin.com/in/example-jvance' },
            ],
            ctaButton: { label: 'Explore Selected Works', url: '#tpl12-projects' },
          },
          { padding: { top: 72, bottom: 52 }, styles: { maxWidth: '1040px' } }
        ),
        mkBlock('tpl12-projects', 'projects', 1, {
          title: 'Signature Builds',
          layout: 'grid',
          projectsList: [
            {
              id: 'tpl12-p1',
              title: 'Obsidian Vector Canvas',
              description: 'Hardware-accelerated node and layout inspector supporting 10k concurrent primitives.',
              imageUrl: '/assets/templates/dark-studio-object.jpg',
              tags: ['WebGL', 'TypeScript', 'React'],
              demoUrl: 'https://example.com/obsidian-canvas',
              repoUrl: 'https://github.com/example/obsidian-canvas',
            },
            {
              id: 'tpl12-p2',
              title: 'VaultKey Enterprise SSO',
              description: 'Zero-trust policy dashboard with real-time audit visualizations.',
              imageUrl: '/assets/tpl-tech.jpg',
              tags: ['Security UX', 'Node.js', 'Cryptography'],
              demoUrl: 'https://example.com/vaultkey',
              repoUrl: '',
            },
          ],
        }),
        mkBlock('tpl12-skills', 'skills', 2, {
          title: 'Technical Mastery',
          categories: [
            { categoryName: 'Frontend Performance', skillsList: ['React 18', 'Three.js', 'WebAssembly'] },
            { categoryName: 'Systems', skillsList: ['Node.js', 'CRDT Sync', 'Distributed Caching'] },
          ],
        }),
        mkBlock('tpl12-exp', 'experience', 3, {
          title: 'Selected Roles',
          timeline: [
            {
              role: 'Principal Design Engineer',
              company: 'Lumina Systems',
              location: 'San Francisco, CA',
              startDate: '2021-06',
              endDate: 'Present',
              isCurrent: true,
              achievements: ['Owned core studio editor architecture used by 200k+ creators monthly.'],
            },
          ],
        }),
        mkBlock('tpl12-contact', 'contact', 4, {
          title: 'Direct Contact',
          email: 'julian.vance@example.com',
          location: 'San Francisco, CA',
          showContactForm: true,
        }),
      ]),
    ],
  },

  // 13. Startup Founder
  {
    templateKey: 'tpl-13-startup-founder',
    slug: 'startup-founder',
    title: 'Startup Founder',
    description:
      'Entrepreneurial slate-and-emerald layout spotlighting founder thesis, ventures built, key commercial milestones, and advisory work.',
    audience: 'Startup founders, technical CEOs, and angel operators',
    category: 'product-manager',
    styleTags: ['business', 'dark', 'professional'],
    tags: ['founder', 'startup', 'ventures', 'achievements', 'advisory'],
    thumbnailUrl: '/assets/tpl-tech.jpg',
    visibility: 'free',
    priceInr: 0,
    version: 1,
    theme: {
      fontFamily: 'Plus Jakarta Sans, sans-serif',
      colorPalette: {
        primary: '#10B981',
        secondary: '#94A3B8',
        background: '#0B1312',
        surface: '#13201E',
        text: '#ECFDF5',
      },
      borderRadius: 'md',
      darkMode: true,
    },
    navigation: { showNavbar: true, sticky: true, links: [{ label: 'Ventures', pageId: 'tpl13-home' }] },
    pages: [
      mkHome('tpl13-home', 'Ventures', [
        mkBlock('tpl13-hero', 'hero', 0, {
          avatarUrl: '',
          fullName: 'Tara Malhotra',
          headline: '2x Technical Founder & Seed Product Operator',
          bioShort:
            'Building developer infrastructure startups from zero to acquisition, and advising early-stage technical founders.',
          socialLinks: [
            { platform: 'LinkedIn', url: 'https://linkedin.com/in/example-tara' },
            { platform: 'X', url: 'https://example.com/tara-x' },
          ],
          ctaButton: { label: 'Pitch / Advisory Inquiries', url: '#tpl13-contact' },
        }),
        mkBlock('tpl13-projects', 'projects', 1, {
          title: 'Ventures & Products',
          layout: 'grid',
          projectsList: [
            {
              id: 'tpl13-p1',
              title: 'RelayMesh (Acquired 2024)',
              description: 'Co-founded webhook reliability infrastructure serving 3,200 engineering teams.',
              imageUrl: '/assets/tpl-tech.jpg',
              tags: ['Co-Founder & CEO', 'Series A', 'Developer Tools'],
              demoUrl: 'https://example.com/relaymesh',
              repoUrl: '',
            },
            {
              id: 'tpl13-p2',
              title: 'LedgerPulse Labs (Current)',
              description: 'Real-time treasury observability platform for global fintech startups.',
              imageUrl: '/assets/templates/dark-studio-object.jpg',
              tags: ['Founder', 'Fintech', 'Seed Stage'],
              demoUrl: 'https://example.com/ledgerpulse',
              repoUrl: '',
            },
          ],
        }),
        mkBlock('tpl13-ach', 'achievements', 2, {
          title: 'Operating Milestones',
          items: [
            {
              id: 'tpl13-a1',
              title: 'Successful Strategic Exit — RelayMesh',
              issuer: 'CloudScale Corp',
              date: '2024',
              description: 'Completed full product and team acquisition following 14 consecutive quarters of net retention >125%.',
            },
          ],
        }),
        mkBlock('tpl13-services', 'services', 3, {
          title: 'Founder Advisory Focus',
          servicesList: [
            {
              id: 'tpl13-s1',
              name: '0-to-1 GTM & Product Advisory',
              priceLabel: 'Equity Advisory',
              description: 'Bi-weekly architecture, pricing, and enterprise pilot reviews for pre-seed teams.',
              deliverables: ['Pricing model review', 'First 10 enterprise pilot intros'],
            },
          ],
        }),
        mkBlock('tpl13-contact', 'contact', 4, {
          title: 'Investor & Founder Office',
          email: 'tara@malhotra.example.com',
          location: 'London / Bengaluru',
          showContactForm: true,
        }),
      ]),
    ],
  },

  // 14. Content Creator
  {
    templateKey: 'tpl-14-content-creator',
    slug: 'content-creator',
    title: 'Content Creator',
    description:
      'Vibrant terracotta-linen creator hub showcasing multi-channel social links, sponsor media kit packages, and audience collaborations.',
    audience: 'Video creators, educators, newsletter writers, and podcasters',
    category: 'other',
    styleTags: ['creative', 'light', 'business'],
    tags: ['creator', 'media-kit', 'sponsors', 'newsletter', 'social-links'],
    thumbnailUrl: '/assets/tpl-editorial.jpg',
    visibility: 'free',
    priceInr: 0,
    version: 1,
    theme: {
      fontFamily: 'Plus Jakarta Sans, sans-serif',
      colorPalette: {
        primary: '#BE123C',
        secondary: '#78716C',
        background: '#FFF5F0',
        surface: '#FFE8DD',
        text: '#1F1716',
      },
      borderRadius: 'full',
      darkMode: false,
    },
    navigation: { showNavbar: true, sticky: true, links: [{ label: 'Creator Hub', pageId: 'tpl14-home' }] },
    pages: [
      mkHome('tpl14-home', 'Creator Hub', [
        mkBlock('tpl14-hero', 'hero', 0, {
          avatarUrl: '/assets/tpl-editorial.jpg',
          fullName: 'Devon Brooks',
          headline: 'Design Educator, YouTuber & Newsletter Host',
          bioShort:
            'Breaking down real-world product design teardowns and creative coding workflows for curious makers weekly.',
          socialLinks: [
            { platform: 'YouTube', url: 'https://example.com/devon-yt' },
            { platform: 'Newsletter', url: 'https://example.com/devon-newsletter' },
          ],
          ctaButton: { label: 'Sponsor Media Kit', url: '#tpl14-services' },
        }),
        mkBlock('tpl14-social', 'social-links', 1, {
          title: 'Channels & Community',
          layout: 'grid',
          links: [
            { platform: 'YouTube', label: 'Weekly Breakdowns', url: 'https://example.com/yt' },
            { platform: 'Podcast', label: 'Craft & Process Show', url: 'https://example.com/pod' },
            { platform: 'Substack', label: 'Sunday Dispatch', url: 'https://example.com/sub' },
            { platform: 'GitHub', label: 'Starter Snippets', url: 'https://github.com/example/snippets' },
          ],
        }),
        mkBlock('tpl14-services', 'services', 2, {
          title: 'Brand Sponsorship Packages',
          servicesList: [
            {
              id: 'tpl14-s1',
              name: 'Integrated Video Feature + Newsletter',
              priceLabel: '$2,200 / campaign',
              description: '60-second custom product integration paired with primary newsletter placement.',
              deliverables: ['Dedicated tracking link', 'Pre-publish script sign-off', 'Performance recap'],
            },
          ],
        }),
        mkBlock('tpl14-projects', 'projects', 3, {
          title: 'Featured Collaborations & Courses',
          layout: 'grid',
          projectsList: [
            {
              id: 'tpl14-p1',
              title: 'Motion Systems Workshop',
              description: 'Hands-on 4-hour curriculum covering micro-interactions and accessible motion.',
              imageUrl: '/assets/tpl-editorial.jpg',
              tags: ['Workshop', 'Curriculum'],
              demoUrl: 'https://example.com/motion-workshop',
              repoUrl: '',
            },
          ],
        }),
        mkBlock('tpl14-contact', 'contact', 4, {
          title: 'Partnerships',
          email: 'partnerships@devonbrooks.example.com',
          location: 'Toronto, Canada',
          showContactForm: true,
        }),
      ]),
    ],
  },

  // 15. Timeline Portfolio
  {
    templateKey: 'tpl-15-timeline-portfolio',
    slug: 'timeline-portfolio',
    title: 'Timeline Portfolio',
    description:
      'Chronological slate-and-teal career narrative highlighting multi-chapter experience progression, education, credentials, and milestone projects.',
    audience: 'Experienced professionals highlighting career growth over time',
    category: 'software-engineer',
    styleTags: ['professional', 'light', 'minimal'],
    tags: ['timeline', 'career', 'chronological', 'resume', 'milestones'],
    thumbnailUrl: '/assets/tpl-casebook.jpg',
    visibility: 'free',
    priceInr: 0,
    version: 1,
    theme: {
      fontFamily: 'Inter, system-ui, sans-serif',
      colorPalette: {
        primary: '#0F766E',
        secondary: '#64748B',
        background: '#F1F5F9',
        surface: '#FFFFFF',
        text: '#0F172A',
      },
      borderRadius: 'md',
      darkMode: false,
    },
    navigation: { showNavbar: true, sticky: true, links: [{ label: 'Career Journey', pageId: 'tpl15-home' }] },
    pages: [
      mkHome('tpl15-home', 'Career Journey', [
        mkBlock('tpl15-hero', 'hero', 0, {
          avatarUrl: '',
          fullName: 'Meera Krishnan',
          headline: 'Engineering Manager & Cloud Reliability Specialist',
          bioShort:
            '11 years progressing from backend systems contributor to leading multi-squad platform reliability.',
          socialLinks: [
            { platform: 'LinkedIn', url: 'https://linkedin.com/in/example-meera' },
            { platform: 'GitHub', url: 'https://github.com/example-meera' },
          ],
          ctaButton: { label: 'Read Full Timeline', url: '#tpl15-exp' },
        }),
        mkBlock('tpl15-about', 'about', 1, {
          title: 'Career Narrative',
          bioParagraphs: [
            'My career has centered on bridging deep technical fundamentals with calm team execution—moving sequentially from database internals into engineering leadership.',
          ],
          highlights: ['11+ Years', '3 Engineering Teams', '99.99% Uptime SLA'],
        }),
        mkBlock('tpl15-exp', 'experience', 2, {
          title: 'Chronological Career Timeline',
          timeline: [
            {
              role: 'Director of Platform Engineering',
              company: 'Aether Commerce',
              location: 'Bengaluru',
              startDate: '2023-03',
              endDate: 'Present',
              isCurrent: true,
              achievements: [
                'Lead 4 platform squads supporting checkout, observability, and deployment automation.',
              ],
            },
            {
              role: 'Senior Staff SRE',
              company: 'Aether Commerce',
              location: 'Bengaluru',
              startDate: '2020-01',
              endDate: '2023-02',
              isCurrent: false,
              achievements: [
                'Designed active-active multi-region failover lowering unplanned outage impact by 82%.',
              ],
            },
            {
              role: 'Backend Systems Engineer',
              company: 'FinStack Technologies',
              location: 'Chennai',
              startDate: '2016-07',
              endDate: '2019-12',
              isCurrent: false,
              achievements: [
                'Built idempotent payment settlement workers and audit trail exports.',
              ],
            },
          ],
        }),
        mkBlock('tpl15-edu', 'education', 3, {
          title: 'Academic Foundation',
          entries: [
            {
              id: 'tpl15-e1',
              institution: 'Anna University',
              degree: 'B.E. in Computer Science',
              startDate: '2012-08',
              endDate: '2016-05',
              grade: 'First Class Distinction',
              highlights: [],
            },
          ],
        }),
        mkBlock('tpl15-projects', 'projects', 4, {
          title: 'Key Milestone Deliverables',
          layout: 'compact',
          projectsList: [
            {
              id: 'tpl15-p1',
              title: 'Zero-Downtime Schema Migration Toolkit',
              description: 'Dual-write verification harness enabling live online migrations with zero downtime.',
              imageUrl: '',
              tags: ['Reliability', 'MongoDB', 'TypeScript'],
              demoUrl: 'https://example.com/migration-toolkit',
              repoUrl: 'https://github.com/example/migration-toolkit',
            },
          ],
        }),
        mkBlock('tpl15-contact', 'contact', 5, {
          title: 'Connect',
          email: 'meera.krishnan@example.com',
          location: 'Bengaluru, India',
          showContactForm: true,
        }),
      ]),
    ],
  },
];

export function buildPortfolioFromOfficialTemplate(
  tpl: OfficialTemplateDefinition,
  options: { ownerId: string; workspaceId: string; slug: string; title?: string }
): PortfolioDocument {
  const now = new Date().toISOString();
  return {
    id: `tpl-${tpl.templateKey}`,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    ownerId: options.ownerId,
    workspaceId: options.workspaceId,
    slug: options.slug,
    title: options.title || tpl.title,
    isPublished: false,
    settings: { allowSearchIndexing: true },
    seo: {
      metaTitle: `${options.title || tpl.title} | Portfolio`,
      metaDescription: tpl.description,
    },
    theme: tpl.theme,
    navigation: tpl.navigation,
    pages: tpl.pages,
    createdAt: now,
    updatedAt: now,
  };
}
