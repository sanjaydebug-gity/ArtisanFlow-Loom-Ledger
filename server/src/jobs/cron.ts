import cron from 'node-cron';
import { logger } from '../config/logger.js';
import { MaterialModel } from '../db/models/index.js';

export function startScheduledJobs() {
  // Run every hour to check low-stock & expiry alerts
  cron.schedule('0 * * * *', async () => {
    try {
      const lowCount = await MaterialModel.countDocuments({ lowStock: true });
      const expCount = await MaterialModel.countDocuments({ expiryAlert: { $exists: true, $ne: null } });
      logger.info({ lowCount, expCount }, 'Hourly inventory reorder & expiry scan complete');
    } catch (err) {
      logger.warn({ err }, 'Cron inventory scan skipped');
    }
  });
}
