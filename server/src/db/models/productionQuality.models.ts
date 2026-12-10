import mongoose, { Schema } from 'mongoose';

const baseOpts = { timestamps: true };

export const WorkflowModel = mongoose.model(
  'Workflow',
  new Schema({ id: String, clusterId: String, craft: String, name: String }, { ...baseOpts, collection: 'workflows' }),
);

export const WorkflowStageModel = mongoose.model(
  'WorkflowStage',
  new Schema({ workflowId: String, name: String, order: Number, defaultHours: Number }, { ...baseOpts, collection: 'workflowStages' }),
);

export const WorkOrderModel = mongoose.model(
  'WorkOrder',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      woNumber: { type: String, required: true, unique: true },
      orderId: String,
      orderNumber: String,
      clusterId: { type: String, required: true, index: true },
      productId: String,
      productName: String,
      targetQty: { type: Number, default: 1 },
      completedQty: { type: Number, default: 0 },
      scrapQty: { type: Number, default: 0 },
      currentStage: { type: String, default: 'Weaving' },
      assignedArtisanIds: [String],
      assignedArtisanNames: [String],
      workstation: String,
      startDate: Date,
      dueDate: Date,
      pieceRatePerUnitPaise: { type: Number, default: 30000 },
      status: { type: String, default: 'In Progress' },
      priority: { type: String, default: 'normal' },
      createdBy: String,
      updatedBy: String,
    },
    { ...baseOpts, collection: 'workOrders' },
  ),
);

export const WorkOrderStageModel = mongoose.model(
  'WorkOrderStage',
  new Schema({ workOrderId: String, stageName: String, status: String, startedAt: Date, completedAt: Date }, { ...baseOpts, collection: 'workOrderStages' }),
);

export const StageLogModel = mongoose.model(
  'StageLog',
  new Schema({ workOrderId: String, stageName: String, action: String, actorId: String, qty: Number }, { ...baseOpts, collection: 'stageLogs' }),
);

export const MachineModel = mongoose.model(
  'Machine',
  new Schema({ id: String, clusterId: String, workshopId: String, name: String, type: String, status: String }, { ...baseOpts, collection: 'machines' }),
);

export const MaintenanceRecordModel = mongoose.model(
  'MaintenanceRecord',
  new Schema({ machineId: String, description: String, performedAt: Date }, { ...baseOpts, collection: 'maintenanceRecords' }),
);

export const KilnBatchModel = mongoose.model(
  'KilnBatch',
  new Schema({ id: String, clusterId: String, workshopId: String, itemsCount: Number, peakTempC: Number, yieldPct: Number, status: String }, { ...baseOpts, collection: 'kilnBatches' }),
);

export const FiringLogModel = mongoose.model(
  'FiringLog',
  new Schema({ kilnBatchId: String, hour: Number, tempC: Number, recordedAt: Date }, { ...baseOpts, collection: 'firingLogs' }),
);

export const DyeBatchModel = mongoose.model(
  'DyeBatch',
  new Schema({ id: String, clusterId: String, recipeId: String, liters: Number, fastnessRating: String }, { ...baseOpts, collection: 'dyeBatches' }),
);

export const DyeRecipeModel = mongoose.model(
  'DyeRecipe',
  new Schema({ id: String, clusterId: String, name: String, ingredients: [String] }, { ...baseOpts, collection: 'dyeRecipes' }),
);

export const ProductionScheduleModel = mongoose.model(
  'ProductionSchedule',
  new Schema({ workOrderId: String, memberId: String, clusterId: String, startDate: Date, endDate: Date, hoursPerDay: Number }, { ...baseOpts, collection: 'productionSchedule' }),
);

export const QualityStandardModel = mongoose.model(
  'QualityStandard',
  new Schema({ id: String, craft: String, category: String, checklist: [String], aqlLevel: String }, { ...baseOpts, collection: 'qualityStandards' }),
);

export const InspectionModel = mongoose.model(
  'Inspection',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      inspectionNumber: { type: String, required: true, unique: true },
      clusterId: { type: String, required: true, index: true },
      workOrderId: String,
      woNumber: String,
      productName: String,
      batchCode: String,
      inspectorName: String,
      sampleSize: Number,
      passedCount: Number,
      failedCount: Number,
      grade: { type: String, enum: ['A', 'B', 'C', 'Reject'], default: 'A' },
      certificateCode: String,
      inspectedAt: Date,
      status: { type: String, default: 'completed' },
      createdBy: String,
    },
    { ...baseOpts, collection: 'inspections' },
  ),
);

export const InspectionItemModel = mongoose.model(
  'InspectionItem',
  new Schema({ inspectionId: String, checkName: String, result: { type: String, enum: ['pass', 'fail', 'conditional'] } }, { ...baseOpts, collection: 'inspectionItems' }),
);

export const DefectModel = mongoose.model(
  'Defect',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      clusterId: { type: String, index: true },
      inspectionId: String,
      workOrderId: String,
      defectType: String,
      severity: { type: String, enum: ['critical', 'major', 'minor'], default: 'minor' },
      rootCause: String,
      stage: String,
      status: { type: String, default: 'open' },
      reportedAt: Date,
    },
    { ...baseOpts, collection: 'defects' },
  ),
);

export const ReworkTicketModel = mongoose.model(
  'ReworkTicket',
  new Schema({ id: String, clusterId: String, workOrderId: String, defectId: String, status: String, costPaise: Number }, { ...baseOpts, collection: 'reworkTickets' }),
);

export const CertificateModel = mongoose.model(
  'Certificate',
  new Schema({ id: String, code: { type: String, unique: true }, inspectionId: String, clusterId: String, grade: String, issuedAt: Date }, { ...baseOpts, collection: 'certificates' }),
);

export const BuyerFeedbackModel = mongoose.model(
  'BuyerFeedback',
  new Schema({ id: String, orderId: String, clusterId: String, rating: Number, comment: String }, { ...baseOpts, collection: 'buyerFeedback' }),
);

export const PhotoModel = mongoose.model(
  'Photo',
  new Schema({ entityType: String, entityId: String, url: String, hash: String }, { ...baseOpts, collection: 'photos' }),
);
