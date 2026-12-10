import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { runSeed, verifySeedConsistency } from '../src/scripts/seedData.js';
import { InvoiceModel, OrderModel, PaymentRunModel } from '../src/db/models/index.js';

let mongod: MongoMemoryServer;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri(), { dbName: 'artisanflow_test' });
  await runSeed({ reset: true, confirm: true });
  app = createApp();
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('ArtisanFlow Backend Integration & Security Suite', () => {
  it('verifies seed idempotency (second seed run creates zero duplicates) & consistency checks', async () => {
    const beforeOrders = await OrderModel.countDocuments();
    const res2 = await runSeed();
    expect(res2.skipped).toBe(true);
    const afterOrders = await OrderModel.countDocuments();
    expect(afterOrders).toBe(beforeOrders);
    await expect(verifySeedConsistency()).resolves.toBeUndefined();
  });

  it('returns db: connected on /api/v1/system/health', async () => {
    const res = await request(app).get('/api/v1/system/health');
    expect(res.status).toBe(200);
    expect(res.body.data.db).toBe('connected');
  });

  it('authenticates via password cookies, enforces clusterScope isolation, and detects refresh token reuse', async () => {
    // 1. Login as weaving cluster head (CL-01)
    const weaveLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'head.weaving@artisanflow.demo', password: 'Demo@1234' });
    expect(weaveLogin.status).toBe(200);
    const cookies = weaveLogin.headers['set-cookie'];
    expect(cookies).toBeDefined();

    const meRes = await request(app).get('/api/v1/auth/me').set('Cookie', cookies);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.clusterIds).toContain('CL-01');

    // 2. Login as pottery cluster head (CL-02) -> cannot read CL-01 orders (403)
    const potLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'head.pottery@artisanflow.demo', password: 'Demo@1234' });
    const potCookies = potLogin.headers['set-cookie'];
    const denied = await request(app)
      .get('/api/v1/orders?clusterId=CL-01')
      .set('Cookie', potCookies);
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('FORBIDDEN');

    // 3. Refresh rotation + reuse detection
    const refresh1 = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookies);
    expect(refresh1.status).toBe(200);
    // Replaying old refresh cookie must fail & revoke session family
    const replay = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookies);
    expect(replay.status).toBe(401);
  });

  it('handles OTP login and locks artisan PIN after 5 wrong attempts', async () => {
    const otpReq = await request(app).post('/api/v1/auth/otp/request').send({ mobile: '9876543210' });
    expect(otpReq.status).toBe(200);
    const otpCode = otpReq.body.data.devOtpHint;
    const otpVer = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ mobile: '9876543210', otp: otpCode });
    expect(otpVer.status).toBe(200);
    expect(otpVer.body.data.user.role).toBe('artisan');

    // Lock artisan PIN on 9876543219
    for (let i = 0; i < 5; i++) {
      await request(app).post('/api/v1/auth/pin/login').send({ mobile: '9876543219', pin: '9999' });
    }
    const lockedRes = await request(app)
      .post('/api/v1/auth/pin/login')
      .send({ mobile: '9876543219', pin: '1357' });
    expect(lockedRes.status).toBe(423);
    expect(lockedRes.body.error.code).toBe('ACCOUNT_LOCKED');
  });

  it('enforces Idempotency-Key replay on order creation, state machine transitions, and stock guard', async () => {
    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'superadmin@artisanflow.demo', password: 'Demo@1234' });
    const cookies = adminLogin.headers['set-cookie'];

    const idemKey = 'idem-order-key-001';
    const order1 = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', cookies)
      .set('Idempotency-Key', idemKey)
      .send({ clusterId: 'CL-01', customerId: 'CUST-001', productId: 'PROD-001', quantity: 5 });
    expect(order1.status).toBe(201);

    const order2 = await request(app)
      .post('/api/v1/orders')
      .set('Cookie', cookies)
      .set('Idempotency-Key', idemKey)
      .send({ clusterId: 'CL-01', customerId: 'CUST-001', productId: 'PROD-001', quantity: 5 });
    expect(order2.status).toBe(201);
    expect(order2.body.data.orderNumber).toBe(order1.body.data.orderNumber);

    // Invalid state transition Confirmed -> Closed directly
    const badTrans = await request(app)
      .post(`/api/v1/orders/${order1.body.data.id}/status`)
      .set('Cookie', cookies)
      .send({ status: 'Closed' });
    expect(badTrans.status).toBe(409);
    expect(badTrans.body.error.code).toBe('INVALID_STATE_TRANSITION');

    // Allocate payment on the generated invoice
    const inv = await InvoiceModel.findOne({ orderId: order1.body.data.id }).lean();
    expect(inv).toBeTruthy();
    const payRes = await request(app)
      .post('/api/v1/payments-received')
      .set('Cookie', cookies)
      .send({ invoiceId: inv!.id, amount: 100, mode: 'UPI' });
    expect(payRes.status).toBe(201);

    // Stock negative guard
    const badStock = await request(app)
      .post('/api/v1/stock-movements')
      .set('Cookie', cookies)
      .send({ materialId: 'MAT-001', type: 'issue', qty: 999999 });
    expect(badStock.status).toBe(409);
    expect(badStock.body.error.code).toBe('INSUFFICIENT_STOCK');
  });

  it('enforces segregation of duties on payment run approval > ₹50,000 and handles offline sync', async () => {
    const accountsLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'accounts@artisanflow.demo', password: 'Demo@1234' });
    const accCookies = accountsLogin.headers['set-cookie'];

    // Creator (USR-08) cannot self-approve PR-2026-002 (> ₹50,000)
    const selfApprove = await request(app)
      .post('/api/v1/payment-runs/PR-2026-002/approve')
      .set('Cookie', accCookies);
    expect(selfApprove.status).toBe(403);

    // Second approver (head.weaving) succeeds
    const headLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: 'head.weaving@artisanflow.demo', password: 'Demo@1234' });
    const headCookies = headLogin.headers['set-cookie'];

    const headApprove = await request(app)
      .post('/api/v1/payment-runs/PR-2026-002/approve')
      .set('Cookie', headCookies);
    expect(headApprove.status).toBe(200);
    expect(headApprove.body.data.status).toBe('Paid');
    const verifiedRun = await PaymentRunModel.findOne({ id: 'PR-2026-002' }).lean();
    expect(verifiedRun?.status).toBe('Paid');

    // Offline sync batch with normal item + conflict item
    const syncRes = await request(app)
      .post('/api/v1/sync')
      .set('Cookie', headCookies)
      .send({
        items: [
          { id: 'OFF-1', entityType: 'work_log', payload: { quantity: 2, pieceRate: 450 } },
          { id: 'OFF-2', entityType: 'work_log', payload: { quantity: 3, simulateConflict: true } },
        ],
      });
    expect(syncRes.status).toBe(200);
    expect(syncRes.body.data.results[0].status).toBe('synced');
    expect(syncRes.body.data.results[1].status).toBe('conflict');
  });
});
