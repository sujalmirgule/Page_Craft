import { loadMonorepoEnv } from '@pagecraft/config/env-loader';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from './app.js';
import { connectToDatabase } from './database/index.js';

loadMonorepoEnv();

let cachedApp: ReturnType<typeof createApp> | null = null;

function getServerlessApp() {
  if (cachedApp) return cachedApp;

  const isProd = (process.env.NODE_ENV || 'production') === 'production';
  const jwtAccessSecret = process.env.JWT_ACCESS_SECRET;
  const jwtRefreshSecret = process.env.JWT_REFRESH_SECRET;
  const cookieSecret = process.env.COOKIE_SECRET;
  const mongoUri = process.env.MONGODB_URI;

  if (isProd && (!mongoUri || !jwtAccessSecret || !jwtRefreshSecret || !cookieSecret)) {
    throw new Error(
      'Missing required production secrets: MONGODB_URI, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, COOKIE_SECRET'
    );
  }

  cachedApp = createApp({
    allowedOrigins: process.env.ALLOWED_ORIGINS || process.env.FRONTEND_URL || 'http://localhost:3000',
    frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
    jwtAccessSecret: jwtAccessSecret || 'dev_jwt_access_secret_32_characters_minimum',
    jwtRefreshSecret: jwtRefreshSecret || 'dev_jwt_refresh_secret_32_characters_minimum',
    cookieSecret: cookieSecret || 'dev_cookie_signing_secret_32_chars_min',
    isProduction: isProd,
  });
  return cachedApp;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const mongoUri = process.env.MONGODB_URI?.trim();
    if (mongoUri) {
      await connectToDatabase(mongoUri);
    }
    const app = getServerlessApp();
    app(req as any, res as any);
  } catch (err: any) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        success: false,
        error: {
          code: 'SERVERLESS_BOOTSTRAP_ERROR',
          message:
            (process.env.NODE_ENV || 'production') === 'production'
              ? 'Service initialization failed'
              : err?.message || 'Bootstrap error',
        },
      })
    );
  }
}
