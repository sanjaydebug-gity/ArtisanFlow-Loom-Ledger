export type NumberGrouping = 'indian' | 'international';

export function roundToPaisa(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function toPaise(rupees: number): number {
  return Math.round((rupees + Number.EPSILON) * 100);
}

export function fromPaise(paise: number): number {
  return roundToPaisa(paise / 100);
}

export function formatINR(
  amount: number,
  options?: { grouping?: NumberGrouping; decimals?: number; showSymbol?: boolean },
): string {
  const grouping = options?.grouping ?? 'indian';
  const decimals = options?.decimals ?? 2;
  const showSymbol = options?.showSymbol ?? true;
  const safeAmount = Number.isFinite(amount) ? roundToPaisa(amount) : 0;
  const locale = grouping === 'indian' ? 'en-IN' : 'en-US';
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(safeAmount));

  const prefix = safeAmount < 0 ? '-' : '';
  return showSymbol ? `${prefix}₹${formatted}` : `${prefix}${formatted}`;
}

export interface GstInput {
  taxableAmount: number;
  gstRatePercent: number;
  clusterState: string;
  buyerState: string;
  isExport?: boolean;
}

export interface GstBreakdown {
  taxableAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalTax: number;
  grandTotal: number;
  taxType: 'INTRA_STATE' | 'INTER_STATE' | 'EXPORT_ZERO_RATED';
}

export function calculateGST(input: GstInput): GstBreakdown {
  const taxable = roundToPaisa(input.taxableAmount);
  if (input.isExport || input.gstRatePercent <= 0) {
    return {
      taxableAmount: taxable,
      cgst: 0,
      sgst: 0,
      igst: 0,
      totalTax: 0,
      grandTotal: taxable,
      taxType: 'EXPORT_ZERO_RATED',
    };
  }

  const totalPaise = Math.round((taxable * input.gstRatePercent) / 100 * 100);
  const isIntra =
    input.clusterState.trim().toLowerCase() === input.buyerState.trim().toLowerCase();

  if (isIntra) {
    const cgstPaise = Math.floor(totalPaise / 2);
    const sgstPaise = totalPaise - cgstPaise;
    const totalTax = fromPaise(cgstPaise + sgstPaise);
    return {
      taxableAmount: taxable,
      cgst: fromPaise(cgstPaise),
      sgst: fromPaise(sgstPaise),
      igst: 0,
      totalTax,
      grandTotal: roundToPaisa(taxable + totalTax),
      taxType: 'INTRA_STATE',
    };
  }

  const igst = fromPaise(totalPaise);
  return {
    taxableAmount: taxable,
    cgst: 0,
    sgst: 0,
    igst,
    totalTax: igst,
    grandTotal: roundToPaisa(taxable + igst),
    taxType: 'INTER_STATE',
  };
}

export interface PayrollCalculationInput {
  pieceRateEarnings: number;
  attendanceEarnings: number;
  bonuses: number;
  tdsStatutory: number;
  advanceDeduction: number;
  toolOrDamageDeduction: number;
  savingsContribution: number;
  hasUnapprovedLogs?: boolean;
}

export interface PayrollCalculationResult {
  grossPay: number;
  appliedDeductions: {
    tdsStatutory: number;
    advanceDeduction: number;
    toolOrDamageDeduction: number;
    savingsContribution: number;
    totalDeductions: number;
  };
  netPayable: number;
  unrecoveredShortfall: number;
  exceptions: string[];
}

/**
 * Pure payroll calculation following strict deduction priority:
 * 1. Statutory / TDS
 * 2. Advance repayment
 * 3. Tool / damage recovery
 * 4. Optional savings / welfare contribution
 */
export function calculateNetPayroll(input: PayrollCalculationInput): PayrollCalculationResult {
  const grossPaise =
    toPaise(input.pieceRateEarnings) +
    toPaise(input.attendanceEarnings) +
    toPaise(input.bonuses);

  let remainingPaise = Math.max(0, grossPaise);
  const exceptions: string[] = [];

  if (input.hasUnapprovedLogs) {
    exceptions.push('MISSING_WORK_LOG_APPROVAL');
  }

  const take = (requestedRupees: number, code: string): number => {
    const reqPaise = Math.max(0, toPaise(requestedRupees));
    if (reqPaise <= remainingPaise) {
      remainingPaise -= reqPaise;
      return reqPaise;
    }
    const applied = remainingPaise;
    remainingPaise = 0;
    if (reqPaise > applied) {
      exceptions.push(code);
    }
    return applied;
  };

  const tdsPaise = take(input.tdsStatutory, 'INSUFFICIENT_GROSS_FOR_TDS');
  const advPaise = take(input.advanceDeduction, 'INSUFFICIENT_GROSS_FOR_ADVANCE');
  const toolPaise = take(input.toolOrDamageDeduction, 'INSUFFICIENT_GROSS_FOR_RECOVERY');
  const savPaise = take(input.savingsContribution, 'INSUFFICIENT_GROSS_FOR_SAVINGS');

  const requestedTotalPaise =
    Math.max(0, toPaise(input.tdsStatutory)) +
    Math.max(0, toPaise(input.advanceDeduction)) +
    Math.max(0, toPaise(input.toolOrDamageDeduction)) +
    Math.max(0, toPaise(input.savingsContribution));

  const totalAppliedPaise = tdsPaise + advPaise + toolPaise + savPaise;
  const shortfallPaise = Math.max(0, requestedTotalPaise - totalAppliedPaise);

  if (grossPaise > 1000000) {
    // Flag unusual spike (> ₹10,000 in a single run) for supervisor/accountant check
    exceptions.push('UNUSUAL_EARNINGS_SPIKE');
  }

  return {
    grossPay: fromPaise(grossPaise),
    appliedDeductions: {
      tdsStatutory: fromPaise(tdsPaise),
      advanceDeduction: fromPaise(advPaise),
      toolOrDamageDeduction: fromPaise(toolPaise),
      savingsContribution: fromPaise(savPaise),
      totalDeductions: fromPaise(totalAppliedPaise),
    },
    netPayable: fromPaise(remainingPaise),
    unrecoveredShortfall: fromPaise(shortfallPaise),
    exceptions,
  };
}
