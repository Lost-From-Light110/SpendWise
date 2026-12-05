import mongoose from 'mongoose';
import { env } from './env.js';

const READY_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

export function getDBStatus() {
  const readyState = mongoose.connection.readyState;
  return {
    state: READY_STATES[readyState] || 'unknown',
    connected: readyState === 1,
    configured: Boolean(env.mongodbUri),
  };
}

export async function connectDB() {
  if (!env.mongodbUri) {
    console.warn(
      '[DB] MONGODB_URI is not configured in server/.env. Running without a live database connection.'
    );
    return false;
  }

  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 8000,
    });
    console.log(`[DB] Connected to MongoDB (${mongoose.connection.host})`);
    return true;
  } catch (error) {
    console.error(`[DB] MongoDB connection failed: ${error.message}`);
    if (env.isProduction) {
      throw error;
    }
    return false;
  }
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
