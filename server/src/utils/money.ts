export function roundHalfUp(value: number): number {
  return Math.round(value + Number.EPSILON);
}

export function rupeesToPaise(rupees: number): number {
  return roundHalfUp((Number.isFinite(rupees) ? rupees : 0) * 100);
}

export function paiseToRupees(paise: number): number {
  return Math.round(paise) / 100;
}

export interface GstSplitResult {
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  grandTotalPaise: number;
  taxType: 'INTRA_STATE' | 'INTER_STATE' | 'EXPORT_ZERO_RATED';
}

export function computeGstPaise(params: {
  taxablePaise: number;
  gstRatePercent: number;
  clusterState: string;
  buyerState: string;
  isExport?: boolean;
}): GstSplitResult {
  const taxable = Math.max(0, Math.round(params.taxablePaise));
  if (params.isExport || params.gstRatePercent <= 0) {
    return {
      taxablePaise: taxable,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0,
      totalTaxPaise: 0,
      grandTotalPaise: taxable,
      taxType: 'EXPORT_ZERO_RATED',
    };
  }

  const totalTaxPaise = roundHalfUp((taxable * params.gstRatePercent) / 100);
  const isIntra =
    params.clusterState.trim().toLowerCase() === params.buyerState.trim().toLowerCase();

  if (isIntra) {
    const cgstPaise = Math.floor(totalTaxPaise / 2);
    const sgstPaise = totalTaxPaise - cgstPaise;
    return {
      taxablePaise: taxable,
      cgstPaise,
      sgstPaise,
      igstPaise: 0,
      totalTaxPaise,
      grandTotalPaise: taxable + totalTaxPaise,
      taxType: 'INTRA_STATE',
    };
  }

  return {
    taxablePaise: taxable,
    cgstPaise: 0,
    sgstPaise: 0,
    igstPaise: totalTaxPaise,
    totalTaxPaise,
    grandTotalPaise: taxable + totalTaxPaise,
    taxType: 'INTER_STATE',
  };
}

export interface PayrollLineCalcInput {
  pieceRateEarningsPaise: number;
  attendanceEarningsPaise: number;
  bonusesPaise: number;
  tdsStatutoryPaise: number;
  advanceDeductionPaise: number;
  toolOrDamageDeductionPaise: number;
  savingsContributionPaise: number;
  hasUnapprovedLogs?: boolean;
}

export interface PayrollLineCalcResult {
  grossPayPaise: number;
  tdsStatutoryPaise: number;
  advanceDeductionPaise: number;
  toolOrDamageDeductionPaise: number;
  savingsContributionPaise: number;
  totalDeductionsPaise: number;
  netPayablePaise: number;
  advanceCarryForwardPaise: number;
  exceptions: string[];
}

export function computePayrollLinePaise(input: PayrollLineCalcInput): PayrollLineCalcResult {
  const gross =
    Math.max(0, Math.round(input.pieceRateEarningsPaise)) +
    Math.max(0, Math.round(input.attendanceEarningsPaise)) +
    Math.max(0, Math.round(input.bonusesPaise));

  let remaining = gross;
  const exceptions: string[] = [];
  if (input.hasUnapprovedLogs) exceptions.push('MISSING_WORK_LOG_APPROVAL');

  const take = (req: number, code: string) => {
    const amount = Math.max(0, Math.round(req));
    if (amount <= remaining) {
      remaining -= amount;
      return amount;
    }
    const applied = remaining;
    remaining = 0;
    if (amount > applied) exceptions.push(code);
    return applied;
  };

  const tds = take(input.tdsStatutoryPaise, 'INSUFFICIENT_GROSS_FOR_TDS');
  const reqAdv = Math.max(0, Math.round(input.advanceDeductionPaise));
  const adv = take(reqAdv, 'INSUFFICIENT_GROSS_FOR_ADVANCE');
  const tool = take(input.toolOrDamageDeductionPaise, 'INSUFFICIENT_GROSS_FOR_RECOVERY');
  const sav = take(input.savingsContributionPaise, 'INSUFFICIENT_GROSS_FOR_SAVINGS');

  if (gross > 1_000_000) exceptions.push('UNUSUAL_EARNINGS_SPIKE');

  return {
    grossPayPaise: gross,
    tdsStatutoryPaise: tds,
    advanceDeductionPaise: adv,
    toolOrDamageDeductionPaise: tool,
    savingsContributionPaise: sav,
    totalDeductionsPaise: tds + adv + tool + sav,
    netPayablePaise: remaining,
    advanceCarryForwardPaise: Math.max(0, reqAdv - adv),
    exceptions,
  };
}
