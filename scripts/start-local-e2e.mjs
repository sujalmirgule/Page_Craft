import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../apps/api/src/app.ts';
import { createRealtimeServer } from '../apps/realtime/src/server.ts';

function loadLocalEnvFile() {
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

async function main() {
  loadLocalEnvFile();
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await mongoose.connect(uri);

  const jwtAccess = process.env.JWT_ACCESS_SECRET || 'dev_jwt_access_secret_32_characters_minimum';
  const jwtRefresh = process.env.JWT_REFRESH_SECRET || 'dev_jwt_refresh_secret_32_characters_minimum';

  const app = createApp({
    allowedOrigins: 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000',
    jwtAccessSecret: jwtAccess,
    jwtRefreshSecret: jwtRefresh,
    cookieSecret: process.env.COOKIE_SECRET || 'dev_cookie_signing_secret_32_chars_min',
    isProduction: false,
  });

  const apiPort = Number(process.env.PORT || 4000);
  const rtPort = Number(process.env.REALTIME_PORT || 4002);

  const apiServer = app.listen(apiPort, () => {
    console.log(`[PAGECRAFT E2E] API listening on http://localhost:${apiPort} (MongoDB In-Memory)`);
  });

  const rt = createRealtimeServer({ port: rtPort, jwtSecret: jwtAccess });
  rt.server.listen(rtPort, () => {
    console.log(`[PAGECRAFT E2E] Realtime CRDT WS listening on ws://localhost:${rtPort}`);
  });

  const shutdown = async () => {
    apiServer.close();
    rt.server.close();
    await mongoose.disconnect();
    await mongod.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Local E2E server startup error:', err);
  process.exit(1);
});
