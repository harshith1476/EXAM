import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

dns.setServers(['8.8.8.8', '1.1.1.1']);

let listenersAttached = false;

export function isDbConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

function attachListeners(): void {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('connected', () => {
    console.log('[DB] MongoDB Atlas connected');
  });
  mongoose.connection.on('reconnected', () => {
    console.log('[DB] MongoDB Atlas reconnected');
  });
  mongoose.connection.on('disconnected', () => {
    console.warn('[DB] MongoDB Atlas disconnected');
  });
  mongoose.connection.on('error', (err) => {
    console.error('[DB] MongoDB error:', err.message);
  });
}

/**
 * Connects to MongoDB Atlas reusing a single connection pool with
 * exponential backoff + jitter retry and ping verification.
 */
export async function connectDB(maxRetries = 5): Promise<void> {
  if (isDbConnected()) {
    return;
  }

  attachListeners();
  mongoose.set('strictQuery', true);

  let attempt = 0;
  while (attempt < maxRetries) {
    attempt++;
    try {
      await mongoose.connect(env.MONGODB_URI, {
        maxPoolSize: 50,
        minPoolSize: 5,
        serverSelectionTimeoutMS: 15000,
        connectTimeoutMS: 15000,
        socketTimeoutMS: 45000,
        heartbeatFrequencyMS: 10000,
      });

      // Verify connectivity with a real database operation
      await mongoose.connection.db!.admin().ping();
      console.log('Connected to MongoDB Atlas');

      // Drop legacy unique index on attempts if present
      try {
        await mongoose.connection.collection('attempts').dropIndex('examId_1_studentId_1');
        console.log('Dropped legacy index attempts.examId_1_studentId_1');
      } catch {
        // Index already dropped or does not exist
      }
      return;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[DB] Connection attempt ${attempt}/${maxRetries} failed: ${msg}`);
      if (attempt >= maxRetries) {
        throw err;
      }
      const baseDelay = Math.min(1000 * 2 ** (attempt - 1), 16000);
      const jitter = Math.floor(Math.random() * 500);
      await new Promise((r) => setTimeout(r, baseDelay + jitter));
    }
  }
}
