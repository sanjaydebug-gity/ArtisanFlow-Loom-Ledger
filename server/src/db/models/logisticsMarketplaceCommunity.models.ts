import mongoose, { Schema } from 'mongoose';

const baseOpts = { timestamps: true };

export const DispatchPlanModel = mongoose.model(
  'DispatchPlan',
  new Schema({ id: String, orderId: String, clusterId: String, status: String }, { ...baseOpts, collection: 'dispatchPlans' }),
);
export const PickListModel = mongoose.model(
  'PickList',
  new Schema({ id: String, dispatchPlanId: String, items: [Schema.Types.Mixed] }, { ...baseOpts, collection: 'pickLists' }),
);
export const PackingListModel = mongoose.model(
  'PackingList',
  new Schema({ id: String, dispatchPlanId: String, boxCount: Number, weightKg: Number }, { ...baseOpts, collection: 'packingLists' }),
);
export const ShipmentModel = mongoose.model(
  'Shipment',
  new Schema({ id: String, orderId: String, clusterId: String, courier: String, awb: String, status: String }, { ...baseOpts, collection: 'shipments' }),
);
export const ShipmentEventModel = mongoose.model(
  'ShipmentEvent',
  new Schema({ shipmentId: String, status: String, location: String, occurredAt: Date }, { ...baseOpts, collection: 'shipmentEvents' }),
);
export const TransporterModel = mongoose.model(
  'Transporter',
  new Schema({ id: String, name: String, phone: String }, { ...baseOpts, collection: 'transporters' }),
);
export const VehicleLoadModel = mongoose.model(
  'VehicleLoad',
  new Schema({ id: String, transporterId: String, shipmentIds: [String], status: String }, { ...baseOpts, collection: 'vehicleLoads' }),
);

export const ChannelModel = mongoose.model(
  'Channel',
  new Schema({ id: String, name: String, status: String, lastSyncAt: Date, mappedSkus: Number }, { ...baseOpts, collection: 'channels' }),
);
export const ChannelSkuMappingModel = mongoose.model(
  'ChannelSkuMapping',
  new Schema({ channelId: String, productId: String, externalSku: String }, { ...baseOpts, collection: 'channelSkuMappings' }),
);
export const SyncLogModel = mongoose.model(
  'SyncLog',
  new Schema({ channelId: String, status: String, syncedCount: Number }, { ...baseOpts, collection: 'syncLogs' }),
);
export const StorefrontSettingModel = mongoose.model(
  'StorefrontSetting',
  new Schema({ clusterId: String, headline: String, themeColor: String }, { ...baseOpts, collection: 'storefrontSettings' }),
);
export const CartModel = mongoose.model(
  'Cart',
  new Schema({ userId: String, items: [Schema.Types.Mixed] }, { ...baseOpts, collection: 'carts' }),
);
export const CheckoutModel = mongoose.model(
  'Checkout',
  new Schema({ id: String, orderNumber: String, totalPaise: Number, status: String }, { ...baseOpts, collection: 'checkouts' }),
);
export const PaymentIntentModel = mongoose.model(
  'PaymentIntent',
  new Schema({ id: String, provider: String, amountPaise: Number, status: String }, { ...baseOpts, collection: 'paymentIntents' }),
);
export const ReviewModel = mongoose.model(
  'Review',
  new Schema({ id: String, productId: String, rating: Number, comment: String }, { ...baseOpts, collection: 'reviews' }),
);
export const WishlistModel = mongoose.model(
  'Wishlist',
  new Schema({ userId: String, productIds: [String] }, { ...baseOpts, collection: 'wishlists' }),
);
export const B2bRfqModel = mongoose.model(
  'B2bRfq',
  new Schema({ id: String, companyName: String, qty: Number, notes: String, status: String }, { ...baseOpts, collection: 'b2bRfqs' }),
);
export const TraceabilityCodeModel = mongoose.model(
  'TraceabilityCode',
  new Schema({ code: { type: String, unique: true }, clusterId: String, productId: String, inspectionId: String, lotCode: String }, { ...baseOpts, collection: 'traceabilityCodes' }),
);

export const CourseModel = mongoose.model(
  'Course',
  new Schema({ id: String, title: String, craft: String, duration: String, level: String }, { ...baseOpts, collection: 'courses' }),
);
export const LessonModel = mongoose.model(
  'Lesson',
  new Schema({ id: String, courseId: String, title: String, order: Number }, { ...baseOpts, collection: 'lessons' }),
);
export const CourseEnrollmentModel = mongoose.model(
  'CourseEnrollment',
  new Schema({ courseId: String, memberId: String, progressPct: Number }, { ...baseOpts, collection: 'courseEnrollments' }),
);
export const QuizAttemptModel = mongoose.model(
  'QuizAttempt',
  new Schema({ courseId: String, memberId: String, score: Number, passed: Boolean }, { ...baseOpts, collection: 'quizAttempts' }),
);
export const CertificateTrainingModel = mongoose.model(
  'CertificateTraining',
  new Schema({ id: String, courseId: String, memberId: String, issuedAt: Date }, { ...baseOpts, collection: 'certificatesTraining' }),
);
export const AnnouncementModel = mongoose.model(
  'Announcement',
  new Schema({ id: String, clusterId: String, title: String, body: String }, { ...baseOpts, collection: 'announcements' }),
);
export const PollModel = mongoose.model(
  'Poll',
  new Schema({ id: String, clusterId: String, question: String, options: [String] }, { ...baseOpts, collection: 'polls' }),
);
export const PollVoteModel = mongoose.model(
  'PollVote',
  new Schema({ pollId: String, memberId: String, option: String }, { ...baseOpts, collection: 'pollVotes' }),
);
export const GrievanceModel = mongoose.model(
  'Grievance',
  new Schema({ id: String, memberId: String, clusterId: String, category: String, details: String, status: String }, { ...baseOpts, collection: 'grievances' }),
);
export const GrievanceEventModel = mongoose.model(
  'GrievanceEvent',
  new Schema({ grievanceId: String, action: String, actorId: String }, { ...baseOpts, collection: 'grievanceEvents' }),
);
export const HelpArticleModel = mongoose.model(
  'HelpArticle',
  new Schema({ slug: String, title: String, module: String, body: String }, { ...baseOpts, collection: 'helpArticles' }),
);
export const HelpVideoModel = mongoose.model(
  'HelpVideo',
  new Schema({ id: String, title: String, module: String, url: String }, { ...baseOpts, collection: 'helpVideos' }),
);
export const TicketModel = mongoose.model(
  'Ticket',
  new Schema({ id: String, subject: String, module: String, priority: String, status: String }, { ...baseOpts, collection: 'tickets' }),
);
export const TicketMessageModel = mongoose.model(
  'TicketMessage',
  new Schema({ ticketId: String, senderId: String, body: String }, { ...baseOpts, collection: 'ticketMessages' }),
);
