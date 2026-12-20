import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Copy,
  Download,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  calculateDiscountBreakdown,
  calculateProfitAndLoss,
  clampNonNegative,
} from '../../../utils/businessMath';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { downloadText, formatMoney, WORLD_CURRENCIES } from './businessUi';
import { safeParseApiJson } from '../../../utils/safeApiJson';

// ==========================================
// TOOL 4: PROFIT CALCULATOR
// ==========================================
export const ProfitCalculatorTool: React.FC = () => {
  const { currency } = useWorkspace();
  const [sellingPrice, setSellingPrice] = useState(45);
  const [purchaseCost, setPurchaseCost] = useState(18);
  const [operatingExpenses, setOperatingExpenses] = useState(300);
  const [quantitySold, setQuantitySold] = useState(60);
  const [additionalCosts, setAdditionalCosts] = useState(120);
  const [copied, setCopied] = useState(false);

  const result = useMemo(
    () =>
      calculateProfitAndLoss({
        sellingPrice,
        purchaseCost,
        operatingExpenses,
        quantitySold,
        additionalCosts,
      }),
    [sellingPrice, purchaseCost, operatingExpenses, quantitySold, additionalCosts]
  );

  const summaryText = [
    `Profit & Margin Summary (${currency})`,
    `Total Revenue: ${formatMoney(result.totalRevenue, currency)}`,
    `Total Product Cost: ${formatMoney(result.totalProductCost, currency)}`,
    `Total Costs (incl. OpEx & Additional): ${formatMoney(result.totalCosts, currency)}`,
    `Gross Profit: ${formatMoney(result.grossProfit, currency)}`,
    `${result.isLoss ? 'Net Loss' : 'Net Profit'}: ${formatMoney(result.isLoss ? -result.lossAmount : result.netProfit, currency)}`,
    `Net Profit Margin: ${result.profitMarginPct}%`,
    `Product Markup: ${result.markupPct}%`,
    `Break-even Units: ${result.breakEvenUnits ?? 'N/A (selling price <= cost)'}`,
  ].join('\n');

  const handleReset = () => {
    setSellingPrice(0);
    setPurchaseCost(0);
    setOperatingExpenses(0);
    setQuantitySold(1);
    setAdditionalCosts(0);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Pricing & Cost Inputs ({currency})
          </h3>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Selling Price / Unit
            </label>
            <input
              type="number"
              min={0}
              step="any"
              value={sellingPrice}
              onChange={(e) => setSellingPrice(clampNonNegative(Number(e.target.value)))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Purchase Cost / Unit
            </label>
            <input
              type="number"
              min={0}
              step="any"
              value={purchaseCost}
              onChange={(e) => setPurchaseCost(clampNonNegative(Number(e.target.value)))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Quantity Sold
            </label>
            <input
              type="number"
              min={0}
              step={1}
              value={quantitySold}
              onChange={(e) => setQuantitySold(Math.floor(clampNonNegative(Number(e.target.value))))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Operating Expenses
            </label>
            <input
              type="number"
              min={0}
              step="any"
              value={operatingExpenses}
              onChange={(e) => setOperatingExpenses(clampNonNegative(Number(e.target.value)))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Additional Costs (Shipping, Fees, Marketing)
            </label>
            <input
              type="number"
              min={0}
              step="any"
              value={additionalCosts}
              onChange={(e) => setAdditionalCosts(clampNonNegative(Number(e.target.value)))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
            <div className="text-[11px] font-medium text-slate-500">Total Revenue</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {formatMoney(result.totalRevenue, currency)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
            <div className="text-[11px] font-medium text-slate-500">Total Costs</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {formatMoney(result.totalCosts, currency)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
            <div className="text-[11px] font-medium text-slate-500">Gross Profit</div>
            <div className="text-lg font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400 mt-1">
              {formatMoney(result.grossProfit, currency)}
            </div>
          </div>
          <div
            className={`rounded-xl border p-3.5 ${
              result.isLoss
                ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30'
                : 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
              {result.isLoss ? 'Net Loss' : 'Net Profit'}
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums mt-1 ${
                result.isLoss
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {result.isLoss
                ? `-${formatMoney(result.lossAmount, currency)}`
                : formatMoney(result.netProfit, currency)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
            <div className="text-[11px] font-medium text-slate-500">Net Profit Margin</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {result.profitMarginPct}%
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
            <div className="text-[11px] font-medium text-slate-500">Product Markup</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {result.markupPct}%
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              Formulas & Breakdown
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => downloadText(summaryText, 'profit-analysis.txt')}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700"
              >
                <Download className="w-3.5 h-3.5" /> Export Report
              </button>
            </div>
          </div>
          <ul className="space-y-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
            <li>• Gross Profit = Revenue − (Purchase Cost × Qty)</li>
            <li>• Net Profit = Revenue − (Product Cost + Operating Expenses + Additional Costs)</li>
            <li>• Profit Margin (%) = (Net Profit ÷ Revenue) × 100</li>
            <li>• Markup (%) = ((Selling Price − Purchase Cost) ÷ Purchase Cost) × 100</li>
            <li>
              • Break-Even Volume:{' '}
              {result.breakEvenUnits !== null
                ? `${result.breakEvenUnits} units to cover fixed & additional costs`
                : 'N/A (selling price must exceed purchase cost per unit)'}
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// TOOL 5: DISCOUNT CALCULATOR
// ==========================================
const QUICK_DISCOUNT_PRESETS = [5, 10, 15, 20, 25, 30, 40, 50, 75];

export const DiscountCalculatorTool: React.FC = () => {
  const { currency } = useWorkspace();
  const [originalPrice, setOriginalPrice] = useState(120);
  const [discountPct, setDiscountPct] = useState(20);
  const [extraDiscountPct, setExtraDiscountPct] = useState(0);
  const [taxRatePct, setTaxRatePct] = useState(0);

  const result = useMemo(
    () =>
      calculateDiscountBreakdown({
        originalPrice,
        discountPct,
        extraDiscountPct,
        taxRatePct,
      }),
    [originalPrice, discountPct, extraDiscountPct, taxRatePct]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Price & Discount Settings
          </h3>
          <button
            type="button"
            onClick={() => {
              setOriginalPrice(100);
              setDiscountPct(0);
              setExtraDiscountPct(0);
              setTaxRatePct(0);
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Original Price ({currency})
            </label>
            <input
              type="number"
              min={0}
              step="any"
              value={originalPrice}
              onChange={(e) => setOriginalPrice(clampNonNegative(Number(e.target.value)))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Discount (%)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step="any"
              value={discountPct}
              onChange={(e) => setDiscountPct(Math.min(100, clampNonNegative(Number(e.target.value))))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Additional Discount (%)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step="any"
              value={extraDiscountPct}
              onChange={(e) => setExtraDiscountPct(Math.min(100, clampNonNegative(Number(e.target.value))))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Sales Tax / VAT Rate (%) (Optional)
            </label>
            <input
              type="number"
              min={0}
              step="any"
              value={taxRatePct}
              onChange={(e) => setTaxRatePct(clampNonNegative(Number(e.target.value)))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div>
          <div className="text-[11px] font-medium text-slate-500 mb-2">Quick Discount Presets</div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_DISCOUNT_PRESETS.map((pct) => (
              <button
                key={pct}
                type="button"
                onClick={() => setDiscountPct(pct)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-mono font-semibold border transition ${
                  discountPct === pct
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {pct}%
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4">
        <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50 dark:bg-blue-950/30 p-4">
          <div className="text-xs font-medium text-blue-700 dark:text-blue-300">Final Price</div>
          <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {formatMoney(result.finalPrice, currency)}
          </div>
          <div className="text-xs text-emerald-700 dark:text-emerald-400 font-medium mt-1">
            You save {formatMoney(result.totalSavings, currency)} total
          </div>
        </div>

        <div className="space-y-2 text-sm">
          <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500">Original Price</span>
            <span className="font-mono tabular-nums font-medium">
              {formatMoney(result.originalPrice, currency)}
            </span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500">Discount Amount ({discountPct}%)</span>
            <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              -{formatMoney(result.primarySavings, currency)}
            </span>
          </div>
          <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-500">Price After Discount</span>
            <span className="font-mono tabular-nums font-semibold">
              {formatMoney(result.priceAfterPrimary, currency)}
            </span>
          </div>
          {extraDiscountPct > 0 && (
            <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Additional Savings ({extraDiscountPct}%)</span>
              <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                -{formatMoney(result.extraSavings, currency)}
              </span>
            </div>
          )}
          <div className="flex justify-between py-1.5">
            <span className="text-slate-500">Tax Amount ({taxRatePct}%)</span>
            <span className="font-mono tabular-nums">
              +{formatMoney(result.taxAmount, currency)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// TOOL 6: INTERNATIONAL CURRENCY CONVERTER
// ==========================================
export const CurrencyConverterTool: React.FC = () => {
  const [amount, setAmount] = useState(100);
  const [fromCode, setFromCode] = useState('USD');
  const [toCode, setToCode] = useState('UGX');
  const [searchTerm, setSearchTerm] = useState('');
  const [rates, setRates] = useState<Record<string, number> | null>(null);
  const [rateUpdatedAt, setRateUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [useManualRate, setUseManualRate] = useState(false);
  const [manualRate, setManualRate] = useState<number>(3700);

  const filteredCurrencies = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return WORLD_CURRENCIES;
    const filtered = WORLD_CURRENCIES.filter(
      (c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)
    );
    return filtered.length > 0 ? filtered : WORLD_CURRENCIES;
  }, [searchTerm]);

  const fetchLiveRates = useCallback(async (base: string) => {
    setLoading(true);
    setFetchError(null);
    try {
      const res = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`);
      if (!res.ok) throw new Error(`Exchange rate server returned HTTP ${res.status}`);
      const parsed = await safeParseApiJson<{
        result?: string;
        rates?: Record<string, number>;
        time_last_update_utc?: string;
      }>(res, 'Unexpected response from exchange rate provider.');
      if (!parsed.ok) {
        throw new Error(parsed.errorMessage);
      }
      const json = parsed.data;
      if (json.result !== 'success' || !json.rates) {
        throw new Error('Unexpected response from exchange rate provider.');
      }
      setRates(json.rates);
      setRateUpdatedAt(json.time_last_update_utc || new Date().toUTCString());
    } catch (err) {
      setRates(null);
      setRateUpdatedAt(null);
      setFetchError(
        err instanceof Error
          ? `${err.message}. Live exchange rates require an internet connection — switch on Manual Exchange Rate below if you are offline.`
          : 'Unable to fetch live rates.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLiveRates(fromCode);
  }, [fetchLiveRates, fromCode]);

  const liveRate = rates && typeof rates[toCode] === 'number' ? rates[toCode] : null;
  const activeRate = useManualRate ? Math.max(0, manualRate) : liveRate;
  const convertedValue = activeRate !== null ? clampNonNegative(amount) * activeRate : null;

  const swapCurrencies = () => {
    setFromCode(toCode);
    setToCode(fromCode);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Amount
            </label>
            <input
              type="number"
              min={0}
              step="any"
              value={amount}
              onChange={(e) => setAmount(clampNonNegative(Number(e.target.value)))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Search Currency Filter
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Filter e.g. UGX, KES, EUR, Shilling..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">From</label>
            <select
              value={fromCode}
              onChange={(e) => setFromCode(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {filteredCurrencies.map((c) => (
                <option key={`from-${c.code}`} value={c.code}>
                  {c.code} · {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-1 flex justify-center">
            <button
              type="button"
              onClick={swapCurrencies}
              className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Swap currencies"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">To</label>
            <select
              value={toCode}
              onChange={(e) => setToCode(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {filteredCurrencies.map((c) => (
                <option key={`to-${c.code}`} value={c.code}>
                  {c.code} · {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Manual Rate Fallback Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-3">
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={useManualRate}
                onChange={(e) => setUseManualRate(e.target.checked)}
                className="rounded border-slate-300"
              />
              Use Manual Exchange Rate
            </label>
            {useManualRate && (
              <div className="flex items-center gap-1.5 text-xs">
                <span className="font-mono text-slate-500">1 {fromCode} =</span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={manualRate}
                  onChange={(e) => setManualRate(clampNonNegative(Number(e.target.value)))}
                  className="w-28 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-xs font-mono tabular-nums"
                />
                <span className="font-mono text-slate-500">{toCode}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => fetchLiveRates(fromCode)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Refreshing...' : 'Refresh Live Rate'}
          </button>
        </div>
      </div>

      {fetchError && !useManualRate && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 flex items-start gap-3 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>{fetchError}</div>
        </div>
      )}

      {/* Converted Output */}
      {convertedValue !== null && activeRate !== null && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-2">
          <div className="text-xs font-medium text-slate-500">
            {clampNonNegative(amount).toLocaleString()} {fromCode} equals
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
            {convertedValue.toLocaleString(undefined, {
              minimumFractionDigits: toCode === 'UGX' || toCode === 'JPY' ? 0 : 2,
              maximumFractionDigits: toCode === 'UGX' || toCode === 'JPY' ? 2 : 4,
            })}{' '}
            {toCode}
          </div>
          <div className="text-xs text-slate-500 space-y-0.5 pt-1">
            <div>
              Exchange Rate:{' '}
              <span className="font-mono text-slate-800 dark:text-slate-200">
                1 {fromCode} = {activeRate} {toCode}
              </span>
            </div>
            <div>
              Source:{' '}
              {useManualRate
                ? 'Manual user-entered rate (offline fallback)'
                : `open.er-api.com · Updated ${rateUpdatedAt || 'just now'}`}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
