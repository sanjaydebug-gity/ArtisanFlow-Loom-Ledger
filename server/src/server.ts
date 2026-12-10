import http from 'node:http';
import { getEnv } from './config/env.js';
import { logger } from './config/logger.js';
import { connectToDatabase } from './db/connect.js';
import { ensureIndexes } from './db/indexes.js';
import { createApp } from './app.js';
import { attachSockets } from './sockets/index.js';
import { startScheduledJobs } from './jobs/cron.js';

async function main() {
  const env = getEnv();
  await connectToDatabase();
  await ensureIndexes();

  const app = createApp();
  const server = http.createServer(app);
  attachSockets(server);
  startScheduledJobs();

  server.listen(env.PORT, '0.0.0.0', () => {
    logger.info(`ArtisanFlow API listening on http://0.0.0.0:${env.PORT} (Swagger: /api/docs)`);
  });
}

main().catch((err) => {
  logger.error({ err: err instanceof Error ? err.message : String(err) }, 'Fatal server startup error');
  process.exit(1);
});
