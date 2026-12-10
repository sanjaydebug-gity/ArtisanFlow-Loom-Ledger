import { paiseToRupees } from './money.js';

export function serializeMember(m: Record<string, any>) {
  return {
    id: m.id,
    code: m.code,
    clusterId: m.clusterId,
    villageId: m.villageId,
    workshopId: m.workshopId,
    name: m.name,
    gender: m.gender,
    age: m.age,
    mobile: m.phoneMasked || m.phone || '98••••0000',
    craftRole: m.craftRole,
    primaryCraft: m.primaryCraft,
    payType: m.payType,
    dailyBaseRate: paiseToRupees(m.dailyBaseRatePaise ?? 0),
    skillLevel: m.skillLevel,
    skills: m.skills ?? [],
    certifications: m.certifications ?? [],
    familyGroup: m.familyGroup,
    bankAccountMasked: m.bankAccountMasked,
    upiIdMasked: m.upiIdMasked,
    aadhaarMasked: m.aadhaarMasked,
    joinedDate: m.joinedDate,
    status: m.status,
    consentSigned: m.consentSigned,
    avatarColor: m.avatarColor,
  };
}

export function serializeCustomer(c: Record<string, any>) {
  return {
    id: c.id,
    name: c.name,
    type: c.type,
    state: c.state,
    city: c.city,
    gstin: c.gstin,
    pan: c.pan,
    paymentTermsDays: c.paymentTermsDays,
    creditLimit: paiseToRupees(c.creditLimitPaise ?? 0),
    outstandingBalance: paiseToRupees(c.outstandingBalancePaise ?? 0),
    preferredLanguage: c.preferredLanguage,
    email: c.email,
    phone: c.phone,
    healthScore: c.healthScore,
    riskBand: c.riskBand,
    reorderProbability: c.reorderProbability,
    totalOrders: c.totalOrders,
    totalSpend: paiseToRupees(c.totalSpendPaise ?? 0),
    notes: c.notes ?? '',
  };
}

export function serializeProduct(p: Record<string, any>) {
  return {
    id: p.id,
    slug: p.slug,
    clusterId: p.clusterId,
    craft: p.craft,
    category: p.category,
    name: p.name,
    localName: p.localName ?? '',
    hsnCode: p.hsnCode,
    gstRatePercent: p.gstRatePercent,
    originVillage: p.originVillage,
    artisanCredit: p.artisanCredit,
    giTags: p.giTags ?? [],
    lifecycle: p.lifecycle,
    baseCost: paiseToRupees(p.baseCostPaise ?? 0),
    laborCost: paiseToRupees(p.laborCostPaise ?? 0),
    overheadCost: paiseToRupees(p.overheadCostPaise ?? 0),
    mrp: paiseToRupees(p.mrpPaise ?? 0),
    wholesalePrice: paiseToRupees(p.wholesalePricePaise ?? 0),
    unit: p.unit,
    description: p.description ?? '',
    careInstructions: p.careInstructions ?? '',
    imagePlaceholderColor: p.imagePlaceholderColor ?? '#2E3A8C',
    variants: (p.variants ?? []).map((v: Record<string, any>) => ({
      id: v.id,
      sku: v.sku,
      size: v.size,
      color: v.color,
      finish: v.finish,
      mrp: paiseToRupees(v.mrpPaise ?? p.mrpPaise ?? 0),
      wholesalePrice: paiseToRupees(v.wholesalePricePaise ?? p.wholesalePricePaise ?? 0),
      stockAvailable: v.stockAvailable ?? 0,
      stockReserved: v.stockReserved ?? 0,
    })),
    bom: (p.bom ?? []).map((b: Record<string, any>) => ({
      materialId: b.materialId,
      materialName: b.materialName,
      quantityPerUnit: b.quantityPerUnit,
      unit: b.unit,
      wastagePercent: b.wastagePercent,
      unitCost: paiseToRupees(b.unitCostPaise ?? 0),
    })),
  };
}

export function serializeOrder(o: Record<string, any>) {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    clusterId: o.clusterId,
    customerId: o.customerId,
    customerName: o.customerName,
    customerState: o.customerState,
    isExport: Boolean(o.isExport),
    status: o.status,
    priority: o.priority,
    riskLevel: o.riskLevel,
    orderDate: o.orderDate instanceof Date ? o.orderDate.toISOString() : o.orderDate,
    dueDate: o.dueDate instanceof Date ? o.dueDate.toISOString() : o.dueDate,
    subtotal: paiseToRupees(o.subtotalPaise ?? 0),
    cgst: paiseToRupees(o.cgstPaise ?? 0),
    sgst: paiseToRupees(o.sgstPaise ?? 0),
    igst: paiseToRupees(o.igstPaise ?? 0),
    totalAmount: paiseToRupees(o.totalAmountPaise ?? 0),
    paidAmount: paiseToRupees(o.paidAmountPaise ?? 0),
    paymentStatus: o.paymentStatus,
    isCustomOrder: Boolean(o.isCustomOrder),
    sampleApproved: o.sampleApproved,
    lines: (o.lines ?? []).map((l: Record<string, any>) => ({
      ...l,
      unitPrice: l.unitPricePaise !== undefined ? paiseToRupees(l.unitPricePaise) : l.unitPrice,
      lineTotal: l.lineTotalPaise !== undefined ? paiseToRupees(l.lineTotalPaise) : l.lineTotal,
    })),
  };
}

export function serializeInvoice(inv: Record<string, any>) {
  return {
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    orderId: inv.orderId,
    orderNumber: inv.orderNumber,
    clusterId: inv.clusterId,
    customerId: inv.customerId,
    customerName: inv.customerName,
    customerGstin: inv.customerGstin,
    issueDate: inv.issueDate instanceof Date ? inv.issueDate.toISOString() : inv.issueDate,
    dueDate: inv.dueDate instanceof Date ? inv.dueDate.toISOString() : inv.dueDate,
    taxType: inv.taxType,
    subtotal: paiseToRupees(inv.subtotalPaise ?? 0),
    cgst: paiseToRupees(inv.cgstPaise ?? 0),
    sgst: paiseToRupees(inv.sgstPaise ?? 0),
    igst: paiseToRupees(inv.igstPaise ?? 0),
    totalAmount: paiseToRupees(inv.totalAmountPaise ?? 0),
    paidAmount: paiseToRupees(inv.paidAmountPaise ?? 0),
    status: inv.status,
    ewayBillNo: inv.ewayBillNo,
  };
}

export function serializeWorkOrder(wo: Record<string, any>) {
  return {
    id: wo.id,
    woNumber: wo.woNumber,
    orderId: wo.orderId,
    orderNumber: wo.orderNumber,
    clusterId: wo.clusterId,
    productId: wo.productId,
    productName: wo.productName,
    targetQty: wo.targetQty,
    completedQty: wo.completedQty,
    scrapQty: wo.scrapQty,
    currentStage: wo.currentStage,
    assignedArtisanIds: wo.assignedArtisanIds ?? [],
    assignedArtisanNames: wo.assignedArtisanNames ?? [],
    workstation: wo.workstation,
    startDate: wo.startDate instanceof Date ? wo.startDate.toISOString() : wo.startDate,
    dueDate: wo.dueDate instanceof Date ? wo.dueDate.toISOString() : wo.dueDate,
    pieceRatePerUnit: paiseToRupees(wo.pieceRatePerUnitPaise ?? 0),
    status: wo.status,
    priority: wo.priority,
  };
}

export function serializeWorkLog(wl: Record<string, any>) {
  return {
    id: wl.id,
    memberId: wl.memberId,
    memberName: wl.memberName,
    clusterId: wl.clusterId,
    workOrderId: wl.workOrderId,
    woNumber: wl.woNumber,
    productName: wl.productName,
    stage: wl.stage,
    quantity: wl.quantity,
    unit: wl.unit,
    pieceRate: paiseToRupees(wl.pieceRatePaise ?? 0),
    amount: paiseToRupees(wl.amountPaise ?? 0),
    qualityGrade: wl.qualityGrade,
    loggedAt: wl.loggedAt instanceof Date ? wl.loggedAt.toISOString() : wl.loggedAt,
    approvalStatus: wl.approvalStatus,
    disputeNote: wl.disputeNote,
  };
}

export function serializePayPeriod(p: Record<string, any>) {
  return {
    id: p.id,
    clusterId: p.clusterId,
    label: p.label,
    frequency: p.frequency,
    startDate: p.startDate,
    endDate: p.endDate,
    status: p.status,
    totalGross: paiseToRupees(p.totalGrossPaise ?? 0),
    totalDeductions: paiseToRupees(p.totalDeductionsPaise ?? 0),
    totalNet: paiseToRupees(p.totalNetPaise ?? 0),
    artisansCount: p.artisansCount,
  };
}

export function serializePayrollLine(l: Record<string, any>) {
  return {
    id: l.id,
    payPeriodId: l.payPeriodId,
    memberId: l.memberId,
    memberName: l.memberName,
    craftRole: l.craftRole,
    pieceRateEarnings: paiseToRupees(l.pieceRateEarningsPaise ?? 0),
    attendanceEarnings: paiseToRupees(l.attendanceEarningsPaise ?? 0),
    bonuses: paiseToRupees(l.bonusesPaise ?? 0),
    tdsStatutory: paiseToRupees(l.tdsStatutoryPaise ?? 0),
    advanceDeduction: paiseToRupees(l.advanceDeductionPaise ?? 0),
    toolOrDamageDeduction: paiseToRupees(l.toolOrDamageDeductionPaise ?? 0),
    savingsContribution: paiseToRupees(l.savingsContributionPaise ?? 0),
    grossPay: paiseToRupees(l.grossPayPaise ?? 0),
    totalDeductions: paiseToRupees(l.totalDeductionsPaise ?? 0),
    netPayable: paiseToRupees(l.netPayablePaise ?? 0),
    paymentMethod: l.paymentMethod,
    accountMasked: l.accountMasked,
    exceptions: l.exceptions ?? [],
  };
}

export function serializePaymentRun(r: Record<string, any>) {
  return {
    id: r.id,
    runNumber: r.runNumber,
    payPeriodId: r.payPeriodId,
    periodLabel: r.periodLabel,
    clusterId: r.clusterId,
    totalAmount: paiseToRupees(r.totalAmountPaise ?? 0),
    artisansCount: r.artisansCount,
    status: r.status,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
    approvedBy: r.approvedBy,
    executedAt: r.executedAt instanceof Date ? r.executedAt.toISOString() : r.executedAt,
  };
}
