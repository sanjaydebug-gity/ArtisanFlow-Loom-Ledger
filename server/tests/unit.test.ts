import { describe, expect, it } from 'vitest';
import {
  computeGstPaise,
  computePayrollLinePaise,
  paiseToRupees,
  roundHalfUp,
  rupeesToPaise,
} from '../src/utils/money.js';
import { getIndianFiscalYear, haversineDistanceMeters } from '../src/utils/dates.js';

describe('Backend Money, GST, Payroll, Geofence & FY Unit Tests', () => {
  it('converts rupees <-> integer paise with half-up rounding', () => {
    expect(roundHalfUp(100.5)).toBe(101);
    expect(rupeesToPaise(1245.675)).toBe(124568);
    expect(paiseToRupees(124568)).toBe(1245.68);
  });

  it('computes intra-state CGST/SGST, inter-state IGST, and zero-rated export', () => {
    const intra = computeGstPaise({
      taxablePaise: 100000,
      gstRatePercent: 5,
      clusterState: 'Tamil Nadu',
      buyerState: 'Tamil Nadu',
    });
    expect(intra.cgstPaise).toBe(2500);
    expect(intra.sgstPaise).toBe(2500);
    expect(intra.grandTotalPaise).toBe(105000);

    const inter = computeGstPaise({
      taxablePaise: 100000,
      gstRatePercent: 12,
      clusterState: 'Tamil Nadu',
      buyerState: 'Maharashtra',
    });
    expect(inter.igstPaise).toBe(12000);

    const exp = computeGstPaise({
      taxablePaise: 100000,
      gstRatePercent: 12,
      clusterState: 'Tamil Nadu',
      buyerState: 'Export',
      isExport: true,
    });
    expect(exp.totalTaxPaise).toBe(0);
  });

  it('calculates payroll deductions and carries forward unrecovered advance balance', () => {
    const res = computePayrollLinePaise({
      pieceRateEarningsPaise: 40000,
      attendanceEarningsPaise: 0,
      bonusesPaise: 0,
      tdsStatutoryPaise: 10000,
      advanceDeductionPaise: 50000,
      toolOrDamageDeductionPaise: 0,
      savingsContributionPaise: 10000,
    });
    expect(res.tdsStatutoryPaise).toBe(10000);
    expect(res.advanceDeductionPaise).toBe(30000);
    expect(res.advanceCarryForwardPaise).toBe(20000);
    expect(res.netPayablePaise).toBe(0);
    expect(res.exceptions).toContain('INSUFFICIENT_GROSS_FOR_ADVANCE');
  });

  it('computes Haversine distance accurately for workshop geofencing and Indian FY', () => {
    const sameSpot = haversineDistanceMeters(12.8342, 79.7036, 12.8342, 79.7036);
    expect(sameSpot).toBe(0);
    const far = haversineDistanceMeters(12.8342, 79.7036, 12.8442, 79.7036);
    expect(far).toBeGreaterThan(1000);
    expect(getIndianFiscalYear(new Date('2026-12-10T00:00:00Z'))).toBe('2026-27');
    expect(getIndianFiscalYear(new Date('2026-02-10T00:00:00Z'))).toBe('2025-26');
  });
});
