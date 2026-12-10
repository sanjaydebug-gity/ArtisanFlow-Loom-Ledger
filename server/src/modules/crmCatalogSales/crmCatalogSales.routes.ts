import { Router } from 'express';
import { z } from 'zod';
import {
  ClusterModel,
  CustomerModel,
  InvoiceModel,
  LeadModel,
  OrderEventModel,
  OrderModel,
  PaymentAllocationModel,
  PaymentReceivedModel,
  ProductModel,
  QuotationModel,
  ReturnModel,
  WorkOrderModel,
} from '../../db/models/index.js';
import { requireAuth } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/rbac.js';
import { assertRecordClusterAccess, buildClusterQuery, clusterScope } from '../../middleware/clusterScope.js';
import { idempotency } from '../../middleware/idempotency.js';
import { validate } from '../../middleware/validate.js';
import { computeGstPaise, paiseToRupees, rupeesToPaise } from '../../utils/money.js';
import {
  serializeCustomer,
  serializeInvoice,
  serializeOrder,
  serializeProduct,
} from '../../utils/dto.js';
import { nextEntitySeq, nextInvoiceNumber, runInTransaction } from '../../utils/tx.js';
import { AppError, parsePagination, sendSuccess } from '../../utils/response.js';
import { streamSimplePdf } from '../../services/pdf.service.js';
import { callAiService } from '../../services/ai.client.js';

export const crmCatalogSalesRouter = Router();

const ORDER_ALLOWED_TRANSITIONS: Record<string, string[]> = {
  Draft: ['Confirmed', 'Cancelled', 'On Hold'],
  Confirmed: ['Materials Planned', 'In Production', 'Ready to Dispatch', 'Cancelled', 'On Hold'],
  'Materials Planned': ['In Production', 'Ready to Dispatch', 'On Hold', 'Cancelled'],
  'In Production': ['Quality Check', 'Ready to Dispatch', 'On Hold'],
  'Quality Check': ['Ready to Dispatch', 'In Production', 'On Hold'],
  'Ready to Dispatch': ['Dispatched', 'On Hold'],
  Dispatched: ['Delivered'],
  Delivered: ['Closed'],
  'On Hold': ['Confirmed', 'Materials Planned', 'In Production', 'Quality Check', 'Ready to Dispatch', 'Cancelled'],
  Closed: [],
  Cancelled: [],
};

// -------------------- CRM --------------------
crmCatalogSalesRouter.get('/customers', requireAuth, requirePermission('crm:read'), async (req, res) => {
  const rows = await CustomerModel.find().sort({ createdAt: -1 }).lean();
  return sendSuccess(res, rows.map(serializeCustomer));
});

crmCatalogSalesRouter.post(
  '/customers',
  requireAuth,
  requirePermission('crm:write'),
  validate({
    body: z.object({
      name: z.string().min(2),
      type: z.enum(['Individual', 'Retailer', 'Wholesaler', 'Exporter', 'Government', 'NGO']).default('Retailer'),
      state: z.string().default('Maharashtra'),
      city: z.string().default('Mumbai'),
      gstin: z.string().optional().default(''),
      email: z.string().optional().default('buyer@example.in'),
      phone: z.string().optional().default('9820012345'),
    }),
  }),
  async (req, res) => {
    const seq = await nextEntitySeq('CUSTOMER', await CustomerModel.countDocuments());
    const created = await CustomerModel.create({
      id: `CUST-${String(seq).padStart(3, '0')}`,
      ...req.body,
      createdBy: req.user!.id,
    });
    return sendSuccess(res, serializeCustomer(created.toObject()), undefined, 201);
  },
);

crmCatalogSalesRouter.get('/leads', requireAuth, clusterScope, async (req, res) => {
  const rows = await LeadModel.find(buildClusterQuery(req)).lean();
  return sendSuccess(
    res,
    rows.map((l) => ({
      ...l,
      estimatedValue: paiseToRupees(l.estimatedValuePaise ?? 0),
    })),
  );
});

crmCatalogSalesRouter.patch('/leads/:id/stage', requireAuth, requirePermission('crm:write'), async (req, res, next) => {
  try {
    const lead = await LeadModel.findOneAndUpdate(
      { id: req.params.id },
      { $set: { stage: String(req.body?.stage), lastActivityAt: new Date() } },
      { new: true },
    ).lean();
    if (!lead) throw new AppError('NOT_FOUND', 'Lead not found', 404);
    return sendSuccess(res, { ...lead, estimatedValue: paiseToRupees(lead.estimatedValuePaise ?? 0) });
  } catch (err) {
    next(err);
  }
});

// -------------------- CATALOG --------------------
crmCatalogSalesRouter.get('/products', requireAuth, clusterScope, requirePermission('catalog:read'), async (req, res) => {
  const rows = await ProductModel.find(buildClusterQuery(req)).lean();
  return sendSuccess(res, rows.map(serializeProduct));
});

crmCatalogSalesRouter.get('/products/:id', requireAuth, async (req, res, next) => {
  try {
    const p = await ProductModel.findOne({ $or: [{ id: req.params.id }, { slug: req.params.id }] }).lean();
    if (!p) throw new AppError('NOT_FOUND', 'Product not found', 404);
    return sendSuccess(res, serializeProduct(p));
  } catch (err) {
    next(err);
  }
});

crmCatalogSalesRouter.post(
  '/products',
  requireAuth,
  clusterScope,
  requirePermission('catalog:write'),
  validate({
    body: z.object({
      name: z.string().min(2),
      clusterId: z.string().default('CL-01'),
      category: z.string().default('Stole'),
      hsnCode: z.string().default('5007'),
      gstRatePercent: z.coerce.number().default(5),
      mrp: z.coerce.number().positive(),
      wholesalePrice: z.coerce.number().positive(),
      description: z.string().optional().default(''),
    }),
  }),
  async (req, res) => {
    const seq = await nextEntitySeq('PRODUCT', await ProductModel.countDocuments());
    const id = `PROD-${String(seq).padStart(3, '0')}`;
    const created = await ProductModel.create({
      id,
      slug: `${req.body.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${seq}`,
      clusterId: req.body.clusterId,
      craft: req.body.clusterId === 'CL-02' ? 'pottery' : req.body.clusterId === 'CL-03' ? 'woodcraft' : 'handloom',
      category: req.body.category,
      name: req.body.name,
      hsnCode: req.body.hsnCode,
      gstRatePercent: req.body.gstRatePercent,
      originVillage: 'Cluster Village',
      artisanCredit: 'Cluster Collective',
      giTags: ['GI Tagged'],
      lifecycle: 'active',
      baseCostPaise: rupeesToPaise(req.body.wholesalePrice * 0.45),
      laborCostPaise: rupeesToPaise(req.body.wholesalePrice * 0.35),
      overheadCostPaise: rupeesToPaise(req.body.wholesalePrice * 0.1),
      mrpPaise: rupeesToPaise(req.body.mrp),
      wholesalePricePaise: rupeesToPaise(req.body.wholesalePrice),
      unit: 'piece',
      description: req.body.description,
      imagePlaceholderColor: '#2E3A8C',
      variants: [
        {
          id: `${id}-V1`,
          sku: `AF-${req.body.clusterId.slice(-2)}-${String(seq).padStart(3, '0')}`,
          size: 'Standard',
          color: 'Natural',
          finish: 'Heritage',
          mrpPaise: rupeesToPaise(req.body.mrp),
          wholesalePricePaise: rupeesToPaise(req.body.wholesalePrice),
          stockAvailable: 20,
          stockReserved: 0,
        },
      ],
      createdBy: req.user!.id,
    });
    return sendSuccess(res, serializeProduct(created.toObject()), undefined, 201);
  },
);

crmCatalogSalesRouter.post('/products/:id/description/generate', requireAuth, async (req, res) => {
  const p = await ProductModel.findOne({ id: req.params.id }).lean();
  const ai = await callAiService(
    '/pricing/suggest',
    { productName: p?.name ?? 'Craft Product' },
    { confidence: 0.91 },
  );
  return sendSuccess(res, {
    en: `Handcrafted in ${p?.originVillage ?? 'the village'} by ${p?.artisanCredit ?? 'cluster artisans'}, this ${p?.name ?? 'piece'} honors certified heritage craftsmanship.`,
    hi: `${p?.originVillage ?? 'गाँव'} के कुशल कारीगरों द्वारा निर्मित प्रमाणित हस्तशिल्प उत्पाद।`,
    confidence: ai.confidence ?? 0.91,
    aiAvailable: ai.aiAvailable,
  });
});

// -------------------- QUOTATIONS & ORDERS --------------------
crmCatalogSalesRouter.get('/quotations', requireAuth, clusterScope, requirePermission('orders:read'), async (req, res) => {
  const rows = await QuotationModel.find(buildClusterQuery(req)).sort({ createdAt: -1 }).lean();
  return sendSuccess(
    res,
    rows.map((q) => ({
      ...q,
      totalAmount: paiseToRupees(q.totalAmountPaise ?? 0),
    })),
  );
});

crmCatalogSalesRouter.post('/quotations/:id/convert', requireAuth, requirePermission('orders:create'), async (req, res, next) => {
  try {
    const order = await runInTransaction(async (session) => {
      const q = await QuotationModel.findOne({ id: req.params.id }).session(session);
      if (!q) throw new AppError('NOT_FOUND', 'Quotation not found', 404);
      assertRecordClusterAccess(req, q.clusterId);
      if (q.status === 'converted') throw new AppError('CONFLICT', 'Quotation already converted', 409);

      q.status = 'converted';
      await q.save({ session: session ?? undefined });

      const seq = await nextEntitySeq('ORDER', await OrderModel.countDocuments().session(session), session);
      const orderId = `ORD-${String(seq).padStart(4, '0')}`;
      const orderNumber = `AF-2026-${String(seq).padStart(4, '0')}`;

      const totalPaise = q.totalAmountPaise ?? 0;
      const subtotalPaise = Math.round(totalPaise / 1.05);
      const igstPaise = totalPaise - subtotalPaise;

      const [created] = await OrderModel.create(
        [
          {
            id: orderId,
            orderNumber,
            clusterId: q.clusterId,
            customerId: q.customerId,
            customerName: q.customerName,
            customerState: 'Maharashtra',
            status: 'Confirmed',
            priority: 'normal',
            riskLevel: 'green',
            orderDate: new Date(),
            dueDate: new Date(Date.now() + 14 * 86400_000),
            subtotalPaise,
            cgstPaise: 0,
            sgstPaise: 0,
            igstPaise,
            totalAmountPaise: totalPaise,
            paidAmountPaise: 0,
            paymentStatus: 'unpaid',
            lines: q.lines,
            createdBy: req.user!.id,
          },
        ],
        { session: session ?? undefined },
      );

      await OrderEventModel.create(
        [{ orderId, status: 'Confirmed', note: `Converted from quotation ${q.quoteNumber}`, actorId: req.user!.id }],
        { session: session ?? undefined },
      );

      return created.toObject();
    });

    return sendSuccess(res, serializeOrder(order), undefined, 201);
  } catch (err) {
    next(err);
  }
});

crmCatalogSalesRouter.get('/orders', requireAuth, clusterScope, requirePermission('orders:read'), async (req, res) => {
  const { page, limit, skip, sort } = parsePagination(req.query as Record<string, unknown>);
  const filter = buildClusterQuery(req);
  if (typeof req.query.status === 'string') filter.status = req.query.status;
  if (typeof req.query.q === 'string' && req.query.q.trim()) {
    filter.$or = [
      { orderNumber: { $regex: req.query.q.trim(), $options: 'i' } },
      { customerName: { $regex: req.query.q.trim(), $options: 'i' } },
    ];
  }
  const [rows, total] = await Promise.all([
    OrderModel.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    OrderModel.countDocuments(filter),
  ]);
  return sendSuccess(res, rows.map(serializeOrder), { page, limit, total });
});

crmCatalogSalesRouter.get('/orders/:id', requireAuth, requirePermission('orders:read'), async (req, res, next) => {
  try {
    const order = await OrderModel.findOne({ $or: [{ id: req.params.id }, { orderNumber: req.params.id }] }).lean();
    if (!order) throw new AppError('NOT_FOUND', 'Order not found', 404);
    assertRecordClusterAccess(req, order.clusterId);
    return sendSuccess(res, serializeOrder(order));
  } catch (err) {
    next(err);
  }
});

crmCatalogSalesRouter.post(
  '/orders',
  requireAuth,
  clusterScope,
  requirePermission('orders:create'),
  idempotency({ required: false }),
  validate({
    body: z.object({
      clusterId: z.string().default('CL-01'),
      customerId: z.string(),
      productId: z.string(),
      quantity: z.coerce.number().int().positive(),
      priority: z.enum(['normal', 'high', 'urgent']).default('normal'),
      dueDate: z.string().optional(),
    }),
  }),
  async (req, res, next) => {
    try {
      const created = await runInTransaction(async (session) => {
        const [cluster, customer, prod] = await Promise.all([
          ClusterModel.findOne({ id: req.body.clusterId }).session(session).lean(),
          CustomerModel.findOne({ id: req.body.customerId }).session(session).lean(),
          ProductModel.findOne({ id: req.body.productId }).session(session).lean(),
        ]);
        if (!cluster || !customer || !prod) {
          throw new AppError('NOT_FOUND', 'Cluster, customer, or product not found', 404);
        }

        const variant = prod.variants?.[0];
        const unitPricePaise = variant?.wholesalePricePaise ?? prod.wholesalePricePaise ?? 100000;
        const subtotalPaise = req.body.quantity * unitPricePaise;
        const gst = computeGstPaise({
          taxablePaise: subtotalPaise,
          gstRatePercent: prod.gstRatePercent ?? 5,
          clusterState: cluster.state,
          buyerState: customer.state ?? 'Maharashtra',
          isExport: customer.state === 'Export',
        });

        const seq = await nextEntitySeq('ORDER', await OrderModel.countDocuments().session(session), session);
        const orderId = `ORD-${String(seq).padStart(4, '0')}`;
        const orderNumber = `AF-2026-${String(seq).padStart(4, '0')}`;

        const [orderDoc] = await OrderModel.create(
          [
            {
              id: orderId,
              orderNumber,
              clusterId: cluster.id,
              customerId: customer.id,
              customerName: customer.name,
              customerState: customer.state,
              isExport: customer.state === 'Export',
              status: 'Confirmed',
              priority: req.body.priority,
              riskLevel: 'green',
              orderDate: new Date(),
              dueDate: req.body.dueDate ? new Date(req.body.dueDate) : new Date(Date.now() + 14 * 86400_000),
              subtotalPaise: gst.taxablePaise,
              cgstPaise: gst.cgstPaise,
              sgstPaise: gst.sgstPaise,
              igstPaise: gst.igstPaise,
              totalAmountPaise: gst.grandTotalPaise,
              paidAmountPaise: 0,
              paymentStatus: 'unpaid',
              lines: [
                {
                  id: `OL-${seq}-1`,
                  productId: prod.id,
                  productName: prod.name,
                  sku: variant?.sku ?? prod.id,
                  variantLabel: `${variant?.size ?? 'Standard'} • ${variant?.color ?? 'Natural'}`,
                  quantity: req.body.quantity,
                  unitPricePaise,
                  gstRatePercent: prod.gstRatePercent,
                  lineTotalPaise: subtotalPaise,
                  productionProgressPct: 0,
                },
              ],
              createdBy: req.user!.id,
            },
          ],
          { session: session ?? undefined },
        );

        await OrderEventModel.create(
          [{ orderId, status: 'Confirmed', note: 'Order confirmed; work order & GST invoice generated', actorId: req.user!.id }],
          { session: session ?? undefined },
        );

        // Generate linked Work Order
        const woSeq = await nextEntitySeq('WORK_ORDER', await WorkOrderModel.countDocuments().session(session), session);
        await WorkOrderModel.create(
          [
            {
              id: `WO-${String(woSeq).padStart(4, '0')}`,
              woNumber: `WO-26-${String(woSeq).padStart(4, '0')}`,
              orderId,
              orderNumber,
              clusterId: cluster.id,
              productId: prod.id,
              productName: prod.name,
              targetQty: req.body.quantity,
              completedQty: 0,
              scrapQty: 0,
              currentStage: cluster.craft === 'pottery' ? 'Carving & Shaping' : 'Weaving',
              assignedArtisanIds: ['ART-001'],
              assignedArtisanNames: ['Meenakshi Sundaram'],
              workstation: `${cluster.craft.toUpperCase()}-STN-1`,
              startDate: new Date(),
              dueDate: new Date(Date.now() + 12 * 86400_000),
              pieceRatePerUnitPaise: Math.round((prod.laborCostPaise ?? 30000) / 2),
              status: 'Planned',
              priority: req.body.priority,
            },
          ],
          { session: session ?? undefined },
        );

        // Atomic GST Invoice Numbering INV/{FY}/{seq}
        const { invoiceNumber, financialYear } = await nextInvoiceNumber(session);
        await InvoiceModel.create(
          [
            {
              id: `INV-${String(seq).padStart(4, '0')}`,
              invoiceNumber,
              financialYear,
              orderId,
              orderNumber,
              clusterId: cluster.id,
              customerId: customer.id,
              customerName: customer.name,
              customerGstin: customer.gstin,
              issueDate: new Date(),
              dueDate: new Date(Date.now() + 30 * 86400_000),
              taxType: gst.taxType,
              subtotalPaise: gst.taxablePaise,
              cgstPaise: gst.cgstPaise,
              sgstPaise: gst.sgstPaise,
              igstPaise: gst.igstPaise,
              totalAmountPaise: gst.grandTotalPaise,
              paidAmountPaise: 0,
              status: 'issued',
              ewayBillNo: gst.grandTotalPaise >= 5_000_000 ? `EWB${Date.now().toString().slice(-10)}` : undefined,
              createdBy: req.user!.id,
            },
          ],
          { session: session ?? undefined },
        );

        await ClusterModel.updateOne(
          { id: cluster.id },
          { $inc: { activeOrdersCount: 1 } },
          { session: session ?? undefined },
        );

        return orderDoc.toObject();
      });

      return sendSuccess(res, serializeOrder(created), undefined, 201);
    } catch (err) {
      next(err);
    }
  },
);

crmCatalogSalesRouter.post(
  '/orders/:id/status',
  requireAuth,
  requirePermission('orders:edit'),
  async (req, res, next) => {
    try {
      const nextStatus = String(req.body?.status ?? '');
      const order = await OrderModel.findOne({ id: req.params.id });
      if (!order) throw new AppError('NOT_FOUND', 'Order not found', 404);
      assertRecordClusterAccess(req, order.clusterId);

      const allowed = ORDER_ALLOWED_TRANSITIONS[order.status] ?? [];
      if (!allowed.includes(nextStatus)) {
        throw new AppError(
          'INVALID_STATE_TRANSITION',
          `Cannot transition order from '${order.status}' to '${nextStatus}'`,
          409,
        );
      }
      order.status = nextStatus;
      order.updatedBy = req.user!.id;
      await order.save();
      await OrderEventModel.create({ orderId: order.id, status: nextStatus, actorId: req.user!.id });
      return sendSuccess(res, serializeOrder(order.toObject()));
    } catch (err) {
      next(err);
    }
  },
);

// -------------------- INVOICES & PAYMENTS RECEIVED --------------------
crmCatalogSalesRouter.get('/invoices', requireAuth, clusterScope, requirePermission('invoices:read'), async (req, res) => {
  const rows = await InvoiceModel.find(buildClusterQuery(req)).sort({ createdAt: -1 }).lean();
  return sendSuccess(res, rows.map(serializeInvoice));
});

crmCatalogSalesRouter.get('/invoices/:id/pdf', requireAuth, async (req, res, next) => {
  try {
    const inv = await InvoiceModel.findOne({ id: req.params.id }).lean();
    if (!inv) throw new AppError('NOT_FOUND', 'Invoice not found', 404);
    assertRecordClusterAccess(req, inv.clusterId);
    streamSimplePdf(res, `${inv.invoiceNumber.replace(/\//g, '-')}.pdf`, `Tax Invoice ${inv.invoiceNumber}`, [
      { label: 'Order #', value: inv.orderNumber ?? '' },
      { label: 'Buyer', value: `${inv.customerName} (GSTIN: ${inv.customerGstin || 'N/A'})` },
      { label: 'Tax Type', value: inv.taxType },
      { label: 'Subtotal', value: `INR ${paiseToRupees(inv.subtotalPaise).toFixed(2)}` },
      { label: 'CGST + SGST', value: `INR ${paiseToRupees(inv.cgstPaise + inv.sgstPaise).toFixed(2)}` },
      { label: 'IGST', value: `INR ${paiseToRupees(inv.igstPaise).toFixed(2)}` },
      { label: 'Grand Total', value: `INR ${paiseToRupees(inv.totalAmountPaise).toFixed(2)}` },
      { label: 'Paid', value: `INR ${paiseToRupees(inv.paidAmountPaise).toFixed(2)}` },
    ]);
  } catch (err) {
    next(err);
  }
});

crmCatalogSalesRouter.post(
  '/payments-received',
  requireAuth,
  requirePermission('invoices:write'),
  idempotency({ required: false }),
  validate({
    body: z.object({
      invoiceId: z.string(),
      amount: z.coerce.number().positive(),
      mode: z.string().default('UPI'),
    }),
  }),
  async (req, res, next) => {
    try {
      const updatedInv = await runInTransaction(async (session) => {
        const inv = await InvoiceModel.findOne({ id: req.body.invoiceId }).session(session);
        if (!inv) throw new AppError('NOT_FOUND', 'Invoice not found', 404);
        assertRecordClusterAccess(req, inv.clusterId);

        const amountPaise = rupeesToPaise(req.body.amount);
        const remaining = inv.totalAmountPaise - inv.paidAmountPaise;
        if (amountPaise > remaining) {
          throw new AppError('CONFLICT', 'Payment allocation exceeds remaining invoice balance', 409);
        }

        const payId = `PAYREC-${Date.now()}`;
        await PaymentReceivedModel.create(
          [
            {
              id: payId,
              clusterId: inv.clusterId,
              customerId: inv.customerId,
              invoiceId: inv.id,
              amountPaise,
              mode: req.body.mode,
              createdBy: req.user!.id,
            },
          ],
          { session: session ?? undefined },
        );

        await PaymentAllocationModel.create(
          [{ paymentId: payId, invoiceId: inv.id, allocatedPaise: amountPaise }],
          { session: session ?? undefined },
        );

        inv.paidAmountPaise += amountPaise;
        inv.status = inv.paidAmountPaise >= inv.totalAmountPaise ? 'paid' : 'partial';
        await inv.save({ session: session ?? undefined });

        if (inv.orderId) {
          await OrderModel.updateOne(
            { id: inv.orderId },
            {
              $inc: { paidAmountPaise: amountPaise },
              $set: { paymentStatus: inv.status === 'paid' ? 'paid' : 'partial' },
            },
            { session: session ?? undefined },
          );
        }

        return inv.toObject();
      });

      return sendSuccess(res, serializeInvoice(updatedInv), undefined, 201);
    } catch (err) {
      next(err);
    }
  },
);

crmCatalogSalesRouter.get('/returns', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await ReturnModel.find(buildClusterQuery(req)).lean());
});
