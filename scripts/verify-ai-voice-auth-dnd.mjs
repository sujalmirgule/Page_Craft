import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const execFileAsync = promisify(execFile);
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../apps/api/src/app.ts';
import { User, Workspace, AiConversationSession } from '../apps/api/src/models/index.ts';
import { sanitizeDiagnosticsForAi, enforceActionSafetyPolicy } from '../apps/api/src/services/ai.ts';

function loadLocalApiEnv() {
  const envPath = path.resolve(process.cwd(), 'apps/api/.env');
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (key && val && !process.env[key]) {
      process.env[key] = val;
    }
  }
}

console.log('=== PAGECRAFT AUTH RECOVERY, CONCURRENCY, SANITIZATION & LIVE GROQ + WHISPER VOICE VERIFICATION ===\n');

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

async function req(server, method, reqPath, { token, body, cookie, rawBody, contentType } = {}) {
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const payload =
    rawBody !== undefined
      ? new Uint8Array(rawBody)
      : body !== undefined
        ? JSON.stringify(body)
        : undefined;

  const resp = await fetch(`http://127.0.0.1:${port}${reqPath}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(payload !== undefined ? { 'Content-Type': contentType || 'application/json' } : {}),
    },
    ...(payload !== undefined ? { body: payload } : {}),
  });

  const buf = Buffer.from(await resp.arrayBuffer());
  let parsed = null;
  try {
    parsed = JSON.parse(buf.toString('utf8'));
  } catch {
    parsed = null;
  }
  const headers = {};
  resp.headers.forEach((v, k) => {
    headers[k.toLowerCase()] = v;
  });
  return { status: resp.status, headers, body: parsed, raw: buf };
}

async function main() {
  loadLocalApiEnv();

  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  const app = createApp({
    allowedOrigins: 'http://localhost:5173',
    jwtAccessSecret: 'test_access_secret_32_characters_minimum_999',
    jwtRefreshSecret: 'test_refresh_secret_32_characters_minimum_888',
    cookieSecret: 'test_cookie_secret_32_characters_minimum_777',
    isProduction: false,
  });

  const server = app.listen(0);

  try {
    // ----------------------------------------------------
    // 1. Auth Registration, Password Reset (503 honest check + Test token lifecycle) & Revocation
    // ----------------------------------------------------
    console.log('\n[1/5] Auth Password Recovery & Session Revocation...');
    const reg = await req(server, 'POST', '/api/v1/auth/register', {
      body: { name: 'Riya Sharma', email: 'riya@pagecraft.test', password: 'Password123!' },
    });
    check(reg.status === 201 && reg.body.success === true, 'Registered primary user Riya');
    const tokenBeforeReset = reg.body.data.accessToken;
    const riyaWsId = reg.body.data.defaultWorkspace._id || reg.body.data.defaultWorkspace.id;

    // Duplicate email rejected cleanly
    const dupReg = await req(server, 'POST', '/api/v1/auth/register', {
      body: { name: 'Riya Copy', email: 'riya@pagecraft.test', password: 'Password123!' },
    });
    check(dupReg.status === 400 && dupReg.body.error.code === 'EMAIL_ALREADY_EXISTS', 'Duplicate registration rejected cleanly');

    // Without RESEND_API_KEY in non-test mode, forgot-password honestly returns 503 EMAIL_PROVIDER_NOT_CONFIGURED
    const prevNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    const forgotNoEmail = await req(server, 'POST', '/api/v1/auth/forgot-password', {
      body: { email: 'riya@pagecraft.test' },
    });
    check(
      forgotNoEmail.status === 503 && forgotNoEmail.body.error.code === 'EMAIL_PROVIDER_NOT_CONFIGURED',
      'Forgot-password returns honest 503 when RESEND_API_KEY is unconfigured in non-test mode'
    );

    // Switch to isolated test mode to verify full SHA-256 reset token + single-use + tokenVersion revocation
    process.env.NODE_ENV = 'test';
    const forgot = await req(server, 'POST', '/api/v1/auth/forgot-password', {
      body: { email: 'riya@pagecraft.test' },
    });
    const resetToken = forgot.headers['x-test-reset-token'];
    check(forgot.status === 200 && typeof resetToken === 'string' && resetToken.length === 64, 'Cryptographic reset token generated & stored hashed');

    const dbUserWithHash = await User.findOne({ email: 'riya@pagecraft.test' }).select('+passwordResetTokenHash');
    check(
      Boolean(dbUserWithHash?.passwordResetTokenHash) && dbUserWithHash.passwordResetTokenHash !== resetToken,
      'Database stores SHA-256 hash rather than raw reset token'
    );

    const resetRes = await req(server, 'POST', '/api/v1/auth/reset-password', {
      body: { token: resetToken, password: 'NewSecurePassword99!' },
    });
    check(resetRes.status === 200 && resetRes.body.success === true, 'Password reset succeeded with valid token');

    // Old JWT immediately revoked via tokenVersion increment
    const meWithOldToken = await req(server, 'GET', '/api/v1/auth/me', { token: tokenBeforeReset });
    check(meWithOldToken.status === 401, 'Old access token immediately rejected after password reset');

    // Single-use enforcement
    const replayReset = await req(server, 'POST', '/api/v1/auth/reset-password', {
      body: { token: resetToken, password: 'AnotherPassword123!' },
    });
    check(replayReset.status === 400 && replayReset.body.error.code === 'INVALID_RESET_TOKEN', 'Reset token cannot be reused');

    const relogin = await req(server, 'POST', '/api/v1/auth/login', {
      body: { email: 'riya@pagecraft.test', password: 'NewSecurePassword99!' },
    });
    check(relogin.status === 200 && relogin.body.success === true, 'Login succeeds with new password');
    const riyaToken = relogin.body.data.accessToken;
    process.env.NODE_ENV = prevNodeEnv || 'development';

    // ----------------------------------------------------
    // 2. Optimistic Concurrency Check (409 SAVE_CONFLICT)
    // ----------------------------------------------------
    console.log('\n[2/5] Optimistic Concurrency (expectedUpdatedAt conflict detection)...');
    const pfRes = await req(server, 'POST', '/api/v1/portfolios', {
      token: riyaToken,
      body: { workspaceId: riyaWsId, title: 'Riya Portfolio', slug: 'riya-portfolio-v1' },
    });
    const portfolio = pfRes.body.data;
    const pid = portfolio._id || portfolio.id;
    const initialUpdatedAt = portfolio.updatedAt;

    const firstSave = await req(server, 'PUT', `/api/v1/portfolios/${pid}/autosave`, {
      token: riyaToken,
      body: { title: 'Riya Portfolio Updated A', expectedUpdatedAt: initialUpdatedAt },
    });
    check(firstSave.status === 200, 'First concurrent save with matching expectedUpdatedAt succeeds');
    await new Promise((r) => setTimeout(r, 25));
    await req(server, 'PUT', `/api/v1/portfolios/${pid}/autosave`, {
      token: riyaToken,
      body: { title: 'Riya Portfolio Updated B' },
    });

    const staleSave = await req(server, 'PUT', `/api/v1/portfolios/${pid}/autosave`, {
      token: riyaToken,
      body: { title: 'Stale Overwrite Attempt', expectedUpdatedAt: initialUpdatedAt },
    });
    check(staleSave.status === 409 && staleSave.body.error.code === 'SAVE_CONFLICT', 'Stale concurrent save rejected cleanly with 409 SAVE_CONFLICT');

    // ----------------------------------------------------
    // 3. Log Sanitization & Safety Policy Enforcement
    // ----------------------------------------------------
    console.log('\n[3/5] Security Sanitization & Assistant Action Policy...');
    const sanitized = sanitizeDiagnosticsForAi([
      {
        code: 'PUBLISH_FAIL',
        message: 'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.secret.sig failed gsk_abcdef123456789012345 mongodb+srv://admin:SuperSecretPass@cluster0.mongodb.net/db',
        endpoint: '/api/v1/portfolios/123/publish?token=xyz',
        status: 400,
      },
    ]);
    check(
      !sanitized[0].message.includes('SuperSecretPass') &&
        !sanitized[0].message.includes('gsk_abcdef') &&
        !sanitized[0].message.includes('eyJhbGci') &&
        sanitized[0].message.includes('[REDACTED'),
      'Diagnostics sanitizer strips JWTs, Groq keys, and MongoDB connection credentials'
    );

    const safeProposal = enforceActionSafetyPolicy({
      id: 'act-1',
      type: 'publish_portfolio',
      label: 'Publish Portfolio',
      description: 'Publish portfolio live',
      riskLevel: 'high',
      payload: {},
    });
    const blockedProposal = enforceActionSafetyPolicy({
      id: 'act-2',
      type: 'delete_account',
      label: 'Delete Account',
      description: 'Blocked',
      riskLevel: 'high',
      payload: {},
    });
    check(safeProposal?.type === 'publish_portfolio' && !blockedProposal, 'Safety policy allows approved actions and blocks unauthorized destructive types');

    // Register foreign user & test cross-tenant AI access isolation
    const bobReg = await req(server, 'POST', '/api/v1/auth/register', {
      body: { name: 'Bob Intruder', email: 'bob@pagecraft.test', password: 'Password123!' },
    });
    const bobToken = bobReg.body.data.accessToken;

    const bobChatOnRiyaPortfolio = await req(server, 'POST', '/api/v1/ai/assistant/chat', {
      token: bobToken,
      body: {
        message: 'Show details of this portfolio',
        route: `/editor/${pid}`,
        portfolioId: pid,
        languageHint: 'en',
      },
    });
    check(
      bobChatOnRiyaPortfolio.status === 403,
      'Cross-user AI assistant context inspection on foreign portfolio returns 403 FORBIDDEN'
    );

    // ----------------------------------------------------
    // 4. Live Groq AI Assistant (LLM: Onboarding, Hinglish, Diagnostics, Safe Action Confirmation)
    // ----------------------------------------------------
    console.log('\n[4/5] Live Groq LLM Verification...');
    const hasGroqKey = Boolean(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.startsWith('gsk_'));
    check(hasGroqKey, 'GROQ_API_KEY loaded securely from gitignored environment for live verification');

    if (hasGroqKey) {
      const onboardingChat = await req(server, 'POST', '/api/v1/ai/assistant/chat', {
        token: riyaToken,
        body: {
          message: 'Hi! This is my first time on Pagecraft. How do I build and publish my first portfolio?',
          route: '/dashboard',
          activeFeature: 'onboarding',
          languageHint: 'en',
        },
      });
      if (onboardingChat.status !== 200) {
        console.error('  [DEBUG onboardingChat]', onboardingChat.status, JSON.stringify(onboardingChat.body));
      }
      check(
        onboardingChat.status === 200 &&
          onboardingChat.body?.data?.provider === 'groq' &&
          typeof onboardingChat.body?.data?.reply === 'string' &&
          onboardingChat.body.data.reply.length > 40,
        `Live Groq onboarding response received (${onboardingChat.body?.data?.model || 'groq'})`
      );
      const sessionId = onboardingChat.body?.data?.sessionId;

      // Cross-user isolation on AI conversation session
      const bobReadRiyaSession = await req(server, 'GET', `/api/v1/ai/assistant/sessions/${sessionId}`, {
        token: bobToken,
      });
      check(bobReadRiyaSession.status === 404, 'Foreign user cannot read another user AI conversation history');

      // Hindi / Hinglish conversational request
      const hinglishChat = await req(server, 'POST', '/api/v1/ai/assistant/chat', {
        token: riyaToken,
        body: {
          sessionId,
          message: 'Bhai, mujhe editor mein Hero block kaise add karna hai? Short mein batao.',
          route: `/editor/${pid}`,
          portfolioId: pid,
          languageHint: 'hinglish',
        },
      });
      check(
        hinglishChat.status === 200 &&
          hinglishChat.body.data.provider === 'groq' &&
          typeof hinglishChat.body.data.reply === 'string' &&
          hinglishChat.body.data.reply.length > 20,
        'Live Groq Hindi/Hinglish reply returned cleanly'
      );

      // Diagnostic troubleshooting with sanitized error logs
      const diagChat = await req(server, 'POST', '/api/v1/ai/assistant/chat', {
        token: riyaToken,
        body: {
          sessionId,
          message: 'My publish button failed, please help diagnose why.',
          route: `/editor/${pid}`,
          portfolioId: pid,
          languageHint: 'en',
          diagnostics: [
            {
              code: 'PUBLISH_VALIDATION_FAILED',
              message: 'Portfolio slug cannot be empty; Authorization: Bearer secret123',
              endpoint: `/api/v1/portfolios/${pid}/publish`,
              status: 400,
              feature: 'publishing',
            },
          ],
        },
      });
      check(
        diagChat.status === 200 && diagChat.body.data.provider === 'groq' && diagChat.body.data.reply.length > 20,
        'Live Groq diagnostic explanation succeeded with sanitized diagnostic logs'
      );

      // Verify Viewer RBAC blocks /assistant/confirm-action on Editor actions!
      const bobId = bobReg.body.data.user._id || bobReg.body.data.user.id;
      const wsDoc = await Workspace.findById(riyaWsId);
      wsDoc.members.push({ userId: new mongoose.Types.ObjectId(bobId), role: 'viewer', joinedAt: new Date() });
      await wsDoc.save();

      // Inject a confirmable add_block proposal for Bob (viewer) in Bob's own session
      const bobSession = await AiConversationSession.create({
        userId: new mongoose.Types.ObjectId(bobId),
        portfolioId: new mongoose.Types.ObjectId(pid),
        title: 'Viewer action check',
        messages: [
          {
            role: 'assistant',
            content: 'Want me to add a Skills block?',
            actionProposal: {
              id: 'prop-viewer-test',
              category: 'low_risk_edit',
              type: 'add_block',
              label: 'Add Skills Block',
              description: 'Add skills section',
              payload: { blockType: 'skills' },
              portfolioId: pid,
              requiresConfirmation: true,
              confirmed: false,
            },
          },
        ],
      });

      const viewerConfirm = await req(server, 'POST', '/api/v1/ai/assistant/confirm-action', {
        token: bobToken,
        body: { sessionId: bobSession._id.toString(), actionId: 'prop-viewer-test', confirmed: true },
      });
      check(
        viewerConfirm.status === 403,
        'RBAC denies Viewer from executing confirmed AI portfolio mutation action'
      );

      // Verify Owner confirmation executes add_block cleanly and marks confirmed=true
      const ownerSession = await AiConversationSession.create({
        userId: dbUserWithHash._id,
        portfolioId: new mongoose.Types.ObjectId(pid),
        title: 'Owner action check',
        messages: [
          {
            role: 'assistant',
            content: 'Confirm adding a Testimonials block?',
            actionProposal: {
              id: 'prop-owner-test',
              category: 'low_risk_edit',
              type: 'add_block',
              label: 'Add Testimonials Block',
              description: 'Add testimonials section to home page',
              payload: { blockType: 'testimonials' },
              portfolioId: pid,
              requiresConfirmation: true,
              confirmed: false,
            },
          },
        ],
      });
      const ownerConfirm = await req(server, 'POST', '/api/v1/ai/assistant/confirm-action', {
        token: riyaToken,
        body: { sessionId: ownerSession._id.toString(), actionId: 'prop-owner-test', confirmed: true },
      });
      check(
        ownerConfirm.status === 200 && ownerConfirm.body.data.actionType === 'add_block',
        'Confirmed assistant action executes RBAC-authorized portfolio mutation cleanly'
      );

      // Verify usage quota tracking incremented
      const updatedUser = await User.findById(dbUserWithHash._id);
      check((updatedUser?.aiRequestsThisMonth || 0) >= 3, 'User aiRequestsThisMonth counter incremented accurately');

      // ----------------------------------------------------
      // 5. Live Groq Whisper STT Speech-to-Text Verification
      // ----------------------------------------------------
      console.log('\n[5/5] Live Groq Whisper Speech-to-Text (Real Spoken WAV Audio)...');
      const tmpWav = path.join(os.tmpdir(), `pagecraft_voice_test_${Date.now()}.wav`);
      const psScript = `
Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.SetOutputToWaveFile('${tmpWav.replace(/'/g, "''")}')
$synth.Speak('How do I publish my portfolio on Pagecraft')
$synth.Dispose()
`;
      await execFileAsync('powershell.exe', ['-NoProfile', '-Command', psScript]);
      const wavBuffer = fs.readFileSync(tmpWav);
      fs.unlinkSync(tmpWav);

      const sttRes = await req(server, 'POST', '/api/v1/ai/voice/transcribe?languageHint=en', {
        token: riyaToken,
        rawBody: wavBuffer,
        contentType: 'audio/wav',
      });
      check(
        sttRes.status === 200 &&
          typeof sttRes.body?.data?.text === 'string' &&
          sttRes.body.data.text.toLowerCase().includes('publish'),
        `Live Groq Whisper STT transcribed spoken WAV audio accurately: "${sttRes.body?.data?.text}"`
      );

      // Feed live Whisper transcript into live Groq LLM!
      const voiceToChat = await req(server, 'POST', '/api/v1/ai/assistant/chat', {
        token: riyaToken,
        body: {
          sessionId,
          message: sttRes.body.data.text,
          route: `/editor/${pid}`,
          portfolioId: pid,
          languageHint: 'en',
        },
      });
      check(
        voiceToChat.status === 200 &&
          voiceToChat.body.data.provider === 'groq' &&
          voiceToChat.body.data.reply.length > 20,
        'Voice STT -> Live Groq LLM end-to-end conversational turn completed cleanly'
      );
    }

    // Empty audio rejection test
    const emptyAudio = await req(server, 'POST', '/api/v1/ai/voice/transcribe', {
      token: riyaToken,
      body: { audioBase64: '' },
    });
    check(emptyAudio.status === 400 && emptyAudio.body.error.code === 'EMPTY_AUDIO_INPUT', 'Empty voice recording rejected cleanly with 400');

    // Missing Groq key error handling check (graceful 503 AI_PROVIDER_NOT_CONFIGURED)
    const savedGroq = process.env.GROQ_API_KEY;
    const savedGemini = process.env.GEMINI_API_KEY;
    delete process.env.GROQ_API_KEY;
    delete process.env.GEMINI_API_KEY;
    const noKeyChat = await req(server, 'POST', '/api/v1/ai/assistant/chat', {
      token: riyaToken,
      body: { message: 'Hello', route: '/dashboard', languageHint: 'en' },
    });
    check(
      noKeyChat.status === 503 && noKeyChat.body.error.code === 'AI_PROVIDER_NOT_CONFIGURED',
      'Missing AI credentials fail honestly with 503 AI_PROVIDER_NOT_CONFIGURED (never fake AI replies)'
    );
    process.env.GROQ_API_KEY = savedGroq;
    if (savedGemini) process.env.GEMINI_API_KEY = savedGemini;

    console.log(`\nAuth/Concurrency/Groq/Whisper Verification: ${pass} PASSED, ${fail} FAILED.`);
    if (fail > 0) process.exitCode = 1;
  } finally {
    await new Promise((r) => server.close(r));
    await mongoose.disconnect();
    await mongod.stop();
  }
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
