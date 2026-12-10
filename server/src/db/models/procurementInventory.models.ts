import mongoose, { Schema } from 'mongoose';

const baseOpts = { timestamps: true };

export const SupplierModel = mongoose.model(
  'Supplier',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      name: { type: String, required: true },
      category: String,
      state: String,
      gstin: String,
      leadTimeDays: { type: Number, default: 7 },
      rating: { type: Number, default: 4.5 },
      certifications: [String],
      contactPhone: String,
      bankMasked: String,
      createdBy: String,
      updatedBy: String,
    },
    { ...baseOpts, collection: 'suppliers' },
  ),
);

export const RfqModel = mongoose.model(
  'Rfq',
  new Schema({ id: String, clusterId: String, title: String, status: String, awardedSupplierId: String }, { ...baseOpts, collection: 'rfqs' }),
);

export const RfqQuoteModel = mongoose.model(
  'RfqQuote',
  new Schema({ rfqId: String, supplierId: String, unitPricePaise: Number, leadTimeDays: Number }, { ...baseOpts, collection: 'rfqQuotes' }),
);

export const PurchaseOrderModel = mongoose.model(
  'PurchaseOrder',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      poNumber: { type: String, required: true, unique: true },
      clusterId: { type: String, index: true },
      supplierId: String,
      supplierName: String,
      status: { type: String, default: 'Sent' },
      orderDate: Date,
      expectedDate: Date,
      totalAmountPaise: { type: Number, default: 0 },
      requiresHeadApproval: { type: Boolean, default: false },
      items: [Schema.Types.Mixed],
      createdBy: String,
      updatedBy: String,
    },
    { ...baseOpts, collection: 'purchaseOrders' },
  ),
);

export const PoLineModel = mongoose.model(
  'PoLine',
  new Schema({ poId: String, materialId: String, qty: Number, unitPricePaise: Number }, { ...baseOpts, collection: 'poLines' }),
);

export const GoodsReceiptModel = mongoose.model(
  'GoodsReceipt',
  new Schema({ id: String, poId: String, clusterId: String, receivedQty: Number, discrepancyNote: String }, { ...baseOpts, collection: 'goodsReceipts' }),
);

export const GrnLineModel = mongoose.model(
  'GrnLine',
  new Schema({ grnId: String, materialId: String, qtyReceived: Number, lotCode: String }, { ...baseOpts, collection: 'grnLines' }),
);

export const SupplierInvoiceModel = mongoose.model(
  'SupplierInvoice',
  new Schema({ id: String, poId: String, grnId: String, amountPaise: Number, threeWayMatchStatus: String }, { ...baseOpts, collection: 'supplierInvoices' }),
);

export const PriceHistoryModel = mongoose.model(
  'PriceHistory',
  new Schema({ materialId: String, supplierId: String, unitCostPaise: Number, recordedAt: Date }, { ...baseOpts, collection: 'priceHistory' }),
);

export const WarehouseModel = mongoose.model(
  'Warehouse',
  new Schema({ id: String, clusterId: String, name: String, allowNegative: { type: Boolean, default: false } }, { ...baseOpts, collection: 'warehouses' }),
);

export const BinModel = mongoose.model(
  'Bin',
  new Schema({ id: String, warehouseId: String, code: String }, { ...baseOpts, collection: 'bins' }),
);

export const MaterialLotModel = mongoose.model(
  'MaterialLot',
  new Schema({ id: String, materialId: String, clusterId: String, lotCode: String, qty: Number, expiryDate: Date }, { ...baseOpts, collection: 'materialLots' }),
);

const stockItemSchema = new Schema(
  {
    materialId: { type: String, required: true },
    locationId: { type: String, required: true },
    lotId: { type: String, required: true },
    clusterId: String,
    qty: { type: Number, default: 0 },
  },
  { ...baseOpts, collection: 'stockItems' },
);
stockItemSchema.index({ materialId: 1, locationId: 1, lotId: 1 }, { unique: true });
export const StockItemModel = mongoose.model('StockItem', stockItemSchema);

const stockMovementSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    materialId: { type: String, required: true },
    lotId: String,
    locationId: String,
    clusterId: String,
    type: { type: String, enum: ['receive', 'issue', 'return', 'transfer', 'adjustment', 'wastage'], required: true },
    qtyDelta: { type: Number, required: true },
    unitCostPaise: Number,
    reason: String,
    createdBy: String,
  },
  { ...baseOpts, collection: 'stockMovements' },
);
stockMovementSchema.index({ materialId: 1, createdAt: -1 });
stockMovementSchema.index({ lotId: 1 });
export const StockMovementModel = mongoose.model('StockMovement', stockMovementSchema);

export const StockAdjustmentModel = mongoose.model(
  'StockAdjustment',
  new Schema({ id: String, materialId: String, deltaQty: Number, reason: String, status: String }, { ...baseOpts, collection: 'stockAdjustments' }),
);

export const TransferModel = mongoose.model(
  'Transfer',
  new Schema({ id: String, materialId: String, fromWarehouse: String, toWarehouse: String, qty: Number, status: String }, { ...baseOpts, collection: 'transfers' }),
);

export const WastageModel = mongoose.model(
  'Wastage',
  new Schema({ id: String, materialId: String, clusterId: String, qty: Number, reason: String }, { ...baseOpts, collection: 'wastage' }),
);

export const CycleCountModel = mongoose.model(
  'CycleCount',
  new Schema({ id: String, clusterId: String, warehouseId: String, status: String }, { ...baseOpts, collection: 'cycleCounts' }),
);

export const CycleCountEntryModel = mongoose.model(
  'CycleCountEntry',
  new Schema({ cycleCountId: String, materialId: String, systemQty: Number, countedQty: Number }, { ...baseOpts, collection: 'cycleCountEntries' }),
);

export const ReorderRuleModel = mongoose.model(
  'ReorderRule',
  new Schema({ materialId: String, clusterId: String, minQty: Number, maxQty: Number }, { ...baseOpts, collection: 'reorderRules' }),
);
