import http from 'node:http';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../apps/api/src/app.js';
import {
  isConfiguredOAuthCredential,
  generatePkcePair,
  generateOAuthState,
  registerOAuthPendingState,
  consumeOAuthPendingState,
} from '../apps/api/src/auth/oauth.js';

console.log('=== PAGECRAFT OAUTH PKCE, PLACEHOLDER GUARD & HTTPONLY HANDOFF VERIFICATION ===\n');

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

async function run() {
  process.env.NODE_ENV = 'test';
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  try {
    // 1. Credential & PKCE & Single-use state unit assertions
    check(!isConfiguredOAuthCredential(undefined), 'Undefined credential rejected');
    check(!isConfiguredOAuthCredential('your_github_client_id_here'), 'Placeholder your_*_here rejected');
    check(isConfiguredOAuthCredential('123456-real-client-id.apps.googleusercontent.com'), 'Real client ID accepted');

    const { codeVerifier, codeChallenge } = generatePkcePair();
    const expectedChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
    check(codeChallenge === expectedChallenge, 'PKCE S256 challenge matches RFC 7636 verifier');

    const st = generateOAuthState();
    registerOAuthPendingState(st, 60_000);
    check(consumeOAuthPendingState(st) === true, 'First consumption of registered OAuth state succeeds');
    check(consumeOAuthPendingState(st) === false, 'Replay consumption of same OAuth state rejected cleanly');

    // 2. HTTP integration tests against Express app
    const app = createApp({
      allowedOrigins: 'http://localhost:3000',
      frontendUrl: 'http://localhost:3000',
      jwtAccessSecret: 'test_access_secret_32_characters_min',
      jwtRefreshSecret: 'test_refresh_secret_32_characters_min',
      cookieSecret: 'test_cookie_secret_32_characters_min',
      isProduction: false,
      googleClientId: 'real-test-google-client.apps.googleusercontent.com',
      googleClientSecret: 'real-test-google-secret-value',
      googleCallbackUrl: 'http://localhost:4000/api/v1/auth/google/callback',
      githubClientId: 'your_github_client_id_here',
      githubClientSecret: 'your_github_client_secret_here',
    });

    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    const base = `http://127.0.0.1:${port}/api/v1`;

    try {
      // Test placeholder GitHub browser redirect -> /login?oauthError=GITHUB_NOT_CONFIGURED
      const ghInit = await fetch(`${base}/auth/github`, {
        redirect: 'manual',
        headers: { Accept: 'text/html' },
      });
      const ghLoc = ghInit.headers.get('location') || '';
      check(
        ghInit.status === 302 && ghLoc === 'http://localhost:3000/login?oauthError=GITHUB_NOT_CONFIGURED',
        `Placeholder GitHub credentials redirect cleanly (${ghLoc})`
      );

      // Test Google initiation sets state + pkce HttpOnly cookies and PKCE code_challenge
      const gInit = await fetch(`${base}/auth/google`, {
        redirect: 'manual',
        headers: { Accept: 'text/html' },
      });
      const gLoc = gInit.headers.get('location') || '';
      const rawCookies = gInit.headers.getSetCookie();
      const stateCookie = rawCookies.find((c) => c.startsWith('oauth_state_google='));
      const pkceCookie = rawCookies.find((c) => c.startsWith('oauth_pkce_google='));
      check(gInit.status === 302 && gLoc.startsWith('https://accounts.google.com/o/oauth2/v2/auth'), 'Google OAuth initiates 302 to accounts.google.com');
      check(gLoc.includes('code_challenge_method=S256') && gLoc.includes('code_challenge='), 'Google OAuth request attaches PKCE S256 challenge');
      check(gLoc.includes('redirect_uri=http%3A%2F%2Flocalhost%3A4000%2Fapi%2Fv1%2Fauth%2Fgoogle%2Fcallback'), 'Google OAuth passes exact backend callback URL');
      check(Boolean(stateCookie) && stateCookie.includes('HttpOnly'), 'Sets HttpOnly oauth_state_google cookie');
      check(Boolean(pkceCookie) && pkceCookie.includes('HttpOnly'), 'Sets HttpOnly oauth_pkce_google cookie');

      const stateVal = stateCookie.split(';')[0].split('=')[1];
      const pkceVal = pkceCookie.split(';')[0].split('=')[1];
      const cookieHeader = `oauth_state_google=${stateVal}; oauth_pkce_google=${pkceVal}`;

      // Test browser callback handoff with verified Google testUser -> HttpOnly refresh cookie + 302 without token in URL
      const testUser = Buffer.from(
        JSON.stringify({
          googleId: 'g-subj-999',
          email: 'oauth.browser@example.com',
          name: 'OAuth Browser User',
          emailVerified: true,
        })
      ).toString('base64');

      const cbRes = await fetch(
        `${base}/auth/google/callback?state=${stateVal}&testUser=${encodeURIComponent(testUser)}`,
        {
          redirect: 'manual',
          headers: {
            Accept: 'text/html',
            Cookie: cookieHeader,
          },
        }
      );
      const cbLoc = cbRes.headers.get('location') || '';
      const cbCookies = cbRes.headers.getSetCookie();
      const refreshCookie = cbCookies.find((c) => c.startsWith('refresh_token=') && !c.includes('refresh_token=;'));
      check(
        cbRes.status === 302 && cbLoc === 'http://localhost:3000/oauth/callback?provider=google',
        `Browser callback redirects cleanly to frontend OAuthCallbackPage (${cbLoc})`
      );
      check(
        !cbLoc.includes('accessToken') && !cbLoc.includes('refreshToken') && !cbLoc.includes('token='),
        'Redirect URL never exposes accessToken or refreshToken in query string'
      );
      check(Boolean(refreshCookie) && refreshCookie.includes('HttpOnly'), 'Browser callback sets HttpOnly refresh_token cookie');

      // Use the HttpOnly refresh_token cookie to rotate & obtain accessToken via /auth/refresh (simulating OAuthCallbackPage)
      const refreshTokenPair = refreshCookie.split(';')[0];
      const refRes = await fetch(`${base}/auth/refresh`, {
        method: 'POST',
        headers: { Cookie: refreshTokenPair },
      });
      const refJson = await refRes.json();
      check(
        refRes.status === 200 && Boolean(refJson?.data?.accessToken),
        'Frontend OAuthCallbackPage exchanges HttpOnly refresh cookie for in-memory accessToken cleanly'
      );
    } finally {
      server.close();
    }
  } finally {
    await mongoose.disconnect();
    await mongod.stop();
  }

  console.log(`\n==========================================`);
  console.log(`OAUTH HANDOFF VERIFICATION: ${pass} PASSED, ${fail} FAILED`);
  console.log(`==========================================`);
  if (fail > 0) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
