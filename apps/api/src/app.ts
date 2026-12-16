import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import type { ApiResponse } from '@pagecraft/types';
import { getDatabaseConnectionState } from './database/index.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createWorkspaceRouter } from './routes/workspace.routes.js';
import { createPortfolioRouter } from './routes/portfolio.routes.js';
import { createTrashRouter } from './routes/trash.routes.js';
import { createPublicPortfolioRouter } from './routes/publishing.routes.js';
import { createMediaRouter } from './routes/media.routes.js';
import { createAiRouter } from './routes/ai.routes.js';
import { createGitHubRouter } from './routes/github.routes.js';
import { createDesignsRouter } from './routes/designs.routes.js';
import { createShowcaseRouter } from './routes/showcase.routes.js';
import { createBillingRouter } from './routes/billing.routes.js';
import { createDomainsRouter } from './routes/domains.routes.js';
import { createAnalyticsRouter } from './routes/analytics.routes.js';
import { createNotificationsRouter } from './routes/notifications.routes.js';
import { createAdminRouter } from './routes/admin.routes.js';

export interface AppOptions {
  allowedOrigins?: string;
  frontendUrl?: string;
  jwtAccessSecret?: string;
  jwtRefreshSecret?: string;
  cookieSecret?: string;
  isProduction?: boolean;
  googleClientId?: string;
  googleClientSecret?: string;
  googleCallbackUrl?: string;
  githubClientId?: string;
  githubClientSecret?: string;
  githubCallbackUrl?: string;
}

export function createApp(options: string | AppOptions = 'http://localhost:3000'): express.Application {
  const opts: AppOptions =
    typeof options === 'string'
      ? { allowedOrigins: options }
      : options;

  const allowedOrigins = opts.allowedOrigins || 'http://localhost:3000,http://localhost:5173';
  const jwtAccessSecret = opts.jwtAccessSecret || process.env.JWT_ACCESS_SECRET || 'dev_jwt_access_secret_32_characters_minimum';
  const jwtRefreshSecret = opts.jwtRefreshSecret || process.env.JWT_REFRESH_SECRET || 'dev_jwt_refresh_secret_32_characters_minimum';
  const cookieSecret = opts.cookieSecret || process.env.COOKIE_SECRET || 'dev_cookie_signing_secret_32_chars_min';
  const isProduction = opts.isProduction ?? process.env.NODE_ENV === 'production';

  const app = express();

  // Reverse proxy support for accurate client IP in rate limiting & audit logs
  app.set('trust proxy', 1);

  // Security Middleware
  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins.split(',').map((o) => o.trim()),
      credentials: true,
    })
  );

  // Cookie Parser Middleware
  app.use(cookieParser(cookieSecret));

  // Body Parsing Middleware
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Health and System Endpoints
  app.get('/api/v1/health', (req: Request, res: Response) => {
    const dbState = getDatabaseConnectionState();
    const response: ApiResponse<{ status: string; database: string; uptime: number; timestamp: string }> = {
      success: true,
      data: {
        status: 'healthy',
        database: dbState,
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
      },
      meta: {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
      },
    };
    res.status(200).json(response);
  });

  app.get('/api/v1/version', (req: Request, res: Response) => {
    const response: ApiResponse<{ service: string; version: string; schemaVersion: number }> = {
      success: true,
      data: {
        service: 'PAGECRAFT API',
        version: '1.0.0',
        schemaVersion: 1,
      },
      meta: {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
      },
    };
    res.status(200).json(response);
  });

  // Mount Feature Routers
  app.use(
    '/api/v1/auth',
    createAuthRouter({
      jwtAccessSecret,
      jwtRefreshSecret,
      isProduction,
      frontendUrl: opts.frontendUrl || process.env.FRONTEND_URL || 'http://localhost:3000',
      googleClientId: opts.googleClientId,
      googleClientSecret: opts.googleClientSecret,
      googleCallbackUrl: opts.googleCallbackUrl,
      githubClientId: opts.githubClientId,
      githubClientSecret: opts.githubClientSecret,
      githubCallbackUrl: opts.githubCallbackUrl,
    })
  );

  app.use('/api/v1/workspaces', createWorkspaceRouter(jwtAccessSecret));
  app.use('/api/v1/portfolios', createPortfolioRouter(jwtAccessSecret));
  app.use('/api/v1/trash', createTrashRouter(jwtAccessSecret));
  app.use('/api/v1/public', createPublicPortfolioRouter());
  app.use('/api/v1/media', createMediaRouter(jwtAccessSecret));
  app.use('/api/v1/ai', createAiRouter(jwtAccessSecret));
  app.use('/api/v1/github', createGitHubRouter(jwtAccessSecret));
  app.use('/api/v1/designs', createDesignsRouter(jwtAccessSecret));
  app.use('/api/v1/showcase', createShowcaseRouter(jwtAccessSecret));
  app.use('/api/v1/billing', createBillingRouter(jwtAccessSecret));
  app.use('/api/v1/domains', createDomainsRouter(jwtAccessSecret));
  app.use('/api/v1/analytics', createAnalyticsRouter(jwtAccessSecret));
  app.use('/api/v1/notifications', createNotificationsRouter(jwtAccessSecret));
  app.use('/api/v1/admin', createAdminRouter(jwtAccessSecret));

  // 404 Handler
  app.use((req: Request, res: Response) => {
    const response: ApiResponse = {
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: `Endpoint ${req.method} ${req.originalUrl} not found`,
      },
      meta: {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
      },
    };
    res.status(404).json(response);
  });

  // Global Error Handler
  app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
    console.error('[API Error]:', err);
    const response: ApiResponse = {
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: err.message || 'An unexpected error occurred',
      },
      meta: {
        timestamp: new Date().toISOString(),
        version: '1.0.0',
      },
    };
    res.status(500).json(response);
  });

  return app;
}
