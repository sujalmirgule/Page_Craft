import { Queue } from 'bullmq';
import { Redis } from 'ioredis';

export const QUEUE_NAMES = {
  PDF_ATS: 'pdf-ats-generation',
  RESUME_PDF: 'resume-pdf-export',
  RESUME_IMPORT_OCR: 'resume-import-ocr',
  ASSET_OPT: 'image-asset-optimization',
  ANALYTICS: 'analytics-rollup',
} as const;

let sharedRedis: Redis | null = null;
const queues = new Map<string, Queue>();

function getRedisConnection(): Redis | null {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  if (!sharedRedis) {
    sharedRedis = new Redis(url, {
      maxRetriesPerRequest: null,
      lazyConnect: true,
      enableOfflineQueue: false,
    });
    sharedRedis.on('error', () => {
      // Suppress unhandled error events when Redis is offline; status reflects actual state
    });
  }
  return sharedRedis;
}

export async function isRedisReady(): Promise<boolean> {
  const conn = getRedisConnection();
  if (!conn) return false;
  try {
    if (conn.status !== 'ready') {
      await conn.connect();
    }
    const pong = await conn.ping();
    return pong === 'PONG';
  } catch {
    return false;
  }
}

export function getQueue(queueName: string): Queue | null {
  const url = process.env.REDIS_URL;
  if (!url) return null;
  if (!queues.has(queueName)) {
    queues.set(
      queueName,
      new Queue(queueName, {
        connection: { url, maxRetriesPerRequest: null, enableOfflineQueue: false },
      })
    );
  }
  return queues.get(queueName)!;
}

export async function dispatchBackgroundJob(
  queueName: (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES],
  jobName: string,
  data: Record<string, any>
): Promise<{ queued: boolean; bullJobId?: string; reason?: string }> {
  const ready = await isRedisReady();
  if (!ready) {
    return {
      queued: false,
      reason: 'Redis/BullMQ broker is not connected on REDIS_URL',
    };
  }

  const queue = getQueue(queueName);
  if (!queue) {
    return { queued: false, reason: 'Queue unavailable' };
  }

  const job = await queue.add(jobName, data, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: 50,
    removeOnFail: 100,
  });

  return {
    queued: true,
    bullJobId: job.id,
  };
}

export async function closeQueueConnections(): Promise<void> {
  for (const q of queues.values()) {
    await q.close().catch(() => {});
  }
  queues.clear();
  if (sharedRedis) {
    await sharedRedis.quit().catch(() => {});
    sharedRedis = null;
  }
}
