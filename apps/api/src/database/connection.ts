import mongoose from 'mongoose';

export interface DatabaseConnectionConfig {
  uri?: string;
  maxPoolSize?: number;
  minPoolSize?: number;
  serverSelectionTimeoutMS?: number;
  socketTimeoutMS?: number;
}

let isInitialized = false;

const globalMongoState = globalThis as typeof globalThis & {
  __pagecraftConnectPromise?: Promise<typeof mongoose> | null;
};

function registerConnectionEvents(): void {
  if (isInitialized) return;
  isInitialized = true;

  mongoose.connection.on('connected', () => {
    console.log('\x1b[32m[MongoDB Atlas]\x1b[0m Successfully connected to database cluster');
  });

  mongoose.connection.on('error', (err) => {
    console.error('\x1b[31m[MongoDB Atlas Error]\x1b[0m Connection failure:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('\x1b[33m[MongoDB Atlas Warning]\x1b[0m Disconnected from database cluster');
  });

  mongoose.connection.on('reconnected', () => {
    console.log('\x1b[36m[MongoDB Atlas]\x1b[0m Reconnected to database cluster');
  });
}

/**
 * Connect to MongoDB Atlas with serverless-safe cached pooling and resilience configuration
 */
export async function connectToDatabase(
  uri?: string,
  options: mongoose.ConnectOptions = {}
): Promise<typeof mongoose> {
  const targetUri = uri || process.env.MONGODB_URI || 'mongodb://localhost:27017/pagecraft';
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

  registerConnectionEvents();

  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  if (globalMongoState.__pagecraftConnectPromise) {
    return globalMongoState.__pagecraftConnectPromise;
  }

  const defaultOptions: mongoose.ConnectOptions = {
    maxPoolSize: isServerless ? 10 : 20,
    minPoolSize: isServerless ? 0 : 5,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
    ...options,
  };

  globalMongoState.__pagecraftConnectPromise = mongoose
    .connect(targetUri, defaultOptions)
    .then((conn) => conn)
    .catch((err) => {
      globalMongoState.__pagecraftConnectPromise = null;
      throw err;
    });

  return globalMongoState.__pagecraftConnectPromise;
}

/**
 * Gracefully close database connection pool
 */
export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('[MongoDB Atlas] Connection pool closed successfully');
  }
}

/**
 * Check if MongoDB connection is active
 */
export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

/**
 * Get human-readable connection state
 */
export function getDatabaseConnectionState(): 'disconnected' | 'connected' | 'connecting' | 'disconnecting' {
  const states: Record<number, 'disconnected' | 'connected' | 'connecting' | 'disconnecting'> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return states[mongoose.connection.readyState] || 'disconnected';
}
