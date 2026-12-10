import mongoose, { Schema } from 'mongoose';

const baseOpts = { timestamps: true };

export const OrganizationModel = mongoose.model(
  'Organization',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      name: { type: String, required: true },
      gstin: String,
      state: String,
      fiscalYearStartMonth: { type: Number, default: 4 },
      createdBy: String,
      updatedBy: String,
    },
    { ...baseOpts, collection: 'organizations' },
  ),
);

export const ClusterModel = mongoose.model(
  'Cluster',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      orgId: String,
      code: { type: String, required: true, unique: true },
      name: { type: String, required: true },
      craft: { type: String, enum: ['handloom', 'pottery', 'woodcraft'], required: true },
      emblem: { type: String, default: 'loom' },
      state: { type: String, required: true },
      district: { type: String, required: true },
      giTagStatus: { type: String, default: 'GI_REGISTERED' },
      certifications: [String],
      membersCount: { type: Number, default: 0 },
      villagesCount: { type: Number, default: 0 },
      workshopsCount: { type: Number, default: 0 },
      lat: Number,
      lng: Number,
      geoFenceMeters: { type: Number, default: 250 },
      coordinatorName: String,
      activeOrdersCount: { type: Number, default: 0 },
      monthlyCapacityUnits: { type: Number, default: 500 },
      createdBy: String,
      updatedBy: String,
    },
    { ...baseOpts, collection: 'clusters' },
  ),
);

export const VillageModel = mongoose.model(
  'Village',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      clusterId: { type: String, required: true, index: true },
      name: { type: String, required: true },
      block: String,
      pincode: String,
      lat: Number,
      lng: Number,
      artisansCount: { type: Number, default: 0 },
      workshopsCount: { type: Number, default: 0 },
      createdBy: String,
      updatedBy: String,
    },
    { ...baseOpts, collection: 'villages' },
  ),
);

export const WorkshopModel = mongoose.model(
  'Workshop',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      clusterId: { type: String, required: true, index: true },
      villageId: String,
      name: { type: String, required: true },
      craft: String,
      lat: Number,
      lng: Number,
      geoFenceMeters: { type: Number, default: 200 },
      capacityWorkstations: { type: Number, default: 20 },
      qrGateToken: String,
      supervisorName: String,
      createdBy: String,
      updatedBy: String,
    },
    { ...baseOpts, collection: 'workshops' },
  ),
);

export const UserModel = mongoose.model(
  'User',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      name: { type: String, required: true },
      email: { type: String, required: true, unique: true, lowercase: true },
      username: String,
      phone: { type: String, unique: true, sparse: true },
      role: { type: String, required: true },
      roles: [String],
      clusterIds: [String],
      memberId: String,
      passwordHash: { type: String, required: true },
      pinHash: String,
      mustChangePassword: { type: Boolean, default: true },
      status: { type: String, enum: ['active', 'suspended', 'locked'], default: 'active' },
      twoFactorEnabled: { type: Boolean, default: false },
      twoFactorSecretEnc: String,
      recoveryCodesHash: [String],
      failedAttempts: { type: Number, default: 0 },
      lockedUntil: Date,
      lastLoginAt: Date,
      preferredLocale: { type: String, default: 'en' },
      createdBy: String,
      updatedBy: String,
    },
    { ...baseOpts, collection: 'users' },
  ),
);

export const RoleModel = mongoose.model(
  'Role',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      label: { type: String, required: true },
      description: String,
      homePath: String,
      requires2FA: { type: Boolean, default: false },
      permissions: { type: Schema.Types.Mixed, default: {} },
      permissionStrings: [String],
      createdBy: String,
      updatedBy: String,
    },
    { ...baseOpts, collection: 'roles' },
  ),
);

export const PermissionModel = mongoose.model(
  'Permission',
  new Schema(
    {
      key: { type: String, required: true, unique: true },
      module: String,
      action: String,
      description: String,
    },
    { ...baseOpts, collection: 'permissions' },
  ),
);

const sessionSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    familyId: { type: String, required: true, index: true },
    refreshTokenHash: { type: String, required: true, unique: true },
    used: { type: Boolean, default: false },
    revoked: { type: Boolean, default: false },
    device: String,
    ip: String,
    expiresAt: { type: Date, required: true },
    lastActiveAt: { type: Date, default: Date.now },
  },
  { ...baseOpts, collection: 'sessions' },
);
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const SessionModel = mongoose.model('Session', sessionSchema);

const otpSchema = new Schema(
  {
    phone: { type: String, required: true, index: true },
    purpose: { type: String, enum: ['login', 'pin_reset', 'password_reset'], default: 'login' },
    otpHmac: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
    consumed: { type: Boolean, default: false },
  },
  { ...baseOpts, collection: 'otps' },
);
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const OtpModel = mongoose.model('Otp', otpSchema);

export const PasskeyModel = mongoose.model(
  'Passkey',
  new Schema(
    {
      userId: { type: String, required: true, index: true },
      credentialId: { type: String, required: true, unique: true },
      publicKey: String,
      counter: { type: Number, default: 0 },
      transports: [String],
    },
    { ...baseOpts, collection: 'passkeys' },
  ),
);

const auditLogSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    actorId: String,
    actorName: String,
    actorRole: String,
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: String,
    clusterId: String,
    device: String,
    ipMasked: String,
    metadata: Schema.Types.Mixed,
  },
  { ...baseOpts, collection: 'auditLogs' },
);
auditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });
export const AuditLogModel = mongoose.model('AuditLog', auditLogSchema);

export const ConsentModel = mongoose.model(
  'Consent',
  new Schema(
    { id: String, version: String, title: String, body: String, active: Boolean },
    { ...baseOpts, collection: 'consents' },
  ),
);

export const ConsentRecordModel = mongoose.model(
  'ConsentRecord',
  new Schema(
    { memberId: String, consentId: String, version: String, acceptedAt: Date },
    { ...baseOpts, collection: 'consentRecords' },
  ),
);

export const FeatureFlagModel = mongoose.model(
  'FeatureFlag',
  new Schema(
    { key: { type: String, required: true, unique: true }, enabled: { type: Boolean, default: true }, clusterId: String },
    { ...baseOpts, collection: 'featureFlags' },
  ),
);

const idempotencySchema = new Schema(
  {
    key: { type: String, required: true },
    userId: { type: String, required: true },
    method: String,
    path: String,
    statusCode: Number,
    responseBody: Schema.Types.Mixed,
    createdAt: { type: Date, default: Date.now },
  },
  { collection: 'idempotencyKeys' },
);
idempotencySchema.index({ key: 1, userId: 1 }, { unique: true });
idempotencySchema.index({ createdAt: 1 }, { expireAfterSeconds: 86400 });
export const IdempotencyKeyModel = mongoose.model('IdempotencyKey', idempotencySchema);

export const CounterModel = mongoose.model(
  'Counter',
  new Schema({ key: { type: String, required: true, unique: true }, seq: { type: Number, default: 0 } }, { collection: 'counters' }),
);

export const SeedRunModel = mongoose.model(
  'SeedRun',
  new Schema(
    { seedKey: { type: String, required: true, unique: true }, randomSeed: Number, counts: Schema.Types.Mixed },
    { ...baseOpts, collection: 'seedRuns' },
  ),
);

export const ClusterRegistrationModel = mongoose.model(
  'ClusterRegistration',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      clusterName: String,
      craft: String,
      state: String,
      membersCount: Number,
      upiIdMasked: String,
      status: { type: String, default: 'Pending Review' },
    },
    { ...baseOpts, collection: 'clusterRegistrations' },
  ),
);
