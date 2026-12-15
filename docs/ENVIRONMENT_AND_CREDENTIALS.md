# PAGECRAFT Environment & External Credentials Guide

Pagecraft strictly avoids fabricated responses when external providers are absent. Supply the environment variables below in your runtime `.env` files to enable live external services.

## 1. API (`apps/api/.env`)

| Variable | Required For | Notes |
|---|---|---|
| `NODE_ENV` | Runtime mode | `development`, `staging`, or `production` |
| `PORT` | HTTP server port | Default `4000` |
| `MONGODB_URI` | MongoDB Atlas | Connection string for persistent database |
| `REDIS_URL` | Redis + BullMQ | Queue broker & distributed cache URL |
| `JWT_ACCESS_SECRET` | Auth JWT | Minimum 32 random characters |
| `JWT_REFRESH_SECRET` | Refresh JWT | Distinct minimum 32 random characters |
| `COOKIE_SECRET` | Signed cookies | Distinct minimum 32 random characters |
| `ALLOWED_ORIGINS` | CORS allowlist | Comma-separated origins |
| `FRONTEND_URL` | Web app origin | e.g. `https://pagecraft.app` or `http://localhost:5173` |
| `APP_DOMAIN` | Public URL / CNAME | e.g. `pagecraft.app` |
| `GOOGLE_CLIENT_ID` | Google OAuth | From Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | Google OAuth | From Google Cloud Console |
| `GOOGLE_CALLBACK_URL` | Google OAuth | `<API_ORIGIN>/api/v1/auth/google/callback` |
| `GITHUB_CLIENT_ID` | GitHub OAuth & Import | From GitHub Developer Settings |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth & Import | From GitHub Developer Settings |
| `GITHUB_CALLBACK_URL` | GitHub OAuth | `<API_ORIGIN>/api/v1/auth/github/callback` |
| `AI_PROVIDER` | Active LLM backend | `groq` (default) or `gemini` |
| `GROQ_API_KEY` | **Groq LLM + Whisper STT** | Console Groq API key (`https://console.groq.com`) |
| `GROQ_MODEL` | Groq reasoning model | Default `llama-3.3-70b-versatile` |
| `GROQ_WHISPER_MODEL` | Groq Speech-to-Text model | Default `whisper-large-v3-turbo` |
| `GEMINI_API_KEY` | Optional Gemini fallback | Google AI Studio API key (optional if using Groq) |
| `CLOUDINARY_CLOUD_NAME` | Media uploads | Cloudinary console cloud name |
| `CLOUDINARY_API_KEY` | Media uploads | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Signed uploads & delete | Cloudinary API secret |
| `RAZORPAY_KEY_ID` | Billing & Paid Designs | Razorpay dashboard key ID |
| `RAZORPAY_KEY_SECRET` | Payment verification | Razorpay secret key |
| `RAZORPAY_WEBHOOK_SECRET` | Webhook verification | Razorpay webhook HMAC secret |
| `RESEND_API_KEY` | Transactional Emails (Optional) | Password reset email dispatch (`https://resend.com`) |
| `EMAIL_FROM` | Transactional Emails (Optional) | Verified sender header (e.g. `Pagecraft <noreply@yourdomain.com>`) |

## 2. Worker (`apps/worker/.env`) & Realtime (`apps/realtime/.env`)

- `REDIS_URL`: Must point to the same Redis cluster as `apps/api`.
- `CONCURRENCY`: Worker concurrency limit (default `5`).
- `JWT_ACCESS_SECRET` (`apps/realtime`): Must match `apps/api` so WebSocket CRDT handshakes verify user tokens cleanly.
- `PORT` (`apps/realtime`): Default `4002`.

## 3. Web Frontend (`apps/web/.env`)

- `VITE_API_URL`: Backend REST base URL (default `http://localhost:4000/api/v1`).
- `VITE_REALTIME_WS_URL`: Realtime WebSocket URL (default `ws://localhost:4002`).
- `VITE_APP_DOMAIN`: Public domain display string (default `pagecraft.app`).
