import mongoose from 'mongoose';
import { getEnv, maskMongoUri } from '../config/env.js';
import { logger } from '../config/logger.js';

export async function connectToDatabase(overrideUri?: string): Promise<typeof mongoose> {
  const env = getEnv();
  const uri = overrideUri || env.MONGODB_URI;

  if (
    !uri ||
    uri.includes('<DB_USER>') ||
    uri.includes('<DB_PASSWORD>') ||
    uri.includes('<db_password>') ||
    uri.includes('<CLUSTER_HOST>')
  ) {
    const masked = maskMongoUri(uri);
    throw new Error(
      `MONGODB_URI is missing or still contains placeholders (${masked}). Configure server/.env with your MongoDB Atlas URI before starting the server or seed.`,
    );
  }

  mongoose.set('strictQuery', true);

  mongoose.connection.on('error', (err) => {
    logger.error({ err: err.message }, 'MongoDB connection error');
  });

  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected');
  });

  await mongoose.connect(uri, {
    dbName: env.MONGODB_DB_NAME,
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 10_000,
    socketTimeoutMS: 45_000,
    autoIndex: env.NODE_ENV !== 'production',
  });

  if (mongoose.connection.db) {
    await mongoose.connection.db.admin().ping();
    const host = mongoose.connection.host;
    const dbName = mongoose.connection.name;
    logger.info(`MongoDB Atlas connected: ${host}/${dbName}`);
  }

  return mongoose;
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
