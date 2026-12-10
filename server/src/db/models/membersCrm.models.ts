import mongoose, { Schema } from 'mongoose';

const baseOpts = { timestamps: true };

const memberSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    code: { type: String, required: true, unique: true },
    clusterId: { type: String, required: true },
    villageId: String,
    workshopId: String,
    name: { type: String, required: true },
    gender: { type: String, enum: ['F', 'M', 'O'], default: 'F' },
    age: Number,
    phone: { type: String, unique: true, sparse: true },
    phoneMasked: String,
    craftRole: String,
    primaryCraft: String,
    payType: { type: String, enum: ['piece_rate', 'daily', 'monthly', 'hybrid'], default: 'piece_rate' },
    dailyBaseRatePaise: { type: Number, default: 45000 },
    skillLevel: { type: String, default: 'intermediate' },
    skills: [{ stageId: String, stageName: String, level: Number }],
    certifications: [String],
    familyGroup: String,
    bankAccountEnc: String,
    bankAccountMasked: String,
    upiIdEnc: String,
    upiIdMasked: String,
    aadhaarMasked: String,
    joinedDate: String,
    status: { type: String, enum: ['active', 'on_leave', 'inactive'], default: 'active' },
    consentSigned: { type: Boolean, default: true },
    avatarColor: { type: String, default: '#2E3A8C' },
    photoUrl: String,
    createdBy: String,
    updatedBy: String,
  },
  { ...baseOpts, collection: 'members' },
);
memberSchema.index({ clusterId: 1, status: 1 });
memberSchema.index({ name: 'text' }, { default_language: 'none' });
export const MemberModel = mongoose.model('Member', memberSchema);

export const SkillModel = mongoose.model(
  'Skill',
  new Schema({ id: { type: String, required: true, unique: true }, name: String, craft: String }, { ...baseOpts, collection: 'skills' }),
);

export const MemberSkillModel = mongoose.model(
  'MemberSkill',
  new Schema({ memberId: String, skillId: String, level: Number, certifiedAt: Date }, { ...baseOpts, collection: 'memberSkills' }),
);

export const CustomerModel = mongoose.model(
  'Customer',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      name: { type: String, required: true },
      type: { type: String, enum: ['Individual', 'Retailer', 'Wholesaler', 'Exporter', 'Government', 'NGO'], required: true },
      state: String,
      city: String,
      gstin: String,
      pan: String,
      paymentTermsDays: { type: Number, default: 30 },
      creditLimitPaise: { type: Number, default: 50000000 },
      outstandingBalancePaise: { type: Number, default: 0 },
      preferredLanguage: { type: String, default: 'en' },
      email: String,
      phone: String,
      healthScore: { type: Number, default: 85 },
      riskBand: { type: String, default: 'low' },
      reorderProbability: { type: Number, default: 0.7 },
      totalOrders: { type: Number, default: 0 },
      totalSpendPaise: { type: Number, default: 0 },
      notes: String,
      createdBy: String,
      updatedBy: String,
    },
    { ...baseOpts, collection: 'customers' },
  ),
);

export const CustomerAddressModel = mongoose.model(
  'CustomerAddress',
  new Schema({ customerId: String, label: String, line1: String, city: String, state: String, pincode: String, isDefault: Boolean }, { ...baseOpts, collection: 'customerAddresses' }),
);

export const LeadModel = mongoose.model(
  'Lead',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      companyName: String,
      contactName: String,
      segment: String,
      stage: { type: String, default: 'new_enquiry' },
      estimatedValuePaise: { type: Number, default: 0 },
      clusterId: String,
      expectedCloseDate: String,
      lostReason: String,
      lastActivityAt: Date,
      createdBy: String,
      updatedBy: String,
    },
    { ...baseOpts, collection: 'leads' },
  ),
);

export const InteractionModel = mongoose.model(
  'Interaction',
  new Schema({ customerId: String, leadId: String, channel: String, summary: String, actorId: String }, { ...baseOpts, collection: 'interactions' }),
);
