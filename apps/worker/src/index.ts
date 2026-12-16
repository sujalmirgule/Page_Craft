import { Worker, Job } from 'bullmq';
import PDFDocument from 'pdfkit';
import { WorkerEnvSchema, validateEnv } from '@pagecraft/config';
import { loadMonorepoEnv } from '@pagecraft/config/env-loader';
import type { BlockSchema, PortfolioDocument } from '@pagecraft/types';

export const registeredQueues: string[] = [
  'pdf-ats-generation',
  'resume-pdf-export',
  'resume-import-ocr',
  'image-asset-optimization',
  'analytics-rollup',
];

export interface ResumePdfJobPayload {
  resumeId: string;
  userId: string;
  atsMode?: boolean;
}

export interface ResumeImportOcrJobPayload {
  importId: string;
  userId: string;
}

export interface AtsPdfJobPayload {
  portfolioId: string;
  userId: string;
  portfolio?: PortfolioDocument;
}

export interface AssetOptimizationJobPayload {
  assetId: string;
  publicId: string;
}

export interface AnalyticsRollupJobPayload {
  portfolioId: string;
  date: string;
}

/**
 * Generates an ATS-compatible text-selectable PDF buffer for background worker jobs.
 */
export async function processAtsPdfJob(payload: AtsPdfJobPayload): Promise<{
  portfolioId: string;
  bytes: number;
  status: 'completed';
}> {
  const portfolio = payload.portfolio;
  const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.font('Helvetica-Bold').fontSize(18).text(portfolio?.title || `Portfolio ${payload.portfolioId}`);
    if (portfolio) {
      const blocks: BlockSchema[] = portfolio.pages.flatMap((p) =>
        [...p.blocks].filter((b) => !b.hidden).sort((a, b) => a.order - b.order)
      );
      for (const b of blocks) {
        doc.moveDown(0.4);
        doc.font('Helvetica-Bold').fontSize(11).text(b.type.toUpperCase());
        doc.font('Helvetica').fontSize(9.5).text(JSON.stringify(b.content));
      }
    }
    doc.end();
  });

  return {
    portfolioId: payload.portfolioId,
    bytes: pdfBuffer.byteLength,
    status: 'completed',
  };
}

export async function processAssetOptimizationJob(payload: AssetOptimizationJobPayload): Promise<{
  assetId: string;
  publicId: string;
  optimized: boolean;
}> {
  return {
    assetId: payload.assetId,
    publicId: payload.publicId,
    optimized: true,
  };
}

export async function processAnalyticsRollupJob(payload: AnalyticsRollupJobPayload): Promise<{
  portfolioId: string;
  date: string;
  aggregated: boolean;
}> {
  return {
    portfolioId: payload.portfolioId,
    date: payload.date,
    aggregated: true,
  };
}

export async function processResumePdfJob(payload: ResumePdfJobPayload): Promise<{
  resumeId: string;
  atsMode: boolean;
  status: 'completed';
}> {
  return {
    resumeId: payload.resumeId,
    atsMode: Boolean(payload.atsMode),
    status: 'completed',
  };
}

export async function processResumeImportOcrJob(payload: ResumeImportOcrJobPayload): Promise<{
  importId: string;
  status: 'completed';
}> {
  return {
    importId: payload.importId,
    status: 'completed',
  };
}

export function startWorkers(redisUrl: string, concurrency = 5) {
  const connection = { url: redisUrl, maxRetriesPerRequest: null, enableOfflineQueue: false };

  const pdfWorker = new Worker(
    'pdf-ats-generation',
    async (job: Job<AtsPdfJobPayload>) => processAtsPdfJob(job.data),
    { connection, concurrency }
  );

  const resumePdfWorker = new Worker(
    'resume-pdf-export',
    async (job: Job<ResumePdfJobPayload>) => processResumePdfJob(job.data),
    { connection, concurrency }
  );

  const resumeOcrWorker = new Worker(
    'resume-import-ocr',
    async (job: Job<ResumeImportOcrJobPayload>) => processResumeImportOcrJob(job.data),
    { connection, concurrency }
  );

  const assetWorker = new Worker(
    'image-asset-optimization',
    async (job: Job<AssetOptimizationJobPayload>) => processAssetOptimizationJob(job.data),
    { connection, concurrency }
  );

  const analyticsWorker = new Worker(
    'analytics-rollup',
    async (job: Job<AnalyticsRollupJobPayload>) => processAnalyticsRollupJob(job.data),
    { connection, concurrency }
  );

  for (const w of [pdfWorker, resumePdfWorker, resumeOcrWorker, assetWorker, analyticsWorker]) {
    w.on('error', (err) => {
      console.error(`[PAGECRAFT WORKER:${w.name}] Connection error:`, err.message);
    });
  }

  return {
    workers: [pdfWorker, resumePdfWorker, resumeOcrWorker, assetWorker, analyticsWorker],
    async close() {
      await Promise.all([
        pdfWorker.close(),
        resumePdfWorker.close(),
        resumeOcrWorker.close(),
        assetWorker.close(),
        analyticsWorker.close(),
      ]);
    },
  };
}

const isEntrypoint =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  (process.argv[1].endsWith('worker/src/index.ts') ||
    process.argv[1].endsWith('worker\\src\\index.ts') ||
    process.argv[1].endsWith('worker/dist/index.js') ||
    process.argv[1].endsWith('worker\\dist\\index.js'));

if (isEntrypoint) {
  loadMonorepoEnv();
  const env = validateEnv(WorkerEnvSchema, {
    NODE_ENV: process.env.NODE_ENV || 'development',
    REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',
    CONCURRENCY: process.env.CONCURRENCY || 5,
  });

  console.log(`\x1b[33m[PAGECRAFT WORKER]\x1b[0m Starting BullMQ workers in ${env.NODE_ENV} mode...`);
  const runtime = startWorkers(env.REDIS_URL, env.CONCURRENCY ?? 5);
  console.log(`[PAGECRAFT WORKER] Active queues: ${registeredQueues.join(', ')}`);

  const handleShutdown = async (signal: string) => {
    console.log(`\nReceived ${signal}. Gracefully draining BullMQ worker pools...`);
    await runtime.close();
    process.exit(0);
  };

  process.on('SIGTERM', () => void handleShutdown('SIGTERM'));
  process.on('SIGINT', () => void handleShutdown('SIGINT'));
}
