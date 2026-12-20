import React, { useMemo, useState } from 'react';
import { Download, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  calculateLoanAmortization,
  calculateRegionalTax,
  calculateSalaryBreakdown,
  calculateSalesSummary,
  clampNonNegative,
  type RepaymentFrequency,
  type SalaryFrequency,
  type SalesProductLine,
} from '../../../utils/businessMath';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { buildCsvContent, downloadText, formatMoney } from './businessUi';

// ==========================================
// TOOL 9: SALES CALCULATOR
// ==========================================
export const SalesCalculatorTool: React.FC = () => {
  const { currency } = useWorkspace();
  const [salesTarget, setSalesTarget] = useState(5000);
  const [products, setProducts] = useState<SalesProductLine[]>([
    { id: 's1', name: 'Product A', unitsSold: 40, unitPrice: 55, period: 'weekly' },
    { id: 's2', name: 'Product B', unitsSold: 18, unitPrice: 110, period: 'monthly' },
  ]);

  const summary = useMemo(
    () => calculateSalesSummary({ products, salesTarget }),
    [products, salesTarget]
  );

  const addProduct = () => {
    setProducts((prev) => [
      ...prev,
      {
        id: `sp_${Date.now()}`,
        name: `Product ${prev.length + 1}`,
        unitsSold: 1,
        unitPrice: 25,
        period: 'daily',
      },
    ]);
  };

  const updateProduct = (id: string, patch: Partial<SalesProductLine>) => {
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const removeProduct = (id: string) => {
    if (products.length <= 1) return;
    setProducts((prev) => prev.filter((p) => p.id !== id));
  };

  const exportCsv = () => {
    const csv = buildCsvContent(
      ['Product', 'Period', 'Units Sold', 'Unit Price', 'Revenue'],
      [
        ...products.map((p) => [
          p.name,
          p.period,
          p.unitsSold,
          p.unitPrice,
          p.unitsSold * p.unitPrice,
        ]),
        [],
        ['Total Units', summary.totalUnitsSold, 'Total Revenue', summary.totalSalesRevenue, ''],
        ['Average Selling Price', summary.averageSellingPrice, 'Target Achievement %', `${summary.targetAchievementPct}%`, ''],
      ]
    );
    downloadText(csv, 'sales-report.csv', 'text/csv;charset=utf-8');
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
          <div className="text-[11px] text-slate-500">Total Revenue</div>
          <div className="text-lg font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400 mt-0.5">
            {formatMoney(summary.totalSalesRevenue, currency)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
          <div className="text-[11px] text-slate-500">Units Sold</div>
          <div className="text-lg font-bold font-mono tabular-nums mt-0.5">{summary.totalUnitsSold}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
          <div className="text-[11px] text-slate-500">Avg. Selling Price</div>
          <div className="text-lg font-bold font-mono tabular-nums mt-0.5">
            {formatMoney(summary.averageSellingPrice, currency)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
          <div className="text-[11px] text-slate-500">Target Achievement</div>
          <div className="text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
            {summary.targetAchievementPct}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
          <div className="text-[11px] text-slate-500">Remaining Target</div>
          <div className="text-lg font-bold font-mono tabular-nums mt-0.5">
            {formatMoney(summary.remainingSalesTarget, currency)}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Sales Target ({currency}):
            </label>
            <input
              type="number"
              min={0}
              value={salesTarget}
              onChange={(e) => setSalesTarget(clampNonNegative(Number(e.target.value)))}
              className="w-32 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-sm font-mono tabular-nums"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={addProduct}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="w-3.5 h-3.5" /> Add Product Row
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {products.map((p) => (
            <div
              key={p.id}
              className="grid grid-cols-12 gap-2 items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2.5"
            >
              <input
                type="text"
                placeholder="Product Name"
                value={p.name}
                onChange={(e) => updateProduct(p.id, { name: e.target.value })}
                className="col-span-12 sm:col-span-4 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm"
              />
              <select
                value={p.period}
                onChange={(e) =>
                  updateProduct(p.id, { period: e.target.value as 'daily' | 'weekly' | 'monthly' })
                }
                className="col-span-4 sm:col-span-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
              <input
                type="number"
                min={0}
                placeholder="Units"
                value={p.unitsSold}
                onChange={(e) => updateProduct(p.id, { unitsSold: clampNonNegative(Number(e.target.value)) })}
                className="col-span-4 sm:col-span-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-sm font-mono tabular-nums"
              />
              <input
                type="number"
                min={0}
                step="any"
                placeholder="Price"
                value={p.unitPrice}
                onChange={(e) => updateProduct(p.id, { unitPrice: clampNonNegative(Number(e.target.value)) })}
                className="col-span-3 sm:col-span-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-sm font-mono tabular-nums"
              />
              <button
                type="button"
                onClick={() => removeProduct(p.id)}
                disabled={products.length <= 1}
                className="col-span-1 flex justify-end text-slate-400 hover:text-rose-500 disabled:opacity-30"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div>
            Daily Sales Total:{' '}
            <span className="font-mono font-semibold">{formatMoney(summary.dailyTotal, currency)}</span>
          </div>
          <div>
            Weekly Sales Total:{' '}
            <span className="font-mono font-semibold">{formatMoney(summary.weeklyTotal, currency)}</span>
          </div>
          <div>
            Monthly Sales Total:{' '}
            <span className="font-mono font-semibold">{formatMoney(summary.monthlyTotal, currency)}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// TOOL 10: LOAN CALCULATOR
// ==========================================
export const LoanCalculatorTool: React.FC = () => {
  const { currency } = useWorkspace();
  const [principal, setPrincipal] = useState(20000);
  const [annualRatePct, setAnnualRatePct] = useState(8);
  const [durationMonths, setDurationMonths] = useState(36);
  const [frequency, setFrequency] = useState<RepaymentFrequency>('monthly');

  const result = useMemo(
    () =>
      calculateLoanAmortization({
        principal,
        annualInterestRatePct: annualRatePct,
        durationMonths,
        frequency,
      }),
    [principal, annualRatePct, durationMonths, frequency]
  );

  const exportScheduleCsv = () => {
    const csv = buildCsvContent(
      ['Period', 'Payment', 'Principal', 'Interest', 'Remaining Balance'],
      result.schedule.map((row) => [row.period, row.payment, row.principal, row.interest, row.balance])
    );
    downloadText(csv, 'loan-amortization-schedule.csv', 'text/csv;charset=utf-8');
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Loan Parameters
            </h3>
            <button
              type="button"
              onClick={() => {
                setPrincipal(10000);
                setAnnualRatePct(0);
                setDurationMonths(12);
                setFrequency('monthly');
              }}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          </div>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Loan Amount ({currency})
              </label>
              <input
                type="number"
                min={0}
                value={principal}
                onChange={(e) => setPrincipal(clampNonNegative(Number(e.target.value)))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Annual Interest Rate (%)
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={annualRatePct}
                onChange={(e) => setAnnualRatePct(clampNonNegative(Number(e.target.value)))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Loan Duration (Months)
              </label>
              <input
                type="number"
                min={1}
                step={1}
                value={durationMonths}
                onChange={(e) => setDurationMonths(Math.max(1, Math.round(clampNonNegative(Number(e.target.value)) || 1)))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Repayment Frequency
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as RepaymentFrequency)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="monthly">Monthly (12 payments/yr)</option>
                <option value="biweekly">Biweekly (26 payments/yr)</option>
                <option value="weekly">Weekly (52 payments/yr)</option>
              </select>
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3 text-[11px] font-mono text-slate-500">
            Formula: PMT = P × [r(1+r)^n] ÷ [(1+r)^n − 1] (or P ÷ n when APR = 0%)
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/30 p-3.5">
              <div className="text-[11px] text-blue-700 dark:text-blue-300 capitalize">
                {frequency} Payment
              </div>
              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                {formatMoney(result.periodicPayment, currency)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
              <div className="text-[11px] text-slate-500">Total Repayment</div>
              <div className="text-lg font-bold font-mono tabular-nums mt-0.5">
                {formatMoney(result.totalRepayment, currency)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
              <div className="text-[11px] text-slate-500">Total Interest</div>
              <div className="text-lg font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
                {formatMoney(result.totalInterest, currency)}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Amortization Schedule ({result.schedule.length} of {result.totalPeriods} periods)
              </h4>
              <button
                type="button"
                onClick={exportScheduleCsv}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Download className="w-3.5 h-3.5" /> CSV Schedule
              </button>
            </div>
            <div className="max-h-72 overflow-auto rounded-lg border border-slate-100 dark:border-slate-800">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-100 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="py-2 px-2.5">#</th>
                    <th className="py-2 px-2.5 text-right">Payment</th>
                    <th className="py-2 px-2.5 text-right">Principal</th>
                    <th className="py-2 px-2.5 text-right">Interest</th>
                    <th className="py-2 px-2.5 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                  {result.schedule.map((row) => (
                    <tr key={row.period}>
                      <td className="py-1.5 px-2.5">{row.period}</td>
                      <td className="py-1.5 px-2.5 text-right">{formatMoney(row.payment, currency)}</td>
                      <td className="py-1.5 px-2.5 text-right">{formatMoney(row.principal, currency)}</td>
                      <td className="py-1.5 px-2.5 text-right">{formatMoney(row.interest, currency)}</td>
                      <td className="py-1.5 px-2.5 text-right">{formatMoney(row.balance, currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// TOOL 11: SALARY CALCULATOR
// ==========================================
export const SalaryCalculatorTool: React.FC = () => {
  const { currency } = useWorkspace();
  const [grossSalary, setGrossSalary] = useState(3500);
  const [frequency, setFrequency] = useState<SalaryFrequency>('monthly');
  const [hoursPerWeek, setHoursPerWeek] = useState(40);
  const [bonusesAnnual, setBonusesAnnual] = useState(1200);
  const [allowancesMonthly, setAllowancesMonthly] = useState(250);
  const [deductionsMonthly, setDeductionsMonthly] = useState(75);
  const [pensionPct, setPensionPct] = useState(5);
  const [taxRatePct, setTaxRatePct] = useState(18);

  const result = useMemo(
    () =>
      calculateSalaryBreakdown({
        grossSalary,
        frequency,
        hoursPerWeek,
        bonusesAnnual,
        allowancesMonthly,
        deductionsMonthly,
        pensionPct,
        taxRatePct,
      }),
    [
      grossSalary,
      frequency,
      hoursPerWeek,
      bonusesAnnual,
      allowancesMonthly,
      deductionsMonthly,
      pensionPct,
      taxRatePct,
    ]
  );

  const exportCsv = () => {
    const csv = buildCsvContent(
      ['Metric', 'Annual', 'Monthly Equivalent'],
      [
        ['Gross Earnings', result.grossAnnualEarnings, result.monthlyEquivalentGross],
        ['Total Allowances', result.annualAllowances, result.annualAllowances / 12],
        ['Bonuses', result.annualBonuses, result.annualBonuses / 12],
        ['Pension Contribution', result.annualPension, result.annualPension / 12],
        ['Estimated Tax', result.annualEstimatedTax, result.annualEstimatedTax / 12],
        ['Other Deductions', result.annualOtherDeductions, result.annualOtherDeductions / 12],
        ['Net Take-Home Salary', result.netAnnualSalary, result.monthlyEquivalentNet],
      ]
    );
    downloadText(csv, 'salary-breakdown.csv', 'text/csv;charset=utf-8');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Compensation & Deductions ({currency})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Gross Salary
            </label>
            <input
              type="number"
              min={0}
              value={grossSalary}
              onChange={(e) => setGrossSalary(clampNonNegative(Number(e.target.value)))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Payment Frequency
            </label>
            <select
              value={frequency}
              onChange={(e) => setFrequency(e.target.value as SalaryFrequency)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="annual">Annual</option>
              <option value="monthly">Monthly</option>
              <option value="biweekly">Biweekly</option>
              <option value="weekly">Weekly</option>
              <option value="hourly">Hourly</option>
            </select>
          </div>
          {frequency === 'hourly' && (
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Hours Worked / Week
              </label>
              <input
                type="number"
                min={1}
                value={hoursPerWeek}
                onChange={(e) => setHoursPerWeek(Math.max(1, clampNonNegative(Number(e.target.value)) || 40))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Monthly Allowances
            </label>
            <input
              type="number"
              min={0}
              value={allowancesMonthly}
              onChange={(e) => setAllowancesMonthly(clampNonNegative(Number(e.target.value)))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Annual Bonuses
            </label>
            <input
              type="number"
              min={0}
              value={bonusesAnnual}
              onChange={(e) => setBonusesAnnual(clampNonNegative(Number(e.target.value)))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Pension (%)
            </label>
            <input
              type="number"
              min={0}
              max={50}
              step="any"
              value={pensionPct}
              onChange={(e) => setPensionPct(Math.min(50, clampNonNegative(Number(e.target.value))))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Est. Tax Rate (%)
            </label>
            <input
              type="number"
              min={0}
              max={75}
              step="any"
              value={taxRatePct}
              onChange={(e) => setTaxRatePct(Math.min(75, clampNonNegative(Number(e.target.value))))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Other Monthly Deductions
            </label>
            <input
              type="number"
              min={0}
              value={deductionsMonthly}
              onChange={(e) => setDeductionsMonthly(clampNonNegative(Number(e.target.value)))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
        </div>
        <p className="text-[11px] text-amber-700 dark:text-amber-300">
          Estimate only: tax and net pay reflect your configured tax % and do not account for statutory tax brackets or local exemptions.
        </p>
      </div>

      <div className="lg:col-span-7 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 p-4">
            <div className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
              Net Monthly Equivalent
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
              {formatMoney(result.monthlyEquivalentNet, currency)}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Annual Net: {formatMoney(result.netAnnualSalary, currency)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
            <div className="text-xs font-medium text-slate-500">Gross Monthly Equivalent</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
              {formatMoney(result.monthlyEquivalentGross, currency)}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Annual Gross: {formatMoney(result.grossAnnualEarnings, currency)}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-2 text-sm">
          <div className="flex items-center justify-between pb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Annual Breakdown
            </span>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500">Base Annual Salary</span>
            <span className="font-mono tabular-nums">{formatMoney(result.annualBaseGross, currency)}</span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500">Total Allowances & Bonuses</span>
            <span className="font-mono tabular-nums">
              {formatMoney(result.annualAllowances + result.annualBonuses, currency)}
            </span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500">Pension Contribution ({pensionPct}%)</span>
            <span className="font-mono tabular-nums text-rose-500">
              -{formatMoney(result.annualPension, currency)}
            </span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500">Estimated Tax ({taxRatePct}%)</span>
            <span className="font-mono tabular-nums text-rose-500">
              -{formatMoney(result.annualEstimatedTax, currency)}
            </span>
          </div>
          <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500">Other Deductions</span>
            <span className="font-mono tabular-nums text-rose-500">
              -{formatMoney(result.annualOtherDeductions, currency)}
            </span>
          </div>
          <div className="flex justify-between pt-2 font-bold">
            <span>Net Annual Salary</span>
            <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatMoney(result.netAnnualSalary, currency)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// TOOL 14: TAX CALCULATOR
// ==========================================
const TAX_REGION_PRESETS = [
  { id: 'us', name: 'United States (Configurable Sales Tax)', defaultRate: 7.5, taxType: 'Sales Tax' },
  { id: 'uk', name: 'United Kingdom (Standard VAT 20%)', defaultRate: 20, taxType: 'VAT' },
  { id: 'eu', name: 'European Union (Avg Standard VAT 21%)', defaultRate: 21, taxType: 'VAT' },
  { id: 'ug', name: 'Uganda (Standard VAT 18%)', defaultRate: 18, taxType: 'VAT' },
  { id: 'ke', name: 'Kenya (Standard VAT 16%)', defaultRate: 16, taxType: 'VAT' },
  { id: 'ng', name: 'Nigeria (Standard VAT 7.5%)', defaultRate: 7.5, taxType: 'VAT' },
  { id: 'za', name: 'South Africa (Standard VAT 15%)', defaultRate: 15, taxType: 'VAT' },
  { id: 'in', name: 'India (Standard GST 18%)', defaultRate: 18, taxType: 'VAT' },
  { id: 'custom', name: 'Custom Region Settings', defaultRate: 10, taxType: 'VAT' },
] as const;

export const TaxCalculatorTool: React.FC = () => {
  const { currency } = useWorkspace();
  const [regionId, setRegionId] = useState<string>('uk');
  const [taxLabel, setTaxLabel] = useState<'VAT' | 'Sales Tax'>('VAT');
  const [mode, setMode] = useState<'exclusive' | 'inclusive'>('exclusive');
  const [amount, setAmount] = useState(500);
  const [taxRatePct, setTaxRatePct] = useState(20);

  const result = useMemo(
    () => calculateRegionalTax({ amount, taxRatePct, mode }),
    [amount, taxRatePct, mode]
  );

  const handleRegionChange = (id: string) => {
    setRegionId(id);
    const preset = TAX_REGION_PRESETS.find((r) => r.id === id);
    if (preset) {
      setTaxRatePct(preset.defaultRate);
      setTaxLabel(preset.taxType === 'Sales Tax' ? 'Sales Tax' : 'VAT');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Regional Tax Settings ({currency})
        </h3>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Regional Preset
            </label>
            <select
              value={regionId}
              onChange={(e) => handleRegionChange(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            >
              {TAX_REGION_PRESETS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Tax Type
              </label>
              <select
                value={taxLabel}
                onChange={(e) => setTaxLabel(e.target.value as 'VAT' | 'Sales Tax')}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="VAT">VAT / GST</option>
                <option value="Sales Tax">Sales Tax</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Tax Rate (%)
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={taxRatePct}
                onChange={(e) => setTaxRatePct(clampNonNegative(Number(e.target.value)))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Calculation Mode
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('exclusive')}
                className={`rounded-lg px-3 py-2 text-xs font-semibold border ${
                  mode === 'exclusive'
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950'
                }`}
              >
                Tax-Exclusive (Add {taxLabel})
              </button>
              <button
                type="button"
                onClick={() => setMode('inclusive')}
                className={`rounded-lg px-3 py-2 text-xs font-semibold border ${
                  mode === 'inclusive'
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950'
                }`}
              >
                Tax-Inclusive (Extract {taxLabel})
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              {mode === 'exclusive' ? 'Original Pre-Tax Price' : 'Tax-Inclusive Total Price'} ({currency})
            </label>
            <input
              type="number"
              min={0}
              step="any"
              value={amount}
              onChange={(e) => setAmount(clampNonNegative(Number(e.target.value)))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
            />
          </div>
        </div>
        <p className="text-[11px] text-amber-700 dark:text-amber-300">
          Estimate disclaimer: Preset rates are general defaults. Verify current local tax legislation or enter your exact municipal rate above.
        </p>
      </div>

      <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
        <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/30 p-4">
          <div className="text-xs font-medium text-blue-700 dark:text-blue-300">
            Final {taxLabel}-Inclusive Amount
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {formatMoney(result.finalAmount, currency)}
          </div>
        </div>

        <div className="space-y-2 text-sm">
          <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500">Net Pre-Tax Amount</span>
            <span className="font-mono tabular-nums font-semibold">
              {formatMoney(result.netAmount, currency)}
            </span>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500">
              {taxLabel} Amount ({taxRatePct}%)
            </span>
            <span className="font-mono tabular-nums text-blue-600 dark:text-blue-400 font-semibold">
              {formatMoney(result.taxAmount, currency)}
            </span>
          </div>
          <div className="flex justify-between py-2 font-bold">
            <span>Final Total</span>
            <span className="font-mono tabular-nums">{formatMoney(result.finalAmount, currency)}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            downloadText(
              `Regional ${taxLabel} Estimate (${currency})\nMode: ${mode}\nRate: ${taxRatePct}%\nNet Amount: ${formatMoney(result.netAmount, currency)}\n${taxLabel} Amount: ${formatMoney(result.taxAmount, currency)}\nFinal Amount: ${formatMoney(result.finalAmount, currency)}\n`,
              'tax-calculation.txt'
            )
          }
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <Download className="w-3.5 h-3.5" /> Download Summary
        </button>
      </div>
    </div>
  );
};
