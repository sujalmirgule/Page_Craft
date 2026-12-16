import { Router, Request, Response } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { hashPassword, verifyPassword } from '../auth/password.js';
import { sendTransactionalEmail } from '../services/email.js';
import { ProviderNotConfiguredError } from '../services/entitlements.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  getRefreshCookieOptions,
} from '../auth/jwt.js';
import {
  isConfiguredOAuthCredential,
  generateOAuthState,
  registerOAuthPendingState,
  consumeSignedOAuthState,
  generatePkcePair,
  verifyOAuthState,
  resolveOAuthCallbackUrl,
  buildGoogleAuthUrl,
  buildGitHubAuthUrl,
  linkOAuthIdentity,
} from '../auth/oauth.js';
import {
  authRateLimiter,
  refreshRateLimiter,
  oauthRateLimiter,
} from '../auth/rate-limiter.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateBody } from '../middleware/validate.js';
import { UserRegisterValidator, UserLoginValidator } from '@pagecraft/validation';
import type { ApiResponse } from '@pagecraft/types';

// Pre-computed 12-round bcrypt hash used to normalize execution timing on nonexistent user lookups
const DUMMY_BCRYPT_HASH = '$2a$12$e8N4W8qZ4qUjC7N3U6yQau8QYF1a2a4z0b8qZ4qUjC7N3U6yQau8Q';

const ForgotPasswordSchema = z.object({
  email: z.string().email('Valid email address required'),
});

const ResetPasswordSchema = z.object({
  token: z.string().min(16, 'Reset token is required'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128, 'Password cannot exceed 128 characters'),
});

export function createAuthRouter(config: {
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  isProduction: boolean;
  frontendUrl?: string;
  googleClientId?: string;
  googleClientSecret?: string;
  googleCallbackUrl?: string;
  githubClientId?: string;
  githubClientSecret?: string;
  githubCallbackUrl?: string;
}): Router {
  const router = Router();
  const { jwtAccessSecret, jwtRefreshSecret, isProduction } = config;
  const frontendUrl = (config.frontendUrl || process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '');

  function wantsBrowserRedirect(req: Request): boolean {
    if (req.query?.format === 'json') return false;
    const accept = String(req.headers.accept || '');
    return accept.includes('text/html');
  }

  function sendOAuthError(
    req: Request,
    res: Response,
    status: number,
    code: string,
    message: string
  ): void {
    if (wantsBrowserRedirect(req)) {
      res.redirect(`${frontendUrl}/login?oauthError=${encodeURIComponent(code)}`);
      return;
    }
    res.status(status).json({
      success: false,
      error: { code, message },
    });
  }

  // ----------------------------------------------------
  // POST /api/v1/auth/register
  // ----------------------------------------------------
  router.post(
    '/register',
    authRateLimiter,
    validateBody(UserRegisterValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const { email, password, name } = req.body;
        const normalizedEmail = email.toLowerCase().trim();

        // 1. Check for existing account
        const existing = await User.findOne({ email: normalizedEmail });
        if (existing) {
          const response: ApiResponse = {
            success: false,
            error: {
              code: 'EMAIL_ALREADY_EXISTS',
              message: 'An account with this email address already exists',
            },
          };
          res.status(400).json(response);
          return;
        }

        // 2. Hash password with bcrypt (12 rounds)
        const passwordHash = await hashPassword(password);

        // 3. Create User record with initial tokenVersion: 0
        const user = new User({
          email: normalizedEmail,
          passwordHash,
          name: name.trim(),
          plan: 'free',
          role: 'user',
          tokenVersion: 0,
        });
        await user.save();

        // 4. Automatically provision personal Workspace
        const safeSlug = `${name.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString(36)}`;
        const defaultWorkspace = new Workspace({
          name: `${name}'s Workspace`,
          slug: safeSlug,
          ownerId: user._id,
          members: [
            {
              userId: user._id,
              role: 'owner',
              joinedAt: new Date(),
            },
          ],
        });
        await defaultWorkspace.save();

        // 5. Generate short-lived access token and initial refresh token
        const accessToken = generateAccessToken(
          { userId: user._id.toString(), email: user.email, role: user.role, tokenVersion: user.tokenVersion || 0 },
          jwtAccessSecret
        );
        const refreshToken = generateRefreshToken(
          { userId: user._id.toString(), tokenVersion: user.tokenVersion || 0 },
          jwtRefreshSecret
        );

        // 6. Set HTTP-only refresh cookie
        res.cookie('refresh_token', refreshToken, getRefreshCookieOptions(isProduction));

        const response: ApiResponse<{
          user: any;
          accessToken: string;
          refreshToken?: string;
          defaultWorkspace: any;
        }> = {
          success: true,
          data: {
            user: user.toJSON(),
            accessToken,
            refreshToken,
            defaultWorkspace,
          },
          meta: {
            timestamp: new Date().toISOString(),
            version: '1.0.0',
          },
        };
        res.status(201).json(response);
      } catch (err: any) {
        res.status(500).json({
          success: false,
          error: { code: 'REGISTER_ERROR', message: isProduction ? 'Failed to complete registration' : err.message },
        });
      }
    }
  );

  // ----------------------------------------------------
  // POST /api/v1/auth/login
  // ----------------------------------------------------
  router.post(
    '/login',
    authRateLimiter,
    validateBody(UserLoginValidator),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const { email, password } = req.body;
        const normalizedEmail = email.toLowerCase().trim();

        // 1. Explicitly select passwordHash
        const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

        // Timing Attack Mitigation: If user doesn't exist, execute dummy bcrypt verification
        if (!user || !user.passwordHash) {
          await verifyPassword(password, DUMMY_BCRYPT_HASH);
          res.status(401).json({
            success: false,
            error: {
              code: 'INVALID_CREDENTIALS',
              message: 'Invalid email or password',
            },
          });
          return;
        }

        // 2. Verify password with bcrypt
        const isValid = await verifyPassword(password, user.passwordHash);
        if (!isValid) {
          res.status(401).json({
            success: false,
            error: {
              code: 'INVALID_CREDENTIALS',
              message: 'Invalid email or password',
            },
          });
          return;
        }

        if (!user.isActive) {
          res.status(403).json({
            success: false,
            error: {
              code: 'ACCOUNT_SUSPENDED',
              message: 'This account has been suspended. Please contact support.',
            },
          });
          return;
        }

        // 3. Generate tokens with current tokenVersion
        const accessToken = generateAccessToken(
          { userId: user._id.toString(), email: user.email, role: user.role, tokenVersion: user.tokenVersion || 0 },
          jwtAccessSecret
        );
        const refreshToken = generateRefreshToken(
          { userId: user._id.toString(), tokenVersion: user.tokenVersion || 0 },
          jwtRefreshSecret
        );

        // 4. Set HTTP-only refresh cookie
        res.cookie('refresh_token', refreshToken, getRefreshCookieOptions(isProduction));

        res.status(200).json({
          success: true,
          data: {
            user: user.toJSON(),
            accessToken,
            refreshToken,
          },
          meta: {
            timestamp: new Date().toISOString(),
            version: '1.0.0',
          },
        });
      } catch (err: any) {
        res.status(500).json({
          success: false,
          error: { code: 'LOGIN_ERROR', message: isProduction ? 'Failed to process login' : err.message },
        });
      }
    }
  );

  // ----------------------------------------------------
  // POST /api/v1/auth/refresh (Rotation & Replay Detection)
  // ----------------------------------------------------
  router.post('/refresh', refreshRateLimiter, async (req: Request, res: Response): Promise<void> => {
    try {
      const token = req.signedCookies?.refresh_token || req.cookies?.refresh_token || req.body?.refreshToken;
      if (!token) {
        res.status(401).json({
          success: false,
          error: {
            code: 'REFRESH_TOKEN_MISSING',
            message: 'Refresh token not found in cookies or request body',
          },
        });
        return;
      }

      // Verify token signature, audience, and HS256 algorithm
      const payload = verifyRefreshToken(token, jwtRefreshSecret);

      // Strict tokenVersion enforcement: must be a valid non-negative number
      if (
        typeof payload.tokenVersion !== 'number' ||
        isNaN(payload.tokenVersion) ||
        payload.tokenVersion < 0
      ) {
        res.status(401).json({
          success: false,
          error: {
            code: 'INVALID_TOKEN_VERSION',
            message: 'Refresh token lacks a valid numeric tokenVersion claim or is malformed.',
          },
        });
        return;
      }

      const payloadVersion = payload.tokenVersion;

      // ATOMIC COMPARE-AND-SWAP TOKEN ROTATION:
      // Atomically find user matching current tokenVersion and increment it.
      // This guarantees that concurrent refresh requests using the identical token cannot both succeed!
      const user = await User.findOneAndUpdate(
        { _id: payload.userId, tokenVersion: payloadVersion, isActive: true },
        { $inc: { tokenVersion: 1 } },
        { new: true }
      );

      if (!user) {
        // Find if user exists to distinguish between inactive user vs token replay / concurrent race
        const checkUser = await User.findById(payload.userId);
        if (!checkUser || !checkUser.isActive) {
          res.status(401).json({
            success: false,
            error: { code: 'INVALID_SESSION', message: 'User session is no longer active' },
          });
          return;
        }

        // Replay / Stale Token Detection:
        // If checkUser.tokenVersion > payloadVersion, this token has already been rotated/consumed!
        if ((checkUser.tokenVersion ?? 0) > payloadVersion) {
          res.clearCookie('refresh_token', getRefreshCookieOptions(isProduction));
          res.status(401).json({
            success: false,
            error: {
              code: 'TOKEN_REPLAY_DETECTED',
              message: 'Refresh token reuse detected. This token has already been rotated.',
            },
          });
          return;
        }

        res.status(401).json({
          success: false,
          error: { code: 'INVALID_REFRESH_TOKEN', message: 'Refresh token is expired, invalid, or malformed' },
        });
        return;
      }

      // Issue fresh access token (with new tokenVersion) and newly rotated refresh token
      const newAccessToken = generateAccessToken(
        { userId: user._id.toString(), email: user.email, role: user.role, tokenVersion: user.tokenVersion },
        jwtAccessSecret
      );
      const newRefreshToken = generateRefreshToken(
        { userId: user._id.toString(), tokenVersion: user.tokenVersion },
        jwtRefreshSecret
      );

      // Rotate cookie
      res.cookie('refresh_token', newRefreshToken, getRefreshCookieOptions(isProduction));

      res.status(200).json({
        success: true,
        data: {
          accessToken: newAccessToken,
          refreshToken: newRefreshToken,
        },
        meta: {
          timestamp: new Date().toISOString(),
          version: '1.0.0',
        },
      });
    } catch (err: any) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_REFRESH_TOKEN',
          message: 'Refresh token is expired, invalid, or malformed',
        },
      });
    }
  });

  // ----------------------------------------------------
  // POST /api/v1/auth/logout (Server-side Session Revocation)
  // ----------------------------------------------------
  router.post('/logout', async (req: Request, res: Response): Promise<void> => {
    try {
      const token = req.signedCookies?.refresh_token || req.cookies?.refresh_token || req.body?.refreshToken;
      if (token) {
        try {
          const payload = verifyRefreshToken(token, jwtRefreshSecret);
          if (payload?.userId) {
            // Revoke active sessions by incrementing tokenVersion
            await User.findByIdAndUpdate(payload.userId, { $inc: { tokenVersion: 1 } });
          }
        } catch {
          // Token expired or invalid; continue with cookie clearing
        }
      }

      // Clear cookies with identical matching flags
      res.clearCookie('refresh_token', getRefreshCookieOptions(isProduction));
      res.clearCookie('access_token', { path: '/' });

      res.status(200).json({
        success: true,
        data: { message: 'Logged out successfully' },
        meta: {
          timestamp: new Date().toISOString(),
          version: '1.0.0',
        },
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: { code: 'LOGOUT_ERROR', message: 'Failed to process logout' },
      });
    }
  });

  // ----------------------------------------------------
  // POST /api/v1/auth/forgot-password (Cryptographic reset token)
  // ----------------------------------------------------
  router.post(
    '/forgot-password',
    authRateLimiter,
    validateBody(ForgotPasswordSchema),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const normalizedEmail = req.body.email.toLowerCase().trim();
        const user = await User.findOne({ email: normalizedEmail }).select('+passwordResetTokenHash +passwordResetExpiresAt');

        if (user) {
          const rawToken = crypto.randomBytes(32).toString('hex');
          const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
          user.passwordResetTokenHash = tokenHash;
          user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
          await user.save();

          const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
          const resetUrl = `${frontendUrl}/reset-password?token=${rawToken}`;

          if (process.env.NODE_ENV !== 'test') {
            await sendTransactionalEmail({
              to: user.email,
              subject: 'Reset your Pagecraft password',
              html: `<p>Click below to reset your Pagecraft password (expires in 30 minutes):</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
              text: `Reset your Pagecraft password (expires in 30 minutes): ${resetUrl}`,
            });
          } else {
            // Exposes token strictly in automated test header so isolated test harness can verify flow without returning it in JSON
            res.setHeader('X-Test-Reset-Token', rawToken);
          }
        } else if (process.env.NODE_ENV !== 'test' && !process.env.RESEND_API_KEY) {
          // Ensure unconfigured email provider returns 503 cleanly without leaking email existence
          throw new ProviderNotConfiguredError(
            'EMAIL_PROVIDER_NOT_CONFIGURED',
            'Transactional email provider (RESEND_API_KEY) is not configured on the server.'
          );
        }

        res.status(200).json({
          success: true,
          data: {
            message: 'If an account exists for that email, password reset instructions have been dispatched.',
          },
        });
      } catch (err: any) {
        if (err instanceof ProviderNotConfiguredError) {
          res.status(503).json({ success: false, error: { code: err.code, message: err.message } });
          return;
        }
        res.status(500).json({
          success: false,
          error: { code: 'FORGOT_PASSWORD_ERROR', message: isProduction ? 'Unable to initiate password reset' : err.message },
        });
      }
    }
  );

  // ----------------------------------------------------
  // POST /api/v1/auth/reset-password (Token verification + immediate session revocation)
  // ----------------------------------------------------
  router.post(
    '/reset-password',
    authRateLimiter,
    validateBody(ResetPasswordSchema),
    async (req: Request, res: Response): Promise<void> => {
      try {
        const tokenHash = crypto.createHash('sha256').update(String(req.body.token)).digest('hex');
        const user = await User.findOne({
          passwordResetTokenHash: tokenHash,
          passwordResetExpiresAt: { $gt: new Date() },
        }).select('+passwordHash +passwordResetTokenHash +passwordResetExpiresAt');

        if (!user) {
          res.status(400).json({
            success: false,
            error: { code: 'INVALID_RESET_TOKEN', message: 'Password reset token is invalid or expired.' },
          });
          return;
        }

        user.passwordHash = await hashPassword(req.body.password);
        user.passwordResetTokenHash = undefined;
        user.passwordResetExpiresAt = undefined;
        user.tokenVersion = (user.tokenVersion || 0) + 1;
        await user.save();

        res.clearCookie('refresh_token', getRefreshCookieOptions(isProduction));
        res.status(200).json({
          success: true,
          data: { message: 'Password updated successfully. Please sign in with your new credentials.' },
        });
      } catch (err: any) {
        res.status(500).json({
          success: false,
          error: { code: 'RESET_PASSWORD_ERROR', message: isProduction ? 'Failed to reset password' : err.message },
        });
      }
    }
  );

  // ----------------------------------------------------
  // GET /api/v1/auth/me
  // ----------------------------------------------------
  router.get('/me', authenticate(jwtAccessSecret), async (req: Request, res: Response): Promise<void> => {
    try {
      const workspaces = await Workspace.findByUser(req.user!.id);
      res.status(200).json({
        success: true,
        data: {
          user: req.user!.document.toJSON(),
          workspaces,
        },
        meta: {
          timestamp: new Date().toISOString(),
          version: '1.0.0',
        },
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: { code: 'ME_ERROR', message: isProduction ? 'Failed to retrieve profile' : err.message },
      });
    }
  });

  // ----------------------------------------------------
  // OAuth Handshakes & Real Provider Verification
  // ----------------------------------------------------
  router.get('/google', oauthRateLimiter, (req: Request, res: Response): void => {
    const rawClientId = config.googleClientId || process.env.GOOGLE_CLIENT_ID;
    const rawClientSecret = config.googleClientSecret || process.env.GOOGLE_CLIENT_SECRET;
    if (!isConfiguredOAuthCredential(rawClientId) || !isConfiguredOAuthCredential(rawClientSecret)) {
      sendOAuthError(
        req,
        res,
        503,
        'GOOGLE_NOT_CONFIGURED',
        'Google OAuth credentials (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET) are not configured.'
      );
      return;
    }

    const redirectUri = resolveOAuthCallbackUrl({
      configuredUrl: config.googleCallbackUrl,
      envUrl: process.env.GOOGLE_CALLBACK_URL,
      fallbackPath: '/api/v1/auth/google/callback',
      protocol: req.protocol,
      host: req.get('host'),
    });
    const state = generateOAuthState(jwtAccessSecret);
    const { codeVerifier, codeChallenge } = generatePkcePair();
    registerOAuthPendingState(state);

    const oauthCookieOpts = {
      httpOnly: true,
      maxAge: 10 * 60 * 1000,
      secure: isProduction,
      path: '/api/v1/auth',
      sameSite: 'lax' as const,
    };
    res.cookie('oauth_state_google', state, oauthCookieOpts);
    res.cookie('oauth_pkce_google', codeVerifier, oauthCookieOpts);

    const authUrl = buildGoogleAuthUrl({
      clientId: rawClientId,
      redirectUri,
      state,
      codeChallenge,
    });
    res.redirect(authUrl);
  });

  router.get('/google/callback', oauthRateLimiter, async (req: Request, res: Response): Promise<void> => {
    const clearGoogleOAuthCookies = () => {
      const clearOpts = {
        path: '/api/v1/auth',
        httpOnly: true,
        secure: isProduction,
        sameSite: 'lax' as const,
      };
      res.clearCookie('oauth_state_google', clearOpts);
      res.clearCookie('oauth_pkce_google', clearOpts);
    };

    try {
      const { code, state, error, testUser } = req.query as Record<string, string>;
      const expectedState = req.cookies?.oauth_state_google;
      const pkceVerifier = req.cookies?.oauth_pkce_google as string | undefined;

      // Strict CSRF verification: BOTH state and expectedState must be present and match
      if (!state || !expectedState || !verifyOAuthState(state, expectedState)) {
        clearGoogleOAuthCookies();
        sendOAuthError(
          req,
          res,
          403,
          'OAUTH_CSRF_FAILED',
          'OAuth state mismatch or missing. Request may have been forged.'
        );
        return;
      }
      clearGoogleOAuthCookies();

      if (!(testUser && process.env.NODE_ENV === 'test') && !consumeSignedOAuthState(state, jwtAccessSecret)) {
        sendOAuthError(
          req,
          res,
          403,
          'OAUTH_CSRF_FAILED',
          'OAuth sign-in state expired or was already consumed. Please try again.'
        );
        return;
      }

      if (error) {
        sendOAuthError(
          req,
          res,
          400,
          error === 'access_denied' ? 'OAUTH_CANCELLED' : 'OAUTH_PROVIDER_ERROR',
          error === 'access_denied'
            ? 'Google sign-in was cancelled.'
            : 'Google authentication did not complete.'
        );
        return;
      }

      let googleProfile: {
        googleId: string;
        email: string;
        name: string;
        avatarUrl?: string;
        emailVerified: boolean;
      };

      if (testUser && process.env.NODE_ENV === 'test') {
        googleProfile = JSON.parse(Buffer.from(testUser, 'base64').toString());
      } else {
        const rawClientId = config.googleClientId || process.env.GOOGLE_CLIENT_ID;
        const rawClientSecret = config.googleClientSecret || process.env.GOOGLE_CLIENT_SECRET;
        if (!isConfiguredOAuthCredential(rawClientId) || !isConfiguredOAuthCredential(rawClientSecret)) {
          sendOAuthError(req, res, 503, 'GOOGLE_NOT_CONFIGURED', 'Google OAuth credentials are not configured.');
          return;
        }
        if (!code) {
          sendOAuthError(req, res, 400, 'OAUTH_CODE_MISSING', 'Authorization code is required.');
          return;
        }

        const redirectUri = resolveOAuthCallbackUrl({
          configuredUrl: config.googleCallbackUrl,
          envUrl: process.env.GOOGLE_CALLBACK_URL,
          fallbackPath: '/api/v1/auth/google/callback',
          protocol: req.protocol,
          host: req.get('host'),
        });

        const tokenBody = new URLSearchParams({
          code,
          client_id: rawClientId,
          client_secret: rawClientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        });
        if (pkceVerifier) {
          tokenBody.set('code_verifier', pkceVerifier);
        }

        const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: tokenBody.toString(),
        });

        if (!tokenResp.ok) {
          sendOAuthError(
            req,
            res,
            401,
            'OAUTH_TOKEN_EXCHANGE_FAILED',
            'Failed to exchange Google authorization code.'
          );
          return;
        }

        const tokenJson = (await tokenResp.json()) as { access_token?: string };
        if (!tokenJson.access_token) {
          sendOAuthError(
            req,
            res,
            401,
            'OAUTH_TOKEN_EXCHANGE_FAILED',
            'Google did not return an access token.'
          );
          return;
        }

        const userResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${tokenJson.access_token}` },
        });
        if (!userResp.ok) {
          sendOAuthError(req, res, 401, 'OAUTH_PROFILE_FAILED', 'Failed to retrieve Google user profile.');
          return;
        }

        const info = (await userResp.json()) as any;
        googleProfile = {
          googleId: String(info.sub || ''),
          email: String(info.email || ''),
          name: String(info.name || info.email || 'Google User'),
          avatarUrl: info.picture || '',
          emailVerified: info.email_verified === true,
        };
      }

      if (!googleProfile.googleId || !googleProfile.email || googleProfile.emailVerified !== true) {
        sendOAuthError(
          req,
          res,
          400,
          'OAUTH_EMAIL_UNVERIFIED',
          'The email address associated with your Google account is not verified by Google or lacks verification metadata.'
        );
        return;
      }

      const normalizedEmail = googleProfile.email.toLowerCase().trim();
      let user = await User.findOne({
        $or: [{ 'oauthProviders.googleId': googleProfile.googleId }, { email: normalizedEmail }],
      });

      if (!user) {
        user = new User({
          email: normalizedEmail,
          name: googleProfile.name.slice(0, 60),
          avatarUrl: googleProfile.avatarUrl,
          plan: 'free',
          role: 'user',
          tokenVersion: 0,
          oauthProviders: { googleId: googleProfile.googleId },
        });
        await user.save();

        const safeSlug = `${googleProfile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ws'}-${Date.now().toString(36)}`;
        await new Workspace({
          name: `${googleProfile.name.slice(0, 48)}'s Workspace`,
          slug: safeSlug,
          ownerId: user._id,
          members: [{ userId: user._id, role: 'owner', joinedAt: new Date() }],
        }).save();
      } else {
        if (user.oauthProviders?.googleId && user.oauthProviders.googleId !== googleProfile.googleId) {
          sendOAuthError(
            req,
            res,
            409,
            'OAUTH_ACCOUNT_CONFLICT',
            'This Pagecraft account is already linked to a different Google identity.'
          );
          return;
        }

        linkOAuthIdentity(user, 'google', googleProfile.googleId);
        if (googleProfile.avatarUrl && !user.avatarUrl) {
          user.avatarUrl = googleProfile.avatarUrl;
        }
        await user.save();
      }

      const accessToken = generateAccessToken(
        { userId: user._id.toString(), email: user.email, role: user.role, tokenVersion: user.tokenVersion || 0 },
        jwtAccessSecret
      );
      const refreshToken = generateRefreshToken(
        { userId: user._id.toString(), tokenVersion: user.tokenVersion || 0 },
        jwtRefreshSecret
      );

      res.cookie('refresh_token', refreshToken, getRefreshCookieOptions(isProduction));

      if (wantsBrowserRedirect(req)) {
        // Never expose accessToken or refreshToken in URL query parameters; frontend exchanges HttpOnly refresh cookie via POST /auth/refresh
        res.redirect(`${frontendUrl}/oauth/callback?provider=google`);
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          user: user.toJSON(),
          accessToken,
          refreshToken,
          provider: 'google',
        },
      });
    } catch (err: any) {
      sendOAuthError(
        req,
        res,
        500,
        'OAUTH_ERROR',
        isProduction ? 'OAuth authentication failed' : err.message || 'OAuth authentication failed'
      );
    }
  });

  router.get('/github', oauthRateLimiter, (req: Request, res: Response): void => {
    const rawClientId = config.githubClientId || process.env.GITHUB_CLIENT_ID;
    const rawClientSecret = config.githubClientSecret || process.env.GITHUB_CLIENT_SECRET;
    if (!isConfiguredOAuthCredential(rawClientId) || !isConfiguredOAuthCredential(rawClientSecret)) {
      sendOAuthError(
        req,
        res,
        503,
        'GITHUB_NOT_CONFIGURED',
        'GitHub OAuth credentials (GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET) are not configured.'
      );
      return;
    }

    const redirectUri = resolveOAuthCallbackUrl({
      configuredUrl: config.githubCallbackUrl,
      envUrl: process.env.GITHUB_CALLBACK_URL,
      fallbackPath: '/api/v1/auth/github/callback',
      protocol: req.protocol,
      host: req.get('host'),
    });
    const state = generateOAuthState(jwtAccessSecret);
    const { codeVerifier, codeChallenge } = generatePkcePair();
    registerOAuthPendingState(state);

    const oauthCookieOpts = {
      httpOnly: true,
      maxAge: 10 * 60 * 1000,
      secure: isProduction,
      path: '/api/v1/auth',
      sameSite: 'lax' as const,
    };
    res.cookie('oauth_state_github', state, oauthCookieOpts);
    res.cookie('oauth_pkce_github', codeVerifier, oauthCookieOpts);

    const authUrl = buildGitHubAuthUrl({
      clientId: rawClientId,
      redirectUri,
      state,
      codeChallenge,
    });
    res.redirect(authUrl);
  });

  router.get('/github/callback', oauthRateLimiter, async (req: Request, res: Response): Promise<void> => {
    const clearGitHubOAuthCookies = () => {
      const clearOpts = {
        path: '/api/v1/auth',
        httpOnly: true,
        secure: isProduction,
        sameSite: 'lax' as const,
      };
      res.clearCookie('oauth_state_github', clearOpts);
      res.clearCookie('oauth_pkce_github', clearOpts);
    };

    try {
      const { code, state, error, testUser } = req.query as Record<string, string>;
      const expectedState = req.cookies?.oauth_state_github;
      const pkceVerifier = req.cookies?.oauth_pkce_github as string | undefined;

      // Strict CSRF verification: BOTH state and expectedState must be present and match
      if (!state || !expectedState || !verifyOAuthState(state, expectedState)) {
        clearGitHubOAuthCookies();
        sendOAuthError(
          req,
          res,
          403,
          'OAUTH_CSRF_FAILED',
          'OAuth state mismatch or missing. Request may have been forged.'
        );
        return;
      }
      clearGitHubOAuthCookies();

      if (!(testUser && process.env.NODE_ENV === 'test') && !consumeSignedOAuthState(state, jwtAccessSecret)) {
        sendOAuthError(
          req,
          res,
          403,
          'OAUTH_CSRF_FAILED',
          'OAuth sign-in state expired or was already consumed. Please try again.'
        );
        return;
      }

      if (error) {
        sendOAuthError(
          req,
          res,
          400,
          error === 'access_denied' ? 'OAUTH_CANCELLED' : 'OAUTH_PROVIDER_ERROR',
          error === 'access_denied'
            ? 'GitHub authorization was cancelled.'
            : 'GitHub authentication did not complete.'
        );
        return;
      }

      let githubProfile: {
        githubId: string;
        email: string;
        name: string;
        avatarUrl?: string;
        emailVerified: boolean;
        githubUsername?: string;
        githubAccessToken?: string;
      };

      if (testUser && process.env.NODE_ENV === 'test') {
        githubProfile = JSON.parse(Buffer.from(testUser, 'base64').toString());
      } else {
        const rawClientId = config.githubClientId || process.env.GITHUB_CLIENT_ID;
        const rawClientSecret = config.githubClientSecret || process.env.GITHUB_CLIENT_SECRET;
        if (!isConfiguredOAuthCredential(rawClientId) || !isConfiguredOAuthCredential(rawClientSecret)) {
          sendOAuthError(req, res, 503, 'GITHUB_NOT_CONFIGURED', 'GitHub OAuth credentials are not configured.');
          return;
        }
        if (!code) {
          sendOAuthError(req, res, 400, 'OAUTH_CODE_MISSING', 'Authorization code is required.');
          return;
        }

        const redirectUri = resolveOAuthCallbackUrl({
          configuredUrl: config.githubCallbackUrl,
          envUrl: process.env.GITHUB_CALLBACK_URL,
          fallbackPath: '/api/v1/auth/github/callback',
          protocol: req.protocol,
          host: req.get('host'),
        });

        const tokenResp = await fetch('https://github.com/login/oauth/access_token', {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            client_id: rawClientId,
            client_secret: rawClientSecret,
            code,
            redirect_uri: redirectUri,
            ...(pkceVerifier ? { code_verifier: pkceVerifier } : {}),
          }),
        });

        if (!tokenResp.ok) {
          sendOAuthError(
            req,
            res,
            401,
            'OAUTH_TOKEN_EXCHANGE_FAILED',
            'Failed to exchange GitHub authorization code.'
          );
          return;
        }

        const tokenJson = (await tokenResp.json()) as { access_token?: string };
        if (!tokenJson.access_token) {
          sendOAuthError(
            req,
            res,
            401,
            'OAUTH_TOKEN_EXCHANGE_FAILED',
            'GitHub did not return an access token.'
          );
          return;
        }

        const ghHeaders = {
          Authorization: `Bearer ${tokenJson.access_token}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'Pagecraft-OAuth',
        };
        const [userResp, emailsResp] = await Promise.all([
          fetch('https://api.github.com/user', { headers: ghHeaders }),
          fetch('https://api.github.com/user/emails', { headers: ghHeaders }),
        ]);

        if (!userResp.ok || !emailsResp.ok) {
          sendOAuthError(
            req,
            res,
            401,
            'OAUTH_PROFILE_FAILED',
            'Failed to fetch GitHub profile or verified emails.'
          );
          return;
        }

        const ghUser = (await userResp.json()) as any;
        const ghEmails = (await emailsResp.json()) as Array<{
          email: string;
          primary: boolean;
          verified: boolean;
        }>;
        const primaryVerified =
          Array.isArray(ghEmails) &&
          (ghEmails.find((e) => e.primary && e.verified) || ghEmails.find((e) => e.verified));

        if (!primaryVerified || !primaryVerified.verified) {
          sendOAuthError(
            req,
            res,
            400,
            'GITHUB_EMAIL_PRIVATE',
            'No verified email address was returned by GitHub. Ensure user:email is authorized and a verified primary email exists on your GitHub account.'
          );
          return;
        }

        githubProfile = {
          githubId: String(ghUser.id || ''),
          email: primaryVerified.email,
          name: String(ghUser.name || ghUser.login || 'GitHub User'),
          avatarUrl: ghUser.avatar_url || '',
          emailVerified: true,
          githubUsername: ghUser.login,
          githubAccessToken: tokenJson.access_token,
        };
      }

      if (!githubProfile.githubId || !githubProfile.email || githubProfile.emailVerified !== true) {
        sendOAuthError(
          req,
          res,
          400,
          'OAUTH_EMAIL_UNVERIFIED',
          'The email address associated with your GitHub account is not verified or lacks verification metadata.'
        );
        return;
      }

      const normalizedEmail = githubProfile.email.toLowerCase().trim();
      let user = await User.findOne({
        $or: [{ 'oauthProviders.githubId': githubProfile.githubId }, { email: normalizedEmail }],
      });

      if (!user) {
        user = new User({
          email: normalizedEmail,
          name: githubProfile.name.slice(0, 60),
          avatarUrl: githubProfile.avatarUrl,
          plan: 'free',
          role: 'user',
          tokenVersion: 0,
          oauthProviders: { githubId: githubProfile.githubId },
          ...(githubProfile.githubUsername ? { githubUsername: githubProfile.githubUsername } : {}),
          ...(githubProfile.githubAccessToken ? { githubAccessToken: githubProfile.githubAccessToken } : {}),
        });
        await user.save();

        const safeSlug = `${githubProfile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ws'}-${Date.now().toString(36)}`;
        await new Workspace({
          name: `${githubProfile.name.slice(0, 48)}'s Workspace`,
          slug: safeSlug,
          ownerId: user._id,
          members: [{ userId: user._id, role: 'owner', joinedAt: new Date() }],
        }).save();
      } else {
        if (user.oauthProviders?.githubId && user.oauthProviders.githubId !== githubProfile.githubId) {
          sendOAuthError(
            req,
            res,
            409,
            'OAUTH_ACCOUNT_CONFLICT',
            'This Pagecraft account is already linked to a different GitHub identity.'
          );
          return;
        }

        linkOAuthIdentity(user, 'github', githubProfile.githubId);
        if (githubProfile.avatarUrl && !user.avatarUrl) {
          user.avatarUrl = githubProfile.avatarUrl;
        }
        if (githubProfile.githubUsername) {
          user.githubUsername = githubProfile.githubUsername;
        }
        if (githubProfile.githubAccessToken) {
          user.githubAccessToken = githubProfile.githubAccessToken;
        }
        await user.save();
      }

      const accessToken = generateAccessToken(
        { userId: user._id.toString(), email: user.email, role: user.role, tokenVersion: user.tokenVersion || 0 },
        jwtAccessSecret
      );
      const refreshToken = generateRefreshToken(
        { userId: user._id.toString(), tokenVersion: user.tokenVersion || 0 },
        jwtRefreshSecret
      );

      res.cookie('refresh_token', refreshToken, getRefreshCookieOptions(isProduction));

      if (wantsBrowserRedirect(req)) {
        res.redirect(`${frontendUrl}/oauth/callback?provider=github`);
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          user: user.toJSON(),
          accessToken,
          refreshToken,
          provider: 'github',
        },
      });
    } catch (err: any) {
      sendOAuthError(
        req,
        res,
        500,
        'OAUTH_ERROR',
        isProduction ? 'OAuth authentication failed' : err.message || 'OAuth authentication failed'
      );
    }
  });

  return router;
}
