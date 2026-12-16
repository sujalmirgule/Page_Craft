import type { SyncConflict, SyncDirection } from '@pagecraft/types';
import { profileToResumeContent } from '@pagecraft/schema';
import type { IProfessionalProfileDocument } from '../models/ProfessionalProfile.js';
import type { IResumeDocument } from '../models/Resume.js';
import type { IPortfolioDocument } from '../models/Portfolio.js';
import { SyncAuditEvent } from '../models/SyncAuditEvent.js';
import { Resume } from '../models/Resume.js';
import { ResumeVersion } from '../models/ResumeVersion.js';
import { Portfolio } from '../models/Portfolio.js';
import { ProfessionalProfile } from '../models/ProfessionalProfile.js';

export interface SyncPreviewResult {
  direction: SyncDirection;
  targetId: string;
  targetTitle: string;
  autoSyncableFields: Array<{
    fieldPath: string;
    label: string;
    sourceValue: unknown;
    currentValue: unknown;
  }>;
  conflicts: SyncConflict[];
}

function stableEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

function getHeroPortfolioSummary(portfolio: IPortfolioDocument) {
  const allBlocks = (portfolio.pages || []).flatMap((p) => p.blocks || []);
  const hero = allBlocks.find((b: any) => b.type === 'hero' || b.type === 'header') as any;
  const about = allBlocks.find((b: any) => b.type === 'about') as any;
  const skills = allBlocks.find((b: any) => b.type === 'skills') as any;
  const contact = allBlocks.find((b: any) => b.type === 'contact') as any;
  return { hero, about, skills, contact };
}

export async function previewSync(params: {
  userId: string;
  direction: SyncDirection;
  targetId: string;
}): Promise<SyncPreviewResult> {
  const profile = await ProfessionalProfile.findOne({ userId: params.userId });
  if (!profile) {
    throw new Error('PROFILE_NOT_FOUND');
  }

  if (params.direction === 'profile_to_resume' || params.direction === 'resume_to_profile') {
    const resume = await Resume.findOne({ _id: params.targetId, userId: params.userId });
    if (!resume) throw new Error('RESUME_NOT_FOUND');

    const customized = new Set<string>(resume.syncStatus?.customizedFields || []);
    const fromProfile = profileToResumeContent(profile.toObject() as any);

    const candidates: Array<{
      fieldPath: string;
      label: string;
      profileVal: unknown;
      resumeVal: unknown;
    }> = [
      {
        fieldPath: 'personalInfo.fullName',
        label: 'Full Name',
        profileVal: fromProfile.personalInfo.fullName,
        resumeVal: resume.content?.personalInfo?.fullName || '',
      },
      {
        fieldPath: 'personalInfo.headline',
        label: 'Professional Headline',
        profileVal: fromProfile.personalInfo.headline,
        resumeVal: resume.content?.personalInfo?.headline || '',
      },
      {
        fieldPath: 'personalInfo.email',
        label: 'Email',
        profileVal: fromProfile.personalInfo.email || '',
        resumeVal: resume.content?.personalInfo?.email || '',
      },
      {
        fieldPath: 'personalInfo.location',
        label: 'Location',
        profileVal: fromProfile.personalInfo.location || '',
        resumeVal: resume.content?.personalInfo?.location || '',
      },
      {
        fieldPath: 'summary',
        label: 'Professional Summary',
        profileVal: fromProfile.summary,
        resumeVal: resume.content?.summary || '',
      },
      {
        fieldPath: 'experience',
        label: 'Work Experience',
        profileVal: fromProfile.experience,
        resumeVal: resume.content?.experience || [],
      },
      {
        fieldPath: 'education',
        label: 'Education',
        profileVal: fromProfile.education,
        resumeVal: resume.content?.education || [],
      },
      {
        fieldPath: 'skills',
        label: 'Skills',
        profileVal: fromProfile.skills,
        resumeVal: resume.content?.skills || [],
      },
      {
        fieldPath: 'projects',
        label: 'Projects',
        profileVal: fromProfile.projects,
        resumeVal: resume.content?.projects || [],
      },
    ];

    const autoSyncableFields: SyncPreviewResult['autoSyncableFields'] = [];
    const conflicts: SyncConflict[] = [];

    for (const c of candidates) {
      const sourceValue = params.direction === 'profile_to_resume' ? c.profileVal : c.resumeVal;
      const targetValue = params.direction === 'profile_to_resume' ? c.resumeVal : c.profileVal;
      if (stableEqual(sourceValue, targetValue)) continue;

      const isEmptyTarget =
        targetValue === '' ||
        targetValue === null ||
        targetValue === undefined ||
        (Array.isArray(targetValue) && targetValue.length === 0);

      const hasConflict =
        !isEmptyTarget &&
        (params.direction === 'profile_to_resume'
          ? customized.has(c.fieldPath) || !stableEqual(targetValue, sourceValue)
          : !stableEqual(targetValue, sourceValue));

      if (hasConflict) {
        conflicts.push({
          fieldPath: c.fieldPath,
          label: c.label,
          sourceValue,
          targetValue,
        });
      } else {
        autoSyncableFields.push({
          fieldPath: c.fieldPath,
          label: c.label,
          sourceValue,
          currentValue: targetValue,
        });
      }
    }

    return {
      direction: params.direction,
      targetId: resume._id.toString(),
      targetTitle: resume.title,
      autoSyncableFields,
      conflicts,
    };
  }

  // Portfolio sync preview
  const portfolio = await Portfolio.findOne({ _id: params.targetId, ownerId: params.userId, isDeleted: { $ne: true } });
  if (!portfolio) throw new Error('PORTFOLIO_NOT_FOUND');

  const { hero, about, skills, contact } = getHeroPortfolioSummary(portfolio);
  const portfolioFullName = hero?.content?.fullName || '';
  const portfolioHeadline = hero?.content?.headline || '';
  const portfolioSummary = about?.content?.bioParagraphs?.[0] || hero?.content?.bioShort || '';
  const portfolioEmail = contact?.content?.email || '';
  const portfolioSkillNames = (skills?.content?.categories || []).flatMap((cat: any) =>
    (cat.skillsList || cat.skills || []).map((s: any) => (typeof s === 'string' ? s : s.name)).filter(Boolean)
  );
  const profileSkillNames = (profile.skills || []).map((s) => s.name).filter(Boolean);

  const pairs = [
    {
      fieldPath: 'personalInfo.fullName',
      label: 'Full Name (Hero)',
      profileVal: profile.personalInfo?.fullName || '',
      portfolioVal: portfolioFullName,
    },
    {
      fieldPath: 'headline',
      label: 'Headline (Hero)',
      profileVal: profile.headline || '',
      portfolioVal: portfolioHeadline,
    },
    {
      fieldPath: 'summary',
      label: 'Bio / Summary (About)',
      profileVal: profile.summary || '',
      portfolioVal: portfolioSummary,
    },
    {
      fieldPath: 'contactInfo.email',
      label: 'Email (Contact)',
      profileVal: profile.personalInfo?.email || profile.contactInfo?.email || '',
      portfolioVal: portfolioEmail,
    },
    {
      fieldPath: 'skills',
      label: 'Skills List',
      profileVal: profileSkillNames,
      portfolioVal: portfolioSkillNames,
    },
  ];

  const autoSyncableFields: SyncPreviewResult['autoSyncableFields'] = [];
  const conflicts: SyncConflict[] = [];

  for (const p of pairs) {
    const sourceValue = params.direction === 'profile_to_portfolio' ? p.profileVal : p.portfolioVal;
    const targetValue = params.direction === 'profile_to_portfolio' ? p.portfolioVal : p.profileVal;
    if (stableEqual(sourceValue, targetValue)) continue;
    const isEmptyTarget =
      targetValue === '' || (Array.isArray(targetValue) && targetValue.length === 0);
    if (isEmptyTarget) {
      autoSyncableFields.push({
        fieldPath: p.fieldPath,
        label: p.label,
        sourceValue,
        currentValue: targetValue,
      });
    } else {
      conflicts.push({
        fieldPath: p.fieldPath,
        label: p.label,
        sourceValue,
        targetValue,
      });
    }
  }

  return {
    direction: params.direction,
    targetId: portfolio._id.toString(),
    targetTitle: portfolio.title,
    autoSyncableFields,
    conflicts,
  };
}

export async function applySyncPlan(params: {
  userId: string;
  direction: SyncDirection;
  targetId: string;
  resolutions: Record<string, 'keep_target' | 'overwrite_with_source'>;
  fieldsToSync?: string[];
}) {
  const preview = await previewSync(params);
  const profile = await ProfessionalProfile.findOne({ userId: params.userId });
  if (!profile) throw new Error('PROFILE_NOT_FOUND');

  const selected = new Set<string>();
  for (const f of preview.autoSyncableFields) {
    if (!params.fieldsToSync || params.fieldsToSync.includes(f.fieldPath)) {
      selected.add(f.fieldPath);
    }
  }
  for (const c of preview.conflicts) {
    if (params.resolutions[c.fieldPath] === 'overwrite_with_source') {
      selected.add(c.fieldPath);
    }
  }

  const appliedFields = [...selected];
  if (appliedFields.length === 0) {
    return { appliedFields: [], eventId: null, message: 'No changes selected or overwritten.' };
  }

  if (params.direction === 'profile_to_resume') {
    const resume = await Resume.findOne({ _id: params.targetId, userId: params.userId });
    if (!resume) throw new Error('RESUME_NOT_FOUND');

    const beforeSnapshot = JSON.parse(JSON.stringify(resume.content));
    const latestVer = await ResumeVersion.findOne({ resumeId: resume._id }).sort({ versionNumber: -1 });
    await ResumeVersion.create({
      resumeId: resume._id,
      userId: profile.userId,
      versionNumber: (latestVer?.versionNumber ?? 0) + 1,
      label: 'Pre-Sync Checkpoint',
      templateId: resume.templateId,
      style: resume.style,
      sectionOrder: resume.sectionOrder,
      content: beforeSnapshot,
    });

    const mapped = profileToResumeContent(profile.toObject() as any);
    const nextContent = JSON.parse(JSON.stringify(resume.content));
    for (const fp of appliedFields) {
      if (fp === 'personalInfo.fullName') nextContent.personalInfo.fullName = mapped.personalInfo.fullName;
      if (fp === 'personalInfo.headline') nextContent.personalInfo.headline = mapped.personalInfo.headline;
      if (fp === 'personalInfo.email') nextContent.personalInfo.email = mapped.personalInfo.email;
      if (fp === 'personalInfo.location') nextContent.personalInfo.location = mapped.personalInfo.location;
      if (fp === 'summary') nextContent.summary = mapped.summary;
      if (fp === 'experience') nextContent.experience = mapped.experience;
      if (fp === 'education') nextContent.education = mapped.education;
      if (fp === 'skills') nextContent.skills = mapped.skills;
      if (fp === 'projects') nextContent.projects = mapped.projects;
    }

    resume.content = nextContent;
    resume.syncStatus = {
      linkedToProfile: true,
      lastSyncedAt: new Date().toISOString(),
      customizedFields: (resume.syncStatus?.customizedFields || []).filter((f) => !selected.has(f)),
      pendingConflicts: preview.conflicts.filter((c) => !selected.has(c.fieldPath)),
    };
    resume.markModified('content');
    resume.markModified('syncStatus');
    await resume.save();

    const event = await SyncAuditEvent.create({
      userId: profile.userId,
      direction: params.direction,
      targetType: 'resume',
      targetId: resume._id.toString(),
      appliedFields,
      conflictResolutions: params.resolutions,
      beforeSnapshot,
      afterSnapshot: nextContent,
    });
    return { appliedFields, eventId: event._id.toString() };
  }

  if (params.direction === 'resume_to_profile') {
    const resume = await Resume.findOne({ _id: params.targetId, userId: params.userId });
    if (!resume) throw new Error('RESUME_NOT_FOUND');

    const beforeSnapshot = JSON.parse(JSON.stringify(profile.toObject()));
    const nowIso = new Date().toISOString();
    for (const fp of appliedFields) {
      if (fp === 'personalInfo.fullName') {
        profile.personalInfo = { ...profile.personalInfo, fullName: resume.content.personalInfo.fullName };
      }
      if (fp === 'personalInfo.headline') {
        profile.headline = resume.content.personalInfo.headline || '';
      }
      if (fp === 'personalInfo.email') {
        profile.personalInfo = { ...profile.personalInfo, email: resume.content.personalInfo.email || '' };
      }
      if (fp === 'personalInfo.location') {
        profile.personalInfo = { ...profile.personalInfo, location: resume.content.personalInfo.location || '' };
      }
      if (fp === 'summary') {
        profile.summary = resume.content.summary || '';
      }
      if (fp === 'experience') {
        profile.workExperience = (resume.content.experience || []).map((e, idx) => ({
          id: e.sourceEntryId || e.id,
          role: e.role,
          company: e.company,
          location: e.location,
          startDate: e.startDate,
          endDate: e.endDate,
          current: e.current,
          bullets: e.bullets || [],
          order: idx,
          provenance: 'resume_sync',
          createdAt: nowIso,
          updatedAt: nowIso,
        }));
      }
      if (fp === 'education') {
        profile.education = (resume.content.education || []).map((ed, idx) => ({
          id: ed.sourceEntryId || ed.id,
          degree: ed.degree,
          institution: ed.institution,
          fieldOfStudy: ed.fieldOfStudy,
          startDate: ed.startDate,
          endDate: ed.endDate,
          gpa: ed.gpa,
          description: ed.description,
          order: idx,
          provenance: 'resume_sync',
          createdAt: nowIso,
          updatedAt: nowIso,
        }));
      }
      if (fp === 'skills') {
        profile.skills = (resume.content.skills || []).map((s, idx) => ({
          id: s.sourceEntryId || s.id,
          name: s.name,
          category: s.category,
          level: (s.level as any) || 'advanced',
          order: idx,
          provenance: 'resume_sync',
        }));
      }
      if (fp === 'projects') {
        profile.projects = (resume.content.projects || []).map((pr, idx) => ({
          id: pr.sourceEntryId || pr.id,
          name: pr.name,
          role: pr.role,
          description: pr.description,
          technologies: pr.technologies || [],
          liveUrl: pr.liveUrl,
          repoUrl: pr.repoUrl,
          highlights: pr.highlights || [],
          order: idx,
          provenance: 'resume_sync',
          createdAt: nowIso,
          updatedAt: nowIso,
        }));
      }
    }

    profile.markModified('personalInfo');
    profile.markModified('workExperience');
    profile.markModified('education');
    profile.markModified('skills');
    profile.markModified('projects');
    await profile.save();

    const event = await SyncAuditEvent.create({
      userId: profile.userId,
      direction: params.direction,
      targetType: 'profile',
      targetId: profile._id.toString(),
      appliedFields,
      conflictResolutions: params.resolutions,
      beforeSnapshot,
      afterSnapshot: profile.toObject(),
    });
    return { appliedFields, eventId: event._id.toString() };
  }

  // Portfolio sync apply
  const portfolio = await Portfolio.findOne({ _id: params.targetId, ownerId: params.userId, isDeleted: { $ne: true } });
  if (!portfolio) throw new Error('PORTFOLIO_NOT_FOUND');

  if (params.direction === 'profile_to_portfolio') {
    const beforeSnapshot = JSON.parse(JSON.stringify(portfolio.pages));
    for (const page of portfolio.pages || []) {
      for (const block of (page.blocks || []) as any[]) {
        if ((block.type === 'hero' || block.type === 'header') && block.content) {
          if (selected.has('personalInfo.fullName') && profile.personalInfo?.fullName) {
            block.content.fullName = profile.personalInfo.fullName;
          }
          if (selected.has('headline') && profile.headline) {
            block.content.headline = profile.headline;
          }
          if (selected.has('summary') && profile.summary) {
            block.content.bioShort = profile.summary.slice(0, 260);
          }
        }
        if (block.type === 'about' && block.content && selected.has('summary') && profile.summary) {
          block.content.bioParagraphs = [profile.summary];
        }
        if (block.type === 'contact' && block.content && selected.has('contactInfo.email')) {
          block.content.email = profile.personalInfo?.email || profile.contactInfo?.email || '';
        }
        if (block.type === 'skills' && block.content && selected.has('skills')) {
          block.content.categories = [
            {
              categoryName: 'Core Capabilities',
              skillsList: (profile.skills || []).map((s) => s.name).filter(Boolean),
            },
          ];
        }
      }
    }
    portfolio.markModified('pages');
    await portfolio.save();

    const event = await SyncAuditEvent.create({
      userId: profile.userId,
      direction: params.direction,
      targetType: 'portfolio',
      targetId: portfolio._id.toString(),
      appliedFields,
      conflictResolutions: params.resolutions,
      beforeSnapshot: { pages: beforeSnapshot },
      afterSnapshot: { pages: portfolio.pages },
    });
    return { appliedFields, eventId: event._id.toString() };
  }

  // portfolio_to_profile
  const beforeSnapshot = JSON.parse(JSON.stringify(profile.toObject()));
  const { hero, about, skills, contact } = getHeroPortfolioSummary(portfolio);
  if (selected.has('personalInfo.fullName') && hero?.content?.fullName) {
    profile.personalInfo = { ...profile.personalInfo, fullName: hero.content.fullName };
  }
  if (selected.has('headline') && hero?.content?.headline) {
    profile.headline = hero.content.headline;
  }
  if (selected.has('summary')) {
    profile.summary = about?.content?.bioParagraphs?.[0] || hero?.content?.bioShort || profile.summary;
  }
  if (selected.has('contactInfo.email') && contact?.content?.email) {
    profile.personalInfo = { ...profile.personalInfo, email: contact.content.email };
  }
  if (selected.has('skills') && skills?.content?.categories) {
    const flattened = (skills.content.categories as any[]).flatMap((cat) =>
      (cat.skillsList || cat.skills || []).map((sk: any) => ({
        name: typeof sk === 'string' ? sk : sk.name,
        category: cat.categoryName || 'Core',
      }))
    );
    profile.skills = flattened
      .filter((s) => Boolean(s.name))
      .map((s, idx) => ({
        id: `sk-sync-${idx + 1}`,
        name: s.name,
        category: s.category,
        level: 'advanced' as const,
        order: idx,
        provenance: 'portfolio_sync' as const,
      }));
  }
  profile.markModified('personalInfo');
  profile.markModified('skills');
  await profile.save();

  const event = await SyncAuditEvent.create({
    userId: profile.userId,
    direction: params.direction,
    targetType: 'profile',
    targetId: profile._id.toString(),
    appliedFields,
    conflictResolutions: params.resolutions,
    beforeSnapshot,
    afterSnapshot: profile.toObject(),
  });
  return { appliedFields, eventId: event._id.toString() };
}

export async function rollbackSyncEvent(eventId: string, userId: string): Promise<{ restoredType: string }> {
  const event = await SyncAuditEvent.findOne({ _id: eventId, userId });
  if (!event) throw new Error('SYNC_EVENT_NOT_FOUND');
  if (event.rolledBackAt) throw new Error('SYNC_EVENT_ALREADY_ROLLED_BACK');

  if (event.targetType === 'resume') {
    const resume = await Resume.findOne({ _id: event.targetId, userId });
    if (!resume) throw new Error('RESUME_NOT_FOUND');
    resume.content = event.beforeSnapshot as any;
    resume.markModified('content');
    await resume.save();
  } else if (event.targetType === 'portfolio') {
    const portfolio = await Portfolio.findOne({ _id: event.targetId, ownerId: userId });
    if (!portfolio) throw new Error('PORTFOLIO_NOT_FOUND');
    portfolio.pages = (event.beforeSnapshot as any).pages || portfolio.pages;
    portfolio.markModified('pages');
    await portfolio.save();
  } else if (event.targetType === 'profile') {
    const profile = await ProfessionalProfile.findOne({ userId });
    if (!profile) throw new Error('PROFILE_NOT_FOUND');
    const snap = event.beforeSnapshot as Partial<IProfessionalProfileDocument>;
    profile.personalInfo = snap.personalInfo || profile.personalInfo;
    profile.headline = snap.headline ?? profile.headline;
    profile.summary = snap.summary ?? profile.summary;
    profile.workExperience = snap.workExperience || profile.workExperience;
    profile.education = snap.education || profile.education;
    profile.skills = snap.skills || profile.skills;
    profile.projects = snap.projects || profile.projects;
    profile.markModified('personalInfo');
    profile.markModified('workExperience');
    profile.markModified('education');
    profile.markModified('skills');
    profile.markModified('projects');
    await profile.save();
  }

  event.rolledBackAt = new Date();
  await event.save();
  return { restoredType: event.targetType };
}
