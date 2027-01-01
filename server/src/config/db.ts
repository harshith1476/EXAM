import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

dns.setServers(['8.8.8.8', '1.1.1.1']);

let isConnected = false;

/**
 * Connects to MongoDB Atlas reusing a single connection pool.
 */
export async function connectDB(): Promise<void> {
  if (isConnected || mongoose.connection.readyState === 1) {
    return;
  }

  mongoose.set('strictQuery', true);

  await mongoose.connect(env.MONGODB_URI, {
    maxPoolSize: 50,
    minPoolSize: 5,
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
  });

  isConnected = true;
  console.log('Connected to MongoDB Atlas');

  // Drop legacy unique index on attempts so students can take different sets (e.g. SET A and SET B)
  try {
    await mongoose.connection.collection('attempts').dropIndex('examId_1_studentId_1');
    console.log('Dropped legacy index attempts.examId_1_studentId_1');
  } catch {
    // Index does not exist or already dropped
  }
}
