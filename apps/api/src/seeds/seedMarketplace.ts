import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import { loadMonorepoEnv, describeMongoConnectionUri } from '@pagecraft/config/env-loader';
import {
  OFFICIAL_PORTFOLIO_TEMPLATES,
  buildPortfolioFromOfficialTemplate,
} from '@pagecraft/schema';
import { PortfolioDocumentValidator } from '@pagecraft/validation';
import { clonePortfolioDocument } from '@pagecraft/document-engine';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { ReusableDesign } from '../models/ReusableDesign.js';
import { Portfolio } from '../models/Portfolio.js';
import { PublishedSite } from '../models/PublishedSite.js';
import { ShowcaseEntry } from '../models/ShowcaseEntry.js';

export const OFFICIAL_SYSTEM_EMAIL = 'pagecraft-official@pagecraft.app';
export const OFFICIAL_WORKSPACE_SLUG = 'pagecraft-official-ws';

interface CuratedShowcaseSpec {
  templateKey: string;
  portfolioSlug: string;
  title: string;
  summary: string;
}

const CURATED_SHOWCASE_SPECS: readonly CuratedShowcaseSpec[] = [
  {
    templateKey: 'tpl-02-modern-developer',
    portfolioSlug: 'curated-modern-developer',
    title: 'Rohan Kulkarni — Systems & Realtime Portfolio (Curated Example)',
    summary:
      'Pagecraft-curated example demonstrating multi-page developer navigation, technical skill groups, and engineering case studies.',
  },
  {
    templateKey: 'tpl-03-creative-designer',
    portfolioSlug: 'curated-creative-designer',
    title: 'Clara Lindqvist — Editorial Art Direction (Curated Example)',
    summary:
      'Pagecraft-curated example showcasing asymmetric serif typography, visual campaign studies, and editorial gallery grids.',
  },
  {
    templateKey: 'tpl-09-creative-agency',
    portfolioSlug: 'curated-creative-agency',
    title: 'Atelier Koma — Brand & Product Studio (Curated Example)',
    summary:
      'Pagecraft-curated studio portfolio pairing service tiers, multi-page capabilities, and flagship project releases.',
  },
  {
    templateKey: 'tpl-11-student-portfolio',
    portfolioSlug: 'curated-student-portfolio',
    title: 'Kabir Sharma — CS Undergraduate Launchpad (Curated Example)',
    summary:
      'Pagecraft-curated student portfolio highlighting academic credentials, hackathon builds, and verified coursework certifications.',
  },
];

export interface SeedMarketplaceSummary {
  designsUpserted: number;
  showcaseCuratedUpserted: number;
  systemUserId: string;
}

/**
 * Idempotently seeds all 15 official Pagecraft Reusable Designs and 4 clearly labelled
 * Pagecraft-curated Showcase examples. Never modifies or removes user-created designs
 * or community showcase submissions.
 */
export async function seedOfficialDesignsAndShowcase(): Promise<SeedMarketplaceSummary> {
  // 1. Upsert official system identity (no passwordHash => password login permanently disabled)
  let officialUser = await User.findOne({ email: OFFICIAL_SYSTEM_EMAIL });
  if (!officialUser) {
    officialUser = await User.create({
      email: OFFICIAL_SYSTEM_EMAIL,
      name: 'Pagecraft Official',
      plan: 'business',
      role: 'user',
      isActive: true,
    });
  }

  let officialWorkspace = await Workspace.findOne({ slug: OFFICIAL_WORKSPACE_SLUG });
  if (!officialWorkspace) {
    officialWorkspace = await Workspace.create({
      name: 'Pagecraft Official Templates',
      slug: OFFICIAL_WORKSPACE_SLUG,
      ownerId: officialUser._id,
      members: [{ userId: officialUser._id, role: 'owner' }],
    });
  }

  let designsUpserted = 0;

  // 2. Idempotently upsert all 15 official starter templates into reusable_designs
  for (const tpl of OFFICIAL_PORTFOLIO_TEMPLATES) {
    const candidateDoc = buildPortfolioFromOfficialTemplate(tpl, {
      ownerId: officialUser._id.toString(),
      workspaceId: officialWorkspace._id.toString(),
      slug: `template-${tpl.slug}`,
      title: tpl.title,
    });

    const validation = PortfolioDocumentValidator.safeParse(candidateDoc);
    if (!validation.success) {
      throw new Error(
        `Invalid official template "${tpl.templateKey}": ${validation.error.issues
          .map((i) => `${i.path.join('.')}: ${i.message}`)
          .join('; ')}`
      );
    }

    await ReusableDesign.findOneAndUpdate(
      { templateKey: tpl.templateKey },
      {
        $set: {
          templateKey: tpl.templateKey,
          isOfficialTemplate: true,
          version: tpl.version,
          title: tpl.title,
          slug: tpl.slug,
          description: tpl.description,
          audience: tpl.audience,
          category: tpl.category,
          styleTags: tpl.styleTags,
          tags: tpl.tags,
          thumbnailUrl: tpl.thumbnailUrl,
          authorId: officialUser._id,
          authorName: 'Pagecraft Official',
          workspaceId: officialWorkspace._id,
          visibility: tpl.visibility,
          priceInr: tpl.priceInr,
          platformFeePercent: 30,
          creatorSharePercent: 70,
          designSnapshot: {
            theme: candidateDoc.theme,
            navigation: candidateDoc.navigation,
            pages: candidateDoc.pages,
          },
          moderationStatus: 'approved',
        },
        $setOnInsert: {
          useCount: 0,
        },
      },
      { upsert: true, new: true }
    );
    designsUpserted++;
  }

  // 3. Idempotently seed clearly labelled curated Showcase examples backed by real PublishedSite snapshots
  let showcaseCuratedUpserted = 0;
  for (const spec of CURATED_SHOWCASE_SPECS) {
    const tpl = OFFICIAL_PORTFOLIO_TEMPLATES.find((t) => t.templateKey === spec.templateKey);
    if (!tpl) continue;

    const existingPortfolio = await Portfolio.findOne({ slug: spec.portfolioSlug });
    let portfolioId: mongoose.Types.ObjectId;
    let snapshotDoc;

    if (existingPortfolio) {
      portfolioId = existingPortfolio._id as mongoose.Types.ObjectId;
      snapshotDoc = buildPortfolioFromOfficialTemplate(tpl, {
        ownerId: officialUser._id.toString(),
        workspaceId: officialWorkspace._id.toString(),
        slug: spec.portfolioSlug,
        title: spec.title,
      });
      snapshotDoc.id = portfolioId.toString();
      snapshotDoc.isPublished = true;
      snapshotDoc.publishedAt = new Date().toISOString();
      existingPortfolio.title = spec.title;
      existingPortfolio.isPublished = true;
      existingPortfolio.publishedAt = existingPortfolio.publishedAt || new Date();
      existingPortfolio.theme = tpl.theme;
      existingPortfolio.navigation = tpl.navigation;
      existingPortfolio.pages = tpl.pages;
      existingPortfolio.markModified('pages');
      await existingPortfolio.save();
    } else {
      const fresh = clonePortfolioDocument(
        buildPortfolioFromOfficialTemplate(tpl, {
          ownerId: officialUser._id.toString(),
          workspaceId: officialWorkspace._id.toString(),
          slug: spec.portfolioSlug,
          title: spec.title,
        }),
        {
          slug: spec.portfolioSlug,
          title: spec.title,
          ownerId: officialUser._id.toString(),
          workspaceId: officialWorkspace._id.toString(),
          generateId: (prefix) => `${prefix}-${crypto.randomUUID()}`,
        }
      );

      const created = await Portfolio.create({
        schemaVersion: fresh.schemaVersion,
        ownerId: officialUser._id,
        workspaceId: officialWorkspace._id,
        slug: spec.portfolioSlug,
        title: spec.title,
        isPublished: true,
        publishedAt: new Date(),
        settings: fresh.settings,
        seo: fresh.seo,
        theme: fresh.theme,
        navigation: fresh.navigation,
        pages: fresh.pages,
      });
      portfolioId = created._id as mongoose.Types.ObjectId;
      snapshotDoc = {
        ...fresh,
        id: portfolioId.toString(),
        isPublished: true,
        publishedAt: new Date().toISOString(),
      };
    }

    const publishedSite = await PublishedSite.findOneAndUpdate(
      { portfolioId },
      {
        $set: {
          workspaceId: officialWorkspace._id,
          ownerId: officialUser._id,
          slug: spec.portfolioSlug,
          publishVersion: 1,
          publishedBy: officialUser._id,
          publishedAt: new Date(),
          snapshot: snapshotDoc,
          isActive: true,
        },
      },
      { upsert: true, new: true }
    );

    await ShowcaseEntry.findOneAndUpdate(
      { portfolioId },
      {
        $set: {
          publishedSiteId: publishedSite._id,
          authorId: officialUser._id,
          authorName: 'Pagecraft Curated',
          slug: spec.portfolioSlug,
          title: spec.title,
          summary: spec.summary,
          category: tpl.category,
          tags: tpl.tags,
          thumbnailUrl: tpl.thumbnailUrl,
          isFeatured: true,
          isCuratedExample: true,
          moderationStatus: 'approved',
        },
        $setOnInsert: {
          likesCount: 0,
          commentsCount: 0,
          ratingsCount: 0,
          ratingSum: 0,
          averageRating: 0,
        },
      },
      { upsert: true, new: true }
    );
    showcaseCuratedUpserted++;
  }

  return {
    designsUpserted,
    showcaseCuratedUpserted,
    systemUserId: officialUser._id.toString(),
  };
}

async function main() {
  loadMonorepoEnv();
  const mongoUri = process.env.MONGODB_URI?.trim();
  if (!mongoUri) {
    console.error('MONGODB_URI is not configured in environment.');
    process.exit(1);
  }
  const diag = describeMongoConnectionUri(mongoUri);
  console.log(`[PAGECRAFT SEED] Connecting to ${diag.kind} MongoDB...`);
  await mongoose.connect(mongoUri);
  try {
    const result = await seedOfficialDesignsAndShowcase();
    console.log(
      `[PAGECRAFT SEED] Done: ${result.designsUpserted} official templates upserted in ReusableDesign, ${result.showcaseCuratedUpserted} curated examples upserted in ShowcaseEntry.`
    );
  } finally {
    await mongoose.disconnect();
  }
}

const isEntrypoint =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  main().catch((err) => {
    console.error('[PAGECRAFT SEED] Failed:', err);
    process.exit(1);
  });
}
