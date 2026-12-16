import type {
  ProfessionalProfileDocument,
  ResumeContentData,
  ResumeDocument,
  ResumeSectionConfig,
  ResumeStyleConfig,
  ResumeTemplateDefinition,
} from '@pagecraft/types';

export const DEFAULT_RESUME_SECTION_ORDER: ResumeSectionConfig[] = [
  { id: 'sec-summary', type: 'summary', title: 'Professional Summary', visible: true, order: 0 },
  { id: 'sec-experience', type: 'experience', title: 'Work Experience', visible: true, order: 1 },
  { id: 'sec-projects', type: 'projects', title: 'Selected Projects', visible: true, order: 2 },
  { id: 'sec-skills', type: 'skills', title: 'Technical & Core Skills', visible: true, order: 3 },
  { id: 'sec-education', type: 'education', title: 'Education', visible: true, order: 4 },
  { id: 'sec-certifications', type: 'certifications', title: 'Certifications', visible: true, order: 5 },
  { id: 'sec-achievements', type: 'achievements', title: 'Achievements', visible: false, order: 6 },
  { id: 'sec-languages', type: 'languages', title: 'Languages', visible: false, order: 7 },
  { id: 'sec-publications', type: 'publications', title: 'Publications', visible: false, order: 8 },
  { id: 'sec-volunteer', type: 'volunteer', title: 'Volunteer Experience', visible: false, order: 9 },
];

const BASE_RESUME_PREVIEW_CONTENT: ResumeContentData = {
  personalInfo: {
    fullName: 'Aarav Kulkarni',
    headline: 'Staff Full-Stack Systems Engineer',
    email: 'aarav.kulkarni@example.com',
    phone: '+91 98200 11223',
    location: 'Bengaluru, India',
    website: 'https://aaravk.dev',
    socialLinks: [
      { platform: 'GitHub', url: 'https://github.com/aaravk-dev' },
      { platform: 'LinkedIn', url: 'https://linkedin.com/in/aaravk-dev' },
    ],
  },
  summary:
    'Systems-focused engineer with 6+ years architecting multi-tenant SaaS editors, real-time document pipelines, and accessible React applications that scale cleanly under heavy production workloads.',
  experience: [
    {
      id: 'exp-sample-1',
      role: 'Staff Software Engineer',
      company: 'Atelier Cloud Systems',
      location: 'Bengaluru',
      startDate: '2023-03',
      current: true,
      bullets: [
        'Architected a deterministic JSON document compiler serving 180k monthly active creators.',
        'Reduced PDF export p95 latency by 62% with pure-Node streaming validation.',
      ],
    },
    {
      id: 'exp-sample-2',
      role: 'Senior Frontend Architect',
      company: 'Northstar Digital',
      location: 'Remote',
      startDate: '2020-07',
      endDate: '2023-02',
      bullets: [
        'Led design-system unification across 4 web surfaces with WCAG AA contrast compliance.',
      ],
    },
  ],
  education: [
    {
      id: 'edu-sample-1',
      degree: 'B.Tech in Computer Science',
      institution: 'National Institute of Technology',
      startDate: '2016',
      endDate: '2020',
      gpa: '9.1 / 10',
    },
  ],
  skills: [
    { id: 'sk-1', name: 'TypeScript', category: 'Languages', level: 'expert' },
    { id: 'sk-2', name: 'React & Zustand', category: 'Frontend', level: 'expert' },
    { id: 'sk-3', name: 'Node.js & Express', category: 'Backend', level: 'advanced' },
    { id: 'sk-4', name: 'MongoDB Atlas', category: 'Database', level: 'advanced' },
    { id: 'sk-5', name: 'System Architecture', category: 'Engineering', level: 'advanced' },
  ],
  projects: [
    {
      id: 'proj-sample-1',
      name: 'CanvasFlow Sync Engine',
      role: 'Creator',
      description: 'Conflict-aware bidirectional state synchronizer across structured profiles and web docs.',
      technologies: ['TypeScript', 'Yjs', 'WebSockets'],
      highlights: ['Zero unintended manual override collisions across 40k edits'],
    },
  ],
  certifications: [
    {
      id: 'cert-sample-1',
      name: 'MongoDB Certified Developer Associate',
      issuer: 'MongoDB University',
      issueDate: '2024',
    },
  ],
  achievements: [
    {
      id: 'ach-sample-1',
      title: 'Top 5 Open-Source Developer Tooling Award',
      issuer: 'OSS India Summit',
      date: '2024',
    },
  ],
  languages: [
    { id: 'lang-1', name: 'English', proficiency: 'fluent' },
    { id: 'lang-2', name: 'Hindi', proficiency: 'native' },
  ],
};

function sampleWithPersonalOverride(
  fullName: string,
  headline: string,
  location: string,
  summary: string
): ResumeContentData {
  return {
    ...BASE_RESUME_PREVIEW_CONTENT,
    personalInfo: {
      ...BASE_RESUME_PREVIEW_CONTENT.personalInfo,
      fullName,
      headline,
      location,
    },
    summary,
  };
}

export const RESUME_TEMPLATES: ResumeTemplateDefinition[] = [
  {
    id: 'basic-classic-ats',
    name: 'Classic ATS Standard',
    category: 'basic',
    styleTags: ['Single Column', 'High ATS Pass', 'Traditional'],
    description: 'Clean single-column chronological layout engineered for maximum automated applicant tracking readability.',
    atsFriendly: true,
    layoutMode: 'single-column',
    defaultStyle: {
      templateId: 'basic-classic-ats',
      accentColor: '#191A16',
      fontFamily: 'Inter',
      fontSize: 'standard',
      lineHeight: 'normal',
      layoutMode: 'single-column',
      showPhoto: false,
      pageSize: 'A4',
    },
    previewSample: BASE_RESUME_PREVIEW_CONTENT,
  },
  {
    id: 'basic-minimal-serif',
    name: 'Swiss Ruled Serif',
    category: 'basic',
    styleTags: ['Minimal', 'Editorial Serif', 'ATS-Safe'],
    description: 'Crisp hairline rules, balanced margins, and authoritative serif section headings for consultants and writers.',
    atsFriendly: true,
    layoutMode: 'single-column',
    defaultStyle: {
      templateId: 'basic-minimal-serif',
      accentColor: '#4A4E3A',
      fontFamily: 'Georgia',
      fontSize: 'standard',
      lineHeight: 'relaxed',
      layoutMode: 'single-column',
      showPhoto: false,
      pageSize: 'A4',
    },
    previewSample: sampleWithPersonalOverride(
      'Meera Deshmukh',
      'Senior Strategy & Operations Consultant',
      'Mumbai, India',
      'Advisory strategist turning complex multi-market operations into measurable margin growth and durable team workflows.'
    ),
  },
  {
    id: 'basic-compact-onepage',
    name: 'Compact Engineering One-Pager',
    category: 'basic',
    styleTags: ['Dense Single Page', 'ATS-Ready', 'Technical'],
    description: 'Tight vertical rhythm and compact spacing tailored to fit deep technical impact cleanly on one page.',
    atsFriendly: true,
    layoutMode: 'single-column',
    defaultStyle: {
      templateId: 'basic-compact-onepage',
      accentColor: '#2563EB',
      fontFamily: 'IBM Plex Sans',
      fontSize: 'compact',
      lineHeight: 'tight',
      layoutMode: 'single-column',
      showPhoto: false,
      pageSize: 'Letter',
    },
    previewSample: sampleWithPersonalOverride(
      'Rohan Nair',
      'Backend Infrastructure Engineer',
      'Hyderabad, India',
      'Distributed backend engineer focused on high-throughput queues, schema integrity, and low-latency API gateways.'
    ),
  },
  {
    id: 'modern-olive-editorial',
    name: 'Pagecraft Light Editorial',
    category: 'modern',
    styleTags: ['Signature', 'Two Column', 'Editorial'],
    description: 'Signature Pagecraft visual grammar pairing warm stone rule accents, sage olive labels, and scannable columns.',
    atsFriendly: true,
    layoutMode: 'two-column',
    defaultStyle: {
      templateId: 'modern-olive-editorial',
      accentColor: '#777B52',
      fontFamily: 'Inter',
      fontSize: 'standard',
      lineHeight: 'normal',
      layoutMode: 'two-column',
      showPhoto: false,
      pageSize: 'A4',
    },
    previewSample: BASE_RESUME_PREVIEW_CONTENT,
  },
  {
    id: 'modern-slate-sidebar',
    name: 'Slate Sidebar Two-Column',
    category: 'modern',
    styleTags: ['Two Column', 'Sidebar', 'Structured'],
    description: 'Structured left skills & contact rail paired with a generous right-hand career and project narrative.',
    atsFriendly: false,
    layoutMode: 'two-column',
    defaultStyle: {
      templateId: 'modern-slate-sidebar',
      accentColor: '#334155',
      fontFamily: 'IBM Plex Sans',
      fontSize: 'standard',
      lineHeight: 'normal',
      layoutMode: 'two-column',
      showPhoto: true,
      pageSize: 'A4',
    },
    previewSample: sampleWithPersonalOverride(
      'Ananya Iyer',
      'Principal Product Designer',
      'Pune, India',
      'Human-centered product designer crafting cohesive multi-platform SaaS workspaces and tactile web interfaces.'
    ),
  },
  {
    id: 'modern-tech-mono',
    name: 'Developer Systems Matrix',
    category: 'modern',
    styleTags: ['Technical', 'Skill Matrix', 'Modern'],
    description: 'Precision engineering resume highlighting systems architecture, open-source repositories, and categorized stacks.',
    atsFriendly: true,
    layoutMode: 'single-column',
    defaultStyle: {
      templateId: 'modern-tech-mono',
      accentColor: '#0F766E',
      fontFamily: 'IBM Plex Sans',
      fontSize: 'standard',
      lineHeight: 'normal',
      layoutMode: 'single-column',
      showPhoto: false,
      pageSize: 'A4',
    },
    previewSample: BASE_RESUME_PREVIEW_CONTENT,
  },
  {
    id: 'modern-split-timeline',
    name: 'Chronological Timeline Rail',
    category: 'modern',
    styleTags: ['Timeline', 'Modern', 'Clean Hierarchy'],
    description: 'Left-aligned temporal markers emphasize career velocity, promotions, and cross-functional impact.',
    atsFriendly: true,
    layoutMode: 'single-column',
    defaultStyle: {
      templateId: 'modern-split-timeline',
      accentColor: '#7C2D12',
      fontFamily: 'Roboto Slab',
      fontSize: 'standard',
      lineHeight: 'normal',
      layoutMode: 'single-column',
      showPhoto: false,
      pageSize: 'A4',
    },
    previewSample: sampleWithPersonalOverride(
      'Kabir Verma',
      'Group Product Manager',
      'Delhi NCR, India',
      'Product leader scaling B2B creator SaaS monetization, AI copilot adoption, and self-serve growth funnels.'
    ),
  },
  {
    id: 'creative-atelier-photo',
    name: 'Atelier Portrait Header',
    category: 'creative',
    styleTags: ['Creative', 'Portrait Frame', 'Two Column'],
    description: 'Refined editorial portrait frame with asymmetric color bands designed for creatives and design leads.',
    atsFriendly: false,
    layoutMode: 'two-column',
    defaultStyle: {
      templateId: 'creative-atelier-photo',
      accentColor: '#9A6B2F',
      fontFamily: 'Merriweather',
      fontSize: 'standard',
      lineHeight: 'relaxed',
      layoutMode: 'two-column',
      showPhoto: true,
      pageSize: 'A4',
    },
    previewSample: sampleWithPersonalOverride(
      'Tara Sengupta',
      'Creative Director & Brand Architect',
      'Kolkata, India',
      'Multidisciplinary art director uniting editorial typography, 3D motion, and high-converting digital storytelling.'
    ),
  },
  {
    id: 'creative-studio-grid',
    name: 'Studio Showcase Grid',
    category: 'creative',
    styleTags: ['Creative', 'Skill Pills', 'Project Cards'],
    description: 'Bold nameplate header with pill skill badges and elevated project highlights tailored for portfolio builders.',
    atsFriendly: false,
    layoutMode: 'two-column',
    defaultStyle: {
      templateId: 'creative-studio-grid',
      accentColor: '#B45309',
      fontFamily: 'Inter',
      fontSize: 'standard',
      lineHeight: 'normal',
      layoutMode: 'two-column',
      showPhoto: false,
      pageSize: 'A4',
    },
    previewSample: BASE_RESUME_PREVIEW_CONTENT,
  },
  {
    id: 'creative-botanical-ink',
    name: 'Botanical Ivory & Ink',
    category: 'creative',
    styleTags: ['Creative', 'High Contrast', 'Distinctive'],
    description: 'Ink-black headline ribbon paired with subtle amber accent tags and generous editorial margin breathing room.',
    atsFriendly: false,
    layoutMode: 'single-column',
    defaultStyle: {
      templateId: 'creative-botanical-ink',
      accentColor: '#191A16',
      fontFamily: 'Georgia',
      fontSize: 'comfortable',
      lineHeight: 'relaxed',
      layoutMode: 'single-column',
      showPhoto: false,
      pageSize: 'A4',
    },
    previewSample: sampleWithPersonalOverride(
      'Nisha Rao',
      'UX Researcher & Content Strategist',
      'Chennai, India',
      'Qualitative & quantitative researcher translating user behavior into clear information architecture.'
    ),
  },
  {
    id: 'executive-boardroom',
    name: 'Executive Boardroom Brief',
    category: 'executive',
    styleTags: ['Executive', 'Leadership', 'ATS-Safe'],
    description: 'Authoritative centered masthead, crisp double dividers, and quantified P&L/impact callouts for VPs & Directors.',
    atsFriendly: true,
    layoutMode: 'single-column',
    defaultStyle: {
      templateId: 'executive-boardroom',
      accentColor: '#1E293B',
      fontFamily: 'Georgia',
      fontSize: 'comfortable',
      lineHeight: 'relaxed',
      layoutMode: 'single-column',
      showPhoto: false,
      pageSize: 'Letter',
    },
    previewSample: sampleWithPersonalOverride(
      'Vikramaditya Menon',
      'VP of Engineering & Platform Scale',
      'Bengaluru, India',
      'Engineering executive leading 90+ person global organizations across cloud security, developer productivity, and M&A integration.'
    ),
  },
  {
    id: 'executive-director',
    name: 'Academic & Research Fellow',
    category: 'executive',
    styleTags: ['Executive', 'Academic', 'Publications'],
    description: 'Balanced two-column hierarchy spotlighting research grants, fellowships, leadership, and technical honors.',
    atsFriendly: true,
    layoutMode: 'two-column',
    defaultStyle: {
      templateId: 'executive-director',
      accentColor: '#3F6212',
      fontFamily: 'Merriweather',
      fontSize: 'standard',
      lineHeight: 'normal',
      layoutMode: 'two-column',
      showPhoto: false,
      pageSize: 'A4',
    },
    previewSample: BASE_RESUME_PREVIEW_CONTENT,
  },
];

export function getResumeTemplateById(templateId?: string): ResumeTemplateDefinition {
  return (
    RESUME_TEMPLATES.find((t) => t.id === templateId) ||
    RESUME_TEMPLATES.find((t) => t.id === 'modern-olive-editorial') ||
    RESUME_TEMPLATES[0]
  );
}

export function profileToResumeContent(profile: Partial<ProfessionalProfileDocument>): ResumeContentData {
  return {
    personalInfo: {
      fullName: profile.personalInfo?.fullName || 'Your Full Name',
      headline: profile.headline || '',
      email: profile.personalInfo?.email || profile.contactInfo?.email || '',
      phone: profile.personalInfo?.phone || profile.contactInfo?.phone || '',
      location: profile.personalInfo?.location || profile.contactInfo?.location || '',
      website: profile.personalInfo?.website || profile.contactInfo?.website || '',
      avatarUrl: profile.personalInfo?.avatarUrl || '',
      socialLinks: (profile.socialLinks || []).map((s) => ({
        platform: s.platform,
        url: s.url,
      })),
    },
    summary: profile.summary || '',
    experience: (profile.workExperience || []).map((e) => ({
      id: e.id,
      sourceEntryId: e.id,
      role: e.role,
      company: e.company,
      location: e.location,
      startDate: e.startDate,
      endDate: e.endDate,
      current: e.current,
      bullets: Array.isArray(e.bullets) ? [...e.bullets] : [],
    })),
    education: (profile.education || []).map((ed) => ({
      id: ed.id,
      sourceEntryId: ed.id,
      degree: ed.degree,
      institution: ed.institution,
      fieldOfStudy: ed.fieldOfStudy,
      startDate: ed.startDate,
      endDate: ed.endDate,
      gpa: ed.gpa,
      description: ed.description,
    })),
    skills: (profile.skills || []).map((sk) => ({
      id: sk.id,
      sourceEntryId: sk.id,
      name: sk.name,
      category: sk.category,
      level: sk.level,
    })),
    projects: (profile.projects || []).map((pr) => ({
      id: pr.id,
      sourceEntryId: pr.id,
      name: pr.name,
      role: pr.role,
      description: pr.description,
      technologies: Array.isArray(pr.technologies) ? [...pr.technologies] : [],
      liveUrl: pr.liveUrl,
      repoUrl: pr.repoUrl,
      highlights: Array.isArray(pr.highlights) ? [...pr.highlights] : [],
    })),
    certifications: (profile.certifications || []).map((c) => ({
      id: c.id,
      sourceEntryId: c.id,
      name: c.name,
      issuer: c.issuer,
      issueDate: c.issueDate,
      credentialUrl: c.credentialUrl,
    })),
    achievements: (profile.achievements || []).map((a) => ({
      id: a.id,
      sourceEntryId: a.id,
      title: a.title,
      issuer: a.issuer,
      date: a.date,
      description: a.description,
    })),
    languages: (profile.languages || []).map((l) => ({
      id: l.id,
      sourceEntryId: l.id,
      name: l.name,
      proficiency: l.proficiency,
    })),
    publications: [],
    volunteerExperience: [],
    customSections: [],
  };
}

export function createStarterResumeContent(userName = 'Your Full Name', email = ''): ResumeContentData {
  return {
    personalInfo: {
      fullName: userName,
      headline: '',
      email,
      phone: '',
      location: '',
      website: '',
      socialLinks: [],
    },
    summary: '',
    experience: [],
    education: [],
    skills: [],
    projects: [],
    certifications: [],
    achievements: [],
    languages: [],
    publications: [],
    volunteerExperience: [],
    customSections: [],
  };
}

export function computeProfileCompleteness(profile: {
  personalInfo?: { fullName?: string; email?: string; location?: string };
  headline?: string;
  summary?: string;
  workExperience?: any[];
  education?: any[];
  skills?: any[];
  projects?: any[];
  socialLinks?: any[];
}): { score: number; missing: string[] } {
  const checks: Array<{ label: string; ok: boolean; weight: number }> = [
    { label: 'Full name', ok: Boolean(profile.personalInfo?.fullName?.trim()), weight: 12 },
    { label: 'Professional headline', ok: Boolean(profile.headline?.trim()), weight: 14 },
    { label: 'Professional summary', ok: Boolean(profile.summary?.trim() && profile.summary.trim().length >= 30), weight: 14 },
    { label: 'Contact email', ok: Boolean(profile.personalInfo?.email?.trim()), weight: 8 },
    { label: 'Work experience', ok: Array.isArray(profile.workExperience) && profile.workExperience.length > 0, weight: 18 },
    { label: 'Education', ok: Array.isArray(profile.education) && profile.education.length > 0, weight: 12 },
    { label: 'Skills (3+ recommended)', ok: Array.isArray(profile.skills) && profile.skills.length >= 3, weight: 12 },
    { label: 'Projects', ok: Array.isArray(profile.projects) && profile.projects.length > 0, weight: 6 },
    { label: 'Social links', ok: Array.isArray(profile.socialLinks) && profile.socialLinks.length > 0, weight: 4 },
  ];

  let score = 0;
  const missing: string[] = [];
  for (const item of checks) {
    if (item.ok) {
      score += item.weight;
    } else {
      missing.push(item.label);
    }
  }
  return { score: Math.min(100, score), missing };
}
