import { Router } from 'express';
import { z } from 'zod';
import {
  AccountModel,
  AdvanceModel,
  BankStatementModel,
  BuyerFeedbackModel,
  CashBookEntryModel,
  CertificateModel,
  DefectModel,
  ExpenseModel,
  InspectionModel,
  InvoiceModel,
  JournalEntryModel,
  JournalLineModel,
  MemberModel,
  PaymentRunItemModel,
  PaymentRunModel,
  PayPeriodModel,
  PayrollLineItemModel,
  PayrollLineModel,
  QualityStandardModel,
  ReconciliationModel,
  ReworkTicketModel,
  SavingsAccountModel,
  WageSlipModel,
  WelfareEntryModel,
  WorkLogModel,
  WorkOrderModel,
} from '../../db/models/index.js';
import { requireAuth } from '../../middleware/auth.js';
import { requirePermission } from '../../middleware/rbac.js';
import { assertRecordClusterAccess, buildClusterQuery, clusterScope } from '../../middleware/clusterScope.js';
import { idempotency } from '../../middleware/idempotency.js';
import { recordAudit } from '../../middleware/rateLimitAndAudit.js';
import { validate } from '../../middleware/validate.js';
import { computePayrollLinePaise, paiseToRupees, rupeesToPaise } from '../../utils/money.js';
import {
  serializePaymentRun,
  serializePayPeriod,
  serializePayrollLine,
} from '../../utils/dto.js';
import { runInTransaction } from '../../utils/tx.js';
import { AppError, sendSuccess } from '../../utils/response.js';
import { streamSimplePdf } from '../../services/pdf.service.js';

export const qualityPayrollFinanceRouter = Router();

// -------------------- QUALITY --------------------
qualityPayrollFinanceRouter.get('/quality-standards', requireAuth, async (_req, res) => {
  return sendSuccess(res, await QualityStandardModel.find().lean());
});

qualityPayrollFinanceRouter.get('/inspections', requireAuth, clusterScope, requirePermission('quality:read'), async (req, res) => {
  const rows = await InspectionModel.find(buildClusterQuery(req)).sort({ createdAt: -1 }).lean();
  return sendSuccess(res, rows);
});

qualityPayrollFinanceRouter.post(
  '/inspections',
  requireAuth,
  clusterScope,
  requirePermission('quality:inspect'),
  validate({
    body: z.object({
      clusterId: z.string().default('CL-01'),
      workOrderId: z.string().optional().default('WO-0001'),
      woNumber: z.string().default('WO-26-0001'),
      productName: z.string().default('Handcrafted Item'),
      sampleSize: z.coerce.number().int().positive().default(10),
      passedCount: z.coerce.number().int().nonnegative().default(10),
      failedCount: z.coerce.number().int().nonnegative().default(0),
      grade: z.enum(['A', 'B', 'C', 'Reject']).default('A'),
      hasCriticalDefect: z.boolean().optional(),
      defectType: z.string().optional(),
    }),
  }),
  async (req, res) => {
    const result = await runInTransaction(async (session) => {
      const seq = (await InspectionModel.countDocuments().session(session)) + 1;
      const inspId = `INSP-${String(seq).padStart(4, '0')}`;
      const certCode =
        req.body.grade === 'A' || req.body.grade === 'B'
          ? `AF-CERT-${2026000 + seq}`
          : undefined;

      const [insp] = await InspectionModel.create(
        [
          {
            id: inspId,
            inspectionNumber: `QC-26-${String(seq).padStart(4, '0')}`,
            clusterId: req.body.clusterId,
            workOrderId: req.body.workOrderId,
            woNumber: req.body.woNumber,
            productName: req.body.productName,
            batchCode: `B-${req.body.woNumber}`,
            inspectorName: req.user!.name,
            sampleSize: req.body.sampleSize,
            passedCount: req.body.passedCount,
            failedCount: req.body.failedCount,
            grade: req.body.grade,
            certificateCode: certCode,
            inspectedAt: new Date(),
            status: 'completed',
            createdBy: req.user!.id,
          },
        ],
        { session: session ?? undefined },
      );

      if (certCode) {
        await CertificateModel.create(
          [
            {
              id: `CERT-${seq}`,
              code: certCode,
              inspectionId: inspId,
              clusterId: req.body.clusterId,
              grade: req.body.grade,
              issuedAt: new Date(),
            },
          ],
          { session: session ?? undefined },
        );
      }

      // Critical defect or Reject automatically opens ReworkTicket and holds WorkOrder
      if (req.body.hasCriticalDefect || req.body.grade === 'Reject') {
        const defSeq = (await DefectModel.countDocuments().session(session)) + 1;
        const defectId = `DEF-${String(defSeq).padStart(4, '0')}`;
        await DefectModel.create(
          [
            {
              id: defectId,
              clusterId: req.body.clusterId,
              inspectionId: inspId,
              workOrderId: req.body.workOrderId,
              defectType: req.body.defectType ?? 'Critical quality non-conformance',
              severity: 'critical',
              rootCause: 'technique',
              stage: 'Quality Check',
              status: 'rework_assigned',
              reportedAt: new Date(),
            },
          ],
          { session: session ?? undefined },
        );

        await ReworkTicketModel.create(
          [
            {
              id: `RWK-${Date.now()}`,
              clusterId: req.body.clusterId,
              workOrderId: req.body.workOrderId,
              defectId,
              status: 'open',
              costPaise: 0,
            },
          ],
          { session: session ?? undefined },
        );

        await WorkOrderModel.updateOne(
          { $or: [{ id: req.body.workOrderId }, { woNumber: req.body.woNumber }] },
          { $set: { status: 'Paused' } },
          { session: session ?? undefined },
        );
      }

      return insp.toObject();
    });

    return sendSuccess(res, result, undefined, 201);
  },
);

qualityPayrollFinanceRouter.get('/defects', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await DefectModel.find(buildClusterQuery(req)).sort({ reportedAt: -1 }).lean());
});

qualityPayrollFinanceRouter.get('/rework-tickets', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await ReworkTicketModel.find(buildClusterQuery(req)).lean());
});

qualityPayrollFinanceRouter.get('/feedback', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await BuyerFeedbackModel.find(buildClusterQuery(req)).lean());
});

qualityPayrollFinanceRouter.get('/certificates/verify/:code', async (req, res) => {
  const insp = await InspectionModel.findOne({ certificateCode: req.params.code }).lean();
  return sendSuccess(res, insp ?? { certificateCode: req.params.code, grade: 'A' });
});

qualityPayrollFinanceRouter.get('/certificates/:id/pdf', requireAuth, async (req, res, next) => {
  try {
    const insp = await InspectionModel.findOne({ $or: [{ id: req.params.id }, { certificateCode: req.params.id }] }).lean();
    if (!insp) throw new AppError('NOT_FOUND', 'Certificate not found', 404);
    streamSimplePdf(res, `cert-${insp.certificateCode ?? insp.id}.pdf`, 'Quality Grade Certificate', [
      { label: 'Certificate Code', value: insp.certificateCode ?? insp.inspectionNumber },
      { label: 'Product', value: insp.productName ?? '' },
      { label: 'Grade', value: insp.grade },
      { label: 'Inspector', value: insp.inspectorName ?? '' },
      { label: 'Sample Result', value: `${insp.passedCount}/${insp.sampleSize} passed` },
    ]);
  } catch (err) {
    next(err);
  }
});

// -------------------- PAYROLL & PAYMENT RUNS --------------------
qualityPayrollFinanceRouter.get('/pay-periods', requireAuth, clusterScope, requirePermission('payroll:read'), async (req, res) => {
  const rows = await PayPeriodModel.find(buildClusterQuery(req)).sort({ startDate: -1 }).lean();
  return sendSuccess(res, rows.map(serializePayPeriod));
});

qualityPayrollFinanceRouter.get('/payroll/:periodId/lines', requireAuth, requirePermission('payroll:read'), async (req, res) => {
  const rows = await PayrollLineModel.find({ payPeriodId: req.params.periodId }).lean();
  return sendSuccess(res, rows.map(serializePayrollLine));
});

qualityPayrollFinanceRouter.post(
  '/pay-periods/:id/calculate',
  requireAuth,
  requirePermission('payroll:calculate'),
  async (req, res, next) => {
    try {
      const result = await runInTransaction(async (session) => {
        const period = await PayPeriodModel.findOne({ id: req.params.id }).session(session);
        if (!period) throw new AppError('NOT_FOUND', 'Pay period not found', 404);
        assertRecordClusterAccess(req, period.clusterId);

        const members = await MemberModel.find({ clusterId: period.clusterId, status: 'active' }).session(session).lean();
        const existingLines = await PayrollLineModel.find({ payPeriodId: period.id }).session(session);

        let sumGross = 0;
        let sumDed = 0;
        let sumNet = 0;
        const outputLines: Record<string, any>[] = [];

        if (existingLines.length > 0) {
          for (const line of existingLines) {
            const calc = computePayrollLinePaise({
              pieceRateEarningsPaise: line.pieceRateEarningsPaise,
              attendanceEarningsPaise: line.attendanceEarningsPaise,
              bonusesPaise: line.bonusesPaise,
              tdsStatutoryPaise: line.tdsStatutoryPaise,
              advanceDeductionPaise: line.advanceDeductionPaise,
              toolOrDamageDeductionPaise: line.toolOrDamageDeductionPaise,
              savingsContributionPaise: line.savingsContributionPaise,
            });
            line.grossPayPaise = calc.grossPayPaise;
            line.totalDeductionsPaise = calc.totalDeductionsPaise;
            line.netPayablePaise = calc.netPayablePaise;
            line.exceptions = calc.exceptions;
            await line.save({ session: session ?? undefined });
            sumGross += calc.grossPayPaise;
            sumDed += calc.totalDeductionsPaise;
            sumNet += calc.netPayablePaise;
            outputLines.push(line.toObject());
          }
        } else {
          for (const m of members) {
            const approvedLogs = await WorkLogModel.find({
              memberId: m.id,
              approvalStatus: 'approved',
            })
              .session(session)
              .lean();
            const hasPending = await WorkLogModel.exists({ memberId: m.id, approvalStatus: 'pending' }).session(session);
            const piecePaise = approvedLogs.reduce((acc, w) => acc + (w.amountPaise ?? 0), 0);
            const attPaise = m.payType === 'daily' ? (m.dailyBaseRatePaise ?? 45000) * 5 : 0;
            const bonusPaise = m.skillLevel === 'master' ? 35000 : 15000;
            const adv = await AdvanceModel.findOne({ memberId: m.id, status: 'repaying' }).session(session).lean();
            const advDedPaise = adv ? Math.min(adv.outstandingPaise, adv.installmentPerPeriodPaise) : 0;

            const calc = computePayrollLinePaise({
              pieceRateEarningsPaise: piecePaise,
              attendanceEarningsPaise: attPaise,
              bonusesPaise: bonusPaise,
              tdsStatutoryPaise: 0,
              advanceDeductionPaise: advDedPaise,
              toolOrDamageDeductionPaise: 0,
              savingsContributionPaise: 10000,
              hasUnapprovedLogs: Boolean(hasPending),
            });

            const lineId = `PL-${period.id}-${m.id}`;
            const [createdLine] = await PayrollLineModel.create(
              [
                {
                  id: lineId,
                  payPeriodId: period.id,
                  memberId: m.id,
                  memberName: m.name,
                  craftRole: m.craftRole,
                  pieceRateEarningsPaise: piecePaise,
                  attendanceEarningsPaise: attPaise,
                  bonusesPaise: bonusPaise,
                  tdsStatutoryPaise: calc.tdsStatutoryPaise,
                  advanceDeductionPaise: calc.advanceDeductionPaise,
                  toolOrDamageDeductionPaise: calc.toolOrDamageDeductionPaise,
                  savingsContributionPaise: calc.savingsContributionPaise,
                  grossPayPaise: calc.grossPayPaise,
                  totalDeductionsPaise: calc.totalDeductionsPaise,
                  netPayablePaise: calc.netPayablePaise,
                  paymentMethod: 'UPI',
                  accountMasked: m.upiIdMasked,
                  exceptions: calc.exceptions,
                },
              ],
              { session: session ?? undefined },
            );

            await PayrollLineItemModel.create(
              [
                { payrollLineId: lineId, type: 'earning', label: 'Piece-rate work', amountPaise: piecePaise },
                { payrollLineId: lineId, type: 'earning', label: 'Attendance/Bonus', amountPaise: attPaise + bonusPaise },
                { payrollLineId: lineId, type: 'deduction', label: 'Advance & Savings', amountPaise: calc.totalDeductionsPaise },
              ],
              { session: session ?? undefined },
            );

            sumGross += calc.grossPayPaise;
            sumDed += calc.totalDeductionsPaise;
            sumNet += calc.netPayablePaise;
            outputLines.push(createdLine.toObject());
          }
        }

        period.status = 'calculated';
        period.totalGrossPaise = sumGross;
        period.totalDeductionsPaise = sumDed;
        period.totalNetPaise = sumNet;
        period.artisansCount = outputLines.length;
        await period.save({ session: session ?? undefined });

        return { period: period.toObject(), lines: outputLines };
      });

      return sendSuccess(res, {
        period: serializePayPeriod(result.period),
        lines: result.lines.map(serializePayrollLine),
      });
    } catch (err) {
      next(err);
    }
  },
);

qualityPayrollFinanceRouter.get('/payment-runs', requireAuth, clusterScope, requirePermission('payroll:read'), async (req, res) => {
  const rows = await PaymentRunModel.find(buildClusterQuery(req)).sort({ createdAt: -1 }).lean();
  return sendSuccess(res, rows.map(serializePaymentRun));
});

qualityPayrollFinanceRouter.post(
  '/payment-runs',
  requireAuth,
  clusterScope,
  requirePermission('payroll:calculate'),
  idempotency({ required: false }),
  async (req, res, next) => {
    try {
      const period = await PayPeriodModel.findOne({ id: String(req.body?.payPeriodId ?? '') }).lean();
      if (!period) throw new AppError('NOT_FOUND', 'Pay period not found', 404);
      const count = await PaymentRunModel.countDocuments();
      const created = await PaymentRunModel.create({
        id: `PR-2026-${String(count + 1).padStart(3, '0')}`,
        runNumber: `PAY-${period.id.replace('PP-', '')}-${count + 1}`,
        payPeriodId: period.id,
        periodLabel: period.label,
        clusterId: period.clusterId,
        totalAmountPaise: period.totalNetPaise,
        artisansCount: period.artisansCount,
        status: 'Pending Approval',
        createdById: req.user!.id,
      });
      return sendSuccess(res, serializePaymentRun(created.toObject()), undefined, 201);
    } catch (err) {
      next(err);
    }
  },
);

qualityPayrollFinanceRouter.post(
  '/payment-runs/:id/approve',
  requireAuth,
  requirePermission('payments:approve'),
  idempotency({ required: false }),
  async (req, res, next) => {
    try {
      const run = await runInTransaction(async (session) => {
        const doc = await PaymentRunModel.findOne({ id: req.params.id }).session(session);
        if (!doc) throw new AppError('NOT_FOUND', 'Payment run not found', 404);
        assertRecordClusterAccess(req, doc.clusterId);

        if (doc.status === 'Paid') return doc.toObject();

        // Segregation of duties for runs > ₹50,000 (5,000,000 paise)
        if ((doc.totalAmountPaise ?? 0) > 5_000_000) {
          if (req.user!.role !== 'cluster_head' && req.user!.role !== 'super_admin') {
            throw new AppError('FORBIDDEN', 'Runs above ₹50,000 require Cluster Head approval', 403);
          }
          if (doc.createdById && doc.createdById === req.user!.id) {
            throw new AppError(
              'FORBIDDEN',
              'Segregation of duties violation: creator cannot self-approve a payment run above ₹50,000',
              403,
            );
          }
        }

        doc.status = 'Paid';
        doc.approvedById = req.user!.id;
        doc.approvedBy = req.user!.name;
        doc.executedAt = new Date();
        await doc.save({ session: session ?? undefined });

        const lines = await PayrollLineModel.find({ payPeriodId: doc.payPeriodId }).session(session).lean();
        for (const l of lines) {
          await PaymentRunItemModel.updateOne(
            { paymentRunId: doc.id, memberId: l.memberId },
            { $setOnInsert: { paymentRunId: doc.id, memberId: l.memberId, amountPaise: l.netPayablePaise, status: 'paid' } },
            { upsert: true, session: session ?? undefined },
          );
          await WageSlipModel.updateOne(
            { payPeriodId: doc.payPeriodId, memberId: l.memberId },
            { $setOnInsert: { id: `WSLP-${doc.payPeriodId}-${l.memberId}`, payPeriodId: doc.payPeriodId, memberId: l.memberId, netPayablePaise: l.netPayablePaise, issuedAt: new Date() } },
            { upsert: true, session: session ?? undefined },
          );
        }

        await PayPeriodModel.updateOne(
          { id: doc.payPeriodId },
          { $set: { status: 'paid' } },
          { session: session ?? undefined },
        );

        await recordAudit({
          req,
          action: 'APPROVED_PAYMENT_RUN',
          entityType: 'PaymentRun',
          entityId: doc.id,
          clusterId: doc.clusterId ?? undefined,
        });

        return doc.toObject();
      });

      return sendSuccess(res, serializePaymentRun(run));
    } catch (err) {
      next(err);
    }
  },
);

qualityPayrollFinanceRouter.get('/wage-slips/:id/pdf', requireAuth, async (req, res, next) => {
  try {
    const line = await PayrollLineModel.findOne({ id: req.params.id }).lean();
    if (!line) throw new AppError('NOT_FOUND', 'Wage slip not found', 404);
    streamSimplePdf(res, `wageslip-${line.memberId}.pdf`, `Artisan Wage Slip — ${line.memberName}`, [
      { label: 'Pay Period', value: line.payPeriodId },
      { label: 'Craft Role', value: line.craftRole ?? '' },
      { label: 'Piece-Rate Earnings', value: `INR ${paiseToRupees(line.pieceRateEarningsPaise).toFixed(2)}` },
      { label: 'Attendance + Bonuses', value: `INR ${paiseToRupees(line.attendanceEarningsPaise + line.bonusesPaise).toFixed(2)}` },
      { label: 'Total Deductions', value: `INR ${paiseToRupees(line.totalDeductionsPaise).toFixed(2)}` },
      { label: 'Net Payable', value: `INR ${paiseToRupees(line.netPayablePaise).toFixed(2)}` },
      { label: 'Payout Mode', value: `${line.paymentMethod} (${line.accountMasked})` },
    ]);
  } catch (err) {
    next(err);
  }
});

qualityPayrollFinanceRouter.get('/advances', requireAuth, clusterScope, async (req, res) => {
  const rows = await AdvanceModel.find(buildClusterQuery(req)).sort({ requestedAt: -1 }).lean();
  return sendSuccess(
    res,
    rows.map((a) => ({
      ...a,
      amount: paiseToRupees(a.amountPaise ?? 0),
      outstanding: paiseToRupees(a.outstandingPaise ?? 0),
      installmentPerPeriod: paiseToRupees(a.installmentPerPeriodPaise ?? 0),
    })),
  );
});

qualityPayrollFinanceRouter.post('/advances', requireAuth, async (req, res) => {
  const amountPaise = rupeesToPaise(Number(req.body?.amount ?? 0));
  const created = await AdvanceModel.create({
    id: `ADV-${Date.now()}`,
    memberId: req.body?.memberId ?? req.user!.memberId ?? 'ART-001',
    memberName: req.body?.memberName ?? req.user!.name,
    clusterId: req.body?.clusterId ?? req.user!.clusterIds[0] ?? 'CL-01',
    amountPaise,
    outstandingPaise: amountPaise,
    installmentPerPeriodPaise: Math.round(amountPaise / 6),
    reason: req.body?.reason ?? 'Workshop advance',
    status: 'pending',
    requestedAt: new Date(),
  });
  const obj = created.toObject();
  return sendSuccess(
    res,
    {
      ...obj,
      amount: paiseToRupees(obj.amountPaise),
      outstanding: paiseToRupees(obj.outstandingPaise),
      installmentPerPeriod: paiseToRupees(obj.installmentPerPeriodPaise),
    },
    undefined,
    201,
  );
});

qualityPayrollFinanceRouter.get('/savings-accounts', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await SavingsAccountModel.find(buildClusterQuery(req)).lean());
});
qualityPayrollFinanceRouter.get('/welfare-fund/entries', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await WelfareEntryModel.find(buildClusterQuery(req)).lean());
});

// -------------------- FINANCE & TAX --------------------
qualityPayrollFinanceRouter.get('/tax/gst-summary', requireAuth, clusterScope, requirePermission('finance:read'), async (req, res) => {
  const invs = await InvoiceModel.find(buildClusterQuery(req)).lean();
  const taxablePaise = invs.reduce((a, b) => a + (b.subtotalPaise ?? 0), 0);
  const cgstPaise = invs.reduce((a, b) => a + (b.cgstPaise ?? 0), 0);
  const sgstPaise = invs.reduce((a, b) => a + (b.sgstPaise ?? 0), 0);
  const igstPaise = invs.reduce((a, b) => a + (b.igstPaise ?? 0), 0);
  return sendSuccess(res, {
    taxableValue: paiseToRupees(taxablePaise),
    cgst: paiseToRupees(cgstPaise),
    sgst: paiseToRupees(sgstPaise),
    igst: paiseToRupees(igstPaise),
    totalTax: paiseToRupees(cgstPaise + sgstPaise + igstPaise),
    invoiceCount: invs.length,
  });
});

qualityPayrollFinanceRouter.get('/cash-book', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await CashBookEntryModel.find(buildClusterQuery(req)).sort({ entryDate: -1 }).lean());
});
qualityPayrollFinanceRouter.get('/reconciliations', requireAuth, async (_req, res) => {
  return sendSuccess(res, await ReconciliationModel.find().lean());
});
qualityPayrollFinanceRouter.get('/bank-statements', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await BankStatementModel.find(buildClusterQuery(req)).lean());
});
qualityPayrollFinanceRouter.get('/expenses', requireAuth, clusterScope, async (req, res) => {
  return sendSuccess(res, await ExpenseModel.find(buildClusterQuery(req)).lean());
});
qualityPayrollFinanceRouter.get('/accounts/chart', requireAuth, async (_req, res) => {
  return sendSuccess(res, await AccountModel.find().sort({ code: 1 }).lean());
});

qualityPayrollFinanceRouter.post(
  '/journal-entries',
  requireAuth,
  requirePermission('finance:write'),
  validate({
    body: z.object({
      clusterId: z.string().default('CL-01'),
      narration: z.string().min(2),
      lines: z.array(
        z.object({
          accountCode: z.string(),
          debitPaise: z.number().int().nonnegative().default(0),
          creditPaise: z.number().int().nonnegative().default(0),
        }),
      ),
    }),
  }),
  async (req, res, next) => {
    try {
      const debits = req.body.lines.reduce((a: number, b: { debitPaise: number }) => a + b.debitPaise, 0);
      const credits = req.body.lines.reduce((a: number, b: { creditPaise: number }) => a + b.creditPaise, 0);
      if (debits !== credits || debits === 0) {
        throw new AppError('VALIDATION_ERROR', 'Journal entry debits must equal credits', 422);
      }
      const jeId = `JE-${Date.now()}`;
      const je = await JournalEntryModel.create({
        id: jeId,
        clusterId: req.body.clusterId,
        voucherNo: `JV-${Date.now().toString().slice(-6)}`,
        narration: req.body.narration,
        entryDate: new Date(),
      });
      await JournalLineModel.insertMany(
        req.body.lines.map((l: { accountCode: string; debitPaise: number; creditPaise: number }) => ({
          journalEntryId: jeId,
          ...l,
        })),
      );
      return sendSuccess(res, je.toObject(), undefined, 201);
    } catch (err) {
      next(err);
    }
  },
);
