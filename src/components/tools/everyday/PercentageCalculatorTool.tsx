import React, { useMemo, useState } from 'react';
import { Check, Copy, RotateCcw } from 'lucide-react';
import type { PercentCalcMode } from '../../../types/everyday';
import { computePercentageCalculation } from '../../../utils/everydayEngines';

const MODE_DEFINITIONS: Array<{
  id: PercentCalcMode;
  label: string;
  description: string;
}> = [
  { id: 'percent-of', label: 'X% of Y', description: 'Find a percentage part of any total value.' },
  { id: 'what-percent', label: 'X is what % of Y', description: 'Express X as a percentage share of Y.' },
  { id: 'increase', label: '% Increase', description: 'Apply a +X% increase or measure growth from A to B.' },
  { id: 'decrease', label: '% Decrease', description: 'Apply a -X% discount or measure reduction from A to B.' },
  { id: 'difference', label: '% Difference', description: 'Symmetric percentage difference between A and B.' },
  { id: 'reverse', label: 'Reverse %', description: 'Recover the original value before a percentage change.' },
];

export const PercentageCalculatorTool: React.FC = () => {
  const [mode, setMode] = useState<PercentCalcMode>('percent-of');
  const [valA, setValA] = useState<string>('25');
  const [valB, setValB] = useState<string>('400');
  const [subOption, setSubOption] = useState<'apply' | 'between'>('apply');
  const [copied, setCopied] = useState<boolean>(false);

  const numA = valA.trim() === '' ? NaN : Number(valA);
  const numB = valB.trim() === '' ? NaN : Number(valB);

  const output = useMemo(
    () => computePercentageCalculation(mode, numA, numB, subOption),
    [mode, numA, numB, subOption]
  );

  const labels = useMemo(() => {
    switch (mode) {
      case 'percent-of':
        return { a: 'Percentage (X%)', b: 'Base Value (Y)' };
      case 'what-percent':
        return { a: 'Part Value (X)', b: 'Whole Value (Y)' };
      case 'increase':
        return subOption === 'apply'
          ? { a: 'Original Value', b: 'Increase Percentage (%)' }
          : { a: 'Initial Value (A)', b: 'New Value (B)' };
      case 'decrease':
        return subOption === 'apply'
          ? { a: 'Original Value', b: 'Decrease / Discount (%)' }
          : { a: 'Initial Value (A)', b: 'New Value (B)' };
      case 'difference':
        return { a: 'First Value (A)', b: 'Second Value (B)' };
      case 'reverse':
        return { a: 'Final Value After Change', b: 'Percentage Rate (%)' };
    }
  }, [mode, subOption]);

  const handleModeChange = (next: PercentCalcMode) => {
    setMode(next);
    setSubOption('apply');
    setCopied(false);
    if (next === 'percent-of') {
      setValA('25');
      setValB('400');
    } else if (next === 'what-percent') {
      setValA('45');
      setValB('180');
    } else if (next === 'increase') {
      setValA('200');
      setValB('15');
    } else if (next === 'decrease') {
      setValA('250');
      setValB('20');
    } else if (next === 'difference') {
      setValA('120');
      setValB('150');
    } else if (next === 'reverse') {
      setValA('115');
      setValB('15');
    }
  };

  const handleCopy = async () => {
    if (!output.valid) return;
    try {
      await navigator.clipboard.writeText(output.primaryValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode Selector */}
      <div className="grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        {MODE_DEFINITIONS.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => handleModeChange(m.id)}
            className={`rounded-xl border px-3 py-2.5 text-left transition ${
              mode === m.id
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-blue-400'
            }`}
          >
            <div className="text-xs font-bold">{m.label}</div>
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            {MODE_DEFINITIONS.find((m) => m.id === mode)?.description}
          </p>
          <button
            type="button"
            onClick={() => handleModeChange(mode)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Example
          </button>
        </div>

        {(mode === 'increase' || mode === 'decrease' || mode === 'reverse') && (
          <div className="inline-flex flex-wrap rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => {
                setSubOption('apply');
                if (mode === 'increase') {
                  setValA('200');
                  setValB('15');
                } else if (mode === 'decrease') {
                  setValA('250');
                  setValB('20');
                }
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                subOption === 'apply'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {mode === 'increase'
                ? 'Add +X% to Value'
                : mode === 'decrease'
                  ? 'Subtract -X% from Value'
                  : 'Before +X% Increase'}
            </button>
            <button
              type="button"
              onClick={() => {
                setSubOption('between');
                if (mode === 'increase') {
                  setValA('200');
                  setValB('250');
                } else if (mode === 'decrease') {
                  setValA('250');
                  setValB('200');
                } else if (mode === 'reverse') {
                  setValA('80');
                  setValB('20');
                }
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                subOption === 'between'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {mode === 'increase'
                ? '% Increase From A to B'
                : mode === 'decrease'
                  ? '% Decrease From A to B'
                  : 'Before -X% Decrease'}
            </button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm">
            <span className="font-semibold text-slate-700 dark:text-slate-200">{labels.a}</span>
            <input
              type="number"
              step="any"
              value={valA}
              onChange={(e) => setValA(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 font-mono text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>
          <label className="space-y-1.5 text-sm">
            <span className="font-semibold text-slate-700 dark:text-slate-200">{labels.b}</span>
            <input
              type="number"
              step="any"
              value={valB}
              onChange={(e) => setValB(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 font-mono text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>
        </div>

        {!output.valid ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 text-sm text-rose-700 dark:text-rose-300"
          >
            {output.error}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                  {output.primaryLabel}
                </div>
                <div className="font-mono text-3xl font-extrabold text-slate-950 dark:text-white tabular-nums">
                  {output.primaryValue}
                </div>
                {output.secondaryLabel && output.secondaryValue && (
                  <div className="text-xs font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                    {output.secondaryLabel}: <strong>{output.secondaryValue}</strong>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 shrink-0"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy Result'}
              </button>
            </div>

            {/* Step-by-Step Breakdown */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Step-by-Step Formula Breakdown
              </div>
              <ol className="list-decimal pl-5 space-y-1 text-xs font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                {output.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
