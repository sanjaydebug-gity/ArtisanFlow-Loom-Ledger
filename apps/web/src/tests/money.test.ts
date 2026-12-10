import { describe, expect, it } from 'vitest';
import {
  calculateGST,
  calculateNetPayroll,
  formatINR,
  roundToPaisa,
} from '@/lib/money';

describe('Money, GST, and Payroll Calculations', () => {
  it('rounds to nearest paisa accurately', () => {
    expect(roundToPaisa(124.555)).toBe(124.56);
    expect(roundToPaisa(124.554)).toBe(124.55);
  });

  it('formats INR with Indian grouping and international toggle', () => {
    expect(formatINR(124500)).toBe('₹1,24,500.00');
    expect(formatINR(124500, { grouping: 'international' })).toBe('₹124,500.00');
    expect(formatINR(-450.5)).toBe('-₹450.50');
  });

  it('computes intra-state CGST + SGST vs inter-state IGST vs zero-rated export', () => {
    const intra = calculateGST({
      taxableAmount: 10000,
      gstRatePercent: 5,
      clusterState: 'Tamil Nadu',
      buyerState: 'Tamil Nadu',
    });
    expect(intra.taxType).toBe('INTRA_STATE');
    expect(intra.cgst).toBe(250);
    expect(intra.sgst).toBe(250);
    expect(intra.igst).toBe(0);
    expect(intra.grandTotal).toBe(10500);

    const inter = calculateGST({
      taxableAmount: 10000,
      gstRatePercent: 12,
      clusterState: 'Tamil Nadu',
      buyerState: 'Maharashtra',
    });
    expect(inter.taxType).toBe('INTER_STATE');
    expect(inter.igst).toBe(1200);
    expect(inter.cgst).toBe(0);
    expect(inter.grandTotal).toBe(11200);

    const exp = calculateGST({
      taxableAmount: 10000,
      gstRatePercent: 12,
      clusterState: 'Tamil Nadu',
      buyerState: 'Export',
      isExport: true,
    });
    expect(exp.taxType).toBe('EXPORT_ZERO_RATED');
    expect(exp.totalTax).toBe(0);
    expect(exp.grandTotal).toBe(10000);
  });

  it('applies payroll deductions in strict priority order and prevents silent negative net pay', () => {
    const normal = calculateNetPayroll({
      pieceRateEarnings: 3500.5,
      attendanceEarnings: 500,
      bonuses: 150,
      tdsStatutory: 100,
      advanceDeduction: 400,
      toolOrDamageDeduction: 50,
      savingsContribution: 100,
    });
    expect(normal.grossPay).toBe(4150.5);
    expect(normal.appliedDeductions.totalDeductions).toBe(650);
    expect(normal.netPayable).toBe(3500.5);
    expect(normal.exceptions).toHaveLength(0);

    // Gross 500 cannot cover 200 TDS + 400 Advance + 100 Savings
    const capped = calculateNetPayroll({
      pieceRateEarnings: 500,
      attendanceEarnings: 0,
      bonuses: 0,
      tdsStatutory: 200,
      advanceDeduction: 400,
      toolOrDamageDeduction: 50,
      savingsContribution: 100,
      hasUnapprovedLogs: true,
    });
    expect(capped.appliedDeductions.tdsStatutory).toBe(200);
    expect(capped.appliedDeductions.advanceDeduction).toBe(300);
    expect(capped.appliedDeductions.toolOrDamageDeduction).toBe(0);
    expect(capped.appliedDeductions.savingsContribution).toBe(0);
    expect(capped.netPayable).toBe(0);
    expect(capped.unrecoveredShortfall).toBe(250);
    expect(capped.exceptions).toContain('MISSING_WORK_LOG_APPROVAL');
    expect(capped.exceptions).toContain('INSUFFICIENT_GROSS_FOR_ADVANCE');
  });
});
