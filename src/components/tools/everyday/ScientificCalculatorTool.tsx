import React, { useEffect, useState } from 'react';
import { Check, Copy, Delete, History, RotateCcw, Trash2 } from 'lucide-react';
import type { CalcHistoryEntry } from '../../../types/everyday';
import { evaluateScientificExpression } from '../../../utils/everydayEngines';
import { readCalcHistory, writeCalcHistory } from '../../../utils/everydayStorage';

export const ScientificCalculatorTool: React.FC = () => {
  const [expression, setExpression] = useState<string>('');
  const [resultText, setResultText] = useState<string>('0');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [angleMode, setAngleMode] = useState<'DEG' | 'RAD'>('DEG');
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<CalcHistoryEntry[]>(() => readCalcHistory('scientific'));

  useEffect(() => {
    writeCalcHistory('scientific', history);
  }, [history]);

  const appendToken = (snippet: string) => {
    setErrorMsg(null);
    setExpression((prev) => `${prev}${snippet}`);
  };

  const handleBackspace = () => {
    setErrorMsg(null);
    setExpression((prev) => prev.slice(0, -1));
  };

  const handleReset = () => {
    setErrorMsg(null);
    setExpression('');
    setResultText('0');
  };

  const handleEvaluate = (exprOverride?: string) => {
    const target = (exprOverride ?? expression).trim();
    if (!target) {
      setResultText('0');
      setErrorMsg(null);
      return;
    }
    const evaluated = evaluateScientificExpression(target, angleMode);
    if (!evaluated.ok) {
      setErrorMsg(evaluated.error);
      return;
    }
    setErrorMsg(null);
    setResultText(evaluated.formatted);
    setHistory((prev) => [
      {
        id: `sci_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        expression: target,
        result: evaluated.formatted,
        angleMode,
        timestamp: Date.now(),
      },
      ...prev.slice(0, 29),
    ]);
  };

  const applyInstantPower = (power: '2' | '3') => {
    const base = expression.trim();
    if (!base) return;
    const nextExpr = /^[0-9.]+$/.test(base) || (base.startsWith('(') && base.endsWith(')'))
      ? `${base}^${power}`
      : `(${base})^${power}`;
    setExpression(nextExpr);
    handleEvaluate(nextExpr);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(resultText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const sciButtons: Array<{ label: string; insert: string; title?: string }> = [
    { label: 'sin', insert: 'sin(', title: 'Sine' },
    { label: 'cos', insert: 'cos(', title: 'Cosine' },
    { label: 'tan', insert: 'tan(', title: 'Tangent' },
    { label: 'sin⁻¹', insert: 'asin(', title: 'Inverse sine' },
    { label: 'cos⁻¹', insert: 'acos(', title: 'Inverse cosine' },
    { label: 'tan⁻¹', insert: 'atan(', title: 'Inverse tangent' },
    { label: 'log', insert: 'log(', title: 'Base-10 logarithm' },
    { label: 'ln', insert: 'ln(', title: 'Natural logarithm' },
    { label: '√', insert: 'sqrt(', title: 'Square root' },
    { label: '³√', insert: 'cbrt(', title: 'Cube root' },
    { label: 'ⁿ√', insert: 'root(', title: 'nth root: root(n, x)' },
    { label: 'xʸ', insert: '^', title: 'Power' },
    { label: 'n!', insert: '!', title: 'Factorial' },
    { label: 'π', insert: 'pi', title: 'Pi constant' },
    { label: 'e', insert: 'e', title: 'Euler constant' },
    { label: '(', insert: '(' },
    { label: ')', insert: ')' },
    { label: ',', insert: ',', title: 'Separator for root(n, x)' },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        {/* Angle Mode & Display */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-0.5">
              {(['DEG', 'RAD'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setAngleMode(mode);
                    setErrorMsg(null);
                  }}
                  className={`px-3 py-1 rounded-md text-xs font-bold transition ${
                    angleMode === mode
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <input
            type="text"
            value={expression}
            onChange={(e) => {
              setExpression(e.target.value);
              setErrorMsg(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleEvaluate();
              }
            }}
            placeholder="Type expression e.g. sin(30) + log(100) + 5!"
            aria-label="Scientific expression input"
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2.5 font-mono text-sm sm:text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />

          <div
            aria-live="polite"
            className="text-right font-mono text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white tabular-nums overflow-x-auto"
          >
            {resultText}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {errorMsg}
            </div>
          )}
        </div>

        {/* Scientific Function Keys */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {sciButtons.map((btn) => (
            <button
              key={btn.label}
              type="button"
              title={btn.title}
              onClick={() => appendToken(btn.insert)}
              className="h-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition"
            >
              {btn.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => applyInstantPower('2')}
            className="h-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 hover:border-blue-500 transition"
          >
            x²
          </button>
          <button
            type="button"
            onClick={() => applyInstantPower('3')}
            className="h-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 hover:border-blue-500 transition"
          >
            x³
          </button>
          <button
            type="button"
            onClick={() => appendToken('%')}
            className="h-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 hover:border-blue-500 transition"
          >
            %
          </button>
        </div>

        {/* Numeric Pad */}
        <div className="grid grid-cols-4 gap-2">
          {['7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => appendToken(d)}
              className="h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono text-base font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => appendToken(' / ')}
            className="h-11 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/70 transition"
          >
            ÷
          </button>

          {['4', '5', '6'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => appendToken(d)}
              className="h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono text-base font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => appendToken(' * ')}
            className="h-11 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/70 transition"
          >
            ×
          </button>

          {['1', '2', '3'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => appendToken(d)}
              className="h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono text-base font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => appendToken(' - ')}
            className="h-11 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/70 transition"
          >
            −
          </button>

          <button
            type="button"
            onClick={() => appendToken('0')}
            className="h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono text-base font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            0
          </button>
          <button
            type="button"
            onClick={() => appendToken('.')}
            className="h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono text-base font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            .
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Backspace"
            className="h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition"
          >
            <Delete className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => appendToken(' + ')}
            className="h-11 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/70 transition"
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleEvaluate()}
          className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-bold text-white transition"
        >
          = Calculate ({angleMode} Mode)
        </button>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          Syntax tip: For arbitrary nth roots use <code className="font-mono">root(n, x)</code>, e.g.{' '}
          <code className="font-mono">root(4, 81)</code> = 3. Supports implicit multiplication like{' '}
          <code className="font-mono">2pi</code> or <code className="font-mono">2sin(30)</code>.
        </p>
      </div>

      {/* Scientific History */}
      <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Scientific History
            </h3>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => setHistory([])}
              className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Evaluate an expression to store it in your scientific calculation history.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[28rem] overflow-y-auto">
            {history.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setExpression(item.expression);
                  setResultText(item.result);
                  if (item.angleMode) setAngleMode(item.angleMode);
                  setErrorMsg(null);
                }}
                className="w-full py-2.5 px-2 text-right hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg transition"
              >
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                  {item.angleMode ? `${item.angleMode} · ` : ''}
                  {item.expression} =
                </div>
                <div className="font-mono text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {item.result}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
