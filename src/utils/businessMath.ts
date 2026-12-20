// Pure deterministic calculation and business naming helpers for LifeHub Business Tools

export function clampNonNegative(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return value;
}

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export interface DocumentLineItem {
  id: string;
  description: string;
  qty: number;
  unitPrice: number;
}

export interface DocumentTotalsResult {
  subtotal: number;
  discountAmount: number;
  taxableBase: number;
  taxAmount: number;
  shippingAmount: number;
  grandTotal: number;
}

export function calculateDocumentTotals(params: {
  items: DocumentLineItem[];
  taxRatePct: number;
  discountValue: number;
  discountType?: 'amount' | 'percent';
  shippingFee?: number;
}): DocumentTotalsResult {
  const subtotal = roundMoney(
    params.items.reduce(
      (sum, item) => sum + clampNonNegative(item.qty) * clampNonNegative(item.unitPrice),
      0
    )
  );
  const rawDisc = clampNonNegative(params.discountValue);
  const discountAmount = roundMoney(
    params.discountType === 'percent'
      ? Math.min(subtotal, subtotal * (Math.min(100, rawDisc) / 100))
      : Math.min(subtotal, rawDisc)
  );
  const taxableBase = roundMoney(Math.max(0, subtotal - discountAmount));
  const taxRate = clampNonNegative(params.taxRatePct);
  const taxAmount = roundMoney(taxableBase * (taxRate / 100));
  const shippingAmount = roundMoney(clampNonNegative(params.shippingFee ?? 0));
  const grandTotal = roundMoney(taxableBase + taxAmount + shippingAmount);

  return {
    subtotal,
    discountAmount,
    taxableBase,
    taxAmount,
    shippingAmount,
    grandTotal,
  };
}

export interface ProfitLossResult {
  totalRevenue: number;
  totalProductCost: number;
  totalCosts: number;
  grossProfit: number;
  netProfit: number;
  profitMarginPct: number;
  markupPct: number;
  isLoss: boolean;
  lossAmount: number;
  breakEvenUnits: number | null;
}

export function calculateProfitAndLoss(params: {
  sellingPrice: number;
  purchaseCost: number;
  operatingExpenses: number;
  quantitySold: number;
  additionalCosts: number;
}): ProfitLossResult {
  const sell = clampNonNegative(params.sellingPrice);
  const buy = clampNonNegative(params.purchaseCost);
  const opEx = clampNonNegative(params.operatingExpenses);
  const qty = Math.max(0, Math.floor(clampNonNegative(params.quantitySold)));
  const extra = clampNonNegative(params.additionalCosts);

  const totalRevenue = roundMoney(sell * qty);
  const totalProductCost = roundMoney(buy * qty);
  const grossProfit = roundMoney(totalRevenue - totalProductCost);
  const totalCosts = roundMoney(totalProductCost + opEx + extra);
  const netProfit = roundMoney(totalRevenue - totalCosts);
  const profitMarginPct = totalRevenue > 0 ? roundPercent((netProfit / totalRevenue) * 100) : 0;
  const markupPct = buy > 0 ? roundPercent(((sell - buy) / buy) * 100) : 0;
  const isLoss = netProfit < 0;
  const lossAmount = isLoss ? roundMoney(Math.abs(netProfit)) : 0;

  const contributionPerUnit = sell - buy;
  const breakEvenUnits =
    contributionPerUnit > 0 ? Math.ceil((opEx + extra) / contributionPerUnit) : null;

  return {
    totalRevenue,
    totalProductCost,
    totalCosts,
    grossProfit,
    netProfit,
    profitMarginPct,
    markupPct,
    isLoss,
    lossAmount,
    breakEvenUnits,
  };
}

export interface DiscountBreakdownResult {
  originalPrice: number;
  primarySavings: number;
  priceAfterPrimary: number;
  extraSavings: number;
  priceAfterDiscounts: number;
  totalSavings: number;
  taxAmount: number;
  finalPrice: number;
}

export function calculateDiscountBreakdown(params: {
  originalPrice: number;
  discountPct: number;
  extraDiscountPct: number;
  taxRatePct: number;
}): DiscountBreakdownResult {
  const original = clampNonNegative(params.originalPrice);
  const d1 = Math.min(100, clampNonNegative(params.discountPct));
  const d2 = Math.min(100, clampNonNegative(params.extraDiscountPct));
  const taxPct = clampNonNegative(params.taxRatePct);

  const primarySavings = roundMoney(original * (d1 / 100));
  const priceAfterPrimary = roundMoney(original - primarySavings);
  const extraSavings = roundMoney(priceAfterPrimary * (d2 / 100));
  const priceAfterDiscounts = roundMoney(priceAfterPrimary - extraSavings);
  const totalSavings = roundMoney(original - priceAfterDiscounts);
  const taxAmount = roundMoney(priceAfterDiscounts * (taxPct / 100));
  const finalPrice = roundMoney(priceAfterDiscounts + taxAmount);

  return {
    originalPrice: roundMoney(original),
    primarySavings,
    priceAfterPrimary,
    extraSavings,
    priceAfterDiscounts,
    totalSavings,
    taxAmount,
    finalPrice,
  };
}

export interface SalesProductLine {
  id: string;
  name: string;
  unitsSold: number;
  unitPrice: number;
  period: 'daily' | 'weekly' | 'monthly';
}

export interface SalesSummaryResult {
  totalUnitsSold: number;
  totalSalesRevenue: number;
  averageSellingPrice: number;
  targetAchievementPct: number;
  remainingSalesTarget: number;
  dailyTotal: number;
  weeklyTotal: number;
  monthlyTotal: number;
}

export function calculateSalesSummary(params: {
  products: SalesProductLine[];
  salesTarget: number;
}): SalesSummaryResult {
  let totalUnitsSold = 0;
  let totalSalesRevenue = 0;
  let dailyTotal = 0;
  let weeklyTotal = 0;
  let monthlyTotal = 0;

  for (const p of params.products) {
    const units = clampNonNegative(p.unitsSold);
    const price = clampNonNegative(p.unitPrice);
    const rev = units * price;
    totalUnitsSold += units;
    totalSalesRevenue += rev;
    if (p.period === 'daily') dailyTotal += rev;
    else if (p.period === 'weekly') weeklyTotal += rev;
    else monthlyTotal += rev;
  }

  totalSalesRevenue = roundMoney(totalSalesRevenue);
  dailyTotal = roundMoney(dailyTotal);
  weeklyTotal = roundMoney(weeklyTotal);
  monthlyTotal = roundMoney(monthlyTotal);

  const averageSellingPrice =
    totalUnitsSold > 0 ? roundMoney(totalSalesRevenue / totalUnitsSold) : 0;
  const target = clampNonNegative(params.salesTarget);
  const targetAchievementPct =
    target > 0 ? roundPercent((totalSalesRevenue / target) * 100) : 0;
  const remainingSalesTarget = roundMoney(Math.max(0, target - totalSalesRevenue));

  return {
    totalUnitsSold,
    totalSalesRevenue,
    averageSellingPrice,
    targetAchievementPct,
    remainingSalesTarget,
    dailyTotal,
    weeklyTotal,
    monthlyTotal,
  };
}

export type RepaymentFrequency = 'monthly' | 'biweekly' | 'weekly';

export interface AmortizationRow {
  period: number;
  payment: number;
  principal: number;
  interest: number;
  balance: number;
}

export interface LoanResult {
  periodicPayment: number;
  monthlyEquivalent: number;
  totalRepayment: number;
  totalInterest: number;
  principalAmount: number;
  totalPeriods: number;
  periodsPerYear: number;
  schedule: AmortizationRow[];
}

export function calculateLoanAmortization(params: {
  principal: number;
  annualInterestRatePct: number;
  durationMonths: number;
  frequency: RepaymentFrequency;
}): LoanResult {
  const P = roundMoney(clampNonNegative(params.principal));
  const apr = clampNonNegative(params.annualInterestRatePct) / 100;
  const months = Math.max(1, Math.round(clampNonNegative(params.durationMonths) || 1));

  const periodsPerYear =
    params.frequency === 'weekly' ? 52 : params.frequency === 'biweekly' ? 26 : 12;
  const totalPeriods = Math.max(1, Math.round((months / 12) * periodsPerYear));
  const r = apr / periodsPerYear;

  let periodicPayment = 0;
  if (P === 0) {
    periodicPayment = 0;
  } else if (r === 0) {
    periodicPayment = P / totalPeriods;
  } else {
    const factor = Math.pow(1 + r, totalPeriods);
    periodicPayment = (P * (r * factor)) / (factor - 1);
  }

  let balance = P;
  let totalInterest = 0;
  const schedule: AmortizationRow[] = [];

  for (let period = 1; period <= totalPeriods && balance > 0.005; period++) {
    const interest = balance * r;
    const isLast = period === totalPeriods;
    const payment = isLast ? balance + interest : Math.min(balance + interest, periodicPayment);
    const principalPaid = payment - interest;
    balance = Math.max(0, balance - principalPaid);
    totalInterest += interest;

    if (schedule.length < 360) {
      schedule.push({
        period,
        payment: roundMoney(payment),
        principal: roundMoney(principalPaid),
        interest: roundMoney(interest),
        balance: roundMoney(balance),
      });
    }
  }

  const totalRepayment = roundMoney(P + totalInterest);
  const roundedPeriodic = roundMoney(periodicPayment);
  const monthlyEquivalent = roundMoney((roundedPeriodic * periodsPerYear) / 12);

  return {
    periodicPayment: roundedPeriodic,
    monthlyEquivalent,
    totalRepayment,
    totalInterest: roundMoney(totalInterest),
    principalAmount: P,
    totalPeriods,
    periodsPerYear,
    schedule,
  };
}

export type SalaryFrequency = 'annual' | 'monthly' | 'biweekly' | 'weekly' | 'hourly';

export interface SalaryResult {
  annualBaseGross: number;
  annualAllowances: number;
  annualBonuses: number;
  grossAnnualEarnings: number;
  annualPension: number;
  annualEstimatedTax: number;
  annualOtherDeductions: number;
  totalDeductions: number;
  netAnnualSalary: number;
  monthlyEquivalentNet: number;
  monthlyEquivalentGross: number;
}

export function calculateSalaryBreakdown(params: {
  grossSalary: number;
  frequency: SalaryFrequency;
  hoursPerWeek: number;
  bonusesAnnual: number;
  allowancesMonthly: number;
  deductionsMonthly: number;
  pensionPct: number;
  taxRatePct: number;
}): SalaryResult {
  const base = clampNonNegative(params.grossSalary);
  const hrs = Math.max(1, clampNonNegative(params.hoursPerWeek) || 40);
  const annualBaseGross =
    params.frequency === 'annual'
      ? base
      : params.frequency === 'monthly'
      ? base * 12
      : params.frequency === 'biweekly'
      ? base * 26
      : params.frequency === 'weekly'
      ? base * 52
      : base * hrs * 52;

  const annualAllowances = roundMoney(clampNonNegative(params.allowancesMonthly) * 12);
  const annualBonuses = roundMoney(clampNonNegative(params.bonusesAnnual));
  const grossAnnualEarnings = roundMoney(annualBaseGross + annualAllowances + annualBonuses);

  const pensionRate = Math.min(50, clampNonNegative(params.pensionPct)) / 100;
  const annualPension = roundMoney(annualBaseGross * pensionRate);

  const taxableBase = Math.max(0, grossAnnualEarnings - annualPension);
  const taxRate = Math.min(75, clampNonNegative(params.taxRatePct)) / 100;
  const annualEstimatedTax = roundMoney(taxableBase * taxRate);

  const annualOtherDeductions = roundMoney(clampNonNegative(params.deductionsMonthly) * 12);
  const totalDeductions = roundMoney(annualPension + annualEstimatedTax + annualOtherDeductions);
  const netAnnualSalary = roundMoney(Math.max(0, grossAnnualEarnings - totalDeductions));

  return {
    annualBaseGross: roundMoney(annualBaseGross),
    annualAllowances,
    annualBonuses,
    grossAnnualEarnings,
    annualPension,
    annualEstimatedTax,
    annualOtherDeductions,
    totalDeductions,
    netAnnualSalary,
    monthlyEquivalentNet: roundMoney(netAnnualSalary / 12),
    monthlyEquivalentGross: roundMoney(grossAnnualEarnings / 12),
  };
}

export interface RegionalTaxResult {
  netAmount: number;
  taxAmount: number;
  finalAmount: number;
}

export function calculateRegionalTax(params: {
  amount: number;
  taxRatePct: number;
  mode: 'exclusive' | 'inclusive';
}): RegionalTaxResult {
  const amt = clampNonNegative(params.amount);
  const rate = clampNonNegative(params.taxRatePct) / 100;

  if (params.mode === 'exclusive') {
    const netAmount = roundMoney(amt);
    const taxAmount = roundMoney(amt * rate);
    const finalAmount = roundMoney(netAmount + taxAmount);
    return { netAmount, taxAmount, finalAmount };
  }

  const netAmount = roundMoney(rate > 0 ? amt / (1 + rate) : amt);
  const taxAmount = roundMoney(amt - netAmount);
  const finalAmount = roundMoney(amt);
  return { netAmount, taxAmount, finalAmount };
}

export type NameCategoryKey =
  | 'Modern'
  | 'Luxury'
  | 'Short'
  | 'Professional'
  | 'Creative'
  | 'Brandable';

export interface GeneratedBusinessName {
  name: string;
  category: NameCategoryKey;
  handle: string;
}

const INDUSTRY_NOUNS: Record<string, string[]> = {
  Technology: ['Grid', 'Pulse', 'Logic', 'Stack', 'Cloud', 'Byte'],
  Retail: ['Market', 'Goods', 'Supply', 'Depot', 'Square', 'Shelf'],
  Food: ['Kitchen', 'Harvest', 'Roast', 'Table', 'Pantry', 'Bistro'],
  Finance: ['Ledger', 'Capital', 'Trust', 'Vault', 'Bridge', 'Asset'],
  Health: ['Care', 'Vital', 'Spring', 'Balance', 'Haven', 'Clinic'],
  Design: ['Studio', 'Atelier', 'Form', 'Craft', 'Frame', 'Press'],
  General: ['Group', 'Hub', 'Works', 'Labs', 'Partners', 'Co.'],
};

export function generateBusinessNames(params: {
  keywords: string;
  industry: string;
  style: NameCategoryKey | 'All';
  businessType: string;
  variant?: number;
}): GeneratedBusinessName[] {
  const tokens = params.keywords
    .split(/[\s,]+/)
    .map((t) => t.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean);
  const primary = tokens[0] || 'Horizon';
  const secondary = tokens[1] || '';
  const cap = primary.charAt(0).toUpperCase() + primary.slice(1).toLowerCase();
  const cap2 = secondary ? secondary.charAt(0).toUpperCase() + secondary.slice(1).toLowerCase() : '';
  const shortRoot = cap.slice(0, Math.min(4, cap.length));
  const v = (params.variant ?? 0) % 3;

  const indPool = INDUSTRY_NOUNS[params.industry] || INDUSTRY_NOUNS.General;
  const n1 = indPool[v % indPool.length];
  const n2 = indPool[(v + 2) % indPool.length];
  const suffixType = params.businessType ? ` ${params.businessType}` : '';

  const all: GeneratedBusinessName[] = [
    // Modern
    { name: `${cap}${n1}`, category: 'Modern', handle: `@${primary.toLowerCase()}${n1.toLowerCase()}` },
    { name: `${cap}Flow${cap2}`, category: 'Modern', handle: `@${primary.toLowerCase()}flow` },
    { name: `Velo${cap}`, category: 'Modern', handle: `@velo${primary.toLowerCase()}` },
    { name: `${cap}Sync`, category: 'Modern', handle: `@${primary.toLowerCase()}sync` },
    // Luxury
    { name: `Maison ${cap}`, category: 'Luxury', handle: `@maison${primary.toLowerCase()}` },
    { name: `${cap} & Aurelia`, category: 'Luxury', handle: `@${primary.toLowerCase()}aurelia` },
    { name: `The ${cap} Reserve`, category: 'Luxury', handle: `@${primary.toLowerCase()}reserve` },
    { name: `${cap} Atelier`, category: 'Luxury', handle: `@${primary.toLowerCase()}atelier` },
    // Short
    { name: `${shortRoot}ly`, category: 'Short', handle: `@${shortRoot.toLowerCase()}ly` },
    { name: `${shortRoot}io`, category: 'Short', handle: `@${shortRoot.toLowerCase()}io` },
    { name: `Nu${shortRoot}`, category: 'Short', handle: `@nu${shortRoot.toLowerCase()}` },
    { name: `${shortRoot}iq`, category: 'Short', handle: `@${shortRoot.toLowerCase()}iq` },
    // Professional
    { name: `${cap} ${n2}${suffixType}`, category: 'Professional', handle: `@${primary.toLowerCase()}${n2.toLowerCase()}` },
    { name: `${cap} Advisory Group`, category: 'Professional', handle: `@${primary.toLowerCase()}group` },
    { name: `Northstar ${cap}`, category: 'Professional', handle: `@northstar${primary.toLowerCase()}` },
    { name: `${cap} Partners`, category: 'Professional', handle: `@${primary.toLowerCase()}partners` },
    // Creative
    { name: `Studio ${cap}`, category: 'Creative', handle: `@studio${primary.toLowerCase()}` },
    { name: `${cap} Foundry`, category: 'Creative', handle: `@${primary.toLowerCase()}foundry` },
    { name: `Kindred ${cap}`, category: 'Creative', handle: `@kindred${primary.toLowerCase()}` },
    { name: `${cap} Collective`, category: 'Creative', handle: `@${primary.toLowerCase()}collective` },
    // Brandable
    { name: `${cap}ora`, category: 'Brandable', handle: `@${primary.toLowerCase()}ora` },
    { name: `${cap}ify`, category: 'Brandable', handle: `@${primary.toLowerCase()}ify` },
    { name: `Kova ${cap}`, category: 'Brandable', handle: `@kova${primary.toLowerCase()}` },
    { name: `${cap}nest`, category: 'Brandable', handle: `@${primary.toLowerCase()}nest` },
  ];

  const rotated =
    v === 0 ? all : [...all.slice(v * 2), ...all.slice(0, v * 2)];
  if (params.style === 'All') return rotated;
  return rotated.filter((item) => item.category === params.style);
}
