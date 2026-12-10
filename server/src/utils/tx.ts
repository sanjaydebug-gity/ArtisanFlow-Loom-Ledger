import mongoose, { type ClientSession } from 'mongoose';
import { CounterModel } from '../db/models/index.js';
import { getIndianFiscalYear } from './dates.js';

export async function runInTransaction<T>(
  fn: (session: ClientSession | null) => Promise<T>,
): Promise<T> {
  try {
    const session = await mongoose.startSession();
    try {
      let result!: T;
      await session.withTransaction(async () => {
        result = await fn(session);
      });
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('Transaction numbers are only allowed') || msg.includes('replica set')) {
        return await fn(null);
      }
      throw err;
    } finally {
      await session.endSession();
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('Transaction numbers are only allowed') || msg.includes('replica set')) {
      return await fn(null);
    }
    throw err;
  }
}

export async function nextInvoiceNumber(session: ClientSession | null = null): Promise<{
  invoiceNumber: string;
  financialYear: string;
}> {
  const fy = getIndianFiscalYear();
  const counterKey = `INV:${fy}`;
  const doc = await CounterModel.findOneAndUpdate(
    { key: counterKey },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, session: session ?? undefined },
  );
  const seqStr = String(doc.seq).padStart(4, '0');
  return { invoiceNumber: `INV/${fy}/${seqStr}`, financialYear: fy };
}

/** Atomically allocates a monotonic integer sequence >= `currentCount + 1`. */
export async function nextEntitySeq(
  counterKey: string,
  currentCount: number,
  session: ClientSession | null = null,
): Promise<number> {
  await CounterModel.updateOne(
    { key: counterKey },
    { $max: { seq: currentCount } },
    { upsert: true, session: session ?? undefined },
  );
  const doc = await CounterModel.findOneAndUpdate(
    { key: counterKey },
    { $inc: { seq: 1 } },
    { new: true, session: session ?? undefined },
  );
  return doc!.seq;
}
