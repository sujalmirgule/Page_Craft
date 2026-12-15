import http from 'node:http';
import mongoose from 'mongoose';
import {
  OFFICIAL_BLOCK_TYPES,
  SUPPORTED_BLOCK_TYPES,
  createDefaultBlock,
  createStarterPortfolio,
} from '../packages/schema/src/index';
import {
  BlockSchemaValidator,
  BlockCreateValidator,
  BlockUpdateValidator,
  BlockReorderValidator,
} from '../packages/validation/src/index';
import {
  insertBlockInPage,
  reorderBlocksByIds,
  reorderBlocks,
  updateBlockInPage,
  removeBlockFromPage,
  findBlock,
  findPageInPortfolio,
  updatePageInPortfolio,
} from '../packages/document-engine/src/index';
import { Portfolio, Workspace, User } from '../apps/api/src/models/index';
import { generateAccessToken } from '../apps/api/src/auth/jwt';
import { createApp } from '../apps/api/src/app';

console.log('=== PAGECRAFT PHASE 4 — MILESTONE D.4.3: BLOCK CRUD & DOCUMENT OPERATIONS VERIFICATION ===\n');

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

const JWT_ACCESS_SECRET = 'test_jwt_access_secret_32_characters_minimum';
const JWT_REFRESH_SECRET = 'test_jwt_refresh_secret_32_characters_minimum';

async function runTests() {
  // ====================================================
  // TEST 1: All 14 Official Block Types & Defaults
  // ====================================================
  console.log('Test 1: 14 Official Block Types, Factories & Validation');
  const expectedOfficialTypes = [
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
  ];

  check(OFFICIAL_BLOCK_TYPES.length === 14, 'OFFICIAL_BLOCK_TYPES contains exactly 14 block types');
  check(
    expectedOfficialTypes.every((t) => OFFICIAL_BLOCK_TYPES.includes(t)),
    'All 14 official block types match architecture specification'
  );
  check(SUPPORTED_BLOCK_TYPES.length === 6, 'Legacy SUPPORTED_BLOCK_TYPES (6 starter types) preserved');

  const allDefaultBlocks = [];
  for (let i = 0; i < OFFICIAL_BLOCK_TYPES.length; i++) {
    const type = OFFICIAL_BLOCK_TYPES[i];
    const block = createDefaultBlock(type, `block-${type}-test`, i);
    const parsed = BlockSchemaValidator.safeParse(block);
    check(parsed.success, `Default "${type}" block passes BlockSchemaValidator`);
    allDefaultBlocks.push(block);
  }

  const legacyHeader = createDefaultBlock('header', 'block-header-compat', 0);
  check(BlockSchemaValidator.safeParse(legacyHeader).success, 'Backwards-compatible "header" block still passes BlockSchemaValidator');

  check(!BlockCreateValidator.safeParse({ type: 'video-embed' }).success, 'Rejects unsupported block type "video-embed"');
  check(
    !BlockSchemaValidator.safeParse({
      id: 'b-bad-hero',
      type: 'hero',
      order: 0,
      padding: { top: 40, bottom: 40 },
      hidden: false,
      content: { fullName: '', headline: 'Dev', bioShort: '', socialLinks: [] },
    }).success,
    'Rejects "hero" block with empty fullName'
  );
  check(
    !BlockSchemaValidator.safeParse({
      id: 'b-bad-rating',
      type: 'testimonials',
      order: 0,
      padding: { top: 40, bottom: 40 },
      hidden: false,
      content: {
        title: 'Testimonials',
        items: [{ id: 't1', authorName: 'Jane', authorRole: 'CTO', quote: 'Great', rating: 6 }],
      },
    }).success,
    'Rejects "testimonials" block with rating outside 1-5'
  );
  check(
    !BlockSchemaValidator.safeParse({
      id: 'b-bad-gallery',
      type: 'image-gallery',
      order: 0,
      padding: { top: 40, bottom: 40 },
      hidden: false,
      content: { title: 'Gallery', columns: 5, images: [] },
    }).success,
    'Rejects "image-gallery" block with invalid columns count (5)'
  );

  // ====================================================
  // TEST 2: Mongoose Portfolio Model Validation for All 14 Blocks
  // ====================================================
  console.log('\nTest 2: Mongoose Portfolio Model Validation Across All 14 Blocks');
  const ownerObjId = new mongoose.Types.ObjectId();
  const wsObjId = new mongoose.Types.ObjectId();

  const styledBlocks = allDefaultBlocks.map((b, idx) => ({
    ...b,
    order: idx,
    styles: { textAlign: 'center', maxWidth: '1080px' },
    responsive: { paddingTop: { desktop: 48, tablet: 32, mobile: 24 } },
    visibility: { desktop: true, tablet: true, mobile: true },
  }));

  const fourteenBlockPortfolio = new Portfolio({
    schemaVersion: 1,
    ownerId: ownerObjId,
    workspaceId: wsObjId,
    slug: 'all-14-blocks-site',
    title: 'All 14 Blocks Portfolio',
    pages: [
      {
        id: 'page-home',
        slug: '',
        title: 'Home',
        isHomePage: true,
        isVisible: true,
        blocks: styledBlocks,
      },
    ],
  });

  let mongooseErr = null;
  try {
    await fourteenBlockPortfolio.validate();
  } catch (err) {
    mongooseErr = err;
  }
  check(!mongooseErr, 'Portfolio Mongoose model validates all 14 official blocks with styles/responsive/visibility');

  const badTypePortfolio = new Portfolio({
    schemaVersion: 1,
    ownerId: ownerObjId,
    workspaceId: wsObjId,
    slug: 'bad-block-type',
    title: 'Bad Block',
    pages: [
      {
        id: 'page-home',
        slug: '',
        title: 'Home',
        isHomePage: true,
        blocks: [{ id: 'b1', type: 'unknown-widget', order: 0, content: {} }],
      },
    ],
  });
  let badTypeErr = null;
  try {
    await badTypePortfolio.validate();
  } catch (err) {
    badTypeErr = err;
  }
  check(Boolean(badTypeErr), 'Portfolio Mongoose model rejects unsupported block type enum');

  // ====================================================
  // TEST 3: Document Engine Pure Block & Page Operations
  // ====================================================
  console.log('\nTest 3: @pagecraft/document-engine Pure & Immutable Operations');
  const initialPage = {
    id: 'page-home',
    slug: '',
    title: 'Home',
    isHomePage: true,
    isVisible: true,
    blocks: [
      createDefaultBlock('hero', 'b-1', 0),
      createDefaultBlock('about', 'b-2', 1),
    ],
  };

  // Insert at position 1 without mutating initialPage
  const insertedPage = insertBlockInPage(initialPage, createDefaultBlock('skills', 'b-3', 99), 1);
  check(initialPage.blocks.length === 2, 'insertBlockInPage does not mutate original page');
  check(insertedPage.blocks.length === 3, 'insertBlockInPage returns page with 3 blocks');
  check(
    insertedPage.blocks[0].id === 'b-1' && insertedPage.blocks[0].order === 0 &&
    insertedPage.blocks[1].id === 'b-3' && insertedPage.blocks[1].order === 1 &&
    insertedPage.blocks[2].id === 'b-2' && insertedPage.blocks[2].order === 2,
    'insertBlockInPage inserts at index 1 and normalizes sequential order (0, 1, 2)'
  );

  // Duplicate ID rejection
  let dupThrew = false;
  try {
    insertBlockInPage(insertedPage, createDefaultBlock('contact', 'b-1', 0));
  } catch (err) {
    dupThrew = String(err.message).startsWith('DUPLICATE_BLOCK_ID');
  }
  check(dupThrew, 'insertBlockInPage rejects duplicate block ID');

  // Reorder by IDs
  const reorderedByIds = reorderBlocksByIds(insertedPage.blocks, ['b-2', 'b-1', 'b-3']);
  check(
    reorderedByIds[0].id === 'b-2' && reorderedByIds[0].order === 0 &&
    reorderedByIds[1].id === 'b-1' && reorderedByIds[1].order === 1 &&
    reorderedByIds[2].id === 'b-3' && reorderedByIds[2].order === 2,
    'reorderBlocksByIds orders blocks sequentially (0, 1, 2)'
  );

  // Reject foreign / duplicate / mismatched count
  let foreignThrew = false;
  try {
    reorderBlocksByIds(insertedPage.blocks, ['b-1', 'b-2', 'foreign-block']);
  } catch (err) {
    foreignThrew = String(err.message).startsWith('INVALID_BLOCK_IDS');
  }
  check(foreignThrew, 'reorderBlocksByIds rejects foreign block ID');

  let dupOrderThrew = false;
  try {
    reorderBlocksByIds(insertedPage.blocks, ['b-1', 'b-1', 'b-2']);
  } catch (err) {
    dupOrderThrew = String(err.message).startsWith('DUPLICATE_BLOCK_IDS');
  }
  check(dupOrderThrew, 'reorderBlocksByIds rejects duplicate block IDs');

  // Remove & re-index
  const afterRemove = removeBlockFromPage(insertedPage, 'b-3');
  check(
    afterRemove.blocks.length === 2 &&
    afterRemove.blocks[0].id === 'b-1' && afterRemove.blocks[0].order === 0 &&
    afterRemove.blocks[1].id === 'b-2' && afterRemove.blocks[1].order === 1,
    'removeBlockFromPage removes target and re-indexes remaining orders sequentially'
  );

  // Portfolio page update immutability
  const starterDoc = createStarterPortfolio(ownerObjId.toString(), wsObjId.toString(), 'doc-test');
  const foundHome = findPageInPortfolio(starterDoc, 'page-home');
  check(foundHome?.id === 'page-home', 'findPageInPortfolio locates page by ID');
  const updatedDoc = updatePageInPortfolio(starterDoc, 'page-home', () => afterRemove);
  check(starterDoc.pages[0].blocks.length === 6, 'updatePageInPortfolio leaves source portfolio untouched');
  check(updatedDoc.pages[0].blocks.length === 2, 'updatePageInPortfolio returns updated portfolio copy');

  // ====================================================
  // TEST 4: Real Express HTTP Integration Tests
  // ====================================================
  console.log('\nTest 4: Live Express HTTP Block CRUD & Authorization Integration');
  const uOwnerId = new mongoose.Types.ObjectId();
  const uEditorId = new mongoose.Types.ObjectId();
  const uViewerId = new mongoose.Types.ObjectId();
  const uStrangerId = new mongoose.Types.ObjectId();
  const uAdminId = new mongoose.Types.ObjectId();

  const workspaceId = new mongoose.Types.ObjectId();
  const foreignWorkspaceId = new mongoose.Types.ObjectId();
  const portfolioId = new mongoose.Types.ObjectId();
  const foreignPortfolioId = new mongoose.Types.ObjectId();

  const usersMap = new Map([
    [uOwnerId.toString(), { _id: uOwnerId, email: 'owner@pagecraft.app', name: 'Owner', role: 'user', plan: 'pro', tokenVersion: 0, isActive: true, toJSON() { return this; } }],
    [uEditorId.toString(), { _id: uEditorId, email: 'editor@pagecraft.app', name: 'Editor', role: 'user', plan: 'pro', tokenVersion: 0, isActive: true, toJSON() { return this; } }],
    [uViewerId.toString(), { _id: uViewerId, email: 'viewer@pagecraft.app', name: 'Viewer', role: 'user', plan: 'free', tokenVersion: 0, isActive: true, toJSON() { return this; } }],
    [uStrangerId.toString(), { _id: uStrangerId, email: 'stranger@pagecraft.app', name: 'Stranger', role: 'user', plan: 'free', tokenVersion: 0, isActive: true, toJSON() { return this; } }],
    [uAdminId.toString(), { _id: uAdminId, email: 'admin@pagecraft.app', name: 'SuperAdmin', role: 'super_admin', plan: 'business', tokenVersion: 0, isActive: true, toJSON() { return this; } }],
  ]);

  const mockWorkspace = new Workspace({
    _id: workspaceId,
    name: 'Studio Team',
    slug: 'studio-team',
    ownerId: uOwnerId,
    members: [
      { userId: uOwnerId, role: 'owner', joinedAt: new Date() },
      { userId: uEditorId, role: 'editor', joinedAt: new Date() },
      { userId: uViewerId, role: 'viewer', joinedAt: new Date() },
    ],
  });

  const mockForeignWorkspace = new Workspace({
    _id: foreignWorkspaceId,
    name: 'Foreign Team',
    slug: 'foreign-team',
    ownerId: uStrangerId,
    members: [{ userId: uStrangerId, role: 'owner', joinedAt: new Date() }],
  });

  const starter = createStarterPortfolio(uOwnerId.toString(), workspaceId.toString(), 'http-block-test');
  const testPortfolio = new Portfolio({
    _id: portfolioId,
    schemaVersion: 1,
    ownerId: uOwnerId,
    workspaceId,
    slug: 'http-block-test',
    title: 'HTTP Block Test Portfolio',
    isPublished: false,
    pages: [
      starter.pages[0],
      {
        id: 'page-second',
        slug: 'resume',
        title: 'Resume',
        isHomePage: false,
        isVisible: true,
        blocks: [],
      },
    ],
    theme: starter.theme,
    seo: starter.seo,
    settings: starter.settings,
    navigation: starter.navigation,
  });

  const foreignPortfolio = new Portfolio({
    _id: foreignPortfolioId,
    schemaVersion: 1,
    ownerId: uStrangerId,
    workspaceId: foreignWorkspaceId,
    slug: 'foreign-block-test',
    title: 'Foreign Portfolio',
    pages: [
      {
        id: 'foreign-page',
        slug: '',
        title: 'Foreign Home',
        isHomePage: true,
        isVisible: true,
        blocks: [createDefaultBlock('hero', 'foreign-block-1', 0)],
      },
    ],
  });

  // In-memory stub for Mongoose static finders + prototype save (validating real subdoc schema before saving)
  const origUserFindById = User.findById;
  const origWsFindById = Workspace.findById;
  const origPortFindById = Portfolio.findById;

  let saveCalls = 0;
  testPortfolio.save = async function () {
    await this.validate();
    saveCalls++;
    return this;
  };
  foreignPortfolio.save = async function () {
    await this.validate();
    return this;
  };

  User.findById = async (id) => usersMap.get(id?.toString()) || null;
  Workspace.findById = async (id) => {
    const s = id?.toString();
    if (s === workspaceId.toString()) return mockWorkspace;
    if (s === foreignWorkspaceId.toString()) return mockForeignWorkspace;
    return null;
  };
  Portfolio.findById = async (id) => {
    const s = id?.toString();
    if (s === portfolioId.toString()) return testPortfolio;
    if (s === foreignPortfolioId.toString()) return foreignPortfolio;
    return null;
  };

  const app = createApp({
    jwtAccessSecret: JWT_ACCESS_SECRET,
    jwtRefreshSecret: JWT_REFRESH_SECRET,
    isProduction: false,
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  const tokenOwner = generateAccessToken({ userId: uOwnerId.toString(), email: 'owner@pagecraft.app', role: 'user', tokenVersion: 0 }, JWT_ACCESS_SECRET);
  const tokenEditor = generateAccessToken({ userId: uEditorId.toString(), email: 'editor@pagecraft.app', role: 'user', tokenVersion: 0 }, JWT_ACCESS_SECRET);
  const tokenViewer = generateAccessToken({ userId: uViewerId.toString(), email: 'viewer@pagecraft.app', role: 'user', tokenVersion: 0 }, JWT_ACCESS_SECRET);
  const tokenStranger = generateAccessToken({ userId: uStrangerId.toString(), email: 'stranger@pagecraft.app', role: 'user', tokenVersion: 0 }, JWT_ACCESS_SECRET);
  const tokenAdmin = generateAccessToken({ userId: uAdminId.toString(), email: 'admin@pagecraft.app', role: 'super_admin', tokenVersion: 0 }, JWT_ACCESS_SECRET);

  async function apiCall(method, path, token, body) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const resp = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = await resp.json();
    return { status: resp.status, body: json };
  }

  try {
    const blocksPath = `/api/v1/portfolios/${portfolioId}/pages/page-second/blocks`;

    // 4.1 Unauthenticated rejected
    {
      const r = await apiCall('GET', blocksPath, null);
      check(r.status === 401, 'Unauthenticated GET /blocks rejected with 401');
    }

    // 4.2 Viewer can read blocks, rejected on create
    {
      const rGet = await apiCall('GET', `/api/v1/portfolios/${portfolioId}/pages/page-home/blocks`, tokenViewer);
      check(rGet.status === 200 && rGet.body?.data?.length === 6, 'Viewer reads 6 blocks on Home page via HTTP');

      const rPost = await apiCall('POST', blocksPath, tokenViewer, { type: 'rich-text' });
      check(rPost.status === 403 && rPost.body?.error?.code === 'INSUFFICIENT_PERMISSIONS', 'Viewer rejected from creating block (403)');
    }

    // 4.3 Stranger cross-tenant IDOR blocked
    {
      const r = await apiCall('POST', blocksPath, tokenStranger, { type: 'hero' });
      check(r.status === 403 && r.body?.error?.code === 'FORBIDDEN', 'Stranger blocked from cross-workspace block create (403)');
    }

    // 4.4 Create all 14 official block types via HTTP on page-second
    const createdIds = [];
    for (let i = 0; i < OFFICIAL_BLOCK_TYPES.length; i++) {
      const bType = OFFICIAL_BLOCK_TYPES[i];
      const r = await apiCall('POST', blocksPath, tokenEditor, { type: bType });
      check(r.status === 201 && r.body?.data?.type === bType, `HTTP POST creates "${bType}" block (201)`);
      createdIds.push(r.body?.data?.id);
    }
    check(testPortfolio.pages[1].blocks.length === 14, 'Target page persists all 14 newly created blocks');
    check(testPortfolio.pages[0].blocks.length === 6, 'Unrelated Home page blocks remain completely untouched');

    // 4.5 Reject unsupported block type & malformed content & out-of-bounds position
    {
      const rBadType = await apiCall('POST', blocksPath, tokenEditor, { type: 'not-a-block' });
      check(rBadType.status === 400 && rBadType.body?.error?.code === 'VALIDATION_ERROR', 'HTTP POST rejects unsupported block type (400)');

      const rBadContent = await apiCall('POST', blocksPath, tokenEditor, {
        type: 'contact',
        content: { title: 'Contact', email: 'not-an-email', showContactForm: true },
      });
      check(rBadContent.status === 400 && rBadContent.body?.error?.code === 'VALIDATION_ERROR', 'HTTP POST rejects malformed block content (400)');

      const rBadPos = await apiCall('POST', blocksPath, tokenEditor, { type: 'rich-text', position: 999 });
      check(rBadPos.status === 400 && rBadPos.body?.error?.code === 'INVALID_POSITION', 'HTTP POST rejects out-of-bounds insert position (400)');
    }

    // 4.6 Insert block at position 0 and verify sequential order shift
    let insertedAtZeroId = null;
    {
      const r = await apiCall('POST', blocksPath, tokenOwner, {
        type: 'rich-text',
        position: 0,
        content: { title: 'Pinned Note', body: 'Inserted at top', format: 'markdown' },
      });
      insertedAtZeroId = r.body?.data?.id;
      check(r.status === 201 && r.body?.data?.order === 0, 'HTTP POST inserts block at position 0 with order=0');
      check(testPortfolio.pages[1].blocks[0].id === insertedAtZeroId, 'Pinned block placed at index 0');
      check(testPortfolio.pages[1].blocks[1].order === 1, 'Previous block shifted cleanly to order=1');
    }

    // 4.7 Single block retrieval + missing page/block 404
    {
      const rOk = await apiCall('GET', `${blocksPath}/${insertedAtZeroId}`, tokenViewer);
      check(rOk.status === 200 && rOk.body?.data?.content?.title === 'Pinned Note', 'HTTP GET retrieves single block by ID');

      const rMissingBlock = await apiCall('GET', `${blocksPath}/block-does-not-exist`, tokenViewer);
      check(rMissingBlock.status === 404 && rMissingBlock.body?.error?.code === 'BLOCK_NOT_FOUND', 'HTTP GET returns 404 for missing block');

      const rMissingPage = await apiCall('GET', `/api/v1/portfolios/${portfolioId}/pages/missing-page/blocks`, tokenViewer);
      check(rMissingPage.status === 404 && rMissingPage.body?.error?.code === 'PAGE_NOT_FOUND', 'HTTP GET returns 404 for missing page');
    }

    // 4.8 PATCH update block + mass assignment defense + invalid content rejection
    {
      const rPatch = await apiCall('PATCH', `${blocksPath}/${insertedAtZeroId}`, tokenEditor, {
        id: 'hijack-id',
        type: 'hero',
        order: 999,
        hidden: true,
        padding: { top: 64 },
        styles: { textAlign: 'right' },
        responsive: { columns: { desktop: 2, mobile: 1 } },
        visibility: { mobile: false },
        content: { title: 'Updated Pinned Note' },
      });
      check(rPatch.status === 200, 'HTTP PATCH updates block cleanly (200)');
      check(rPatch.body?.data?.id === insertedAtZeroId, 'Mass assignment prevented: block ID cannot be overwritten');
      check(rPatch.body?.data?.type === 'rich-text', 'Mass assignment prevented: block type cannot be overwritten');
      check(rPatch.body?.data?.order === 0, 'Mass assignment prevented: block order preserved');
      check(rPatch.body?.data?.hidden === true && rPatch.body?.data?.padding?.top === 64, 'Updated hidden and padding applied');
      check(rPatch.body?.data?.styles?.textAlign === 'right', 'Updated styles preserved');
      check(rPatch.body?.data?.visibility?.mobile === false, 'Updated visibility preserved');
      check(rPatch.body?.data?.content?.body === 'Inserted at top', 'Partial content update preserves untouched fields');

      const rBadPatch = await apiCall('PATCH', `${blocksPath}/${insertedAtZeroId}`, tokenEditor, {
        content: { body: '' },
      });
      check(rBadPatch.status === 400 && rBadPatch.body?.error?.code === 'VALIDATION_ERROR', 'HTTP PATCH rejects invalid updated content (400)');
    }

    // 4.9 Reorder blocks via HTTP (valid + foreign/duplicate rejection)
    {
      const currentIds = testPortfolio.pages[1].blocks.map((b) => b.id);
      const reversedIds = [...currentIds].reverse();

      const rReorder = await apiCall('POST', `${blocksPath}/reorder`, tokenEditor, { blockIds: reversedIds });
      check(rReorder.status === 200, 'HTTP POST /blocks/reorder succeeds (200)');
      check(
        testPortfolio.pages[1].blocks[0].id === reversedIds[0] && testPortfolio.pages[1].blocks[0].order === 0 &&
        testPortfolio.pages[1].blocks[reversedIds.length - 1].id === reversedIds[reversedIds.length - 1] &&
        testPortfolio.pages[1].blocks[reversedIds.length - 1].order === reversedIds.length - 1,
        'Persists reordered blocks with sequential order (0..n-1)'
      );

      // Index-based reorder via PUT
      const rPutIndex = await apiCall('PUT', `${blocksPath}/reorder`, tokenEditor, { startIndex: 0, endIndex: 1 });
      check(rPutIndex.status === 200 && testPortfolio.pages[1].blocks[0].id === reversedIds[1], 'HTTP PUT /blocks/reorder supports index move');

      // Foreign block from another portfolio rejected
      const badForeignIds = [...currentIds];
      badForeignIds[0] = 'foreign-block-1';
      const rForeign = await apiCall('POST', `${blocksPath}/reorder`, tokenEditor, { blockIds: badForeignIds });
      check(rForeign.status === 400 && rForeign.body?.error?.code === 'INVALID_BLOCK_IDS', 'HTTP reorder rejects foreign portfolio block ID (400)');
    }

    // 4.10 Delete block + sequential re-index + unrelated data preservation
    {
      const beforeCount = testPortfolio.pages[1].blocks.length;
      const rDel = await apiCall('DELETE', `${blocksPath}/${insertedAtZeroId}`, tokenEditor);
      check(rDel.status === 200 && rDel.body?.data?.remainingCount === beforeCount - 1, 'HTTP DELETE removes block (200)');
      check(!testPortfolio.pages[1].blocks.some((b) => b.id === insertedAtZeroId), 'Deleted block absent from portfolio page');
      const ordersSequential = testPortfolio.pages[1].blocks.every((b, idx) => b.order === idx);
      check(ordersSequential, 'Remaining blocks re-indexed sequentially (0..n-1) after delete');

      const rDelMissing = await apiCall('DELETE', `${blocksPath}/${insertedAtZeroId}`, tokenEditor);
      check(rDelMissing.status === 404 && rDelMissing.body?.error?.code === 'BLOCK_NOT_FOUND', 'Deleting missing block returns 404');
    }

    // 4.11 Super Admin cross-portfolio access override
    {
      const rAdmin = await apiCall(
        'POST',
        `/api/v1/portfolios/${foreignPortfolioId}/pages/foreign-page/blocks`,
        tokenAdmin,
        { type: 'about' }
      );
      check(rAdmin.status === 201, 'Super Admin override creates block on foreign portfolio (201)');
    }

    check(saveCalls > 0, `Mongoose persistence save() invoked cleanly across mutations (${saveCalls} saves)`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    User.findById = origUserFindById;
    Workspace.findById = origWsFindById;
    Portfolio.findById = origPortFindById;
  }

  console.log(`\n====================================================`);
  console.log(`Total checks: ${pass + fail} | Passed: ${pass} | Failed: ${fail}`);
  console.log(`====================================================\n`);

  if (fail > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Fatal error running Milestone D.4.3 verification suite:', err);
  process.exit(1);
});
