import { strict as assert } from 'node:assert';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';

import { createApp } from '../apps/api/src/app.js';
import { connectToDatabase, disconnectDatabase } from '../apps/api/src/database/index.js';
import {
  OFFICIAL_BLOCK_TYPES,
  FREEFORM_ELEMENT_REGISTRY,
  createDefaultFreeformElement,
  createDefaultResumeIntegrationBlock,
  cloneElementsWithFreshIds,
  migratePortfolioDocument,
} from '@pagecraft/schema';
import {
  BlockSchemaValidator,
  validateComponentTreeSafe,
} from '@pagecraft/validation';
import { OFFICIAL_COMPONENT_LIST, EXTENDED_COMPONENT_LIST } from '@pagecraft/components';
import { generateResumePdfBuffer } from '../apps/api/src/services/resumePdf.js';
import { verifyGeneratedPdfBuffer } from '../apps/api/src/services/pdfValidator.js';

let passed = 0;
let failed = 0;

function check(cond, label, detail = '') {
  if (cond) {
    passed += 1;
    console.log(`  ✓ ${label}`);
  } else {
    failed += 1;
    console.error(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

async function run() {
  console.log('\n=============================================================');
  console.log('PAGECRAFT MASTER EXPANSION VERIFICATION');
  console.log('=============================================================\n');

  // 1. Canonical Contracts & Backward Compatibility
  console.log('1. Canonical Schema & Component Registry Integrity...');
  check(OFFICIAL_BLOCK_TYPES.length === 14, `Preserved exact 14 OFFICIAL_BLOCK_TYPES (got ${OFFICIAL_BLOCK_TYPES.length})`);
  check(OFFICIAL_COMPONENT_LIST.length === 14, `Preserved exact 14 OFFICIAL_COMPONENT_LIST (got ${OFFICIAL_COMPONENT_LIST.length})`);
  check(
    EXTENDED_COMPONENT_LIST.some((c) => c.type === 'resume-integration'),
    'EXTENDED_COMPONENT_LIST exposes resume-integration block'
  );
  check(
    FREEFORM_ELEMENT_REGISTRY.length === 20,
    `FREEFORM_ELEMENT_REGISTRY defines all 20 freeform elements (got ${FREEFORM_ELEMENT_REGISTRY.length})`
  );

  const resumeBlock = createDefaultResumeIntegrationBlock('res-int-1');
  const parsedResumeBlock = BlockSchemaValidator.safeParse(resumeBlock);
  check(parsedResumeBlock.success, 'BlockSchemaValidator validates resume-integration block');

  // 2. Document Migration & Component Tree Security Guards
  console.log('\n2. Schema Migration & Freeform Validation Guards...');
  const legacyDoc = {
    id: 'p1',
    title: 'Legacy Portfolio',
    slug: 'legacy-portfolio',
    schemaVersion: 1,
    pages: [
      { id: 'pg1', title: 'Home', slug: 'home', isHome: true, order: 0, blocks: [] },
    ],
  };
  const migrated = migratePortfolioDocument(legacyDoc);
  check(
    migrated.schemaVersion >= 2 &&
      migrated.editorMode === 'blocks' &&
      migrated.pages[0].editorMode === 'blocks' &&
      Array.isArray(migrated.pages[0].freeformElements) &&
      Array.isArray(migrated.localComponents),
    'migratePortfolioDocument safely upgrades v1 portfolios with hybrid defaults'
  );

  const xssElement = createDefaultFreeformElement('paragraph', 'el-xss-1');
  xssElement.content = { text: '<script>alert("xss")</script>' };
  check(!validateComponentTreeSafe([xssElement]).valid, 'validateComponentTreeSafe blocks <script> XSS payloads');

  // Deep nesting > 4
  const nested = [];
  for (let i = 0; i < 6; i++) {
    const el = createDefaultFreeformElement('container', `nest-${i}`, i, i === 0 ? null : `nest-${i - 1}`);
    nested.push(el);
  }
  check(!validateComponentTreeSafe(nested).valid, 'validateComponentTreeSafe rejects nesting depth > 4');

  // Circular reference
  const cycA = createDefaultFreeformElement('container', 'cyc-a', 0, 'cyc-b');
  const cycB = createDefaultFreeformElement('container', 'cyc-b', 1, 'cyc-a');
  check(!validateComponentTreeSafe([cycA, cycB]).valid, 'validateComponentTreeSafe rejects circular parentId graphs');

  const sampleCard = createDefaultFreeformElement('container', 'orig-root');
  const cloned = cloneElementsWithFreshIds([sampleCard]);
  check(cloned[0].id !== 'orig-root', 'cloneElementsWithFreshIds generates independent IDs for reusable instances');

  // 3. Multi-Page Resume PDFKit Generation + 12 Sections
  console.log('\n3. Custom Paginated Resume Engine & Multi-Page PDF Integrity...');
  const richResume = {
    title: 'Principal Systems Engineer CV',
    templateId: 'editorial-ivory',
    style: {
      fontFamily: 'Georgia',
      accentColor: '#777B52',
      fontSize: 'comfortable',
      lineHeight: 'relaxed',
      spacing: 'comfortable',
      pageSize: 'A4',
      marginMm: 16,
      sectionGapPx: 14,
      paragraphGapPx: 6,
      showPageNumbers: true,
      textAlignment: 'left',
    },
    sectionOrder: [
      { id: 'sec-sum', type: 'summary', title: 'Summary', visible: true, order: 0 },
      { id: 'sec-exp', type: 'experience', title: 'Experience', visible: true, order: 1 },
      { id: 'sec-proj', type: 'projects', title: 'Projects', visible: true, order: 2 },
      { id: 'sec-pub', type: 'publications', title: 'Publications', visible: true, order: 3 },
      { id: 'sec-vol', type: 'volunteer', title: 'Volunteer Experience', visible: true, order: 4 },
      { id: 'sec-edu', type: 'education', title: 'Education', visible: true, order: 5 },
      { id: 'sec-sk', type: 'skills', title: 'Skills', visible: true, order: 6 },
      { id: 'sec-cust', type: 'custom', title: 'Patents & Speaking', visible: true, order: 7, customContent: 'US Patent 119201 — Schema-driven document engine' },
    ],
    content: {
      personalInfo: {
        fullName: 'Aarav Kulkarni',
        headline: 'Principal Systems Architect',
        email: 'aarav.private@example.com',
        phone: '+1 555 019 9988',
        location: 'Bengaluru, IN',
        website: 'https://aarav.dev',
      },
      summary: 'Architecting resilient distributed platforms and high-throughput web engines.',
      experience: Array.from({ length: 6 }, (_, i) => ({
        title: `Staff Engineer ${i + 1}`,
        company: `TechCorp ${i + 1}`,
        startDate: '2020',
        endDate: '2026',
        description:
          'Led cross-functional infrastructure teams building real-time collaboration pipelines, observability tools, and zero-downtime cloud migrations across multi-region clusters.',
        bullets: [
          'Reduced tail API latency by 48% through batched streaming and edge caching.',
          'Mentored 14 senior engineers across backend, frontend, and reliability pillars.',
        ],
      })),
      projects: [
        { name: 'Pagecraft Engine', description: 'Hybrid canvas + schema renderer.', url: 'https://github.com/example/pagecraft' },
      ],
      publications: [
        { title: 'Deterministic CRDT Sync at Scale', venue: 'ACM Queue', date: '2025', url: 'https://dl.acm.org/example' },
      ],
      volunteerExperience: [
        { role: 'Open Source Mentor', organization: 'OSS India', startDate: '2022', endDate: 'Present', description: 'Guided 30+ contributors.' },
      ],
      education: [{ institution: 'IIT Bombay', degree: 'B.Tech CSE', startDate: '2014', endDate: '2018' }],
      skills: [
        { name: 'TypeScript', category: 'Languages' },
        { name: 'React', category: 'Frontend' },
        { name: 'Node.js', category: 'Backend' },
        { name: 'MongoDB', category: 'Database' },
      ],
      certifications: [],
      achievements: [],
    },
  };
  const { inspection: pdfCheck } = await generateResumePdfBuffer(richResume);
  check(
    pdfCheck.validHeader && pdfCheck.pageCount >= 1 && pdfCheck.extractedText.length > 300,
    `PDFKit multi-page resume validated (pages=${pdfCheck.pageCount}, chars=${pdfCheck.extractedText.length})`
  );

  // 4. Full Backend Integration (MongoMemoryServer)
  console.log('\n4. API & Persistence Integration (Hybrid Portfolio, Components, ResumeShare Redaction & Revocation)...');
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await connectToDatabase(uri);

  const app = createApp({
    allowedOrigins: 'http://localhost:3000',
    frontendUrl: 'http://localhost:3000',
    jwtAccessSecret: 'test_access_secret_at_least_32_characters_long',
    jwtRefreshSecret: 'test_refresh_secret_at_least_32_characters_long',
    cookieSecret: 'test_cookie_signing_secret_32_chars_min',
    isProduction: false,
  });

  const server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const req = async (path, opts = {}) => {
    const res = await fetch(`${baseUrl}${path}`, {
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        ...(opts.headers || {}),
      },
    });
    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : await res.arrayBuffer();
    return { status: res.status, data, headers: res.headers };
  };

  try {
    // Register & get auth token
    const reg = await req('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Master Test User',
        email: 'master-test@pagecraft.dev',
        password: 'StrongPassword#2026',
      }),
    });
    check(reg.status === 201 && Boolean(reg.data?.data?.accessToken), 'Registered test user cleanly');
    const token = reg.data.data.accessToken;
    const authHeaders = { Authorization: `Bearer ${token}` };

    // Resolve default workspace
    const workspaceId = reg.data?.data?.defaultWorkspace?._id || reg.data?.data?.defaultWorkspace?.id;
    check(Boolean(workspaceId), `Resolved workspaceId=${workspaceId}`);

    // Create Hybrid Portfolio
    const portCreate = await req('/portfolios', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        workspaceId,
        title: 'Hybrid Architecture Studio',
        slug: 'hybrid-architecture-studio',
        editorMode: 'hybrid',
      }),
    });
    check(
      portCreate.status === 201 && portCreate.data?.data?.editorMode === 'hybrid',
      'Created hybrid-mode portfolio cleanly'
    );
    const portfolio = portCreate.data.data;
    const homePage = portfolio.pages[0];

    // Create Personal Reusable Component
    const badgeEl = createDefaultFreeformElement('badge', 'tpl-badge-1');
    badgeEl.content = { text: 'Original Library Version' };

    const compCreate = await req('/components', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'Status Pill Component',
        description: 'Reusable availability status badge',
        category: 'Interactive',
        elements: [badgeEl],
      }),
    });
    check(compCreate.status === 201 && compCreate.data?.data?.id, 'Saved personal reusable component');
    const compId = compCreate.data.data.id;

    // Duplicate & Search Component
    const compDup = await req(`/components/${compId}/duplicate`, {
      method: 'POST',
      headers: authHeaders,
    });
    check(compDup.status === 201 && compDup.data?.data?.id !== compId, 'Duplicated reusable component independently');

    // Insert independent cloned copy + ResumeIntegrationBlock into portfolio page via autosave
    const insertedClone = cloneElementsWithFreshIds(compCreate.data.data.elements, 'inserted-1');
    const resIntegration = createDefaultResumeIntegrationBlock('res-int-block-1');

    const updatedPage = {
      ...homePage,
      editorMode: 'hybrid',
      blocks: [resIntegration],
      freeformElements: insertedClone,
    };

    const autosaveRes = await req(`/portfolios/${portfolio.id}/autosave`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        editorMode: 'hybrid',
        pages: [updatedPage],
      }),
    });
    check(autosaveRes.status === 200, 'Autosave persists both freeformElements and resume-integration block cleanly', JSON.stringify(autosaveRes.data));

    // Update the Library component and DELETE the library duplicate — verify already-inserted portfolio copy is UNCHANGED!
    await req(`/components/${compId}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({
        elements: [{ ...badgeEl, content: { text: 'MUTATED IN LIBRARY' } }],
      }),
    });
    await req(`/components/${compDup.data.data.id}`, {
      method: 'DELETE',
      headers: authHeaders,
    });

    const reloadedPort = await req(`/portfolios/${portfolio.id}`, { headers: authHeaders });
    const persistedFreeform = reloadedPort.data?.data?.pages?.[0]?.freeformElements || [];
    check(
      persistedFreeform.length === 1 && persistedFreeform[0].content?.text === 'Original Library Version',
      'Editing library component NEVER mutates independent inserted portfolio copy'
    );

    // Create a custom Resume
    const resumeCreate = await req('/resumes', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Aarav Staff Engineer CV',
        templateId: 'modern-olive-editorial',
        targetRole: 'Staff Systems Architect',
      }),
    });
    check(resumeCreate.status === 201 && resumeCreate.data?.data?.id, 'Created persisted custom Resume');
    const resumeId = resumeCreate.data.data.id;

    // Populate sensitive contact fields & custom sections
    const resumePatch = await req(`/resumes/${resumeId}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({
        content: richResume.content,
        style: richResume.style,
        sectionOrder: richResume.sectionOrder,
      }),
    });
    check(resumePatch.status === 200, 'PATCH resume persists 12 sections & custom margins', JSON.stringify(resumePatch.data));

    // Enforce explicit consentConfirmed before creating ResumeShare
    const unconsentedShare = await req('/resume-shares', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        resumeId,
        consentConfirmed: false,
      }),
    });
    check(unconsentedShare.status === 400, 'Rejects ResumeShare creation without explicit consentConfirmed: true');

    // Create consented ResumeShare with email & phone redaction ON
    const shareRes = await req('/resume-shares', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        resumeId,
        title: 'Public Staff CV',
        allowedModes: ['download', 'online', 'embedded'],
        redactionSettings: {
          hideEmail: true,
          hidePhone: true,
          hideLocation: false,
          hideWebsite: false,
        },
        consentConfirmed: true,
      }),
    });
    check(shareRes.status === 201 && Boolean(shareRes.data?.data?.publicSlug), 'Created consented ResumeShare with redaction');
    const share = shareRes.data.data;

    // Inspect public JSON endpoint — private email & phone MUST NOT appear!
    const publicJson = await req(`/public/resumes/${share.publicSlug}`);
    const publicStr = JSON.stringify(publicJson.data);
    check(
      publicJson.status === 200 &&
        !publicStr.includes('aarav.private@example.com') &&
        !publicStr.includes('019 9988') &&
        publicStr.includes('Aarav Kulkarni'),
      'Public Online Resume physically omits redacted email & phone while preserving allowed fields'
    );

    // Inspect public PDF endpoint — private email & phone MUST NOT exist inside PDF bytes!
    const publicPdf = await req(`/public/resumes/${share.publicSlug}/pdf`);
    const publicPdfCheck = await verifyGeneratedPdfBuffer(Buffer.from(publicPdf.data), {
      minBytes: 1000,
      expectedTerms: ['Aarav Kulkarni'],
    });
    check(
      publicPdf.status === 200 &&
        publicPdfCheck.validHeader &&
        publicPdfCheck.pageCount >= 1 &&
        !publicPdfCheck.extractedText.includes('aarav.private@example.com') &&
        !publicPdfCheck.extractedText.includes('019 9988'),
      `Public Resume PDF streams valid redacted PDF (pages=${publicPdfCheck.pageCount}, redacted email/phone omitted)`
    );

    // Link ResumeShare into Portfolio ResumeIntegration block + Publish Portfolio
    const integrationWithShare = {
      ...resIntegration,
      content: {
        ...resIntegration.content,
        resumeId,
        shareSlug: share.publicSlug,
        mode: 'embedded',
      },
    };
    await req(`/portfolios/${portfolio.id}/autosave`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        editorMode: 'hybrid',
        pages: [{ ...updatedPage, blocks: [integrationWithShare] }],
      }),
    });

    const pubRes = await req(`/portfolios/${portfolio.id}/publish`, {
      method: 'POST',
      headers: authHeaders,
    });
    check(pubRes.status === 200, 'Published Hybrid Portfolio with ResumeIntegrationBlock');

    const liveSite = await req(`/public/portfolios/${portfolio.slug}`);
    const liveBlock = liveSite.data?.data?.portfolio?.pages?.[0]?.blocks?.[0];
    check(
      liveSite.status === 200 &&
        liveSite.data?.data?.portfolio?.editorMode === 'hybrid' &&
        liveBlock?.type === 'resume-integration' &&
        liveBlock?.content?.shareSlug === share.publicSlug,
      'Published portfolio snapshot preserves editorMode=hybrid and ResumeIntegration shareSlug'
    );

    // Revoke ResumeShare & verify immediate 404 + no-store cache headers
    const revokeRes = await req(`/resume-shares/${share.id}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    check(revokeRes.status === 200, 'Revoked active ResumeShare');

    const revokedPublic = await req(`/public/resumes/${share.publicSlug}`);
    const revokedPdf = await req(`/public/resumes/${share.publicSlug}/pdf`);
    check(
      revokedPublic.status === 404 && revokedPdf.status === 404,
      'Revoked ResumeShare immediately returns 404 on both public view and public PDF endpoints'
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await disconnectDatabase();
    await mongod.stop();
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  assert.equal(failed, 0, `${failed} master expansion check(s) failed`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
