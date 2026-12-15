# PAGECRAFT Architecture, Local Setup & Production Deployment

## 1. Monorepo Workspaces

- `apps/web` — React 18 + TypeScript + Zustand + TanStack Query visual portfolio studio and public site renderer
- `apps/api` — Node.js + Express + TypeScript REST API & Mongoose ODM layer
- `apps/worker` — BullMQ background workers (`pdf-ats-generation`, `image-asset-optimization`, `analytics-rollup`)
- `apps/realtime` — Authenticated WebSocket + Yjs CRDT collaborative editing server
- `apps/explorer` — Frozen Interactive System Architecture Explorer
- `packages/*` — Shared packages: `types`, `schema`, `validation`, `permissions`, `theme-engine`, `document-engine`, `components`, `config`

## 2. Local Development Setup

```bash
npm ci
```

Configure `.env` files from the provided `.env.example` templates in `apps/api`, `apps/worker`, `apps/realtime`, and `apps/web` (see [ENVIRONMENT_AND_CREDENTIALS.md](./ENVIRONMENT_AND_CREDENTIALS.md)).

Run all services in parallel development mode across terminals:

```bash
npm run dev:api
npm run dev:realtime
npm run dev:worker
npm run dev:web
```

## 3. Verification & Production Build

```bash
npm run typecheck
npm run build
npm run test:all
node apps/explorer/scripts/verify-architecture.mjs
```

## 4. Docker Compose Stack

```bash
docker compose -f infrastructure/docker/docker-compose.yml up --build
```
