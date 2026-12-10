import * as models from './models/index.js';
import { logger } from '../config/logger.js';

export async function ensureIndexes(): Promise<void> {
  const entries = (Object.values(models) as Array<{ createIndexes?: () => Promise<void> }>).filter(
    (m) => Boolean(m && typeof m.createIndexes === 'function'),
  );

  const batchSize = 20;
  for (let i = 0; i < entries.length; i += batchSize) {
    const batch = entries.slice(i, i + batchSize);
    await Promise.all(batch.map((m) => m.createIndexes!()));
  }
  logger.info(`Ensured indexes across ${entries.length} Mongoose models`);
}
