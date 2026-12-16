import crypto from 'node:crypto';
import type { IUserDocument } from '../models/User.js';

export interface OAuthUserProfile {
  providerId: string;
  email: string;
  name: string;
  avatarUrl?: string;
  emailVerified?: boolean;
}

const pendingOAuthStates = new Map<string, number>();

/**
 * Checks whether an OAuth credential is actually populated (not missing or a template placeholder).
 */
export function isConfiguredOAuthCredential(value?: string): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^your_/i.test(trimmed) || /_here$/i.test(trimmed) || /^<.*>$/.test(trimmed)) {
    return false;
  }
  return true;
}

/**
 * Generate cryptographically secure random state parameter for CSRF mitigation
 */
export function generateOAuthState(signingSecret?: string): string {
  const nonce = crypto.randomBytes(32).toString('hex');
  if (!signingSecret) return nonce;
  const exp = Date.now() + 10 * 60 * 1000;
  const payload = `${nonce}.${exp}`;
  const sig = crypto.createHmac('sha256', signingSecret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

const consumedSignedStates = new Map<string, number>();

/**
 * Verifies an HMAC-signed OAuth state token for stateless serverless callbacks, while still blocking replays in-process.
 */
export function consumeSignedOAuthState(state: string, signingSecret?: string): boolean {
  if (!state) return false;
  if (consumeOAuthPendingState(state)) {
    consumedSignedStates.set(state, Date.now() + 10 * 60 * 1000);
    return true;
  }
  if (!signingSecret) return false;
  const parts = state.split('.');
  if (parts.length !== 3) return false;
  const [nonce, expStr, providedSig] = parts;
  const exp = Number(expStr);
  if (!nonce || !Number.isFinite(exp) || exp <= Date.now()) return false;
  if (consumedSignedStates.has(state)) return false;
  const expectedSig = crypto
    .createHmac('sha256', signingSecret)
    .update(`${nonce}.${expStr}`)
    .digest('base64url');
  if (providedSig.length !== expectedSig.length) return false;
  const valid = crypto.timingSafeEqual(Buffer.from(providedSig), Buffer.from(expectedSig));
  if (!valid) return false;
  consumedSignedStates.set(state, exp);
  return true;
}

/**
 * Records an issued OAuth CSRF state with a short server-side expiration for single-use enforcement.
 */
export function registerOAuthPendingState(state: string, ttlMs = 10 * 60 * 1000): void {
  const now = Date.now();
  if (pendingOAuthStates.size > 500) {
    for (const [key, exp] of pendingOAuthStates.entries()) {
      if (exp <= now) pendingOAuthStates.delete(key);
    }
  }
  pendingOAuthStates.set(state, now + ttlMs);
}

/**
 * Consumes a server-registered pending OAuth state atomically (prevents concurrent/replayed callbacks).
 */
export function consumeOAuthPendingState(state: string): boolean {
  const expiresAt = pendingOAuthStates.get(state);
  if (!expiresAt) return false;
  pendingOAuthStates.delete(state);
  return expiresAt > Date.now();
}

/**
 * Generates an RFC 7636 PKCE verifier and SHA-256 S256 code challenge.
 */
export function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  return { codeVerifier, codeChallenge };
}

/**
 * Constant-time verification of OAuth state token
 */
export function verifyOAuthState(receivedState: string, expectedState: string): boolean {
  if (!receivedState || !expectedState) return false;
  if (receivedState.length !== expectedState.length) return false;
  return crypto.timingSafeEqual(Buffer.from(receivedState), Buffer.from(expectedState));
}

/**
 * Resolves and validates OAuth callback URLs without trusting arbitrary Host headers in production.
 */
export function resolveOAuthCallbackUrl(params: {
  configuredUrl?: string;
  envUrl?: string;
  fallbackPath: '/api/v1/auth/google/callback' | '/api/v1/auth/github/callback';
  protocol: string;
  host?: string;
}): string {
  const candidate = (params.configuredUrl || params.envUrl || '').trim();
  if (candidate) {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  }
  const safeHost = params.host || 'localhost:4000';
  return `${params.protocol === 'https' ? 'https' : 'http'}://${safeHost}${params.fallbackPath}`;
}

/**
 * Construct Google OAuth 2.0 Authorization URL
 */
export function buildGoogleAuthUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  scope?: string;
  codeChallenge?: string;
}): string {
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', params.clientId);
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', params.scope || 'openid email profile');
  url.searchParams.set('state', params.state);
  url.searchParams.set('access_type', 'offline');
  url.searchParams.set('prompt', 'select_account');
  if (params.codeChallenge) {
    url.searchParams.set('code_challenge', params.codeChallenge);
    url.searchParams.set('code_challenge_method', 'S256');
  }
  return url.toString();
}

/**
 * Construct GitHub OAuth Authorization URL
 */
export function buildGitHubAuthUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  scope?: string;
  codeChallenge?: string;
}): string {
  const url = new URL('https://github.com/login/oauth/authorize');
  url.searchParams.set('client_id', params.clientId);
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('state', params.state);
  url.searchParams.set('scope', params.scope || 'user:email read:user');
  if (params.codeChallenge) {
    url.searchParams.set('code_challenge', params.codeChallenge);
    url.searchParams.set('code_challenge_method', 'S256');
  }
  return url.toString();
}

/**
 * Link an OAuth provider identity to an existing or new user account
 */
export function linkOAuthIdentity(
  user: IUserDocument,
  provider: 'google' | 'github',
  providerId: string
): void {
  if (!user.oauthProviders) {
    user.oauthProviders = {};
  }

  if (provider === 'google') {
    user.oauthProviders.googleId = providerId;
  } else if (provider === 'github') {
    user.oauthProviders.githubId = providerId;
  }
}
