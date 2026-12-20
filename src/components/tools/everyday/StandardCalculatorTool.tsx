import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Delete, History, Trash2 } from 'lucide-react';
import type { CalcHistoryEntry } from '../../../types/everyday';
import { formatCalcNumber } from '../../../utils/everydayEngines';
import { readCalcHistory, writeCalcHistory } from '../../../utils/everydayStorage';

type Operator = '+' | '-' | '×' | '÷';

export const StandardCalculatorTool: React.FC = () => {
  const [display, setDisplay] = useState<string>('0');
  const [pendingValue, setPendingValue] = useState<number | null>(null);
  const [pendingOp, setPendingOp] = useState<Operator | null>(null);
  const [waitingForOperand, setWaitingForOperand] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expressionHint, setExpressionHint] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<CalcHistoryEntry[]>(() => readCalcHistory('standard'));

  useEffect(() => {
    writeCalcHistory('standard', history);
  }, [history]);

  const computeBinary = (left: number, right: number, op: Operator): number | null => {
    switch (op) {
      case '+':
        return left + right;
      case '-':
        return left - right;
      case '×':
        return left * right;
      case '÷':
        if (right === 0) return null;
        return left / right;
    }
  };

  const handleDigit = useCallback(
    (digit: string) => {
      setErrorMsg(null);
      if (waitingForOperand) {
        setDisplay(digit);
        setWaitingForOperand(false);
      } else {
        setDisplay((prev) => (prev === '0' ? digit : prev.length >= 16 ? prev : prev + digit));
      }
    },
    [waitingForOperand]
  );

  const handleDecimal = useCallback(() => {
    setErrorMsg(null);
    if (waitingForOperand) {
      setDisplay('0.');
      setWaitingForOperand(false);
      return;
    }
    setDisplay((prev) => (prev.includes('.') ? prev : `${prev}.`));
  }, [waitingForOperand]);

  const handleToggleSign = useCallback(() => {
    setErrorMsg(null);
    setDisplay((prev) => {
      if (prev === '0' || prev === 'Error') return prev;
      return prev.startsWith('-') ? prev.slice(1) : `-${prev}`;
    });
  }, []);

  const handleBackspace = useCallback(() => {
    setErrorMsg(null);
    if (waitingForOperand) return;
    setDisplay((prev) => {
      if (prev.length <= 1 || (prev.length === 2 && prev.startsWith('-'))) return '0';
      return prev.slice(0, -1);
    });
  }, [waitingForOperand]);

  const handleClearEntry = useCallback(() => {
    setErrorMsg(null);
    setDisplay('0');
  }, []);

  const handleAllClear = useCallback(() => {
    setErrorMsg(null);
    setDisplay('0');
    setPendingValue(null);
    setPendingOp(null);
    setWaitingForOperand(false);
    setExpressionHint('');
  }, []);

  const handlePercent = useCallback(() => {
    setErrorMsg(null);
    const current = Number(display);
    if (!Number.isFinite(current)) return;
    const result =
      pendingValue !== null && (pendingOp === '+' || pendingOp === '-')
        ? (pendingValue * current) / 100
        : current / 100;
    setDisplay(formatCalcNumber(result));
  }, [display, pendingOp, pendingValue]);

  const handleOperator = useCallback(
    (nextOp: Operator) => {
      setErrorMsg(null);
      const inputVal = Number(display);
      if (!Number.isFinite(inputVal)) return;

      if (pendingValue === null) {
        setPendingValue(inputVal);
        setPendingOp(nextOp);
        setWaitingForOperand(true);
        setExpressionHint(`${formatCalcNumber(inputVal)} ${nextOp}`);
        return;
      }

      if (waitingForOperand) {
        setPendingOp(nextOp);
        setExpressionHint(`${formatCalcNumber(pendingValue)} ${nextOp}`);
        return;
      }

      if (pendingOp) {
        const res = computeBinary(pendingValue, inputVal, pendingOp);
        if (res === null || !Number.isFinite(res)) {
          setErrorMsg('Cannot divide by zero.');
          setPendingValue(null);
          setPendingOp(null);
          setWaitingForOperand(true);
          setExpressionHint('');
          setDisplay('0');
          return;
        }
        const formatted = formatCalcNumber(res);
        setPendingValue(res);
        setPendingOp(nextOp);
        setDisplay(formatted);
        setWaitingForOperand(true);
        setExpressionHint(`${formatted} ${nextOp}`);
      }
    },
    [display, pendingOp, pendingValue, waitingForOperand]
  );

  const handleEquals = useCallback(() => {
    setErrorMsg(null);
    if (pendingValue === null || pendingOp === null) return;
    const right = Number(display);
    if (!Number.isFinite(right)) return;

    const exprStr = `${formatCalcNumber(pendingValue)} ${pendingOp} ${formatCalcNumber(right)}`;
    const res = computeBinary(pendingValue, right, pendingOp);
    if (res === null || !Number.isFinite(res)) {
      setErrorMsg('Cannot divide by zero.');
      setPendingValue(null);
      setPendingOp(null);
      setWaitingForOperand(true);
      setExpressionHint('');
      setDisplay('0');
      return;
    }

    const formatted = formatCalcNumber(res);
    setDisplay(formatted);
    setPendingValue(null);
    setPendingOp(null);
    setWaitingForOperand(true);
    setExpressionHint(`${exprStr} =`);
    setHistory((prev) => [
      {
        id: `std_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        expression: exprStr,
        result: formatted,
        timestamp: Date.now(),
      },
      ...prev.slice(0, 29),
    ]);
  }, [display, pendingOp, pendingValue]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(display);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === '.') {
        e.preventDefault();
        handleDecimal();
      } else if (e.key === '+') {
        e.preventDefault();
        handleOperator('+');
      } else if (e.key === '-') {
        e.preventDefault();
        handleOperator('-');
      } else if (e.key === '*') {
        e.preventDefault();
        handleOperator('×');
      } else if (e.key === '/') {
        e.preventDefault();
        handleOperator('÷');
      } else if (e.key === '%') {
        e.preventDefault();
        handlePercent();
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleEquals();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleAllClear();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleAllClear,
    handleBackspace,
    handleDecimal,
    handleDigit,
    handleEquals,
    handleOperator,
    handlePercent,
  ]);

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      {/* Calculator Surface */}
      <div className="lg:col-span-7 min-w-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2">
          <div className="flex items-center justify-between gap-2 min-h-5">
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate tabular-nums">
              {expressionHint || 'Ready for input (keyboard supported)'}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 shrink-0"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          <div
            aria-live="polite"
            className="text-right font-mono text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white tabular-nums overflow-x-auto"
          >
            {display}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {errorMsg}
            </div>
          )}
        </div>

        {/* Keypad */}
        <div className="grid grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={handleAllClear}
            className="h-12 sm:h-13 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-sm font-bold text-rose-600 dark:text-rose-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
          >
            C
          </button>
          <button
            type="button"
            onClick={handleClearEntry}
            className="h-12 sm:h-13 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
          >
            CE
          </button>
          <button
            type="button"
            onClick={handlePercent}
            className="h-12 sm:h-13 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
          >
            %
          </button>
          <button
            type="button"
            onClick={() => handleOperator('÷')}
            aria-label="Divide"
            className="h-12 sm:h-13 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 text-base font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/70 transition"
          >
            ÷
          </button>

          {['7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="h-12 sm:h-13 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-base font-mono font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleOperator('×')}
            aria-label="Multiply"
            className="h-12 sm:h-13 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 text-base font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/70 transition"
          >
            ×
          </button>

          {['4', '5', '6'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="h-12 sm:h-13 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-base font-mono font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleOperator('-')}
            aria-label="Subtract"
            className="h-12 sm:h-13 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 text-base font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/70 transition"
          >
            −
          </button>

          {['1', '2', '3'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="h-12 sm:h-13 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-base font-mono font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleOperator('+')}
            aria-label="Add"
            className="h-12 sm:h-13 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 text-base font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/70 transition"
          >
            +
          </button>

          <button
            type="button"
            onClick={handleToggleSign}
            aria-label="Toggle positive or negative"
            className="h-12 sm:h-13 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            ±
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-12 sm:h-13 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-base font-mono font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleDecimal}
            className="h-12 sm:h-13 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-base font-mono font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            .
          </button>
          <button
            type="button"
            onClick={handleEquals}
            aria-label="Equals"
            className="h-12 sm:h-13 rounded-xl bg-blue-600 hover:bg-blue-700 text-lg font-bold text-white transition"
          >
            =
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={handleBackspace}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Delete className="h-3.5 w-3.5" />
            Delete Digit
          </button>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Keys: 0–9, + − * /, %, Enter, Backspace, Esc
          </span>
        </div>
      </div>

      {/* History Panel */}
      <div className="lg:col-span-5 min-w-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Calculation History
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
            Completed calculations appear here automatically. Tap any saved answer to reuse it.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
            {history.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setDisplay(item.result);
                  setPendingValue(null);
                  setPendingOp(null);
                  setWaitingForOperand(false);
                  setExpressionHint(`${item.expression} =`);
                  setErrorMsg(null);
                }}
                className="w-full py-2.5 px-2 text-right hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg transition"
              >
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate tabular-nums">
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
