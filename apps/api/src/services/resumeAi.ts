import type { ResumeContentData } from '@pagecraft/types';
import { callUnifiedAiChat, isAiProviderConfigured, AiUpstreamError } from './ai.js';
import { ProviderNotConfiguredError } from './entitlements.js';
import { computeProfileCompleteness } from '@pagecraft/schema';
import type { IProfessionalProfileDocument } from '../models/ProfessionalProfile.js';

export interface ResumeTailorSuggestion {
  headlineSuggestion: string;
  summarySuggestion: string;
  missingKeywords: string[];
  experienceRewrites: Array<{
    experienceId: string;
    role: string;
    company: string;
    originalBullets: string[];
    suggestedBullets: string[];
  }>;
  honestyWarnings: string[];
}

export async function tailorResumeToJobDescription(params: {
  content: ResumeContentData;
  jobDescription: string;
  targetRole?: string;
}): Promise<ResumeTailorSuggestion> {
  if (!isAiProviderConfigured()) {
    throw new ProviderNotConfiguredError(
      'AI_PROVIDER_NOT_CONFIGURED',
      'Configure GROQ_API_KEY (or GEMINI_API_KEY) on the server to use AI resume tailoring.'
    );
  }

  const systemPrompt = [
    'You are the Pagecraft Career & Resume Tailoring Engine.',
    'Return ONLY valid JSON matching the schema.',
    'STRICT TRUTHFULNESS POLICY: You must ONLY rephrase and emphasize the candidate’s ACTUAL existing skills, projects, and work bullets for clarity and ATS alignment.',
    'NEVER fabricate jobs, companies, metrics not supported by the source, degrees, or claim proficiency in tools absent from their profile.',
    'List target keywords missing from the resume separately under missingKeywords so the user can decide whether they truly possess them.',
  ].join('\n');

  const compactResume = {
    headline: params.content.personalInfo.headline,
    summary: params.content.summary,
    skills: (params.content.skills || []).map((s) => s.name),
    experience: (params.content.experience || []).slice(0, 6).map((e) => ({
      experienceId: e.id,
      role: e.role,
      company: e.company,
      bullets: e.bullets,
    })),
  };

  const userPrompt = `Target Role: ${params.targetRole || 'As specified in Job Description'}

JOB DESCRIPTION:
${params.jobDescription.slice(0, 5000)}

CANDIDATE RESUME DATA:
${JSON.stringify(compactResume)}

Respond with JSON:
{
  "headlineSuggestion": "string",
  "summarySuggestion": "string",
  "missingKeywords": ["string"],
  "experienceRewrites": [
    {
      "experienceId": "must match input experienceId",
      "role": "string",
      "company": "string",
      "originalBullets": ["string"],
      "suggestedBullets": ["string"]
    }
  ],
  "honestyWarnings": ["short note reminding what skills were missing rather than fabricated"]
}`;

  const { text } = await callUnifiedAiChat(
    {
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      expectJson: true,
      temperature: 0.3,
    },
    { timeoutMs: 18000 }
  );

  try {
    const parsed = JSON.parse(text);
    return {
      headlineSuggestion: String(parsed?.headlineSuggestion || compactResume.headline || ''),
      summarySuggestion: String(parsed?.summarySuggestion || compactResume.summary || ''),
      missingKeywords: Array.isArray(parsed?.missingKeywords) ? parsed.missingKeywords.map(String).slice(0, 20) : [],
      experienceRewrites: Array.isArray(parsed?.experienceRewrites) ? parsed.experienceRewrites : [],
      honestyWarnings: Array.isArray(parsed?.honestyWarnings) ? parsed.honestyWarnings.map(String) : [],
    };
  } catch {
    throw new AiUpstreamError(502, 'AI_INVALID_JSON', 'AI returned malformed tailoring JSON.');
  }
}

export function buildRealDashboardRecommendations(params: {
  profile: IProfessionalProfileDocument | null;
  resumeCount: number;
  portfolioCount: number;
  publishedPortfolioCount: number;
}): Array<{
  id: string;
  title: string;
  description: string;
  actionLabel: string;
  route: string;
  priority: 'high' | 'medium' | 'low';
}> {
  const recs: Array<{
    id: string;
    title: string;
    description: string;
    actionLabel: string;
    route: string;
    priority: 'high' | 'medium' | 'low';
  }> = [];

  const completeness = computeProfileCompleteness((params.profile?.toObject?.() || params.profile || {}) as any);

  if (completeness.score < 70) {
    recs.push({
      id: 'complete-profile',
      title: `Complete your Professional Profile (${completeness.score}%)`,
      description: `Missing recommended sections: ${completeness.missing.slice(0, 3).join(', ')}. Completing your profile powers both Resumes and Portfolios.`,
      actionLabel: 'Open Profile',
      route: '/profile',
      priority: 'high',
    });
  }

  if (params.resumeCount === 0) {
    recs.push({
      id: 'create-first-resume',
      title: 'Create your first tailored Resume',
      description: 'Generate an ATS-ready or Modern editorial resume seeded directly from your profile or import an existing PDF/DOCX.',
      actionLabel: 'Open Resume Studio',
      route: '/resumes/templates',
      priority: 'high',
    });
  }

  if (params.portfolioCount > 0 && params.publishedPortfolioCount === 0) {
    recs.push({
      id: 'publish-portfolio',
      title: 'Publish your Portfolio site',
      description: 'You have an active portfolio draft ready to go live on a shareable pagecraft.app/:slug URL.',
      actionLabel: 'Manage Portfolios',
      route: '/designs',
      priority: 'medium',
    });
  } else if (params.portfolioCount === 0) {
    recs.push({
      id: 'create-portfolio',
      title: 'Start a Visual Portfolio Website',
      description: 'Choose from 15 portfolio templates or build with the 14-block granular editor.',
      actionLabel: 'Browse Templates',
      route: '/designs',
      priority: 'medium',
    });
  }

  if (recs.length === 0) {
    recs.push({
      id: 'tailor-resume',
      title: 'Tailor a Resume version for your next target role',
      description: 'Create an independent role-specific resume variant and export validated PDF / ATS outputs.',
      actionLabel: 'Open Resumes',
      route: '/resumes',
      priority: 'low',
    });
  }

  return recs;
}

export async function generateAiPortfolioDraftFromPrompt(params: {
  prompt: string;
  preferredMode: 'blocks' | 'hybrid' | 'freeform';
  profile: IProfessionalProfileDocument | null;
}): Promise<{
  title: string;
  headline: string;
  themePreset: 'dark' | 'editorial' | 'minimal';
  blocks: Array<{ type: string; content: Record<string, any> }>;
  freeformElements: Array<Record<string, any>>;
}> {
  if (!isAiProviderConfigured()) {
    throw new ProviderNotConfiguredError(
      'AI_PROVIDER_NOT_CONFIGURED',
      'Configure GROQ_API_KEY (or GEMINI_API_KEY) on the server to generate AI portfolio drafts.'
    );
  }

  const verifiedFacts = params.profile
    ? {
        fullName: params.profile.personalInfo?.fullName || '',
        headline: params.profile.headline || '',
        summary: params.profile.summary || '',
        skills: (params.profile.skills || []).map((s) => s.name),
        experience: (params.profile.workExperience || []).slice(0, 4).map((e) => ({
          role: e.role,
          company: e.company,
          startDate: e.startDate,
          endDate: e.endDate || (e.current ? 'Present' : ''),
          bullets: e.bullets,
        })),
        projects: (params.profile.projects || []).slice(0, 4).map((p) => ({
          name: p.name,
          description: p.description,
          technologies: p.technologies,
        })),
        email: params.profile.personalInfo?.email || '',
        location: params.profile.personalInfo?.location || '',
      }
    : null;

  const systemPrompt = [
    'You are the Pagecraft Portfolio Architect.',
    'Return ONLY valid JSON for an editable portfolio draft preview (never raw HTML or <script>).',
    'STRICT RULE: Ground ALL bio facts, projects, roles, skills, and contact details ONLY in the provided verifiedProfile (or clear bracketed placeholders like [Add your project] if profile lacks them). NEVER fabricate companies, metrics, or credentials.',
  ].join('\n');

  const userPrompt = `User Request: ${params.prompt}
Preferred Mode: ${params.preferredMode}
Verified Profile Data: ${JSON.stringify(verifiedFacts)}

Return JSON:
{
  "title": "short portfolio title",
  "headline": "concise role headline",
  "themePreset": "dark" | "editorial" | "minimal",
  "blocks": [
    { "type": "hero" | "about" | "projects" | "skills" | "experience" | "contact", "content": { ... } }
  ]
}`;

  const { text } = await callUnifiedAiChat(
    {
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      expectJson: true,
      temperature: 0.3,
    },
    { timeoutMs: 20000 }
  );

  try {
    const parsed = JSON.parse(text);
    return {
      title: String(parsed?.title || `${verifiedFacts?.fullName || 'Creative'} Portfolio`),
      headline: String(parsed?.headline || verifiedFacts?.headline || ''),
      themePreset: ['dark', 'editorial', 'minimal'].includes(parsed?.themePreset) ? parsed.themePreset : 'editorial',
      blocks: Array.isArray(parsed?.blocks) ? parsed.blocks.slice(0, 8) : [],
      freeformElements: [],
    };
  } catch {
    throw new AiUpstreamError(502, 'AI_INVALID_JSON', 'AI returned malformed portfolio draft JSON.');
  }
}
