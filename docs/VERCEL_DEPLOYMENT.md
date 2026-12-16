# PAGECRAFT — Vercel & Hybrid Production Deployment Guide

## 1. Service Classification Matrix

Pagecraft is a multi-runtime monorepo. Each application has an explicit deployment target:

| App | Runtime Role | Vercel Compatible? | Recommended Hosting |
|---|---|---|---|
| `apps/web` | Vite React SPA + static assets + client normal PDF (`jsPDF`) | **Yes — Static/CDN** | Vercel (`apps/web/vercel.json` or unified root `vercel.json`) |
| `apps/api` | Express REST API, MongoDB Atlas, Auth/OAuth, Profile/Resume/Portfolio CRUD, AI (Groq/Gemini), Sync, DOCX/PDF/OCR import, `PDFKit` ATS/Resume PDF | **Yes — Serverless Function** | Vercel Functions (`apps/api/vercel.json` / `api/index.ts`, maxDuration 60s) |
| `apps/worker` | Persistent BullMQ worker queues (`pdf-ats-generation`, `resume-import-ocr`, `image-asset-optimization`, `analytics-rollup`) | **No (Long-running queue worker)** | Persistent Node service (Railway / Render / Fly.io / VM) sharing `MONGODB_URI` & `REDIS_URL` |
| `apps/realtime` | Persistent `ws` Yjs CRDT WebSocket collaboration server | **No (Long-lived WebSockets)** | Persistent Node service (Railway / Render / Fly.io / VM) |
| `apps/explorer` | Frozen Interactive Architecture Explorer (reference artifact) | Static optional | Keep frozen; do not bundle into production `apps/web` |

---

## 2. Why `apps/worker` & `apps/realtime` Run Separately from Vercel

- **Vercel Functions are stateless and request-bounded.** Running persistent BullMQ `Worker` polling loops or maintaining Yjs WebSocket rooms inside a Vercel Function would drop connections and orphan jobs.
- **How `apps/api` degrades gracefully when `REDIS_URL` is absent in Preview/Vercel-only deploys:**
  - `dispatchBackgroundJob(...)` detects when Redis is not configured/connected, records status in MongoDB `background_jobs` (`JobRecord`), and either exposes synchronous validated PDF endpoints (`/api/v1/resumes/:id/export/pdf`, `/api/v1/portfolios/:id/export/ats-pdf`) or marks durable async `JobRecord` entries with transparent status messages.
  - When `REDIS_URL` (e.g., Upstash / Railway Redis) and `apps/worker` are running, heavy async jobs execute inside `apps/worker` with retries and backoff, updating `JobRecord` to `completed` or `failed`.

---

## 3. Environment Separation & Configuration

### Frontend (`apps/web`)
Set in Vercel Project Environment Variables:
- `VITE_API_URL=https://<your-api-domain>/api/v1` (or `/api/v1` when using unified root `vercel.json`)
- `VITE_REALTIME_WS_URL=wss://<your-realtime-domain>`
- `VITE_APP_DOMAIN=pagecraft.app`

### API (`apps/api`)
- `NODE_ENV=production`
- `MONGODB_URI=mongodb+srv://...` (MongoDB Atlas connection string — pooled via `globalThis` serverless promise in `apps/api/src/database/connection.ts`)
- `REDIS_URL=rediss://...` (optional in single-region serverless preview; required for `apps/worker` + distributed queues)
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET` (distinct 32+ char secrets)
- `FRONTEND_URL=https://<your-web-domain>`
- `ALLOWED_ORIGINS=https://<your-web-domain>`
- `ALLOWED_ORIGIN_PATTERN=^https://your-preview-prefix-.*\\.vercel\\.app$` (optional scoped preview pattern)
- `AI_PROVIDER=groq` (or `gemini`) + `GROQ_API_KEY` (server-side only, never exposed with `VITE_`)
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL=https://<your-api-domain>/api/v1/auth/google/callback`
- `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_CALLBACK_URL=https://<your-api-domain>/api/v1/auth/github/callback`
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (for durable uploaded media & authenticated private assets across stateless serverless cold starts)
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`

---

## 4. Stateless OAuth & File Uploads on Vercel

- **OAuth State Across Cold Starts:** `apps/api/src/auth/oauth.ts` uses HMAC-SHA256 signed state tokens (`nonce.exp.sig`) bound to an `HttpOnly`, `SameSite=lax` (and `Secure` in production) cookie plus PKCE (`S256`).
- **Uploads & Private Resumes:** Incoming PDF/DOCX uploads validate both MIME type and binary magic bytes (`%PDF-` / ZIP `PK\x03\x04` containing `word/document.xml`), cap payload sizes, persist structured extracted fields + metadata in MongoDB, clean temporary memory buffers immediately, and never expose private uploaded files via public URLs.
