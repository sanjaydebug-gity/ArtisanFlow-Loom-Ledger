import mongoose, { Schema } from 'mongoose';

const baseOpts = { timestamps: true };

export const ShiftModel = mongoose.model(
  'Shift',
  new Schema({ id: String, clusterId: String, name: String, startTime: String, endTime: String, graceMinutes: Number }, { ...baseOpts, collection: 'shifts' }),
);

export const HolidayModel = mongoose.model(
  'Holiday',
  new Schema({ id: String, clusterId: String, date: String, name: String }, { ...baseOpts, collection: 'holidays' }),
);

const attendanceRecordSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    memberId: { type: String, required: true },
    memberName: String,
    clusterId: { type: String, required: true },
    workshopId: String,
    date: { type: String, required: true },
    checkInTime: String,
    checkOutTime: String,
    method: { type: String, default: 'geo_selfie' },
    status: { type: String, default: 'present' },
    withinGeoFence: { type: Boolean, default: true },
    selfieHash: String,
    anomalyFlag: String,
    createdBy: String,
  },
  { ...baseOpts, collection: 'attendanceRecords' },
);
attendanceRecordSchema.index({ memberId: 1, date: 1 }, { unique: true });
attendanceRecordSchema.index({ clusterId: 1, date: 1 });
export const AttendanceRecordModel = mongoose.model('AttendanceRecord', attendanceRecordSchema);

export const AttendanceExceptionModel = mongoose.model(
  'AttendanceException',
  new Schema({ id: String, memberId: String, clusterId: String, date: String, reason: String, status: String }, { ...baseOpts, collection: 'attendanceExceptions' }),
);

export const AttendanceAnomalyModel = mongoose.model(
  'AttendanceAnomaly',
  new Schema({ id: String, memberId: String, clusterId: String, date: String, reason: String, resolved: Boolean }, { ...baseOpts, collection: 'attendanceAnomalies' }),
);

export const LeaveRequestModel = mongoose.model(
  'LeaveRequest',
  new Schema({ id: String, memberId: String, clusterId: String, type: String, date: String, reason: String, status: String }, { ...baseOpts, collection: 'leaveRequests' }),
);

export const LeaveBalanceModel = mongoose.model(
  'LeaveBalance',
  new Schema({ memberId: String, annualRemaining: Number, sickRemaining: Number }, { ...baseOpts, collection: 'leaveBalances' }),
);

export const LeaveTypeModel = mongoose.model(
  'LeaveType',
  new Schema({ id: String, name: String, defaultDays: Number }, { ...baseOpts, collection: 'leaveTypes' }),
);

const workLogSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    memberId: { type: String, required: true },
    memberName: String,
    clusterId: { type: String, required: true },
    workOrderId: String,
    woNumber: String,
    productName: String,
    stage: String,
    quantity: { type: Number, required: true },
    unit: { type: String, default: 'piece' },
    pieceRatePaise: { type: Number, required: true },
    amountPaise: { type: Number, required: true },
    qualityGrade: { type: String, default: 'A' },
    workDate: { type: String, index: true },
    loggedAt: { type: Date, default: Date.now },
    approvalStatus: { type: String, enum: ['pending', 'approved', 'disputed', 'rejected', 'reversed'], default: 'pending' },
    disputeNote: String,
    reversedFromId: String,
    createdBy: String,
    updatedBy: String,
  },
  { ...baseOpts, collection: 'workLogs' },
);
workLogSchema.index({ clusterId: 1, memberId: 1, workDate: 1 });
workLogSchema.index({ approvalStatus: 1, workDate: -1 });
export const WorkLogModel = mongoose.model('WorkLog', workLogSchema);

export const WorkLogDisputeModel = mongoose.model(
  'WorkLogDispute',
  new Schema({ id: String, workLogId: String, note: String, status: String, resolutionNote: String }, { ...baseOpts, collection: 'workLogDisputes' }),
);

export const PieceRateModel = mongoose.model(
  'PieceRate',
  new Schema({ id: String, clusterId: String, productId: String, stage: String, ratePaise: Number, effectiveFrom: Date }, { ...baseOpts, collection: 'pieceRates' }),
);

export const PieceRateHistoryModel = mongoose.model(
  'PieceRateHistory',
  new Schema({ pieceRateId: String, ratePaise: Number, effectiveFrom: Date }, { ...baseOpts, collection: 'pieceRateHistory' }),
);

export const BonusRuleModel = mongoose.model(
  'BonusRule',
  new Schema({ id: String, clusterId: String, name: String, bonusPaise: Number, condition: String }, { ...baseOpts, collection: 'bonusRules' }),
);

export const TeamTaskModel = mongoose.model(
  'TeamTask',
  new Schema({ id: String, clusterId: String, workOrderId: String, title: String }, { ...baseOpts, collection: 'teamTasks' }),
);

export const TeamTaskShareModel = mongoose.model(
  'TeamTaskShare',
  new Schema({ teamTaskId: String, memberId: String, sharePct: Number }, { ...baseOpts, collection: 'teamTaskShares' }),
);
