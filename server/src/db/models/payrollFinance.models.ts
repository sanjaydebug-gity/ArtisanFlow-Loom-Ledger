import mongoose, { Schema } from 'mongoose';

const baseOpts = { timestamps: true };

export const PayPeriodModel = mongoose.model(
  'PayPeriod',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      clusterId: { type: String, required: true, index: true },
      label: String,
      frequency: { type: String, default: 'weekly' },
      startDate: String,
      endDate: String,
      status: { type: String, enum: ['open', 'calculated', 'approved', 'paid', 'closed'], default: 'open' },
      totalGrossPaise: { type: Number, default: 0 },
      totalDeductionsPaise: { type: Number, default: 0 },
      totalNetPaise: { type: Number, default: 0 },
      artisansCount: { type: Number, default: 0 },
    },
    { ...baseOpts, collection: 'payPeriods' },
  ),
);

export const PayrollLineModel = mongoose.model(
  'PayrollLine',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      payPeriodId: { type: String, required: true, index: true },
      memberId: String,
      memberName: String,
      craftRole: String,
      pieceRateEarningsPaise: { type: Number, default: 0 },
      attendanceEarningsPaise: { type: Number, default: 0 },
      bonusesPaise: { type: Number, default: 0 },
      tdsStatutoryPaise: { type: Number, default: 0 },
      advanceDeductionPaise: { type: Number, default: 0 },
      toolOrDamageDeductionPaise: { type: Number, default: 0 },
      savingsContributionPaise: { type: Number, default: 0 },
      grossPayPaise: { type: Number, default: 0 },
      totalDeductionsPaise: { type: Number, default: 0 },
      netPayablePaise: { type: Number, default: 0 },
      paymentMethod: String,
      accountMasked: String,
      exceptions: [String],
    },
    { ...baseOpts, collection: 'payrollLines' },
  ),
);

export const PayrollLineItemModel = mongoose.model(
  'PayrollLineItem',
  new Schema(
    { payrollLineId: { type: String, index: true }, type: String, label: String, amountPaise: Number },
    { ...baseOpts, collection: 'payrollLineItems' },
  ),
);

export const PaymentRunModel = mongoose.model(
  'PaymentRun',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      runNumber: { type: String, required: true, unique: true },
      payPeriodId: String,
      periodLabel: String,
      clusterId: { type: String, index: true },
      totalAmountPaise: { type: Number, default: 0 },
      artisansCount: { type: Number, default: 0 },
      status: { type: String, default: 'Pending Approval' },
      createdById: String,
      approvedById: String,
      approvedBy: String,
      executedAt: Date,
    },
    { ...baseOpts, collection: 'paymentRuns' },
  ),
);

export const PaymentRunItemModel = mongoose.model(
  'PaymentRunItem',
  new Schema({ paymentRunId: String, memberId: String, amountPaise: Number, status: String }, { ...baseOpts, collection: 'paymentRunItems' }),
);

export const WageSlipModel = mongoose.model(
  'WageSlip',
  new Schema({ id: String, payPeriodId: String, memberId: String, netPayablePaise: Number, issuedAt: Date }, { ...baseOpts, collection: 'wageSlips' }),
);

export const AdvanceModel = mongoose.model(
  'Advance',
  new Schema(
    {
      id: { type: String, required: true, unique: true },
      memberId: String,
      memberName: String,
      clusterId: String,
      amountPaise: { type: Number, default: 0 },
      outstandingPaise: { type: Number, default: 0 },
      installmentPerPeriodPaise: { type: Number, default: 0 },
      reason: String,
      status: { type: String, default: 'pending' },
      requestedAt: Date,
    },
    { ...baseOpts, collection: 'advances' },
  ),
);

export const AdvanceRepaymentModel = mongoose.model(
  'AdvanceRepayment',
  new Schema({ advanceId: String, payPeriodId: String, amountPaise: Number }, { ...baseOpts, collection: 'advanceRepayments' }),
);

export const SavingsAccountModel = mongoose.model(
  'SavingsAccount',
  new Schema({ id: String, memberId: String, clusterId: String, balancePaise: Number }, { ...baseOpts, collection: 'savingsAccounts' }),
);

export const SavingsEntryModel = mongoose.model(
  'SavingsEntry',
  new Schema({ savingsAccountId: String, amountPaise: Number, type: String }, { ...baseOpts, collection: 'savingsEntries' }),
);

export const WelfareEntryModel = mongoose.model(
  'WelfareEntry',
  new Schema({ clusterId: String, memberId: String, amountPaise: Number, description: String }, { ...baseOpts, collection: 'welfareEntries' }),
);

export const CashBookEntryModel = mongoose.model(
  'CashBookEntry',
  new Schema({ id: String, clusterId: String, voucher: String, account: String, debitPaise: Number, creditPaise: Number, entryDate: Date }, { ...baseOpts, collection: 'cashBookEntries' }),
);

export const BankStatementModel = mongoose.model(
  'BankStatement',
  new Schema({ id: String, clusterId: String, bankName: String, importedAt: Date }, { ...baseOpts, collection: 'bankStatements' }),
);

export const BankStatementLineModel = mongoose.model(
  'BankStatementLine',
  new Schema({ statementId: String, utr: String, amountPaise: Number, matched: Boolean }, { ...baseOpts, collection: 'bankStatementLines' }),
);

export const ReconciliationModel = mongoose.model(
  'Reconciliation',
  new Schema({ statementLineId: String, entityType: String, entityId: String, matchedAt: Date }, { ...baseOpts, collection: 'reconciliations' }),
);

export const ExpenseModel = mongoose.model(
  'Expense',
  new Schema({ id: String, clusterId: String, category: String, amountPaise: Number, status: String }, { ...baseOpts, collection: 'expenses' }),
);

export const ExpenseReceiptModel = mongoose.model(
  'ExpenseReceipt',
  new Schema({ expenseId: String, fileUrl: String }, { ...baseOpts, collection: 'expenseReceipts' }),
);

export const AccountModel = mongoose.model(
  'Account',
  new Schema({ code: { type: String, unique: true }, name: String, type: { type: String, enum: ['asset', 'liability', 'equity', 'income', 'expense'] } }, { ...baseOpts, collection: 'accounts' }),
);

export const JournalEntryModel = mongoose.model(
  'JournalEntry',
  new Schema({ id: { type: String, unique: true }, clusterId: String, voucherNo: String, narration: String, entryDate: Date }, { ...baseOpts, collection: 'journalEntries' }),
);

export const JournalLineModel = mongoose.model(
  'JournalLine',
  new Schema({ journalEntryId: { type: String, index: true }, accountCode: String, debitPaise: { type: Number, default: 0 }, creditPaise: { type: Number, default: 0 } }, { ...baseOpts, collection: 'journalLines' }),
);

export const TaxSummaryModel = mongoose.model(
  'TaxSummary',
  new Schema({ period: String, clusterId: String, cgstPaise: Number, sgstPaise: Number, igstPaise: Number }, { ...baseOpts, collection: 'taxSummaries' }),
);
