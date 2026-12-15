import http from 'node:http';
import mongoose from 'mongoose';
import {
  normalizeSlug,
  validatePortfolioSlug,
  buildUniqueSlugCandidate,
  isReservedSlug,
  ThemeApplyValidator,
  PortfolioDuplicateValidator,
} from '../packages/validation/src/index.ts';
import {
  COLOR_PALETTE_PRESETS,
  THEME_PRESETS,
  DEFAULT_THEME_CONFIG,
  getThemePresetById,
  getColorPalettePresetById,
  isValidHexColor,
  isSafeFontFamily,
  resolveThemeConfig,
  applyThemePreset,
  generateThemeCssVariables,
} from '../packages/theme-engine/src/index.ts';
import {
  clonePortfolioDocument,
  applyThemeToPortfolioDocument,
} from '../packages/document-engine/src/index.ts';
import {
  createStarterPortfolio,
  createDefaultBlock,
} from '../packages/schema/src/index.ts';
import { createApp } from '../apps/api/src/app.ts';
import { generateAccessToken } from '../apps/api/src/auth/jwt.ts';
import { Portfolio, Workspace, User } from '../apps/api/src/models/index.ts';

console.log('=== PAGECRAFT PHASE 4 — MILESTONE D.4.5: DUPLICATION, SLUGS & THEME ENGINE ===\n');

let pass = 0;
let fail = 0;

function check(condition, desc) {
  if (condition) {
    console.log(`  [PASS] ${desc}`);
    pass++;
  } else {
    console.error(`  [FAIL] ${desc}`);
    fail++;
  }
}

async function httpRequest(server, method, path, { token, body } = {}) {
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const payload = body !== undefined ? JSON.stringify(body) : undefined;

  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path,
        method,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(payload !== undefined
            ? {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload),
              }
            : {}),
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try {
            json = raw ? JSON.parse(raw) : null;
          } catch {
            json = raw;
          }
          resolve({ status: res.statusCode, body: json });
        });
      }
    );
    req.on('error', reject);
    if (payload !== undefined) req.write(payload);
    req.end();
  });
}

async function runSuite() {
  // ====================================================
  // TEST 1: Slug Normalization, Reserved Slugs & Uniqueness Helpers
  // ====================================================
  console.log('Test 1: Slug System Rules & Helpers (@pagecraft/validation)');
  check(normalizeSlug('  My Cool Portfolio!!  ') === 'my-cool-portfolio', 'normalizeSlug trims, lowercases, and collapses hyphens');
  check(normalizeSlug('---Hello___World---') === 'hello-world', 'normalizeSlug strips leading/trailing/repeated separators');
  check(validatePortfolioSlug('alex-morgan-2026').valid === true, 'validatePortfolioSlug accepts valid hyphenated slug');
  check(validatePortfolioSlug('ab').code === 'INVALID_SLUG', 'validatePortfolioSlug rejects short (<3 char) slug');
  check(validatePortfolioSlug('a'.repeat(51)).code === 'INVALID_SLUG', 'validatePortfolioSlug rejects long (>50 char) slug');
  check(validatePortfolioSlug('-bad-leading').code === 'INVALID_SLUG', 'validatePortfolioSlug rejects leading hyphen');
  check(validatePortfolioSlug('bad-trailing-').code === 'INVALID_SLUG', 'validatePortfolioSlug rejects trailing hyphen');
  check(validatePortfolioSlug('bad--double').code === 'INVALID_SLUG', 'validatePortfolioSlug rejects consecutive hyphens');
  check(validatePortfolioSlug('showcase').code === 'RESERVED_SLUG', 'validatePortfolioSlug rejects reserved "showcase"');
  check(validatePortfolioSlug('pricing').code === 'RESERVED_SLUG', 'validatePortfolioSlug rejects reserved "pricing"');
  check(isReservedSlug('Admin') === true, 'isReservedSlug checks case-insensitively');

  const cand1 = buildUniqueSlugCandidate('alex-morgan', 0);
  const cand2 = buildUniqueSlugCandidate('alex-morgan', 1);
  const longBase = 'a'.repeat(48);
  const candLong = buildUniqueSlugCandidate(longBase, 2);
  check(cand1 === 'alex-morgan-copy', 'buildUniqueSlugCandidate creates "-copy" for attempt 0');
  check(cand2 === 'alex-morgan-copy-2', 'buildUniqueSlugCandidate creates "-copy-2" for attempt 1');
  check(
    candLong.length <= 50 && validatePortfolioSlug(candLong).valid,
    'buildUniqueSlugCandidate preserves <= 50 char limit and valid format even on 48-char source slug'
  );

  // ====================================================
  // TEST 2: Theme Engine Completion (@pagecraft/theme-engine)
  // ====================================================
  console.log('\nTest 2: Theme Engine Completion & Content-Safe Resolution (@pagecraft/theme-engine)');
  check(COLOR_PALETTE_PRESETS.length === 3, 'Preserves 3 baseline color palette presets');
  check(THEME_PRESETS.length >= 5, `Exposes ${THEME_PRESETS.length} full theme presets`);
  check(getThemePresetById('editorial-serif')?.name === 'Editorial Serif', 'getThemePresetById resolves "editorial-serif"');
  check(getColorPalettePresetById('emerald-slate')?.id === 'emerald-slate', 'getColorPalettePresetById resolves "emerald-slate"');
  check(isValidHexColor('#0ea5e9') && isValidHexColor('#fff'), 'isValidHexColor accepts valid hex codes');
  check(!isValidHexColor('javascript:alert(1)') && !isValidHexColor('#zzzzzz'), 'isValidHexColor rejects unsafe/invalid color strings');
  check(isSafeFontFamily('Inter, system-ui, sans-serif'), 'isSafeFontFamily accepts valid font stacks');
  check(!isSafeFontFamily('Inter; background: url(evil)'), 'isSafeFontFamily rejects CSS injection attempts');

  const baseThemeSnapshot = JSON.stringify(DEFAULT_THEME_CONFIG);
  const resolvedTheme = resolveThemeConfig(DEFAULT_THEME_CONFIG, {
    presetId: 'editorial-serif',
    colorPalette: { primary: '#14b8a6' },
    borderRadius: 'lg',
  });
  check(JSON.stringify(DEFAULT_THEME_CONFIG) === baseThemeSnapshot, 'resolveThemeConfig does not mutate input baseline theme');
  check(resolvedTheme.fontFamily === 'Playfair Display, Georgia, serif', 'resolveThemeConfig applies preset fontFamily');
  check(resolvedTheme.colorPalette.primary === '#14b8a6', 'resolveThemeConfig overrides partial primary palette color');
  check(resolvedTheme.colorPalette.background === '#fafaf9', 'resolveThemeConfig preserves preset secondary palette colors');
  check(resolvedTheme.borderRadius === 'lg', 'resolveThemeConfig applies explicit borderRadius override');

  const presetOnly = applyThemePreset(DEFAULT_THEME_CONFIG, 'monochrome-tech');
  check(presetOnly.borderRadius === 'none' && presetOnly.darkMode === true, 'applyThemePreset resolves monochrome-tech preset');

  let threwPresetErr = false;
  try {
    resolveThemeConfig(DEFAULT_THEME_CONFIG, { presetId: 'non-existent-preset' });
  } catch (err) {
    threwPresetErr = err.message.startsWith('INVALID_THEME_PRESET:');
  }
  check(threwPresetErr, 'resolveThemeConfig throws INVALID_THEME_PRESET on unknown preset');

  const cssVars = generateThemeCssVariables(presetOnly);
  check(
    cssVars['--pc-color-primary'] === '#38bdf8' && cssVars['--pc-color-scheme'] === 'dark',
    'generateThemeCssVariables produces palette variables and color scheme token'
  );

  check(
    ThemeApplyValidator.safeParse({}).success === false,
    'ThemeApplyValidator rejects empty payload'
  );
  check(
    ThemeApplyValidator.safeParse({ colorPalette: { primary: 'red; evil' } }).success === false,
    'ThemeApplyValidator rejects non-hex color values'
  );
  check(
    PortfolioDuplicateValidator.safeParse({ slug: 'valid-copy-slug' }).success === true,
    'PortfolioDuplicateValidator accepts valid copy slug'
  );

  // ====================================================
  // TEST 3: Pure Document-Engine Cloning & Theme Preservation
  // ====================================================
  console.log('\nTest 3: Pure Document Engine Cloning & Theme Preservation');
  const sourceDoc = createStarterPortfolio('owner-1', 'ws-1', 'jane-doe');
  sourceDoc.isPublished = true;
  sourceDoc.publishedAt = '2026-12-01T10:00:00.000Z';
  sourceDoc.customDomain = { domain: 'jane.dev', verified: true, sslActive: true };
  const secondPageId = 'page-work-1';
  const workBlock = createDefaultBlock('projects', 'block-work-proj-1', 0);
  sourceDoc.pages.push({
    id: secondPageId,
    slug: 'work',
    title: 'Work',
    isHomePage: false,
    isVisible: true,
    blocks: [workBlock],
  });
  sourceDoc.navigation.links.push({ label: 'Work', pageId: secondPageId });
  sourceDoc.seo = { metaTitle: 'Jane Doe Portfolio', metaDescription: 'Systems Architect' };

  const sourceSnapshot = JSON.stringify(sourceDoc);
  const clonedDoc = clonePortfolioDocument(sourceDoc, {
    slug: 'jane-doe-copy',
    title: 'Jane Doe Duplicate',
    ownerId: 'owner-2',
    workspaceId: 'ws-2',
  });

  check(JSON.stringify(sourceDoc) === sourceSnapshot, 'clonePortfolioDocument never mutates source document');
  check(clonedDoc.id !== sourceDoc.id, 'Cloned portfolio receives independent portfolio ID');
  check(clonedDoc.slug === 'jane-doe-copy', 'Cloned portfolio uses normalized target slug');
  check(clonedDoc.title === 'Jane Doe Duplicate', 'Cloned portfolio uses requested title');
  check(clonedDoc.ownerId === 'owner-2' && clonedDoc.workspaceId === 'ws-2', 'Cloned portfolio sets target ownerId and workspaceId');
  check(clonedDoc.isPublished === false, 'Cloned portfolio resets isPublished to false');
  check(clonedDoc.publishedAt === undefined, 'Cloned portfolio clears publishedAt');
  check(clonedDoc.customDomain === undefined, 'Cloned portfolio clears customDomain');
  check(clonedDoc.pages.length === 2, 'Cloned portfolio preserves all 2 pages');
  check(
    clonedDoc.pages[0].id !== sourceDoc.pages[0].id && clonedDoc.pages[1].id !== sourceDoc.pages[1].id,
    'Every cloned page receives a fresh unique page ID'
  );

  const sourceBlockIds = new Set(sourceDoc.pages.flatMap((p) => p.blocks.map((b) => b.id)));
  const clonedBlockIds = new Set(clonedDoc.pages.flatMap((p) => p.blocks.map((b) => b.id)));
  const hasBlockIdOverlap = Array.from(clonedBlockIds).some((id) => sourceBlockIds.has(id));
  check(!hasBlockIdOverlap && clonedBlockIds.size === 7, 'Every cloned block receives a fresh unique block ID');

  check(
    clonedDoc.navigation.links.length === 2 &&
      clonedDoc.navigation.links[0].pageId === clonedDoc.pages[0].id &&
      clonedDoc.navigation.links[1].pageId === clonedDoc.pages[1].id,
    'Cloned navigation links remap cleanly to cloned page IDs (zero stale references)'
  );

  // Mutate deep cloned content and verify total isolation from source
  clonedDoc.pages[0].blocks[0].content.fullName = 'Mutated Duplicate Author';
  clonedDoc.theme.colorPalette.primary = '#ef4444';
  clonedDoc.navigation.links[0].label = 'Mutated Nav Label';
  check(
    sourceDoc.pages[0].blocks[0].content.fullName === 'Alex Morgan' &&
      sourceDoc.theme.colorPalette.primary === '#0ea5e9' &&
      sourceDoc.navigation.links[0].label === 'Home',
    'Deep mutations on duplicate never affect source portfolio content, theme, or navigation'
  );

  const themedDoc = applyThemeToPortfolioDocument(sourceDoc, resolvedTheme);
  check(
    themedDoc.theme.fontFamily === 'Playfair Display, Georgia, serif' &&
      JSON.stringify(themedDoc.pages) === JSON.stringify(sourceDoc.pages) &&
      JSON.stringify(themedDoc.navigation) === JSON.stringify(sourceDoc.navigation) &&
      JSON.stringify(themedDoc.seo) === JSON.stringify(sourceDoc.seo) &&
      themedDoc.slug === sourceDoc.slug,
    'applyThemeToPortfolioDocument updates theme while preserving pages, blocks, navigation, SEO, and slug'
  );

  // ====================================================
  // TEST 4: Live Express HTTP Integration Tests (Slug, Duplicate, Theme, RBAC, Tenant Isolation)
  // ====================================================
  console.log('\nTest 4: Live Express HTTP Integration — Duplication, Slugs, Theme & RBAC');

  const JWT_ACCESS = 'd45_test_access_secret_minimum_32_characters';
  const JWT_REFRESH = 'd45_test_refresh_secret_minimum_32_characters';

  const ownerId = new mongoose.Types.ObjectId();
  const editorId = new mongoose.Types.ObjectId();
  const viewerId = new mongoose.Types.ObjectId();
  const strangerId = new mongoose.Types.ObjectId();
  const superAdminId = new mongoose.Types.ObjectId();

  const wsPrimaryId = new mongoose.Types.ObjectId();
  const wsTargetViewerId = new mongoose.Types.ObjectId();
  const wsForeignId = new mongoose.Types.ObjectId();
  const sourcePortId = new mongoose.Types.ObjectId();

  const usersById = new Map([
    [ownerId.toString(), { _id: ownerId, email: 'owner@pagecraft.dev', name: 'Owner User', plan: 'pro', role: 'user', isActive: true, tokenVersion: 1 }],
    [editorId.toString(), { _id: editorId, email: 'editor@pagecraft.dev', name: 'Editor User', plan: 'pro', role: 'user', isActive: true, tokenVersion: 1 }],
    [viewerId.toString(), { _id: viewerId, email: 'viewer@pagecraft.dev', name: 'Viewer User', plan: 'pro', role: 'user', isActive: true, tokenVersion: 1 }],
    [strangerId.toString(), { _id: strangerId, email: 'stranger@pagecraft.dev', name: 'Stranger User', plan: 'free', role: 'user', isActive: true, tokenVersion: 1 }],
    [superAdminId.toString(), { _id: superAdminId, email: 'super@pagecraft.dev', name: 'Super Admin', plan: 'business', role: 'super_admin', isActive: true, tokenVersion: 1 }],
  ]);

  const workspacesById = new Map([
    [
      wsPrimaryId.toString(),
      {
        _id: wsPrimaryId,
        slug: 'primary-studio',
        getMemberRole(uid) {
          const s = uid.toString();
          if (s === ownerId.toString()) return 'owner';
          if (s === editorId.toString()) return 'editor';
          if (s === viewerId.toString()) return 'viewer';
          return null;
        },
      },
    ],
    [
      wsTargetViewerId.toString(),
      {
        _id: wsTargetViewerId,
        slug: 'viewer-only-ws',
        getMemberRole(uid) {
          const s = uid.toString();
          if (s === ownerId.toString()) return 'owner';
          if (s === editorId.toString()) return 'viewer';
          return null;
        },
      },
    ],
    [
      wsForeignId.toString(),
      {
        _id: wsForeignId,
        slug: 'foreign-studio',
        getMemberRole(uid) {
          return uid.toString() === strangerId.toString() ? 'owner' : null;
        },
      },
    ],
  ]);

  const initialSourceStarter = createStarterPortfolio(
    ownerId.toString(),
    wsPrimaryId.toString(),
    'alex-engineer'
  );
  initialSourceStarter.pages.push({
    id: 'page-case-studies',
    slug: 'case-studies',
    title: 'Case Studies',
    isHomePage: false,
    isVisible: true,
    blocks: [createDefaultBlock('rich-text', 'block-rt-1', 0)],
  });
  initialSourceStarter.navigation.links.push({
    label: 'Case Studies',
    pageId: 'page-case-studies',
  });

  const portfoliosStore = new Map();
  let forceNextSaveDuplicateKey = false;
  let forceNextSaveRuntimeError = false;

  const origUserFindById = User.findById;
  const origWsFindById = Workspace.findById;
  const origPortFindById = Portfolio.findById;
  const origPortFindBySlug = Portfolio.findBySlug;
  const origPortFindOne = Portfolio.findOne;
  const origProtoSave = Portfolio.prototype.save;

  function makeLivePortfolioInstance(docData) {
    const inst = new Portfolio({
      _id: docData._id || new mongoose.Types.ObjectId(),
      schemaVersion: docData.schemaVersion ?? 1,
      ownerId: docData.ownerId,
      workspaceId: docData.workspaceId,
      slug: docData.slug,
      title: docData.title,
      isPublished: docData.isPublished ?? false,
      publishedAt: docData.publishedAt,
      customDomain: docData.customDomain,
      settings: docData.settings,
      seo: docData.seo,
      theme: docData.theme,
      navigation: docData.navigation,
      pages: docData.pages,
    });
    portfoliosStore.set(inst._id.toString(), inst);
    return inst;
  }

  User.findById = async (id) => usersById.get(id.toString()) || null;
  Workspace.findById = async (id) => workspacesById.get(id.toString()) || null;
  Portfolio.findById = async (id) => portfoliosStore.get(id.toString()) || null;
  Portfolio.findBySlug = async (slug) => {
    const target = String(slug).toLowerCase().trim();
    for (const p of portfoliosStore.values()) {
      if (p.slug === target) return p;
    }
    return null;
  };
  Portfolio.findOne = async (query) => {
    const slugTarget = query?.slug ? String(query.slug).toLowerCase().trim() : null;
    const excludeId = query?._id?.$ne ? query._id.$ne.toString() : null;
    for (const p of portfoliosStore.values()) {
      if (slugTarget && p.slug !== slugTarget) continue;
      if (excludeId && p._id.toString() === excludeId) continue;
      return p;
    }
    return null;
  };
  Portfolio.prototype.save = async function () {
    if (forceNextSaveRuntimeError) {
      forceNextSaveRuntimeError = false;
      throw new Error('Sensitive MongoDB replica connection detail: mongodb+srv://user:pass@cluster');
    }
    if (forceNextSaveDuplicateKey) {
      forceNextSaveDuplicateKey = false;
      const err = new Error('E11000 duplicate key error collection: pagecraft.portfolios index: slug_1');
      err.code = 11000;
      err.name = 'MongoServerError';
      throw err;
    }
    await this.validate();
    for (const p of portfoliosStore.values()) {
      if (p._id.toString() !== this._id.toString() && p.slug === this.slug) {
        const dupErr = new Error('E11000 duplicate key error');
        dupErr.code = 11000;
        dupErr.name = 'MongoServerError';
        throw dupErr;
      }
    }
    portfoliosStore.set(this._id.toString(), this);
    return this;
  };

  const liveSource = makeLivePortfolioInstance({
    _id: sourcePortId,
    schemaVersion: initialSourceStarter.schemaVersion,
    ownerId,
    workspaceId: wsPrimaryId,
    slug: 'alex-engineer',
    title: 'Alex Principal Engineer',
    isPublished: true,
    publishedAt: new Date('2026-12-01T10:00:00.000Z'),
    customDomain: { domain: 'alex.dev', verified: true, sslActive: true },
    settings: { allowSearchIndexing: false, googleAnalyticsId: 'G-TEST123' },
    seo: { metaTitle: 'Alex Engineer', metaDescription: 'Principal Architecture' },
    theme: initialSourceStarter.theme,
    navigation: initialSourceStarter.navigation,
    pages: initialSourceStarter.pages,
  });

  const app = createApp({ jwtAccessSecret: JWT_ACCESS, jwtRefreshSecret: JWT_REFRESH });
  const server = app.listen(0);

  const ownerToken = generateAccessToken(
    { userId: ownerId.toString(), email: 'owner@pagecraft.dev', role: 'user', tokenVersion: 1 },
    JWT_ACCESS
  );
  const editorToken = generateAccessToken(
    { userId: editorId.toString(), email: 'editor@pagecraft.dev', role: 'user', tokenVersion: 1 },
    JWT_ACCESS
  );
  const viewerToken = generateAccessToken(
    { userId: viewerId.toString(), email: 'viewer@pagecraft.dev', role: 'user', tokenVersion: 1 },
    JWT_ACCESS
  );
  const strangerToken = generateAccessToken(
    { userId: strangerId.toString(), email: 'stranger@pagecraft.dev', role: 'user', tokenVersion: 1 },
    JWT_ACCESS
  );
  const superAdminToken = generateAccessToken(
    { userId: superAdminId.toString(), email: 'super@pagecraft.dev', role: 'super_admin', tokenVersion: 1 },
    JWT_ACCESS
  );

  try {
    // 4.1 Slug availability endpoint
    const unauthSlugRes = await httpRequest(server, 'GET', '/api/v1/portfolios/slug-availability?slug=fresh-slug');
    check(unauthSlugRes.status === 401, 'Unauthenticated GET /slug-availability rejected with 401');

    const missingSlugRes = await httpRequest(server, 'GET', '/api/v1/portfolios/slug-availability', {
      token: editorToken,
    });
    check(missingSlugRes.status === 400, 'Missing slug query param rejected with 400');

    const reservedCheck = await httpRequest(server, 'GET', '/api/v1/portfolios/slug-availability?slug=pricing', {
      token: editorToken,
    });
    check(
      reservedCheck.status === 200 &&
        reservedCheck.body?.data?.available === false &&
        reservedCheck.body?.data?.reason === 'RESERVED_SLUG',
      'Slug availability flags reserved system slug ("pricing") as unavailable'
    );

    const invalidCheck = await httpRequest(server, 'GET', '/api/v1/portfolios/slug-availability?slug=-bad--slug-', {
      token: editorToken,
    });
    check(
      invalidCheck.status === 200 &&
        invalidCheck.body?.data?.available === false &&
        invalidCheck.body?.data?.reason === 'INVALID_SLUG',
      'Slug availability flags malformed slug as INVALID_SLUG'
    );

    const takenCheck = await httpRequest(server, 'GET', '/api/v1/portfolios/slug-availability?slug=alex-engineer', {
      token: editorToken,
    });
    check(
      takenCheck.status === 200 &&
        takenCheck.body?.data?.available === false &&
        takenCheck.body?.data?.reason === 'SLUG_IN_USE',
      'Slug availability flags existing slug as SLUG_IN_USE'
    );

    const selfCheck = await httpRequest(
      server,
      'GET',
      `/api/v1/portfolios/slug-availability?slug=alex-engineer&excludePortfolioId=${sourcePortId.toString()}`,
      { token: editorToken }
    );
    check(
      selfCheck.status === 200 && selfCheck.body?.data?.available === true,
      'Slug availability allows current portfolio own slug when excludePortfolioId matches'
    );

    const freeCheck = await httpRequest(server, 'GET', '/api/v1/portfolios/slug-availability?slug=alex-next-site', {
      token: editorToken,
    });
    check(
      freeCheck.status === 200 &&
        freeCheck.body?.data?.available === true &&
        freeCheck.body?.data?.slug === 'alex-next-site',
      'Slug availability reports free valid slug as available'
    );

    // 4.2 Theme presets endpoint
    const presetsRes = await httpRequest(server, 'GET', '/api/v1/portfolios/themes/presets', {
      token: viewerToken,
    });
    check(
      presetsRes.status === 200 &&
        Array.isArray(presetsRes.body?.data?.presets) &&
        presetsRes.body.data.presets.length >= 5,
      'GET /themes/presets exposes official presets, palettes, font pairings, and border radii'
    );

    // 4.3 Portfolio Duplication authorization & validation
    const viewerDup = await httpRequest(server, 'POST', `/api/v1/portfolios/${sourcePortId.toString()}/duplicate`, {
      token: viewerToken,
      body: {},
    });
    check(
      viewerDup.status === 403 && viewerDup.body?.error?.code === 'INSUFFICIENT_PERMISSIONS',
      'Viewer cannot duplicate portfolio (403 INSUFFICIENT_PERMISSIONS)'
    );

    const strangerDup = await httpRequest(server, 'POST', `/api/v1/portfolios/${sourcePortId.toString()}/duplicate`, {
      token: strangerToken,
      body: {},
    });
    check(
      strangerDup.status === 403 && strangerDup.body?.error?.code === 'FORBIDDEN',
      'Cross-workspace stranger blocked from duplicating portfolio (403 FORBIDDEN)'
    );

    const crossWsNotMemberDup = await httpRequest(
      server,
      'POST',
      `/api/v1/portfolios/${sourcePortId.toString()}/duplicate`,
      {
        token: editorToken,
        body: { workspaceId: wsForeignId.toString() },
      }
    );
    check(
      crossWsNotMemberDup.status === 403 && crossWsNotMemberDup.body?.error?.code === 'FORBIDDEN',
      'Editor cannot clone portfolio into foreign workspace (403 FORBIDDEN)'
    );

    const crossWsViewerRoleDup = await httpRequest(
      server,
      'POST',
      `/api/v1/portfolios/${sourcePortId.toString()}/duplicate`,
      {
        token: editorToken,
        body: { workspaceId: wsTargetViewerId.toString() },
      }
    );
    check(
      crossWsViewerRoleDup.status === 403 && crossWsViewerRoleDup.body?.error?.code === 'INSUFFICIENT_PERMISSIONS',
      'Editor who is only Viewer in target workspace cannot clone into it (403 INSUFFICIENT_PERMISSIONS)'
    );

    const reservedSlugDup = await httpRequest(
      server,
      'POST',
      `/api/v1/portfolios/${sourcePortId.toString()}/duplicate`,
      {
        token: editorToken,
        body: { slug: 'dashboard' },
      }
    );
    check(
      reservedSlugDup.status === 400 && reservedSlugDup.body?.error?.code === 'RESERVED_SLUG',
      'Duplicating with reserved slug returns 400 RESERVED_SLUG'
    );

    const takenSlugDup = await httpRequest(
      server,
      'POST',
      `/api/v1/portfolios/${sourcePortId.toString()}/duplicate`,
      {
        token: editorToken,
        body: { slug: 'alex-engineer' },
      }
    );
    check(
      takenSlugDup.status === 409 && takenSlugDup.body?.error?.code === 'SLUG_IN_USE',
      'Duplicating with existing slug returns 409 SLUG_IN_USE'
    );

    forceNextSaveDuplicateKey = true;
    const e11000Dup = await httpRequest(
      server,
      'POST',
      `/api/v1/portfolios/${sourcePortId.toString()}/duplicate`,
      {
        token: editorToken,
        body: { slug: 'race-condition-slug' },
      }
    );
    check(
      e11000Dup.status === 409 && e11000Dup.body?.error?.code === 'SLUG_IN_USE',
      'Driver E11000 duplicate key race during duplication returns clean 409 SLUG_IN_USE'
    );

    // Genuine duplication #1 (auto-generated slug -> alex-engineer-copy)
    const dupRes1 = await httpRequest(
      server,
      'POST',
      `/api/v1/portfolios/${sourcePortId.toString()}/duplicate`,
      {
        token: editorToken,
        body: {},
      }
    );
    check(dupRes1.status === 201 && dupRes1.body?.success === true, 'Editor duplicates portfolio cleanly via HTTP POST (201)');
    const dup1 = dupRes1.body?.data;
    check(dup1 && dup1._id !== sourcePortId.toString(), 'HTTP duplicate gets a brand-new MongoDB ObjectId');
    check(dup1?.slug === 'alex-engineer-copy', 'HTTP duplicate auto-generates "alex-engineer-copy"');
    check(dup1?.title === 'Alex Principal Engineer (Copy)', 'HTTP duplicate assigns "(Copy)" title default');
    check(dup1?.ownerId === editorId.toString(), 'HTTP duplicate assigns requester as ownerId');
    check(
      dup1?.isPublished === false &&
        dup1?.publishedAt === undefined &&
        !dup1?.customDomain?.domain &&
        !dup1?.customDomain?.verified &&
        !dup1?.customDomain?.sslActive,
      'HTTP duplicate resets publishedAt, isPublished, and customDomain binding'
    );
    check(dup1?.pages?.length === 2, 'HTTP duplicate copies all 2 pages and nested blocks');
    check(
      dup1?.pages?.[0]?.id !== liveSource.pages[0].id && dup1?.pages?.[1]?.id !== liveSource.pages[1].id,
      'HTTP duplicate creates distinct page IDs'
    );
    check(
      dup1?.navigation?.links?.[0]?.pageId === dup1?.pages?.[0]?.id &&
        dup1?.navigation?.links?.[1]?.pageId === dup1?.pages?.[1]?.id,
      'HTTP duplicate remaps navigation pageId links to cloned page IDs'
    );

    // Mutate cloned block via HTTP PATCH and confirm original remains unchanged
    const dupHomePage = dup1.pages[0];
    const dupHeroBlock = dupHomePage.blocks[0];
    const mutateDupBlockRes = await httpRequest(
      server,
      'PATCH',
      `/api/v1/portfolios/${dup1._id}/pages/${dupHomePage.id}/blocks/${dupHeroBlock.id}`,
      {
        token: editorToken,
        body: {
          content: {
            fullName: 'Independent Clone Identity',
          },
        },
      }
    );
    check(mutateDupBlockRes.status === 200, 'Editor updates block content inside duplicate portfolio via HTTP (200)');
    check(
      liveSource.pages[0].blocks[0].content.fullName === 'Alex Morgan' &&
        portfoliosStore.get(dup1._id).pages[0].blocks[0].content.fullName === 'Independent Clone Identity',
      'Original portfolio content stays completely unchanged after mutating duplicate'
    );

    // Genuine duplication #2 with same source auto-increments slug -> alex-engineer-copy-2
    const dupRes2 = await httpRequest(
      server,
      'POST',
      `/api/v1/portfolios/${sourcePortId.toString()}/duplicate`,
      {
        token: ownerToken,
        body: { title: 'Custom Named Copy' },
      }
    );
    check(
      dupRes2.status === 201 &&
        dupRes2.body?.data?.slug === 'alex-engineer-copy-2' &&
        dupRes2.body?.data?.title === 'Custom Named Copy',
      'Second duplication increments slug to "alex-engineer-copy-2" and preserves custom title'
    );

    // Super Admin override duplicate into foreign workspace
    const superDup = await httpRequest(
      server,
      'POST',
      `/api/v1/portfolios/${sourcePortId.toString()}/duplicate`,
      {
        token: superAdminToken,
        body: { workspaceId: wsForeignId.toString(), slug: 'super-cloned-site' },
      }
    );
    check(
      superDup.status === 201 && superDup.body?.data?.workspaceId === wsForeignId.toString(),
      'Super Admin override can duplicate portfolio cleanly across workspaces (201)'
    );

    // 4.4 Theme Application Endpoints (PATCH & PUT /:id/theme)
    const viewerTheme = await httpRequest(server, 'PATCH', `/api/v1/portfolios/${sourcePortId.toString()}/theme`, {
      token: viewerToken,
      body: { presetId: 'minimal-light' },
    });
    check(
      viewerTheme.status === 403 && viewerTheme.body?.error?.code === 'INSUFFICIENT_PERMISSIONS',
      'Viewer blocked from updating theme (403 INSUFFICIENT_PERMISSIONS)'
    );

    const strangerTheme = await httpRequest(server, 'PATCH', `/api/v1/portfolios/${sourcePortId.toString()}/theme`, {
      token: strangerToken,
      body: { presetId: 'minimal-light' },
    });
    check(
      strangerTheme.status === 403 && strangerTheme.body?.error?.code === 'FORBIDDEN',
      'Stranger blocked from cross-tenant theme update (403 FORBIDDEN)'
    );

    const unknownPreset = await httpRequest(server, 'PATCH', `/api/v1/portfolios/${sourcePortId.toString()}/theme`, {
      token: editorToken,
      body: { presetId: 'unknown-neon-vaporwave' },
    });
    check(
      unknownPreset.status === 400 && unknownPreset.body?.error?.code === 'INVALID_THEME_PRESET',
      'Unknown theme preset returns 400 INVALID_THEME_PRESET'
    );

    const badColorTheme = await httpRequest(server, 'PATCH', `/api/v1/portfolios/${sourcePortId.toString()}/theme`, {
      token: editorToken,
      body: { colorPalette: { primary: 'rgb(1,2,3); evil' } },
    });
    check(badColorTheme.status === 400, 'Unsafe non-hex color rejected with 400');

    // Apply preset + custom accent while verifying zero content/nav/seo/slug loss
    const beforePagesSnapshot = JSON.stringify(liveSource.toObject().pages);
    const beforeNavSnapshot = JSON.stringify(liveSource.toObject().navigation);
    const beforeSeoSnapshot = JSON.stringify(liveSource.toObject().seo);
    const beforeSettingsSnapshot = JSON.stringify(liveSource.toObject().settings);

    const applyThemeRes = await httpRequest(server, 'PATCH', `/api/v1/portfolios/${sourcePortId.toString()}/theme`, {
      token: editorToken,
      body: {
        presetId: 'editorial-serif',
        colorPalette: { primary: '#0d9488' },
      },
    });
    check(applyThemeRes.status === 200 && applyThemeRes.body?.success === true, 'PATCH /:id/theme applies preset + override (200)');
    check(
      applyThemeRes.body?.data?.theme?.fontFamily === 'Playfair Display, Georgia, serif' &&
        applyThemeRes.body?.data?.theme?.colorPalette?.primary === '#0d9488' &&
        applyThemeRes.body?.data?.theme?.darkMode === false,
      'Applied theme persists resolved typography, palette, and darkMode'
    );
    check(
      JSON.stringify(liveSource.toObject().pages) === beforePagesSnapshot &&
        JSON.stringify(liveSource.toObject().navigation) === beforeNavSnapshot &&
        JSON.stringify(liveSource.toObject().seo) === beforeSeoSnapshot &&
        JSON.stringify(liveSource.toObject().settings) === beforeSettingsSnapshot &&
        liveSource.slug === 'alex-engineer',
      'Applying theme leaves pages, blocks, content, navigation, SEO, settings, and slug completely untouched'
    );

    // PUT /:id/theme switches theme again safely
    const putThemeRes = await httpRequest(server, 'PUT', `/api/v1/portfolios/${sourcePortId.toString()}/theme`, {
      token: ownerToken,
      body: { presetId: 'monochrome-tech' },
    });
    check(
      putThemeRes.status === 200 &&
        putThemeRes.body?.data?.theme?.fontFamily === 'JetBrains Mono, monospace' &&
        putThemeRes.body?.data?.theme?.borderRadius === 'none' &&
        JSON.stringify(liveSource.toObject().pages) === beforePagesSnapshot,
      'PUT /:id/theme switches preset cleanly while preserving 100% of portfolio content'
    );

    // 4.5 Production error redaction check
    const prevNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    forceNextSaveRuntimeError = true;
    const prodErrRes = await httpRequest(server, 'PATCH', `/api/v1/portfolios/${sourcePortId.toString()}/theme`, {
      token: ownerToken,
      body: { darkMode: false },
    });
    process.env.NODE_ENV = prevNodeEnv;
    check(
      prodErrRes.status === 500 &&
        !String(prodErrRes.body?.error?.message || '').includes('mongodb+srv://'),
      'Production 500 handler redacts internal database connection strings'
    );
  } finally {
    server.close();
    User.findById = origUserFindById;
    Workspace.findById = origWsFindById;
    Portfolio.findById = origPortFindById;
    Portfolio.findBySlug = origPortFindBySlug;
    Portfolio.findOne = origPortFindOne;
    Portfolio.prototype.save = origProtoSave;
  }

  console.log(`\n====================================================`);
  console.log(`Total checks: ${pass + fail} | Passed: ${pass} | Failed: ${fail}`);
  console.log(`====================================================\n`);

  if (fail > 0) {
    process.exit(1);
  }
}

runSuite().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
