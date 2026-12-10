import mongoose, { Schema } from 'mongoose';

const baseOpts = { timestamps: true };

const notificationSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    userId: String,
    title: String,
    body: String,
    type: String,
    read: { type: Boolean, default: false },
    readAt: Date,
    linkTo: String,
  },
  { ...baseOpts, collection: 'notifications' },
);
notificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });
export const NotificationModel = mongoose.model('Notification', notificationSchema);

export const NotificationPreferenceModel = mongoose.model(
  'NotificationPreference',
  new Schema({ userId: String, channels: Schema.Types.Mixed, dndStart: String }, { ...baseOpts, collection: 'notificationPreferences' }),
);
export const MessageTemplateModel = mongoose.model(
  'MessageTemplate',
  new Schema({ id: String, key: String, locale: String, body: String }, { ...baseOpts, collection: 'messageTemplates' }),
);
export const BroadcastModel = mongoose.model(
  'Broadcast',
  new Schema({ id: String, audience: String, message: String, sentAt: Date }, { ...baseOpts, collection: 'broadcasts' }),
);
export const BroadcastDeliveryModel = mongoose.model(
  'BroadcastDelivery',
  new Schema({ broadcastId: String, recipientCount: Number, deliveredCount: Number }, { ...baseOpts, collection: 'broadcastDeliveries' }),
);

export const SavedReportModel = mongoose.model(
  'SavedReport',
  new Schema({ id: String, title: String, dataset: String, groupBy: String }, { ...baseOpts, collection: 'savedReports' }),
);
export const ReportScheduleModel = mongoose.model(
  'ReportSchedule',
  new Schema({ id: String, reportId: String, cron: String, channel: String }, { ...baseOpts, collection: 'reportSchedules' }),
);
export const DashboardLayoutModel = mongoose.model(
  'DashboardLayout',
  new Schema({ userId: String, role: String, widgets: [Schema.Types.Mixed] }, { ...baseOpts, collection: 'dashboardLayouts' }),
);
export const ExportJobModel = mongoose.model(
  'ExportJob',
  new Schema({ id: String, format: String, status: String, fileUrl: String }, { ...baseOpts, collection: 'exportJobs' }),
);

export const AiSuggestionModel = mongoose.model(
  'AiSuggestion',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      type: String,
      title: String,
      summary: String,
      confidence: Number,
      explanation: String,
      dataUsed: [String],
      recommendedAction: String,
      status: { type: String, enum: ['pending', 'accepted', 'rejected', 'overridden'], default: 'pending' },
      clusterId: String,
    },
    { ...baseOpts, collection: 'aiSuggestions' },
  ),
);
export const AiFeedbackModel = mongoose.model(
  'AiFeedback',
  new Schema({ suggestionId: String, actorId: String, decision: String }, { ...baseOpts, collection: 'aiFeedback' }),
);
export const AnomalyModel = mongoose.model(
  'Anomaly',
  new Schema({ id: String, clusterId: String, type: String, summary: String, confidence: Number, status: String }, { ...baseOpts, collection: 'anomalies' }),
);
export const ForecastModel = mongoose.model(
  'Forecast',
  new Schema({ clusterId: String, week: String, predictedUnits: Number, low: Number, high: Number }, { ...baseOpts, collection: 'forecasts' }),
);
