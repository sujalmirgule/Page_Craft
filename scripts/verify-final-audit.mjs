import { strict as assert } from 'node:assert';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';

import { createApp } from '../apps/api/src/app.js';
import { connectToDatabase, disconnectDatabase } from '../apps/api/src/database/index.js';
import {
  OFFICIAL_BLOCK_TYPES,
  FREEFORM_ELEMENT_REGISTRY,
  RESUME_TEMPLATES,
  OFFICIAL_PORTFOLIO_TEMPLATES,
  createDefaultFreeformElement,
} from '@pagecraft/schema';
import { can } from '@pagecraft/permissions';
import { Portfolio } from '../apps/api/src/models/Portfolio.js';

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
  console.log('PAGECRAFT FINAL PRODUCT AUDIT & STABILIZATION SUITE');
  console.log('=============================================================\n');

  // 1. Canonical Template & Registry Completeness
  console.log('1. Template & Component Completeness...');
  check(
    OFFICIAL_PORTFOLIO_TEMPLATES.length === 15,
    `Exact 15 Portfolio templates verified (got ${OFFICIAL_PORTFOLIO_TEMPLATES.length})`
  );
  console.log('   Portfolio templates:', OFFICIAL_PORTFOLIO_TEMPLATES.map((t) => t.title).join(' | '));
  check(
    RESUME_TEMPLATES.length === 12,
    `Exact 12 Resume templates verified (got ${RESUME_TEMPLATES.length})`
  );
  console.log('   Resume templates:', RESUME_TEMPLATES.map((t) => t.name).join(' | '));
  check(
    OFFICIAL_BLOCK_TYPES.length === 14 && FREEFORM_ELEMENT_REGISTRY.length === 20,
    `Exact 14 official blocks & 20 freeform elements verified`
  );

  // 2. RBAC Navigation & API Permission Consistency
  console.log('\n2. RBAC Matrix Alignment...');
  check(
    can('owner', 'portfolio:delete') &&
      can('owner', 'billing:manage') &&
      can('owner', 'workspace:invite') &&
      !can('editor', 'portfolio:delete') &&
      !can('editor', 'billing:manage') &&
      !can('viewer', 'portfolio:update'),
    'RBAC matrix enforces Owner-only Trash/Billing/Invite and Editor/Viewer boundaries'
  );

  // 3. Real MongoDB Persistence: Hybrid Duplication + 7-Day Trash Restore + Cross-Role Enforcement
  console.log('\n3. Hybrid Portfolio Duplication, 7-Day Trash Preservation & RBAC API Checks...');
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
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;

  const req = async (path, opts = {}) => {
    const res = await fetch(`${baseUrl}${path}`, {
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        ...(opts.headers || {}),
      },
    });
    const data = await res.json().catch(() => null);
    return { status: res.status, data };
  };

  try {
    const ownerReg = await req('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Audit Owner',
        email: 'audit-owner@pagecraft.dev',
        password: 'StrongPassword#2026',
      }),
    });
    const editorReg = await req('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Audit Editor',
        email: 'audit-editor@pagecraft.dev',
        password: 'StrongPassword#2026',
      }),
    });
    check(ownerReg.status === 201 && editorReg.status === 201, 'Registered Owner & Editor test accounts');

    const ownerToken = ownerReg.data.data.accessToken;
    const editorToken = editorReg.data.data.accessToken;
    const ownerWsId = ownerReg.data.data.defaultWorkspace._id || ownerReg.data.data.defaultWorkspace.id;

    // Upgrade Owner to Pro in DB so multi-portfolio & duplication entitlement passes cleanly
    await (await import('../apps/api/src/models/User.js')).User.updateOne(
      { email: 'audit-owner@pagecraft.dev' },
      { $set: { plan: 'pro' } }
    );
    const proOwnerLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'audit-owner@pagecraft.dev', password: 'StrongPassword#2026' }),
    });
    const proOwnerToken = proOwnerLogin.data.data.accessToken;

    // Invite Editor into Owner Workspace
    const invRes = await req(`/workspaces/${ownerWsId}/invites`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${proOwnerToken}` },
      body: JSON.stringify({ email: 'audit-editor@pagecraft.dev', role: 'editor' }),
    });
    check(invRes.status === 200 || invRes.status === 201, 'Invited collaborator as Editor into workspace');

    // Editor attempts to invite someone else -> blocked (403)
    const editorInvBlocked = await req(`/workspaces/${ownerWsId}/invites`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${editorToken}` },
      body: JSON.stringify({ email: 'audit-owner@pagecraft.dev', role: 'viewer' }),
    });
    check(editorInvBlocked.status === 403, 'Editor blocked from inviting members via Team API (403)');

    // Create Hybrid Portfolio with nested Freeform container + child + localComponents
    const portCreate = await req('/portfolios', {
      method: 'POST',
      headers: { Authorization: `Bearer ${proOwnerToken}` },
      body: JSON.stringify({
        workspaceId: ownerWsId,
        title: 'Audit Hybrid Studio',
        slug: 'audit-hybrid-studio',
        editorMode: 'hybrid',
      }),
    });
    const portfolio = portCreate.data.data;
    const homePage = portfolio.pages[0];

    const parentBox = createDefaultFreeformElement('container', 'ff-parent-1', 0, null);
    const childHeading = createDefaultFreeformElement('heading', 'ff-child-1', 1, 'ff-parent-1');
    childHeading.content = { text: 'Survives Clone & Trash', level: 'h2' };

    const autosaveRes = await req(`/portfolios/${portfolio.id}/autosave`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${proOwnerToken}` },
      body: JSON.stringify({
        editorMode: 'hybrid',
        localComponents: [
          {
            id: 'loc-1',
            name: 'Local Pill',
            category: 'Local',
            schemaVersion: 1,
            elements: [childHeading],
          },
        ],
        pages: [
          {
            ...homePage,
            editorMode: 'hybrid',
            freeformElements: [parentBox, childHeading],
          },
        ],
      }),
    });
    check(autosaveRes.status === 200, 'Saved hybrid container + nested child + localComponents');

    // Duplicate Hybrid Portfolio -> verifies editorMode, localComponents, and remapped parentId freeform hierarchy
    const dupRes = await req(`/portfolios/${portfolio.id}/duplicate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${proOwnerToken}` },
      body: JSON.stringify({ slug: 'audit-hybrid-copy', title: 'Audit Hybrid Copy' }),
    });
    check(dupRes.status === 201, 'Duplicated hybrid portfolio cleanly');
    const dupId = dupRes.data.data._id || dupRes.data.data.id;
    const dupGet = await req(`/portfolios/${dupId}`, {
      headers: { Authorization: `Bearer ${proOwnerToken}` },
    });
    const dupFf = dupGet.data?.data?.pages?.[0]?.freeformElements || [];
    check(
      dupGet.data?.data?.editorMode === 'hybrid' &&
        dupGet.data?.data?.localComponents?.length === 1 &&
        dupFf.length === 2 &&
        dupFf[0].id !== 'ff-parent-1' &&
        dupFf[1].parentId === dupFf[0].id,
      'Duplicate preserves editorMode=hybrid, localComponents, and remapped independent parentId graph'
    );

    // Editor tries deleting duplicate to Trash -> blocked (403); Owner moves to Trash + restores
    const editorDelBlocked = await req(`/portfolios/${dupId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${editorToken}` },
    });
    check(editorDelBlocked.status === 403, 'Editor blocked from moving portfolio to Trash (403)');

    const ownerDel = await req(`/portfolios/${dupId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${proOwnerToken}` },
    });
    check(ownerDel.status === 200 && Boolean(ownerDel.data?.data?.trashedId), 'Owner moved duplicate to 7-day Trash');

    const trashList = await req('/trash', { headers: { Authorization: `Bearer ${proOwnerToken}` } });
    check(
      trashList.status === 200 && (trashList.data?.data || []).some((t) => t._id === ownerDel.data.data.trashedId),
      'Trashed portfolio visible in /trash endpoint'
    );

    // Editor blocked from restoring Trash (403)
    const editorRestoreBlocked = await req(`/trash/${ownerDel.data.data.trashedId}/restore`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${editorToken}` },
      body: JSON.stringify({}),
    });
    check(editorRestoreBlocked.status === 403, 'Editor blocked from restoring Trash item (403)');

    // Owner restores from Trash -> verifies hybrid mode, freeformElements & localComponents preserved!
    const ownerRestore = await req(`/trash/${ownerDel.data.data.trashedId}/restore`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${proOwnerToken}` },
      body: JSON.stringify({}),
    });
    check(ownerRestore.status === 200, 'Owner restored hybrid portfolio from Trash');

    const restoredDoc = await Portfolio.findById(dupId);
    check(
      restoredDoc?.editorMode === 'hybrid' &&
        (restoredDoc?.pages?.[0]?.freeformElements?.length || 0) === 2 &&
        (restoredDoc?.localComponents?.length || 0) === 1,
      'Restored Trash portfolio preserves editorMode=hybrid, freeformElements, and localComponents'
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await disconnectDatabase();
    await mongod.stop();
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  assert.equal(failed, 0, `${failed} final audit check(s) failed`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
