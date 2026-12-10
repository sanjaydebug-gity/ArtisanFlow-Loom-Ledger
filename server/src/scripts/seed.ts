import { connectToDatabase, disconnectDatabase } from '../db/connect.js';
import { ensureIndexes } from '../db/indexes.js';
import { runSeed } from './seedData.js';
import { logger } from '../config/logger.js';

async function main() {
  const args = new Set(process.argv.slice(2));
  const reset = args.has('--reset');
  const confirm = args.has('--confirm');

  await connectToDatabase();
  await ensureIndexes();
  const result = await runSeed({ reset, confirm });

  console.table(result.counts);
  console.log('\nDev Demo Credentials (password: Demo@1234):');
  console.log('  superadmin@artisanflow.demo | head.weaving@artisanflow.demo | head.pottery@artisanflow.demo');
  console.log('  sales@artisanflow.demo | procurement@artisanflow.demo | supervisor@artisanflow.demo');
  console.log('  qc@artisanflow.demo | accounts@artisanflow.demo | auditor@artisanflow.demo | buyer@artisanflow.demo');
  console.log('  Artisan PIN logins: mobile 9876543210..9876543219, PIN 1357');

  logger.info({ skipped: result.skipped }, 'Seed completed');
  await disconnectDatabase();
}

main().catch(async (err) => {
  console.error(err instanceof Error ? err.message : err);
  await disconnectDatabase().catch(() => null);
  process.exit(1);
});
