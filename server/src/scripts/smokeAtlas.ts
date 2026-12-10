import { connectToDatabase, disconnectDatabase } from '../db/connect.js';
import { OrderModel } from '../db/models/index.js';

async function main() {
  await connectToDatabase();
  const sampleOrder = await OrderModel.findOne().select('orderNumber status').lean();
  if (!sampleOrder) {
    throw new Error('Connected to Atlas, but no seeded orders were found. Run `npm run seed` first.');
  }
  console.log(`OK (${sampleOrder.orderNumber}: ${sampleOrder.status})`);
  await disconnectDatabase();
}

main().catch(async (err) => {
  console.error(err instanceof Error ? err.message : err);
  await disconnectDatabase().catch(() => null);
  process.exit(1);
});
