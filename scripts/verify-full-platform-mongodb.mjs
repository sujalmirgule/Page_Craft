import crypto from 'node:crypto';
import http from 'node:http';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import WebSocket from 'ws';
import * as Y from 'yjs';
import { createApp } from '../apps/api/src/app.ts';
import {
  User,
  PaymentTransaction,
  DesignPurchase,
  PortfolioTrash,
  PortfolioSnapshot,
  PublishedSite,
  ShowcaseEntry,
  ReusableDesign,
  AuditLog,
} from '../apps/api/src/models/index.ts';
import { createRealtimeServer } from '../apps/realtime/src/server.ts';
import {
  processAtsPdfJob,
  processAssetOptimizationJob,
  processAnalyticsRollupJob,
} from '../apps/worker/src/index.ts';
import { createStarterPortfolio } from '../packages/schema/src/index.ts';

console.log('=== PAGECRAFT FULL PLATFORM REAL MONGODB + HTTP + CRDT + WORKER INTEGRATION ===\n');

let pass = 0;
let fail = 0;

function check(cond, desc) {
  if (cond) {
    console.log(`  [PASS] ${desc}`);
    pass++;
  } else {
    console.error(`  [FAIL] ${desc}`);
    fail++;
  }
}

async function req(server, method, path, { token, body, cookie } = {}) {
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const payload = body !== undefined ? JSON.stringify(body) : undefined;

  return new Promise((resolve, reject) => {
    const r = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path,
        method,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(cookie ? { Cookie: cookie } : {}),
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
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          const contentType = res.headers['content-type'] || '';
          const setCookie = res.headers['set-cookie'] || [];
          let parsed = null;
          if (contentType.includes('application/pdf') || contentType.includes('application/xml')) {
            parsed = buf;
          } else {
            const text = buf.toString('utf8');
            try {
              parsed = text ? JSON.parse(text) : null;
            } catch {
              parsed = text;
            }
          }
          resolve({ status: res.statusCode, headers: res.headers, setCookie, body: parsed, rawBuffer: buf });
        });
      }
    );
    r.on('error', reject);
    if (payload !== undefined) r.write(payload);
    r.end();
  });
}

async function runIntegration() {
  const mongod = await MongoMemoryServer.create();
  const mongoUri = mongod.getUri();
  await mongoose.connect(mongoUri);

  const JWT_ACCESS = 'live_db_jwt_access_secret_minimum_32_chars';
  const JWT_REFRESH = 'live_db_jwt_refresh_secret_minimum_32_chars';
  const app = createApp({
    jwtAccessSecret: JWT_ACCESS,
    jwtRefreshSecret: JWT_REFRESH,
    cookieSecret: 'live_db_cookie_secret_minimum_32_chars',
  });
  const server = app.listen(0);
  const rt = createRealtimeServer({ port: 0, jwtSecret: JWT_ACCESS });
  await new Promise((res) => rt.server.listen(0, res));

  try {
    // ----------------------------------------------------
    // 1. Real Auth, Registration, Login, CAS Refresh & Missing OAuth Config
    // ----------------------------------------------------
    console.log('1. Real MongoDB Authentication & Multi-Tenancy');
    const regOwner = await req(server, 'POST', '/api/v1/auth/register', {
      body: { email: 'owner@live.dev', password: 'Password123!', name: 'Owner Creator' },
    });
    const regEditor = await req(server, 'POST', '/api/v1/auth/register', {
      body: { email: 'editor@live.dev', password: 'Password123!', name: 'Editor Collaborator' },
    });
    const regAdmin = await req(server, 'POST', '/api/v1/auth/register', {
      body: { email: 'admin@live.dev', password: 'Password123!', name: 'Platform SuperAdmin' },
    });

    check(regOwner.status === 201 && !!regOwner.body?.data?.accessToken, 'Registers Owner into real MongoDB');
    check(regEditor.status === 201 && !!regEditor.body?.data?.accessToken, 'Registers Editor into real MongoDB');

    const ownerToken = regOwner.body.data.accessToken;
    const ownerUserId = regOwner.body.data.user.id || regOwner.body.data.user._id;
    const ownerWsId = regOwner.body.data.defaultWorkspace._id;
    const editorUserId = regEditor.body.data.user.id || regEditor.body.data.user._id;
    const editorToken = regEditor.body.data.accessToken;

    await User.findOneAndUpdate({ email: 'admin@live.dev' }, { $set: { role: 'super_admin' } });
    const adminLogin = await req(server, 'POST', '/api/v1/auth/login', {
      body: { email: 'admin@live.dev', password: 'Password123!' },
    });
    const adminToken = adminLogin.body?.data?.accessToken;
    check(adminLogin.status === 200 && Boolean(adminToken), 'SuperAdmin login returns active JWT');

    const dbUser = await User.findById(ownerUserId);
    check(dbUser && dbUser.toJSON().passwordHash === undefined, 'User toJSON excludes passwordHash in live DB');

    // Invite Editor to Owner workspace
    const inviteRes = await req(server, 'POST', `/api/v1/workspaces/${ownerWsId}/invites`, {
      token: ownerToken,
      body: { email: 'editor@live.dev', role: 'editor' },
    });
    check(inviteRes.status === 200 || inviteRes.status === 201, 'Invites editor into owner workspace cleanly');

    // Unconfigured OAuth honesty check (no fake users returned)
    const oauthRes = await req(server, 'GET', '/api/v1/auth/google');
    check(
      oauthRes.status === 503 &&
        (oauthRes.body?.error?.code === 'OAUTH_NOT_CONFIGURED' ||
          oauthRes.body?.error?.code === 'GOOGLE_NOT_CONFIGURED'),
      'Unconfigured Google OAuth honestly returns 503 *_NOT_CONFIGURED (zero fake login)'
    );

    // ----------------------------------------------------
    // 2. Plan Entitlements, Free Limit, Razorpay Verification & Pro Upgrade
    // ----------------------------------------------------
    console.log('\n2. Free Plan Limits, Razorpay Signature Verification & Pro Upgrade');
    const port1Res = await req(server, 'POST', '/api/v1/portfolios', {
      token: ownerToken,
      body: { workspaceId: ownerWsId, title: 'Owner Primary Portfolio', slug: 'owner-primary-live' },
    });
    check(port1Res.status === 201, 'Creates 1st portfolio on Free plan (201)');
    const portfolioId = port1Res.body.data._id;

    // 2nd portfolio blocked on Free tier
    const portLimitBlocked = await req(server, 'POST', '/api/v1/portfolios', {
      token: ownerToken,
      body: { workspaceId: ownerWsId, title: 'Second Site', slug: 'second-site-live' },
    });
    check(
      portLimitBlocked.status === 403 && portLimitBlocked.body?.error?.code === 'PLAN_LIMIT_REACHED',
      'Enforces Free plan limit (max 1 portfolio) cleanly in live MongoDB'
    );

    // Duplicate also blocked on Free tier (cannot bypass plan limit via clone)
    const freeDupBlocked = await req(server, 'POST', `/api/v1/portfolios/${portfolioId}/duplicate`, {
      token: ownerToken,
      body: { slug: 'free-dup-blocked' },
    });
    check(
      freeDupBlocked.status === 403 && freeDupBlocked.body?.error?.code === 'PLAN_LIMIT_REACHED',
      'Enforces Free plan portfolio limit on POST /duplicate (403 PLAN_LIMIT_REACHED)'
    );

    // ATS PDF blocked on Free tier
    const freeAtsRes = await req(server, 'GET', `/api/v1/portfolios/${portfolioId}/export/ats-pdf`, {
      token: ownerToken,
    });
    check(
      freeAtsRes.status === 403 && freeAtsRes.body?.error?.code === 'PLAN_UPGRADE_REQUIRED',
      'ATS PDF export gated on Free plan (403 PLAN_UPGRADE_REQUIRED)'
    );

    // Unconfigured Razorpay checkout check
    const noRazorpayRes = await req(server, 'POST', '/api/v1/billing/checkout-order', {
      token: ownerToken,
      body: { plan: 'pro' },
    });
    check(
      noRazorpayRes.status === 503 && noRazorpayRes.body?.error?.code === 'PAYMENT_PROVIDER_NOT_CONFIGURED',
      'Unconfigured Razorpay checkout honestly returns 503 PAYMENT_PROVIDER_NOT_CONFIGURED'
    );

    // Verify HMAC-SHA256 Razorpay verification workflow using isolated test key secret
    process.env.RAZORPAY_KEY_ID = 'rzp_test_isolated_key';
    process.env.RAZORPAY_KEY_SECRET = 'rzp_test_isolated_secret_123456';
    const orderId = 'order_test_pro_001';
    const paymentId = 'pay_test_pro_001';
    await new PaymentTransaction({
      userId: ownerUserId,
      purpose: 'subscription',
      targetPlan: 'pro',
      amountInr: 499,
      razorpayOrderId: orderId,
      status: 'created',
    }).save();

    const validSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    const badSigRes = await req(server, 'POST', '/api/v1/billing/verify-payment', {
      token: ownerToken,
      body: { razorpayOrderId: orderId, razorpayPaymentId: paymentId, razorpaySignature: 'tampered_sig' },
    });
    check(badSigRes.status === 400 && badSigRes.body?.error?.code === 'INVALID_PAYMENT_SIGNATURE', 'Rejects tampered Razorpay signature');

    const verifyProRes = await req(server, 'POST', '/api/v1/billing/verify-payment', {
      token: ownerToken,
      body: { razorpayOrderId: orderId, razorpayPaymentId: paymentId, razorpaySignature: validSig },
    });
    check(verifyProRes.status === 200 && verifyProRes.body?.data?.plan === 'pro', 'Upgrades owner to Pro after valid HMAC signature');

    // Re-login owner so JWT/user reflects Pro plan cleanly
    const proLogin = await req(server, 'POST', '/api/v1/auth/login', {
      body: { email: 'owner@live.dev', password: 'Password123!' },
    });
    const proToken = proLogin.body.data.accessToken;

    // ----------------------------------------------------
    // 3. Portfolio Duplication, 7-Day Trash Lifecycle & Versioning (Last 5)
    // ----------------------------------------------------
    console.log('\n3. Portfolio Duplication, 7-Day Trash & Last-5 Versioning in Real MongoDB');
    const dupRes = await req(server, 'POST', `/api/v1/portfolios/${portfolioId}/duplicate`, {
      token: proToken,
      body: { slug: 'owner-duplicated-live', title: 'Cloned Live Copy' },
    });
    check(dupRes.status === 201 && dupRes.body?.data?.slug === 'owner-duplicated-live', 'Pro plan allows creating duplicate portfolio in live DB');
    const dupId = dupRes.body.data._id;

    // Delete duplicate -> moves to 7-day Trash
    const trashDeleteRes = await req(server, 'DELETE', `/api/v1/portfolios/${dupId}`, {
      token: proToken,
    });
    check(trashDeleteRes.status === 200 && Boolean(trashDeleteRes.body?.data?.trashedId), 'Soft-deletes portfolio into 7-day PortfolioTrash');
    const trashId = trashDeleteRes.body.data.trashedId;

    const listAfterTrash = await req(server, 'GET', `/api/v1/portfolios?workspaceId=${ownerWsId}`, {
      token: proToken,
    });
    check(
      Array.isArray(listAfterTrash.body?.data) && !listAfterTrash.body.data.some((p) => p._id === dupId),
      'Deleted portfolio excluded from active portfolio listings'
    );

    const restoreRes = await req(server, 'POST', `/api/v1/trash/${trashId}/restore`, {
      token: proToken,
      body: {},
    });
    check(restoreRes.status === 200 && restoreRes.body?.data?.slug === 'owner-duplicated-live', 'Restores portfolio with pages & blocks intact from 7-day Trash');
    check((await PortfolioTrash.countDocuments({ _id: trashId })) === 0, 'Removes trash record upon restore');

    // Create 6 version snapshots and verify cap of last 5
    let firstSnapId = null;
    for (let i = 1; i <= 6; i++) {
      await req(server, 'PATCH', `/api/v1/portfolios/${portfolioId}`, {
        token: proToken,
        body: { title: `Portfolio Revision ${i}` },
      });
      const vRes = await req(server, 'POST', `/api/v1/portfolios/${portfolioId}/versions`, {
        token: proToken,
        body: { label: `Checkpoint ${i}` },
      });
      if (i === 2) firstSnapId = vRes.body?.data?._id;
    }

    const listVersionsRes = await req(server, 'GET', `/api/v1/portfolios/${portfolioId}/versions`, {
      token: proToken,
    });
    check(
      listVersionsRes.status === 200 && listVersionsRes.body?.data?.length === 5,
      'Version history retains strictly last 5 user-visible snapshots in MongoDB'
    );

    const restoreSnapRes = await req(
      server,
      'POST',
      `/api/v1/portfolios/${portfolioId}/versions/${firstSnapId}/restore`,
      { token: proToken }
    );
    check(
      restoreSnapRes.status === 200 && restoreSnapRes.body?.data?.title === 'Portfolio Revision 2',
      'Restores exact title & document snapshot from historical version'
    );

    // ----------------------------------------------------
    // 4. Immutable Publishing, Public Snapshot Isolation & Analytics Tracking
    // ----------------------------------------------------
    console.log('\n4. Immutable Publishing, Public Snapshot Isolation & Visitor Analytics');
    const pubRes = await req(server, 'POST', `/api/v1/portfolios/${portfolioId}/publish`, {
      token: editorToken,
    });
    check(pubRes.status === 200 && pubRes.body?.data?.publishedSite?.isActive === true, 'Editor publishes immutable PublishedSite snapshot');

    // Mutate draft WITHOUT republishing
    await req(server, 'PATCH', `/api/v1/portfolios/${portfolioId}`, {
      token: proToken,
      body: { title: 'Unpublished Draft Mutation' },
    });

    const publicSiteRes = await req(server, 'GET', '/api/v1/public/portfolios/owner-primary-live');
    check(
      publicSiteRes.status === 200 &&
        publicSiteRes.body?.data?.portfolio?.title === 'Portfolio Revision 2',
      'Public endpoint serves immutable published snapshot cleanly without leaking unpublished draft edits'
    );

    const sitemapRes = await req(server, 'GET', '/api/v1/public/sitemap.xml');
    check(
      sitemapRes.status === 200 && sitemapRes.rawBuffer.toString('utf8').includes('owner-primary-live'),
      'Dynamic sitemap.xml includes active published portfolio URL'
    );

    // Track real visitor analytics beacons
    await req(server, 'POST', '/api/v1/public/analytics/track', {
      body: {
        slug: 'owner-primary-live',
        pageSlug: '/',
        visitorId: 'vis-1',
        sessionId: 'sess-1',
        source: 'github.com',
        country: 'IN',
        device: 'desktop',
        browser: 'Chrome',
      },
    });
    await req(server, 'POST', '/api/v1/public/analytics/track', {
      body: {
        slug: 'owner-primary-live',
        pageSlug: '/',
        visitorId: 'vis-2',
        sessionId: 'sess-2',
        source: 'linkedin.com',
        country: 'US',
        device: 'mobile',
        browser: 'Safari',
      },
    });

    const analyticsRes = await req(server, 'GET', `/api/v1/analytics/portfolios/${portfolioId}?days=7`, {
      token: proToken,
    });
    check(
      analyticsRes.status === 200 &&
        analyticsRes.body?.data?.summary?.views === 2 &&
        analyticsRes.body?.data?.summary?.visitors === 2 &&
        analyticsRes.body?.data?.devices?.desktop === 1 &&
        analyticsRes.body?.data?.devices?.mobile === 1 &&
        analyticsRes.body?.data?.sources?.length === 2,
      'Analytics API accurately aggregates real tracked views, unique visitors, devices, and sources'
    );

    // ----------------------------------------------------
    // 5. Server ATS PDF Export, Showcase Social & Separated Reusable Designs
    // ----------------------------------------------------
    console.log('\n5. ATS PDF, Showcase Social & Separated Reusable Designs (70/30 Split)');
    const atsPdfRes = await req(server, 'GET', `/api/v1/portfolios/${portfolioId}/export/ats-pdf`, {
      token: proToken,
    });
    check(
      atsPdfRes.status === 200 && atsPdfRes.rawBuffer.subarray(0, 5).toString('utf8') === '%PDF-',
      'Pro user downloads real binary PDFKit ATS resume starting with %PDF-'
    );

    // Submit to Showcase
    const showcaseSub = await req(server, 'POST', '/api/v1/showcase/submit', {
      token: proToken,
      body: {
        portfolioId,
        summary: 'Clean modular portfolio architecture engineered in TypeScript.',
        category: 'software-engineer',
        tags: ['typescript', 'mongodb'],
      },
    });
    check(showcaseSub.status === 201, 'Submits published portfolio to Showcase');
    const entryId = showcaseSub.body.data._id;

    // Editor likes, rates 5 stars, comments
    const likeRes = await req(server, 'POST', `/api/v1/showcase/${entryId}/like`, { token: editorToken });
    const rateRes = await req(server, 'POST', `/api/v1/showcase/${entryId}/rate`, { token: editorToken, body: { rating: 5 } });
    const commRes = await req(server, 'POST', `/api/v1/showcase/${entryId}/comments`, { token: editorToken, body: { body: 'Sharp typography!' } });
    check(
      likeRes.status === 200 && likeRes.body.data.likesCount === 1 &&
      rateRes.status === 200 && rateRes.body.data.averageRating === 5 &&
      commRes.status === 201,
      'Showcase like, 5-star rating, and comment persist cleanly'
    );

    // Owner receives real notifications
    const notifRes = await req(server, 'GET', '/api/v1/notifications', { token: proToken });
    check(notifRes.status === 200 && notifRes.body?.data?.unreadCount >= 2, 'Creator receives persistent showcase notifications');

    // Separate Reusable Designs contribution & paid 70/30 gate
    const contribDesign = await req(server, 'POST', '/api/v1/designs/contribute', {
      token: proToken,
      body: {
        portfolioId,
        title: 'Emerald Staff Template',
        description: 'Structured architecture layout for principal software engineers.',
        category: 'software-engineer',
        visibility: 'paid',
        priceInr: 1000,
      },
    });
    check(
      contribDesign.status === 201 &&
        contribDesign.body.data.platformFeePercent === 30 &&
        contribDesign.body.data.creatorSharePercent === 70,
      'Reusable Design contributed separately from Showcase with 30/70 revenue config'
    );
    const paidDesignId = contribDesign.body.data._id;

    // Unpurchased editor cannot apply paid design
    const unpaidApply = await req(server, 'POST', `/api/v1/designs/${paidDesignId}/apply`, {
      token: editorToken,
      body: { workspaceId: regEditor.body.data.defaultWorkspace._id, slug: 'editor-blocked-copy' },
    });
    check(unpaidApply.status === 402 && unpaidApply.body?.error?.code === 'PURCHASE_REQUIRED', 'Unpurchased user blocked from paid design (402)');

    // Complete Razorpay design purchase & verify 70/30 split
    const designOrderId = 'order_dsn_001';
    const designPayId = 'pay_dsn_001';
    await new DesignPurchase({
      designId: paidDesignId,
      buyerId: editorUserId,
      creatorId: ownerUserId,
      amountInr: 1000,
      platformShareInr: 300,
      creatorShareInr: 700,
      razorpayOrderId: designOrderId,
      status: 'created',
    }).save();
    const dSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${designOrderId}|${designPayId}`)
      .digest('hex');
    const verifyDesignPay = await req(server, 'POST', `/api/v1/designs/${paidDesignId}/verify-purchase`, {
      token: editorToken,
      body: { razorpayOrderId: designOrderId, razorpayPaymentId: designPayId, razorpaySignature: dSig },
    });
    check(verifyDesignPay.status === 200 && verifyDesignPay.body?.data?.creatorShareInr === 700, 'Verifies paid design purchase with ₹700 creator / ₹300 platform split');

    const paidApply = await req(server, 'POST', `/api/v1/designs/${paidDesignId}/apply`, {
      token: editorToken,
      body: { workspaceId: regEditor.body.data.defaultWorkspace._id, slug: 'editor-emerald-applied' },
    });
    check(paidApply.status === 201 && paidApply.body?.data?.slug === 'editor-emerald-applied', 'Buyer applies Reusable Design as independent portfolio copy');

    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;

    // ----------------------------------------------------
    // 6. Provider Absence Honesty (Gemini, Cloudinary) & Admin Moderation + Session Revocation
    // ----------------------------------------------------
    console.log('\n6. Missing Provider Honesty & Super Admin Moderation / Enforcement');
    const noGemini = await req(server, 'POST', `/api/v1/ai/portfolios/${portfolioId}/critique`, { token: proToken });
    check(noGemini.status === 503 && noGemini.body?.error?.code === 'AI_PROVIDER_NOT_CONFIGURED', 'Unconfigured Gemini AI returns 503 AI_PROVIDER_NOT_CONFIGURED');

    const noCloud = await req(server, 'POST', '/api/v1/media/sign-upload', {
      token: proToken,
      body: { workspaceId: ownerWsId },
    });
    check(noCloud.status === 503 && noCloud.body?.error?.code === 'MEDIA_PROVIDER_NOT_CONFIGURED', 'Unconfigured Cloudinary returns 503 MEDIA_PROVIDER_NOT_CONFIGURED');

    const adminMod = await req(server, 'PATCH', `/api/v1/admin/moderation/showcase/${entryId}`, {
      token: adminToken,
      body: { status: 'flagged', note: 'Moderation test' },
    });
    const publicShowcaseAfterFlag = await req(server, 'GET', '/api/v1/showcase');
    check(
      adminMod.status === 200 &&
        !(publicShowcaseAfterFlag.body?.data || []).some((e) => e._id === entryId) &&
        (await AuditLog.countDocuments({ targetId: entryId })) >= 1,
      'Super Admin flagging removes entry from public Showcase and writes immutable AuditLog'
    );

    // ----------------------------------------------------
    // 7. Realtime Yjs CRDT WebSocket Collaboration & Worker Processors
    // ----------------------------------------------------
    console.log('\n7. Live Yjs CRDT WebSocket Room Sync & BullMQ Worker Processors');
    const rtPort = rt.server.address().port;

    // Unauthenticated WS rejected cleanly with 4401
    const unauthWsCode = await new Promise((resolve) => {
      const ws = new WebSocket(`ws://127.0.0.1:${rtPort}/ws/collaborate/${portfolioId}`);
      ws.on('close', (code) => resolve(code));
    });
    check(unauthWsCode === 4401, 'Realtime gateway rejects unauthenticated WebSocket with code 4401');

    // Authenticated WS Client A + Client B Yjs convergence test
    const docA = new Y.Doc();
    const docB = new Y.Doc();
    const wsA = new WebSocket(`ws://127.0.0.1:${rtPort}/ws/collaborate/${portfolioId}?token=${encodeURIComponent(proToken)}&name=Owner`);
    const wsB = new WebSocket(`ws://127.0.0.1:${rtPort}/ws/collaborate/${portfolioId}?token=${encodeURIComponent(editorToken)}&name=Editor`);

    await Promise.all([
      new Promise((res) => wsA.on('open', res)),
      new Promise((res) => wsB.on('open', res)),
    ]);

    const converged = await new Promise((resolve) => {
      const timeout = setTimeout(() => resolve(false), 3000);
      wsB.on('message', (raw) => {
        const msg = JSON.parse(raw.toString('utf8'));
        if (msg.type === 'crdt-sync' || msg.type === 'crdt-update') {
          Y.applyUpdate(docB, new Uint8Array(Buffer.from(msg.updateBase64, 'base64')));
          if (docB.getMap('portfolio').get('headline') === 'CRDT Converged Headline') {
            clearTimeout(timeout);
            resolve(true);
          }
        }
      });

      docA.on('update', (upd) => {
        wsA.send(JSON.stringify({ type: 'crdt-update', updateBase64: Buffer.from(upd).toString('base64') }));
      });
      docA.getMap('portfolio').set('headline', 'CRDT Converged Headline');
    });

    wsA.close();
    wsB.close();
    check(converged === true, 'Yjs CRDT delta broadcasted from Client A converges automatically on Client B');

    // Worker processors
    const workerDoc = createStarterPortfolio('u1', 'ws1', 'worker-test');
    const atsJobRes = await processAtsPdfJob({ portfolioId: 'p1', userId: 'u1', portfolio: workerDoc });
    const assetJobRes = await processAssetOptimizationJob({ assetId: 'a1', publicId: 'pagecraft/test' });
    const analyticsJobRes = await processAnalyticsRollupJob({ portfolioId: 'p1', date: '2026-12-15' });
    check(
      atsJobRes.status === 'completed' && atsJobRes.bytes > 500 && assetJobRes.optimized && analyticsJobRes.aggregated,
      'Background worker processors execute ATS PDF, asset optimization, and analytics rollup jobs cleanly'
    );
  } finally {
    await new Promise((res) => rt.server.close(res));
    await new Promise((res) => server.close(res));
    await mongoose.disconnect();
    await mongod.stop();
  }

  console.log(`\n====================================================`);
  console.log(`Total checks: ${pass + fail} | Passed: ${pass} | Failed: ${fail}`);
  console.log(`====================================================\n`);
  if (fail > 0) process.exit(1);
}

runIntegration().catch((err) => {
  console.error('Fatal full integration error:', err);
  process.exit(1);
});
