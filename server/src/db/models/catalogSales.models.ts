import mongoose, { Schema } from 'mongoose';

const baseOpts = { timestamps: true };

export const MaterialModel = mongoose.model(
  'Material',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      clusterId: { type: String, required: true, index: true },
      code: { type: String, required: true, unique: true },
      name: { type: String, required: true },
      category: String,
      unit: { type: String, default: 'kg' },
      stockQty: { type: Number, default: 0 },
      reservedQty: { type: Number, default: 0 },
      reorderLevel: { type: Number, default: 30 },
      maxLevel: { type: Number, default: 200 },
      unitCostPaise: { type: Number, default: 0 },
      warehouseName: String,
      binCode: String,
      expiryAlert: String,
      lowStock: { type: Boolean, default: false },
      createdBy: String,
      updatedBy: String,
    },
    { ...baseOpts, collection: 'materials' },
  ),
);

export const ProductModel = mongoose.model(
  'Product',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      slug: { type: String, required: true, unique: true },
      clusterId: { type: String, required: true, index: true },
      craft: String,
      category: String,
      name: { type: String, required: true },
      localName: String,
      hsnCode: String,
      gstRatePercent: { type: Number, default: 5 },
      originVillage: String,
      artisanCredit: String,
      giTags: [String],
      collectionNames: [String],
      lifecycle: { type: String, default: 'active' },
      baseCostPaise: { type: Number, default: 0 },
      laborCostPaise: { type: Number, default: 0 },
      overheadCostPaise: { type: Number, default: 0 },
      mrpPaise: { type: Number, default: 0 },
      wholesalePricePaise: { type: Number, default: 0 },
      unit: { type: String, default: 'piece' },
      description: String,
      careInstructions: String,
      imagePlaceholderColor: String,
      variants: [
        {
          id: String,
          sku: String,
          size: String,
          color: String,
          finish: String,
          mrpPaise: Number,
          wholesalePricePaise: Number,
          stockAvailable: Number,
          stockReserved: Number,
        },
      ],
      bom: [
        {
          materialId: String,
          materialName: String,
          quantityPerUnit: Number,
          unit: String,
          wastagePercent: Number,
          unitCostPaise: Number,
        },
      ],
      createdBy: String,
      updatedBy: String,
    },
    { ...baseOpts, collection: 'products' },
  ),
);

export const ProductVariantModel = mongoose.model(
  'ProductVariant',
  new Schema({ id: String, productId: String, sku: String, size: String, color: String, finish: String, mrpPaise: Number, wholesalePricePaise: Number }, { ...baseOpts, collection: 'productVariants' }),
);

export const BomModel = mongoose.model(
  'Bom',
  new Schema({ productId: String, items: [Schema.Types.Mixed] }, { ...baseOpts, collection: 'boms' }),
);

export const PricingRuleModel = mongoose.model(
  'PricingRule',
  new Schema({ id: String, name: String, clusterId: String, discountPct: Number, minQty: Number }, { ...baseOpts, collection: 'pricingRules' }),
);

export const CollectionModel = mongoose.model(
  'Collection',
  new Schema({ id: String, name: String, season: String, clusterId: String }, { ...baseOpts, collection: 'collections' }),
);

export const ProductImageModel = mongoose.model(
  'ProductImage',
  new Schema({ productId: String, url: String, isPrimary: Boolean }, { ...baseOpts, collection: 'productImages' }),
);

export const QuotationModel = mongoose.model(
  'Quotation',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      quoteNumber: { type: String, required: true, unique: true },
      clusterId: String,
      customerId: String,
      customerName: String,
      validUntil: Date,
      status: { type: String, default: 'sent' },
      totalAmountPaise: { type: Number, default: 0 },
      lines: [Schema.Types.Mixed],
      createdBy: String,
      updatedBy: String,
    },
    { ...baseOpts, collection: 'quotations' },
  ),
);

const orderSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    orderNumber: { type: String, required: true, unique: true },
    clusterId: { type: String, required: true },
    customerId: String,
    customerName: String,
    customerState: String,
    isExport: { type: Boolean, default: false },
    status: { type: String, default: 'Confirmed' },
    priority: { type: String, default: 'normal' },
    riskLevel: { type: String, default: 'green' },
    orderDate: Date,
    dueDate: Date,
    subtotalPaise: { type: Number, default: 0 },
    cgstPaise: { type: Number, default: 0 },
    sgstPaise: { type: Number, default: 0 },
    igstPaise: { type: Number, default: 0 },
    totalAmountPaise: { type: Number, default: 0 },
    paidAmountPaise: { type: Number, default: 0 },
    paymentStatus: { type: String, default: 'unpaid' },
    isCustomOrder: { type: Boolean, default: false },
    sampleApproved: Boolean,
    lines: [Schema.Types.Mixed],
    createdBy: String,
    updatedBy: String,
  },
  { ...baseOpts, collection: 'orders' },
);
orderSchema.index({ clusterId: 1, status: 1, dueDate: 1 });
export const OrderModel = mongoose.model('Order', orderSchema);

export const OrderLineModel = mongoose.model(
  'OrderLine',
  new Schema({ orderId: String, productId: String, sku: String, quantity: Number, unitPricePaise: Number, lineTotalPaise: Number }, { ...baseOpts, collection: 'orderLines' }),
);

export const OrderEventModel = mongoose.model(
  'OrderEvent',
  new Schema({ orderId: String, status: String, note: String, actorId: String }, { ...baseOpts, collection: 'orderEvents' }),
);

export const SampleModel = mongoose.model(
  'Sample',
  new Schema({ orderId: String, clusterId: String, status: String, notes: String }, { ...baseOpts, collection: 'samples' }),
);

const invoiceSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    invoiceNumber: { type: String, required: true, unique: true },
    financialYear: String,
    orderId: String,
    orderNumber: String,
    clusterId: { type: String, index: true },
    customerId: String,
    customerName: String,
    customerGstin: String,
    issueDate: Date,
    dueDate: Date,
    taxType: { type: String, default: 'INTRA_STATE' },
    subtotalPaise: { type: Number, default: 0 },
    cgstPaise: { type: Number, default: 0 },
    sgstPaise: { type: Number, default: 0 },
    igstPaise: { type: Number, default: 0 },
    totalAmountPaise: { type: Number, default: 0 },
    paidAmountPaise: { type: Number, default: 0 },
    status: { type: String, default: 'issued' },
    ewayBillNo: String,
    createdBy: String,
    updatedBy: String,
  },
  { ...baseOpts, collection: 'invoices' },
);
invoiceSchema.index({ financialYear: 1, invoiceNumber: 1 }, { unique: true });
export const InvoiceModel = mongoose.model('Invoice', invoiceSchema);

export const PaymentReceivedModel = mongoose.model(
  'PaymentReceived',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      clusterId: String,
      customerId: String,
      invoiceId: String,
      amountPaise: { type: Number, required: true },
      mode: String,
      reference: String,
      receivedAt: { type: Date, default: Date.now },
      createdBy: String,
    },
    { ...baseOpts, collection: 'paymentsReceived' },
  ),
);

export const PaymentAllocationModel = mongoose.model(
  'PaymentAllocation',
  new Schema({ paymentId: String, invoiceId: String, allocatedPaise: Number }, { ...baseOpts, collection: 'paymentAllocations' }),
);

export const ReminderModel = mongoose.model(
  'Reminder',
  new Schema({ invoiceId: String, customerId: String, channel: String, sentAt: Date }, { ...baseOpts, collection: 'reminders' }),
);

export const ReturnModel = mongoose.model(
  'Return',
  new Schema({ id: String, orderId: String, clusterId: String, reason: String, status: String, refundPaise: Number }, { ...baseOpts, collection: 'returns' }),
);

export const CreditNoteModel = mongoose.model(
  'CreditNote',
  new Schema({ id: String, invoiceId: String, amountPaise: Number, reason: String }, { ...baseOpts, collection: 'creditNotes' }),
);
