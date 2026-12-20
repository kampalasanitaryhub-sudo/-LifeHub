import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Copy, RotateCcw, Search, X } from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import type { UnitCategoryKey } from '../../../types/everyday';
import { convertUnitValue, formatCalcNumber, UNIT_GROUPS } from '../../../utils/everydayEngines';

const CATEGORY_ORDER: UnitCategoryKey[] = [
  'length',
  'weight',
  'temperature',
  'volume',
  'area',
  'speed',
  'data',
];

export const UnitConverterTool: React.FC = () => {
  const { measurementSystem } = useWorkspace();
  const [category, setCategory] = useState<UnitCategoryKey>('length');
  const [fromUnitId, setFromUnitId] = useState<string>(
    measurementSystem === 'imperial' ? 'mi' : 'km'
  );
  const [toUnitId, setToUnitId] = useState<string>(
    measurementSystem === 'imperial' ? 'km' : 'mi'
  );
  const [rawValue, setRawValue] = useState<string>('1');
  const [unitSearch, setUnitSearch] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const activeGroup = UNIT_GROUPS[category];

  const handleSelectCategory = (nextCat: UnitCategoryKey) => {
    setCategory(nextCat);
    setUnitSearch('');
    const list = UNIT_GROUPS[nextCat].units;
    setFromUnitId(list[0].id);
    setToUnitId(list[Math.min(1, list.length - 1)].id);
  };

  const filteredUnits = useMemo(() => {
    const q = unitSearch.trim().toLowerCase();
    if (!q) return activeGroup.units;
    const matched = activeGroup.units.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.symbol.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
    );
    return matched.length > 0 ? matched : activeGroup.units;
  }, [activeGroup.units, unitSearch]);

  const numericInput = rawValue.trim() === '' ? NaN : Number(rawValue);
  const convertedValue = useMemo(
    () => convertUnitValue(category, fromUnitId, toUnitId, numericInput),
    [category, fromUnitId, toUnitId, numericInput]
  );

  const fromUnit = activeGroup.units.find((u) => u.id === fromUnitId) || activeGroup.units[0];
  const toUnit = activeGroup.units.find((u) => u.id === toUnitId) || activeGroup.units[1];

  const handleSwap = () => {
    setFromUnitId(toUnitId);
    setToUnitId(fromUnitId);
  };

  const handleClear = () => {
    setRawValue('');
    setUnitSearch('');
  };

  const handleReset = () => {
    setRawValue('1');
    setUnitSearch('');
    const list = activeGroup.units;
    setFromUnitId(list[0].id);
    setToUnitId(list[Math.min(1, list.length - 1)].id);
  };

  const handleCopy = async () => {
    if (!Number.isFinite(convertedValue)) return;
    const text = `${formatCalcNumber(convertedValue)} ${toUnit.symbol}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      {/* Category Selector */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-1">
        {CATEGORY_ORDER.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => handleSelectCategory(key)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
              category === key
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {UNIT_GROUPS[key].label}
          </button>
        ))}
      </div>

      {/* Main Converter Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
        {/* Filter Units Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={unitSearch}
              onChange={(e) => setUnitSearch(e.target.value)}
              placeholder={`Search units in ${activeGroup.label}...`}
              aria-label="Filter units"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-8 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            {unitSearch && (
              <button
                type="button"
                onClick={() => setUnitSearch('')}
                aria-label="Clear unit filter"
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClear}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        {/* Input / Swap / Output Row */}
        <div className="grid gap-4 lg:grid-cols-11 items-end">
          <div className="lg:col-span-5 space-y-2">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              From Value &amp; Unit
            </label>
            <input
              type="number"
              step="any"
              value={rawValue}
              onChange={(e) => setRawValue(e.target.value)}
              placeholder="Enter value"
              aria-label="Value to convert"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 font-mono text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <select
              value={fromUnitId}
              onChange={(e) => setFromUnitId(e.target.value)}
              aria-label="Source unit"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {filteredUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.symbol})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-1 flex justify-center">
            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap source and target units"
              className="h-11 w-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
          </div>

          <div className="lg:col-span-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Converted Output
              </span>
              <button
                type="button"
                onClick={handleCopy}
                disabled={!Number.isFinite(convertedValue)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-40"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div
              aria-live="polite"
              className="w-full rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/60 dark:bg-blue-950/40 px-3.5 py-2.5 font-mono text-lg font-bold text-slate-950 dark:text-white tabular-nums overflow-x-auto"
            >
              {Number.isFinite(convertedValue)
                ? `${formatCalcNumber(convertedValue)} ${toUnit.symbol}`
                : '—'}
            </div>
            <select
              value={toUnitId}
              onChange={(e) => setToUnitId(e.target.value)}
              aria-label="Target unit"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {filteredUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.symbol})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* All Equivalents Reference Table */}
        {Number.isFinite(numericInput) && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              All {activeGroup.label} Equivalents for {formatCalcNumber(numericInput)} {fromUnit.symbol}
            </div>
            <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
              {activeGroup.units.map((u) => {
                const eq = convertUnitValue(category, fromUnitId, u.id, numericInput);
                const isSelected = u.id === toUnitId;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setToUnitId(u.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-blue-400'
                    }`}
                  >
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                      {u.name}
                    </div>
                    <div className="mt-1 font-mono text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums truncate">
                      {formatCalcNumber(eq)} {u.symbol}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
