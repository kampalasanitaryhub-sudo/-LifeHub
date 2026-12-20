import assert from 'node:assert/strict';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  calculateDiscountBreakdown,
  calculateDocumentTotals,
  calculateLoanAmortization,
  calculateProfitAndLoss,
  calculateRegionalTax,
  calculateSalaryBreakdown,
  calculateSalesSummary,
  generateBusinessNames,
} from '../src/utils/businessMath';
import {
  buildBusinessNamesPdfBlob,
  buildBusinessPlanPdfBlob,
  buildInvoicePdfBlob,
  buildReceiptPdfBlob,
} from '../src/utils/businessPdf';
import {
  BUSINESS_INDUSTRIES,
  GENERATION_QUANTITIES,
  NAMING_STYLES,
  generateBusinessBrands,
  isPronounceableBrandName,
  normalizeNameKey,
} from '../src/utils/businessNamingEngine';
import { buildAvailabilitySearchLinks } from '../src/utils/brandAvailability';
import { buildCsvContent } from '../src/components/tools/business/businessUi';

async function runTests() {
  // 1. Invoice & Receipt Totals
  const docTotals = calculateDocumentTotals({
    items: [
      { id: '1', description: 'Logo Design', qty: 2, unitPrice: 150 },
      { id: '2', description: 'Hosting Setup', qty: 1, unitPrice: 100 },
    ],
    taxRatePct: 10,
    discountValue: 10,
    discountType: 'percent',
    shippingFee: 25,
  });
  assert.equal(docTotals.subtotal, 400);
  assert.equal(docTotals.discountAmount, 40);
  assert.equal(docTotals.taxableBase, 360);
  assert.equal(docTotals.taxAmount, 36);
  assert.equal(docTotals.shippingAmount, 25);
  assert.equal(docTotals.grandTotal, 421);

  // 2. Profit & Loss (Profit + Loss cases)
  const profitCase = calculateProfitAndLoss({
    sellingPrice: 50,
    purchaseCost: 20,
    operatingExpenses: 200,
    quantitySold: 20,
    additionalCosts: 100,
  });
  assert.equal(profitCase.totalRevenue, 1000);
  assert.equal(profitCase.totalProductCost, 400);
  assert.equal(profitCase.grossProfit, 600);
  assert.equal(profitCase.totalCosts, 700);
  assert.equal(profitCase.netProfit, 300);
  assert.equal(profitCase.profitMarginPct, 30);
  assert.equal(profitCase.markupPct, 150);
  assert.equal(profitCase.isLoss, false);
  assert.equal(profitCase.breakEvenUnits, 10);

  const lossCase = calculateProfitAndLoss({
    sellingPrice: 20,
    purchaseCost: 15,
    operatingExpenses: 500,
    quantitySold: 10,
    additionalCosts: 0,
  });
  assert.equal(lossCase.isLoss, true);
  assert.equal(lossCase.lossAmount, 450);

  // 3. Discount Breakdown
  const disc = calculateDiscountBreakdown({
    originalPrice: 200,
    discountPct: 25,
    extraDiscountPct: 10,
    taxRatePct: 8,
  });
  assert.equal(disc.primarySavings, 50);
  assert.equal(disc.priceAfterPrimary, 150);
  assert.equal(disc.extraSavings, 15);
  assert.equal(disc.priceAfterDiscounts, 135);
  assert.equal(disc.taxAmount, 10.8);
  assert.equal(disc.finalPrice, 145.8);

  // 4. Sales Summary
  const sales = calculateSalesSummary({
    products: [
      { id: '1', name: 'A', unitsSold: 10, unitPrice: 20, period: 'daily' },
      { id: '2', name: 'B', unitsSold: 5, unitPrice: 40, period: 'weekly' },
      { id: '3', name: 'C', unitsSold: 5, unitPrice: 120, period: 'monthly' },
    ],
    salesTarget: 2000,
  });
  assert.equal(sales.totalUnitsSold, 20);
  assert.equal(sales.totalSalesRevenue, 1000);
  assert.equal(sales.averageSellingPrice, 50);
  assert.equal(sales.targetAchievementPct, 50);
  assert.equal(sales.remainingSalesTarget, 1000);
  assert.equal(sales.dailyTotal, 200);
  assert.equal(sales.weeklyTotal, 200);
  assert.equal(sales.monthlyTotal, 600);

  // 5. Loan Amortization (0% APR & Standard APR)
  const zeroLoan = calculateLoanAmortization({
    principal: 12000,
    annualInterestRatePct: 0,
    durationMonths: 12,
    frequency: 'monthly',
  });
  assert.equal(zeroLoan.periodicPayment, 1000);
  assert.equal(zeroLoan.totalInterest, 0);
  assert.equal(zeroLoan.totalRepayment, 12000);
  assert.equal(zeroLoan.schedule.length, 12);
  assert.equal(zeroLoan.schedule[11].balance, 0);

  const stdLoan = calculateLoanAmortization({
    principal: 10000,
    annualInterestRatePct: 12,
    durationMonths: 24,
    frequency: 'biweekly',
  });
  assert.equal(stdLoan.periodsPerYear, 26);
  assert.equal(stdLoan.totalPeriods, 52);
  assert.ok(stdLoan.totalInterest > 1000 && stdLoan.totalInterest < 1500);

  // 6. Salary Breakdown
  const salary = calculateSalaryBreakdown({
    grossSalary: 4000,
    frequency: 'monthly',
    hoursPerWeek: 40,
    bonusesAnnual: 2000,
    allowancesMonthly: 500,
    deductionsMonthly: 100,
    pensionPct: 5,
    taxRatePct: 20,
  });
  assert.equal(salary.annualBaseGross, 48000);
  assert.equal(salary.annualAllowances, 6000);
  assert.equal(salary.grossAnnualEarnings, 56000);
  assert.equal(salary.annualPension, 2400);
  assert.equal(salary.annualEstimatedTax, 10720);
  assert.equal(salary.annualOtherDeductions, 1200);
  assert.equal(salary.netAnnualSalary, 41680);

  // 7. Regional Tax
  const exTax = calculateRegionalTax({ amount: 100, taxRatePct: 18, mode: 'exclusive' });
  assert.deepEqual(exTax, { netAmount: 100, taxAmount: 18, finalAmount: 118 });
  const inTax = calculateRegionalTax({ amount: 118, taxRatePct: 18, mode: 'inclusive' });
  assert.deepEqual(inTax, { netAmount: 100, taxAmount: 18, finalAmount: 118 });

  // 8. Legacy Business Name Helper + Upgraded Business Naming Engine
  const legacyNames = generateBusinessNames({
    keywords: 'kampala solar',
    industry: 'Technology',
    style: 'All',
    businessType: 'LLC',
  });
  assert.equal(legacyNames.length, 24);

  // 8a. All 5 requested quantities (10, 20, 50, 100, 200)
  for (const qty of GENERATION_QUANTITIES) {
    const batch = generateBusinessBrands({
      keywords: 'Fashion, elegance, luxury, beauty',
      industry: 'Fashion',
      style: 'All',
      quantity: qty,
    });
    assert.equal(batch.length, qty, `Expected exact quantity ${qty}`);
    for (const item of batch) {
      assert.ok(isPronounceableBrandName(item.name), `Unpronounceable name: ${item.name}`);
      assert.ok(item.description.length > 20, `Missing description for ${item.name}`);
      assert.ok(item.handle.startsWith('@'), `Invalid handle: ${item.handle}`);
    }
  }

  // 8b. All 26 industries + custom industry
  assert.equal(BUSINESS_INDUSTRIES.length, 26);
  for (const ind of [...BUSINESS_INDUSTRIES, 'Solar Microgrids']) {
    const res = generateBusinessBrands({
      keywords: 'prime, craft',
      industry: ind,
      style: 'All',
      quantity: 10,
    });
    assert.equal(res.length, 10, `Industry ${ind} failed to produce 10 names`);
  }

  // 8c. All 14 naming styles
  assert.equal(NAMING_STYLES.length, 14);
  for (const style of NAMING_STYLES) {
    const res = generateBusinessBrands({
      keywords: 'velvet, bloom',
      industry: 'Beauty',
      style,
      quantity: 20,
    });
    assert.equal(res.length, 20, `Style ${style} failed to produce 20 names`);
    assert.ok(
      res.every((r) => r.style === style),
      `Style mismatch when requesting ${style}`
    );
  }

  // 8d. 5 consecutive Generate More batches of 200 names = 1,000 unique names with single style & empty keywords
  const seenKeys = new Set<string>();
  const collectedNames: ReturnType<typeof generateBusinessBrands> = [];
  for (let batchIdx = 0; batchIdx < 5; batchIdx++) {
    const batch = generateBusinessBrands({
      keywords: '',
      industry: 'Fashion',
      style: 'Luxury',
      quantity: 200,
      sessionBatchIndex: batchIdx,
      excludeNormalizedNames: seenKeys,
    });
    assert.equal(
      batch.length,
      200,
      `Narrow single-style empty-keyword batch ${batchIdx} returned ${batch.length}/200`
    );
    for (const item of batch) {
      const k = normalizeNameKey(item.name);
      assert.ok(!seenKeys.has(k), `Duplicate name generated across batches: ${item.name}`);
      seenKeys.add(k);
      collectedNames.push(item);
    }
  }
  assert.equal(seenKeys.size, 1000, 'Expected 1,000 unique names across 5 batches');

  // 8e. Quality & edge checks
  assert.equal(normalizeNameKey('Maison Privé'), 'maisonprive');
  assert.equal(isPronounceableBrandName('Bcdgfgh'), false);
  assert.equal(isPronounceableBrandName('Scam Hub'), false);
  assert.equal(isPronounceableBrandName('Velora Atelier'), true);

  const availLinks = buildAvailabilitySearchLinks('Velora Atelier', 'veloraatelier');
  assert.ok(availLinks.icannLookup.includes('veloraatelier.com'));
  assert.ok(availLinks.wipoTrademark.includes('Velora%20Atelier'));

  const csvExport = buildCsvContent(
    ['Business Name', 'Naming Style', 'Suggested Handle'],
    collectedNames.slice(0, 20).map((n) => [n.name, n.style, n.handle])
  );
  assert.ok(csvExport.includes('Business Name') && csvExport.split('\n').length === 21);

  // 9. PDF Binary Generation (including Business Names Portfolio PDF & WinAnsi fallback safety)
  const namesPdf = await buildBusinessNamesPdfBlob({
    industry: 'Fashion',
    style: 'Luxury',
    keywords: 'elegance, silk',
    items: collectedNames.slice(0, 120),
  });
  const namesPdfHeader = new TextDecoder().decode(
    new Uint8Array(await namesPdf.slice(0, 5).arrayBuffer())
  );
  assert.equal(namesPdfHeader, '%PDF-');
  assert.ok(namesPdf.size > 3000);

  const invPdf = await buildInvoicePdfBlob({
    businessName: 'Sunrise Traders',
    businessAddress: 'Plot 12 Market St',
    businessEmail: 'sales@sunrise.example',
    businessPhone: '+256700123456',
    customerName: 'Apex Retail',
    customerAddress: '45 Commerce Rd',
    invoiceNumber: 'INV-100',
    invoiceDate: '2026-03-01',
    dueDate: '2026-03-15',
    currencyPrefix: '₹',
    items: [{ id: '1', description: 'Consulting', qty: 2, unitPrice: 150 }],
    taxRatePct: 10,
    totals: docTotals,
    paymentInstructions: 'Bank transfer within 14 days',
    notes: 'Thank you',
  });
  const invHeader = new TextDecoder().decode(new Uint8Array(await invPdf.slice(0, 5).arrayBuffer()));
  assert.equal(invHeader, '%PDF-');
  assert.ok(invPdf.size > 1000);

  const rcptPdf = await buildReceiptPdfBlob({
    businessName: 'Sunrise Traders',
    businessAddress: 'Plot 12 Market St',
    businessPhone: '+256700123456',
    businessEmail: 'sales@sunrise.example',
    customerName: 'John Doe',
    customerContact: 'john@example.com',
    receiptNumber: 'RCPT-888',
    dateTime: '2026-03-01 10:30',
    paymentMethod: 'Mobile Money',
    transactionRef: 'MM-9921',
    currencyPrefix: 'UGX ',
    items: [{ id: '1', description: 'Item A', qty: 1, unitPrice: 50000 }],
    taxRatePct: 0,
    totals: calculateDocumentTotals({
      items: [{ id: '1', description: 'Item A', qty: 1, unitPrice: 50000 }],
      taxRatePct: 0,
      discountValue: 0,
    }),
    thankYouMessage: 'Thank you!',
  });
  const rcptHeader = new TextDecoder().decode(new Uint8Array(await rcptPdf.slice(0, 5).arrayBuffer()));
  assert.equal(rcptHeader, '%PDF-');

  const bpPdf = await buildBusinessPlanPdfBlob({
    businessName: 'Horizon Tech',
    industry: 'Technology',
    location: 'Nairobi',
    sections: Array.from({ length: 12 }, (_, i) => ({
      heading: `${i + 1}. Section ${i + 1}`,
      body: 'Structured business plan section content for verification.',
    })),
  });
  const bpHeader = new TextDecoder().decode(new Uint8Array(await bpPdf.slice(0, 5).arrayBuffer()));
  assert.equal(bpHeader, '%PDF-');

  // 10. QR Encode -> Decode Roundtrip via qrcode + jsqr
  const qrPayload = 'https://lifehub.app/business?tool=qr';
  const qr = QRCode.create(qrPayload, { errorCorrectionLevel: 'M' });
  const modules = qr.modules;
  const scale = 4;
  const margin = 4;
  const dim = (modules.size + margin * 2) * scale;
  const rgba = new Uint8ClampedArray(dim * dim * 4);
  for (let y = 0; y < dim; y++) {
    for (let x = 0; x < dim; x++) {
      const mx = Math.floor(x / scale) - margin;
      const my = Math.floor(y / scale) - margin;
      const isDark =
        mx >= 0 &&
        my >= 0 &&
        mx < modules.size &&
        my < modules.size &&
        modules.get(my, mx) === 1;
      const idx = (y * dim + x) * 4;
      const val = isDark ? 0 : 255;
      rgba[idx] = val;
      rgba[idx + 1] = val;
      rgba[idx + 2] = val;
      rgba[idx + 3] = 255;
    }
  }
  const decoded = jsQR(rgba, dim, dim);
  assert.ok(decoded, 'jsQR should decode generated QR matrix');
  assert.equal(decoded.data, qrPayload);

  console.log('ALL 10 BUSINESS TOOL VERIFICATION SUITES (INCLUDING 1,000-NAME BRAND ENGINE) PASSED!');
}

runTests().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
