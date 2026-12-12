import mongoose from 'mongoose';
import { env } from './env.ts';
import { logger } from './logger.ts';

let mongoStatus: 'connected' | 'disconnected' | 'fallback' = 'disconnected';
let mongoLastError = '';

export async function connectDB(): Promise<boolean> {
  if (!env.mongoUrl) {
    mongoStatus = 'fallback';
    mongoLastError = 'MONGO_URL not set; running with in-memory fallback store';
    logger.warn('MONGO_URL is not configured. Using local in-memory workspace store.');
    return false;
  }

  try {
    mongoose.set('strictQuery', true);
    mongoose.set('sanitizeFilter', true);
    await mongoose.connect(env.mongoUrl, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 20000,
    });
    mongoStatus = 'connected';
    mongoLastError = '';
    logger.info('Connected to MongoDB Atlas');
    return true;
  } catch (err) {
    mongoStatus = 'fallback';
    mongoLastError = err instanceof Error ? err.message : 'MongoDB connection failed';
    logger.warn(`MongoDB connection unavailable (${mongoLastError}). Using resilient fallback store.`);
    return false;
  }
}

export function isMongoConnected(): boolean {
  return mongoStatus === 'connected' && mongoose.connection.readyState === 1;
}

export function getMongoHealth(): { status: string; detail: string } {
  if (isMongoConnected()) {
    return { status: 'connected', detail: 'MongoDB Atlas connected' };
  }
  return {
    status: mongoStatus,
    detail: mongoLastError || 'Using in-memory workspace store',
  };
}
