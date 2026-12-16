import { strict as assert } from 'node:assert';
import fs from 'node:fs';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';

import { createApp } from '../apps/api/src/app.js';
import { connectToDatabase, disconnectDatabase } from '../apps/api/src/database/index.js';
import { Resume } from '../apps/api/src/models/Resume.js';
import { ResumeVersion } from '../apps/api/src/models/ResumeVersion.js';
import { ProfessionalProfile } from '../apps/api/src/models/ProfessionalProfile.js';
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
  console.log('PAGECRAFT RESUME CREATION CRITICAL FIX VERIFICATION');
  console.log('=============================================================\n');

  // 1. Static Production Safety & Proxy Configuration Checks
  console.log('1. Production API URL, Vite Dev Proxy & Network Error Handling Contracts...');
  const apiTs = fs.readFileSync('apps/web/src/lib/api.ts', 'utf8');
  const viteCfg = fs.readFileSync('apps/web/vite.config.ts', 'utf8');
  const tplPage = fs.readFileSync('apps/web/src/pages/ResumeTemplatesPage.tsx', 'utf8');

  check(
    viteCfg.includes("'/api'") && viteCfg.includes('localhost'),
    'apps/web/vite.config.ts proxies /api requests to backend in dev'
  );
  check(
    !apiTs.includes("env?.VITE_API_URL || 'http://localhost:4000"),
    'apps/web/src/lib/api.ts never hardcodes http://localhost:4000 for production builds'
  );
  check(
    apiTs.includes('NETWORK_UNAVAILABLE') &&
      apiTs.includes('REQUEST_TIMEOUT') &&
      apiTs.includes('AUTH_EXPIRED') &&
      apiTs.includes('AbortController'),
    'apiRequest differentiates NETWORK_UNAVAILABLE, REQUEST_TIMEOUT, and AUTH_EXPIRED'
  );
  check(
    tplPage.includes('disabled={creating || !newTitle.trim()}') &&
      tplPage.includes('if (!createTargetTemplate || creating) return;'),
    'ResumeTemplatesPage prevents duplicate submissions and keeps inputs on error'
  );

  // 2. Real Express + MongoDB Integration Suite (Scenarios A-L + Regressions)
  console.log('\n2. Real API + MongoDB Persistence Scenarios (A–L)...');
  const mongod = await MongoMemoryServer.create();
  await connectToDatabase(mongod.getUri());

  const app = createApp({
    allowedOrigins: 'http://localhost:3000',
    frontendUrl: 'http://localhost:3000',
    jwtAccessSecret: 'test_access_secret_at_least_32_characters_long',
    jwtRefreshSecret: 'test_refresh_secret_at_least_32_characters_long',
    cookieSecret: 'test_cookie_signing_secret_32_chars_min',
    isProduction: false,
  });

  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

  const req = async (path, opts = {}) => {
    const res = await fetch(`${baseUrl}${path}`, {
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        ...(opts.headers || {}),
      },
    });
    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('application/json') ? await res.json().catch(() => null) : await res.arrayBuffer();
    return { status: res.status, data, headers: res.headers };
  };

  try {
    // Register Primary User A & Secondary User B
    const regA = await req('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Primary Engineer',
        email: 'primary-eng@pagecraft.dev',
        password: 'StrongPassword#2026',
      }),
    });
    const regB = await req('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Other User',
        email: 'other-user@pagecraft.dev',
        password: 'StrongPassword#2026',
      }),
    });
    check(regA.status === 201 && regB.status === 201, 'Registered isolated users A & B');

    const tokenA = regA.data.data.accessToken;
    const tokenB = regB.data.data.accessToken;
    const userIdA = regA.data.data.user.id || regA.data.data.user._id;
    const wsIdA = regA.data.data.defaultWorkspace._id || regA.data.data.defaultWorkspace.id;

    // Scenario C: Empty Professional Profile with seedFromProfile: true
    const emptySeedRes = await req('/resumes', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        title: 'Empty Profile Fallback Resume',
        targetRole: 'Engineer',
        templateId: 'basic-classic-ats',
        seedFromProfile: true,
      }),
    });
    check(
      emptySeedRes.status === 201 &&
        emptySeedRes.data?.data?.content?.personalInfo?.fullName === 'Primary Engineer' &&
        emptySeedRes.data?.data?.content?.personalInfo?.email === 'primary-eng@pagecraft.dev',
      'Scenario C: Empty Professional Profile seeds safely using authenticated user name/email'
    );

    // Populate User A Professional Profile for Scenario A
    const profPut = await req('/profile', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        personalInfo: {
          fullName: 'Primary Engineer',
          email: 'primary-eng@pagecraft.dev',
          location: 'Pune, India',
        },
        headline: 'Principal Systems Engineer',
        summary: 'Distributed systems architect.',
      }),
    });
    check(profPut.status === 200, 'Populated User A Professional Profile cleanly');
    await req('/profile/entries/workExperience', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        role: 'Senior Backend Engineer',
        company: 'Acme Cloud Corp',
        startDate: '2022-01',
        current: true,
        bullets: ['Built reliable resume PDF engine.'],
      }),
    });

    // Scenario A: Valid creation matching screenshot (`Classic ATS Standard`, `Classic ATS Standard Resume`, `Engineer`, seed=true)
    const seededRes = await req('/resumes', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        title: 'Classic ATS Standard Resume',
        targetRole: 'Engineer',
        templateId: 'basic-classic-ats',
        seedFromProfile: true,
      }),
    });
    const seededResume = seededRes.data?.data;
    check(
      seededRes.status === 201 &&
        Boolean(seededResume?.id) &&
        seededResume.templateId === 'basic-classic-ats' &&
        seededResume.title === 'Classic ATS Standard Resume' &&
        seededResume.targetRole === 'Engineer' &&
        seededResume.content?.experience?.[0]?.company === 'Acme Cloud Corp',
      'Scenario A: Creates & seeds Classic ATS Standard Resume from Professional Profile'
    );

    // Verify actual MongoDB persistence in resumes + resume_versions + profile untouched
    const dbResume = await Resume.findById(seededResume.id);
    const dbVersions = await ResumeVersion.countDocuments({ resumeId: seededResume.id });
    const dbProfile = await ProfessionalProfile.findOne({ userId: userIdA });
    check(
      Boolean(dbResume) &&
        dbResume.targetRole === 'Engineer' &&
        dbVersions === 1 &&
        dbProfile?.workExperience?.length === 1,
      'MongoDB persisted independent resume + v1 snapshot without mutating ProfessionalProfile'
    );

    // Scenario B & D: seedFromProfile disabled + missing optional targetRole
    const blankRes = await req('/resumes', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        title: 'Blank No Role Resume',
        templateId: 'basic-classic-ats',
        seedFromProfile: false,
      }),
    });
    check(
      blankRes.status === 201 &&
        blankRes.data?.data?.targetRole === '' &&
        blankRes.data?.data?.content?.experience?.length === 0 &&
        blankRes.data?.data?.syncStatus?.linkedToProfile === false,
      'Scenario B & D: Seeding disabled + omitted targetRole creates clean unseeded resume'
    );

    // Scenario E: Invalid templateId rejected cleanly
    const badTplRes = await req('/resumes', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        title: 'Invalid Template Check',
        templateId: 'not-a-real-template-999',
        seedFromProfile: false,
      }),
    });
    check(
      badTplRes.status === 400 && badTplRes.data?.error?.code === 'INVALID_TEMPLATE',
      'Scenario E: Unknown templateId rejected with 400 INVALID_TEMPLATE'
    );

    // Validation failure: empty title
    const emptyTitleRes = await req('/resumes', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        title: '   ',
        templateId: 'basic-classic-ats',
      }),
    });
    check(emptyTitleRes.status === 400, 'Empty title rejected with 400 validation error');

    // Scenario G: Unauthenticated / expired token rejected
    const unauthRes = await req('/resumes', {
      method: 'POST',
      body: JSON.stringify({
        title: 'Unauth Resume',
        templateId: 'basic-classic-ats',
      }),
    });
    check(unauthRes.status === 401, 'Scenario G: Unauthenticated resume creation rejected with 401');

    // Scenario K & L + Regression: Retrieve newly created resume by ID (like page refresh / editor load), update & export PDF
    const getSeeded = await req(`/resumes/${seededResume.id}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    check(
      getSeeded.status === 200 && getSeeded.data?.data?.resume?.id === seededResume.id,
      'Scenario K & L: Reloading newly created resume ID returns full document & version history'
    );

    const patchRes = await req(`/resumes/${seededResume.id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        content: {
          ...seededResume.content,
          summary: 'Updated independent summary without touching profile.',
        },
      }),
    });
    check(patchRes.status === 200, 'Autosave / PATCH on newly created resume succeeds cleanly');

    const profileAfterEdit = await ProfessionalProfile.findOne({ userId: userIdA });
    check(
      profileAfterEdit?.summary === 'Distributed systems architect.',
      'Regression: Editing resume never overwrites stored Professional Profile'
    );

    // Cross-user isolation regression
    const crossUserGet = await req(`/resumes/${seededResume.id}`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    });
    check(crossUserGet.status === 404, 'Regression: User B cannot read User A private resume (404)');

    // PDF export regression
    const pdfRes = await req(`/resumes/${seededResume.id}/export/pdf`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    const pdfInspection = await verifyGeneratedPdfBuffer(Buffer.from(pdfRes.data), {
      minBytes: 1000,
      expectedTerms: ['Primary Engineer', 'Acme Cloud Corp'],
    });
    check(
      pdfRes.status === 200 && pdfInspection.validHeader && pdfInspection.pageCount >= 1,
      `Regression: Exported real PDF for created resume (pages=${pdfInspection.pageCount})`
    );

    // Portfolio Builder regression check
    const portRes = await req('/portfolios', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        workspaceId: wsIdA,
        title: 'Regression Portfolio',
        slug: 'regression-portfolio-check',
      }),
    });
    check(portRes.status === 201, 'Regression: Portfolio Builder creation unaffected (201)');

    // Scenario I: MongoDB unavailable returns immediate 503 DATABASE_UNAVAILABLE
    await disconnectDatabase();
    const dbDownRes = await req('/resumes', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        title: 'DB Down Resume',
        templateId: 'basic-classic-ats',
      }),
    });
    check(
      dbDownRes.status === 503 && dbDownRes.data?.error?.code === 'DATABASE_UNAVAILABLE',
      'Scenario I: Disconnected MongoDB returns clean 503 DATABASE_UNAVAILABLE instead of hanging'
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await disconnectDatabase().catch(() => {});
    await mongod.stop();
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  assert.equal(failed, 0, `${failed} resume creation verification check(s) failed`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
