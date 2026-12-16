import { ApiEnvSchema, validateEnv } from '@pagecraft/config';
import { loadMonorepoEnv, describeMongoConnectionUri } from '@pagecraft/config/env-loader';
import { createApp } from './app.js';
import { connectToDatabase, disconnectDatabase } from './database/index.js';

// Load monorepo root .env before reading process.env (never overrides existing env vars)
const envLoadResult = loadMonorepoEnv();
const rawConfiguredMongoUri = process.env.MONGODB_URI?.trim();
const isProd = (process.env.NODE_ENV || 'development') === 'production';

// Validate environment variables (in production, missing MONGODB_URI must fail validation)
const env = validateEnv(ApiEnvSchema, {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: process.env.PORT || process.env.PORT_API || 4000,
  MONGODB_URI: rawConfiguredMongoUri || (isProd ? '' : 'mongodb://localhost:27017/pagecraft_dev'),
  REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET || 'dev_jwt_access_secret_32_characters_minimum',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'dev_jwt_refresh_secret_32_characters_minimum',
  COOKIE_SECRET: process.env.COOKIE_SECRET || 'dev_cookie_signing_secret_32_chars_min',
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://localhost:5173',
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:3000',
});

const mongoDiagnostic = describeMongoConnectionUri(rawConfiguredMongoUri);
console.log(
  `\x1b[36m[PAGECRAFT API]\x1b[0m Env loaded (${envLoadResult.loadedFiles.length} file(s)) | MongoDB URI: ${
    mongoDiagnostic.configured
      ? `configured (${mongoDiagnostic.kind === 'atlas' ? 'Atlas cluster' : mongoDiagnostic.kind})`
      : 'not configured (using localhost dev fallback)'
  }`
);

const app = createApp({
  allowedOrigins: env.ALLOWED_ORIGINS,
  frontendUrl: env.FRONTEND_URL,
  jwtAccessSecret: env.JWT_ACCESS_SECRET,
  jwtRefreshSecret: env.JWT_REFRESH_SECRET,
  cookieSecret: env.COOKIE_SECRET,
  isProduction: env.NODE_ENV === 'production',
});

// Attempt database connection asynchronously
if (env.NODE_ENV !== 'test') {
  connectToDatabase(env.MONGODB_URI).catch((err) => {
    console.warn('\x1b[33m[PAGECRAFT API Warning]\x1b[0m Initial MongoDB connection failed (server running):', err.message);
  });
}

const server = app.listen(env.PORT, () => {
  console.log(`\x1b[32m[PAGECRAFT API]\x1b[0m Listening on http://localhost:${env.PORT} in ${env.NODE_ENV} mode`);
});

// Graceful Shutdown
async function handleShutdown(signal: string) {
  console.log(`\nReceived ${signal}. Shutting down API gracefully...`);
  await disconnectDatabase();
  server.close(() => {
    console.log('[PAGECRAFT API] Server closed successfully');
    process.exit(0);
  });
}

process.on('SIGTERM', () => handleShutdown('SIGTERM'));
process.on('SIGINT', () => handleShutdown('SIGINT'));

export * from './database/index.js';
export * from './models/index.js';
export * from './auth/index.js';
export * from './middleware/index.js';
export * from './routes/index.js';
export { createApp };
