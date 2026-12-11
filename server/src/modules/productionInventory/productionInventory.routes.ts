import { Router } from 'express';
import { z } from 'zod';
import {
  CycleCountModel,
  DyeBatchModel,
  GoodsReceiptModel,
  KilnBatchModel,
  MachineModel,
  MaterialLotModel,
  MaterialModel,
  PurchaseOrderModel,
  ReorderRuleModel,
  RfqModel,
  StockAdjustmentModel,
  StockItemModel,
  StockMovementModel,
  SupplierInvoiceModel,
  SupplierModel,
  TransferModel,
  WarehouseModel,
  WastageModel,
  WorkflowModel,
  WorkOrderModel,
} from '../../db/models/index.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireAnyPermission, requirePermission } from '../../middleware/rbac.js';
import { assertRecordClusterAccess, buildClusterQuery, clusterScope } from '../../middleware/clusterScope.js';
import { idempotency } from '../../middleware/idempotency.js';
import { validate } from '../../middleware/validate.js';
import { paiseToRupees, rupeesToPaise } from '../../utils/money.js';
import { serializeWorkOrder } from '../../utils/dto.js';
import { runInTransaction } from '../../utils/tx.js';
import { AppError, parsePagination, sendSuccess } from '../../utils/response.js';

export const productionInventoryRouter = Router();

function serializeMaterial(m: Record<string, any>) {
  return {
    ...m,
    unitCost: paiseToRupees(m.unitCostPaise ?? 0),
  };
}

function serializePo(p: Record<string, any>) {
  return {
    ...p,
    totalAmount: paiseToRupees(p.totalAmountPaise ?? 0),
    orderDate: p.orderDate instanceof Date ? p.orderDate.toISOString() : p.orderDate,
    expectedDate: p.expectedDate instanceof Date ? p.expectedDate.toISOString() : p.expectedDate,
    items: (p.items ?? []).map((it: Record<string, any>) => ({
      ...it,
      unitPrice: it.unitPricePaise !== undefined ? paiseToRupees(it.unitPricePaise) : it.unitPrice,
    })),
  };
}

// -------------------- SUPPLIERS & PROCUREMENT --------------------
productionInventoryRouter.get('/suppliers', requireAuth, requirePermission('procurement:read'), async (req, res) => {
  const { page, limit, skip, sort } = parsePagination(req.query as Record<string, unknown>);
  const [rows, total] = await Promise.all([
    SupplierModel.find().sort(sort).skip(skip).limit(limit).lean(),
    SupplierModel.countDocuments(),
  ]);
  return sendSuccess(res, rows, { page, limit, total });
});

productionInventoryRouter.get('/rfqs', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await RfqModel.find(buildClusterQuery(req)).lean());
});

productionInventoryRouter.get('/purchase-orders', requireAuth, clusterScope, requirePermission('procurement:read'), async (req, res) => {
  const rows = await PurchaseOrderModel.find(buildClusterQuery(req)).sort({ createdAt: -1 }).lean();
  return sendSuccess(res, rows.map(serializePo));
});

productionInventoryRouter.post(
  '/purchase-orders',
  requireAuth,
  clusterScope,
  requirePermission('procurement:write'),
  validate({
    body: z.object({
      clusterId: z.string().default('CL-01'),
      supplierId: z.string(),
      materialId: z.string(),
      qty: z.coerce.number().positive(),
    }),
  }),
  async (req, res, next) => {
    try {
      const [sup, mat] = await Promise.all([
        SupplierModel.findOne({ id: req.body.supplierId }).lean(),
        MaterialModel.findOne({ id: req.body.materialId }).lean(),
      ]);
      if (!sup || !mat) throw new AppError('NOT_FOUND', 'Supplier or material not found', 404);
      const totalAmountPaise = Math.round(req.body.qty * (mat.unitCostPaise ?? 0));
      const requiresHeadApproval = totalAmountPaise > 5_000_000; // ₹50,000
      const count = await PurchaseOrderModel.countDocuments();
      const created = await PurchaseOrderModel.create({
        id: `PO-${String(count + 1).padStart(4, '0')}`,
        poNumber: `PO-AF-26-${String(count + 1).padStart(3, '0')}`,
        clusterId: req.body.clusterId || mat.clusterId,
        supplierId: sup.id,
        supplierName: sup.name,
        status: requiresHeadApproval ? 'Pending Approval' : 'Sent',
        orderDate: new Date(),
        expectedDate: new Date(Date.now() + (sup.leadTimeDays ?? 7) * 86400_000),
        totalAmountPaise,
        requiresHeadApproval,
        items: [
          {
            materialId: mat.id,
            materialName: mat.name,
            qty: req.body.qty,
            unit: mat.unit,
            unitPricePaise: mat.unitCostPaise,
          },
        ],
        createdBy: req.user!.id,
      });
      return sendSuccess(res, serializePo(created.toObject()), undefined, 201);
    } catch (err) {
      next(err);
    }
  },
);

productionInventoryRouter.post(
  '/purchase-orders/:id/approve',
  requireAuth,
  requirePermission('procurement:approve'),
  async (req, res, next) => {
    try {
      const po = await PurchaseOrderModel.findOne({ id: req.params.id });
      if (!po) throw new AppError('NOT_FOUND', 'Purchase order not found', 404);
      assertRecordClusterAccess(req, po.clusterId);
      po.status = 'Sent';
      po.updatedBy = req.user!.id;
      await po.save();
      return sendSuccess(res, serializePo(po.toObject()));
    } catch (err) {
      next(err);
    }
  },
);

productionInventoryRouter.get('/goods-receipts', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await GoodsReceiptModel.find(buildClusterQuery(req)).lean());
});

productionInventoryRouter.get('/supplier-invoices', requireAuth, async (_req, res) => {
  const rows = await SupplierInvoiceModel.find().lean();
  return sendSuccess(res, rows.map((r) => ({ ...r, amount: paiseToRupees(r.amountPaise ?? 0) })));
});

productionInventoryRouter.get('/procurement/suggestions', requireAuth, clusterScope, async (req, res) => {
  const low = await MaterialModel.find(buildClusterQuery(req, { lowStock: true })).lean();
  return sendSuccess(
    res,
    low.map((m) => ({
      materialId: m.id,
      materialName: m.name,
      clusterId: m.clusterId,
      currentQty: m.stockQty,
      reorderLevel: m.reorderLevel,
      suggestedQty: Math.max(10, (m.maxLevel ?? 200) - (m.stockQty ?? 0)),
      estimatedCost: paiseToRupees(
        Math.max(10, (m.maxLevel ?? 200) - (m.stockQty ?? 0)) * (m.unitCostPaise ?? 0),
      ),
      unit: m.unit,
    })),
  );
});

// -------------------- INVENTORY --------------------
productionInventoryRouter.get('/materials', requireAuth, clusterScope, requirePermission('inventory:read'), async (req, res) => {
  const rows = await MaterialModel.find(buildClusterQuery(req)).lean();
  return sendSuccess(res, rows.map(serializeMaterial));
});

productionInventoryRouter.get('/materials/:id/lots', requireAuth, async (req, res) => {
  return sendSuccess(res, await MaterialLotModel.find({ materialId: req.params.id }).lean());
});

productionInventoryRouter.get('/stock/summary', requireAuth, clusterScope, async (req, res) => {
  const mats = await MaterialModel.find(buildClusterQuery(req)).lean();
  const totalPaise = mats.reduce((acc, m) => acc + (m.stockQty ?? 0) * (m.unitCostPaise ?? 0), 0);
  return sendSuccess(res, {
    totalStockValue: paiseToRupees(totalPaise),
    lowStockCount: mats.filter((m) => m.lowStock).length,
    expiryAlertCount: mats.filter((m) => Boolean(m.expiryAlert)).length,
    materialsCount: mats.length,
  });
});

productionInventoryRouter.get('/stock-movements', requireAuth, clusterScope, async (req, res) => {
  const rows = await StockMovementModel.find(buildClusterQuery(req)).sort({ createdAt: -1 }).limit(100).lean();
  return sendSuccess(res, rows);
});

productionInventoryRouter.post(
  '/stock-movements',
  requireAuth,
  clusterScope,
  requirePermission('inventory:write'),
  idempotency({ required: false }),
  validate({
    body: z.object({
      materialId: z.string(),
      type: z.enum(['receive', 'issue', 'return', 'transfer', 'adjustment', 'wastage']),
      qty: z.coerce.number().positive(),
      reason: z.string().optional(),
      lotId: z.string().optional(),
    }),
  }),
  async (req, res, next) => {
    try {
      const updated = await runInTransaction(async (session) => {
        const mat = await MaterialModel.findOne({ id: req.body.materialId }).session(session);
        if (!mat) throw new AppError('NOT_FOUND', 'Material not found', 404);
        assertRecordClusterAccess(req, mat.clusterId);

        const wh = await WarehouseModel.findOne({ clusterId: mat.clusterId }).session(session).lean();
        const isOut = req.body.type === 'issue' || req.body.type === 'wastage';
        const delta = isOut ? -req.body.qty : req.body.qty;
        const nextQty = (mat.stockQty ?? 0) + delta;

        if (nextQty < 0 && !wh?.allowNegative) {
          throw new AppError(
            'INSUFFICIENT_STOCK',
            `Insufficient stock for ${mat.name}: available ${mat.stockQty} ${mat.unit}, requested ${req.body.qty}`,
            409,
          );
        }

        mat.stockQty = nextQty;
        mat.lowStock = nextQty <= (mat.reorderLevel ?? 30);
        mat.updatedBy = req.user!.id;
        await mat.save({ session: session ?? undefined });

        const lotId = req.body.lotId ?? `LOT-${mat.id}-DEFAULT`;
        await StockItemModel.findOneAndUpdate(
          { materialId: mat.id, locationId: mat.binCode ?? 'BIN-A1', lotId },
          { $inc: { qty: delta }, $setOnInsert: { clusterId: mat.clusterId } },
          { upsert: true, session: session ?? undefined },
        );

        await StockMovementModel.create(
          [
            {
              id: `SM-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
              materialId: mat.id,
              lotId,
              locationId: mat.binCode ?? 'BIN-A1',
              clusterId: mat.clusterId,
              type: req.body.type,
              qtyDelta: delta,
              unitCostPaise: mat.unitCostPaise,
              reason: req.body.reason ?? req.body.type,
              createdBy: req.user!.id,
            },
          ],
          { session: session ?? undefined },
        );

        return mat.toObject();
      });

      return sendSuccess(res, serializeMaterial(updated), undefined, 201);
    } catch (err) {
      next(err);
    }
  },
);

productionInventoryRouter.get('/warehouses', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await WarehouseModel.find(buildClusterQuery(req)).lean());
});
productionInventoryRouter.get('/cycle-counts', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await CycleCountModel.find(buildClusterQuery(req)).lean());
});
productionInventoryRouter.get('/reorder-rules', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await ReorderRuleModel.find(buildClusterQuery(req)).lean());
});
productionInventoryRouter.get('/stock-adjustments', requireAuth, async (_req, res) => {
  return sendSuccess(res, await StockAdjustmentModel.find().lean());
});
productionInventoryRouter.get('/transfers', requireAuth, async (_req, res) => {
  return sendSuccess(res, await TransferModel.find().lean());
});
productionInventoryRouter.get('/wastage', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await WastageModel.find(buildClusterQuery(req)).lean());
});

// -------------------- PRODUCTION --------------------
productionInventoryRouter.get('/workflows', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await WorkflowModel.find(buildClusterQuery(req)).lean());
});

productionInventoryRouter.get('/work-orders', requireAuth, clusterScope, requireAnyPermission(['production:read', 'worklogs:create']), async (req, res) => {
  const rows = await WorkOrderModel.find(buildClusterQuery(req)).sort({ createdAt: -1 }).lean();
  return sendSuccess(res, rows.map(serializeWorkOrder));
});

productionInventoryRouter.get('/production/board', requireAuth, clusterScope, async (req, res) => {
  const rows = await WorkOrderModel.find(buildClusterQuery(req)).sort({ dueDate: 1 }).lean();
  return sendSuccess(res, rows.map(serializeWorkOrder));
});

productionInventoryRouter.patch(
  '/work-orders/:id/stages/:stageId',
  requireAuth,
  requirePermission('production:write'),
  async (req, res, next) => {
    try {
      const wo = await WorkOrderModel.findOne({ id: req.params.id });
      if (!wo) throw new AppError('NOT_FOUND', 'Work order not found', 404);
      assertRecordClusterAccess(req, wo.clusterId);
      if (req.body?.stage) wo.currentStage = String(req.body.stage);
      if (req.body?.status) wo.status = String(req.body.status);
      if (typeof req.body?.completedQty === 'number') wo.completedQty = req.body.completedQty;
      wo.updatedBy = req.user!.id;
      await wo.save();
      return sendSuccess(res, serializeWorkOrder(wo.toObject()));
    } catch (err) {
      next(err);
    }
  },
);

productionInventoryRouter.get('/production/bottlenecks', requireAuth, clusterScope, async (req, res) => {
  const agg = await WorkOrderModel.aggregate([
    { $match: buildClusterQuery(req) },
    { $group: { _id: '$currentStage', wipCount: { $sum: 1 } } },
    { $project: { _id: 0, stage: '$_id', wipCount: 1 } },
  ]);
  return sendSuccess(res, agg);
});

productionInventoryRouter.get('/machines', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await MachineModel.find(buildClusterQuery(req)).lean());
});
productionInventoryRouter.get('/kiln-batches', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await KilnBatchModel.find(buildClusterQuery(req)).lean());
});
productionInventoryRouter.get('/dye-batches', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await DyeBatchModel.find(buildClusterQuery(req)).lean());
});
