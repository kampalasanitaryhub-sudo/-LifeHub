import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { PasswordStrengthLevel } from '../../../types/developer';
import {
  analyzePasswordStrength,
  generateStrongPassword,
} from '../../../utils/developerEngines';

const LEVEL_COLORS: Record<
  PasswordStrengthLevel,
  { bar: string; text: string; width: string }
> = {
  'Very Weak': {
    bar: 'bg-rose-600',
    text: 'text-rose-600 dark:text-rose-400',
    width: 'w-[18%]',
  },
  Weak: {
    bar: 'bg-orange-500',
    text: 'text-orange-600 dark:text-orange-400',
    width: 'w-[36%]',
  },
  Fair: {
    bar: 'bg-amber-500',
    text: 'text-amber-600 dark:text-amber-400',
    width: 'w-[58%]',
  },
  Strong: {
    bar: 'bg-sky-500',
    text: 'text-sky-600 dark:text-sky-400',
    width: 'w-[80%]',
  },
  'Very Strong': {
    bar: 'bg-emerald-500',
    text: 'text-emerald-600 dark:text-emerald-400',
    width: 'w-full',
  },
};

export const PasswordStrengthTool: React.FC = () => {
  // Held strictly in component memory — never saved, transmitted, or logged.
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);

  const [genLength, setGenLength] = useState(16);
  const [genUpper, setGenUpper] = useState(true);
  const [genLower, setGenLower] = useState(true);
  const [genNumbers, setGenNumbers] = useState(true);
  const [genSymbols, setGenSymbols] = useState(true);
  const [copied, setCopied] = useState(false);

  const analysis = useMemo(() => analyzePasswordStrength(password), [password]);
  const levelStyle = LEVEL_COLORS[analysis.level];

  const handleGenerate = () => {
    const next = generateStrongPassword({
      length: genLength,
      uppercase: genUpper,
      lowercase: genLower,
      numbers: genNumbers,
      symbols: genSymbols,
    });
    setPassword(next);
    setCopied(false);
  };

  const handleCopy = async () => {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore blocked clipboard
    }
  };

  const checkRows = [
    { label: 'At least 8 characters', ok: analysis.checks.minLength8 },
    { label: '12+ characters recommended', ok: analysis.checks.recommendedLength12 },
    { label: 'Lowercase letters (a–z)', ok: analysis.checks.hasLowercase },
    { label: 'Uppercase letters (A–Z)', ok: analysis.checks.hasUppercase },
    { label: 'Numbers (0–9)', ok: analysis.checks.hasDigit },
    { label: 'Special symbols (!@#$...)', ok: analysis.checks.hasSymbol },
    { label: 'Not a common weak password', ok: analysis.checks.noCommonPattern },
    { label: 'No keyboard or repeat sequences', ok: analysis.checks.noRepeatOrSequence },
  ];

  return (
    <div className="space-y-6">
      {/* Privacy Guarantee */}
      <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 flex items-start gap-3 text-xs text-slate-700 dark:text-slate-300">
        <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-slate-900 dark:text-slate-100">
            100% Local Memory Only:
          </span>{' '}
          Passwords typed or generated here are analysed strictly in browser memory. Nothing is saved to disk, synced to Firebase, transmitted, or logged. Heuristic strength scores help spot weak patterns, though no checker can guarantee complete security against targeted attacks or password reuse.
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Strength Checker Panel */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Password Strength Analyser
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Type or paste a password to inspect length, variety, and predictable weak patterns.
            </p>
          </div>

          {/* Input with Show/Hide + Clear */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <input
                type={visible ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                placeholder="Enter a password to check locally..."
                aria-label="Password to analyse"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-3.5 pr-11 py-3 font-mono text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="button"
                onClick={() => setVisible((v) => !v)}
                aria-label={visible ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-2.5 p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
              >
                {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            {password && (
              <>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition whitespace-nowrap shrink-0"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => setPassword('')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-3 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:border-rose-500 transition whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear
                </button>
              </>
            )}
          </div>

          {/* Strength Meter */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <div className="font-semibold text-slate-700 dark:text-slate-300">
                Strength:{' '}
                <span className={`font-bold ${password ? levelStyle.text : 'text-slate-500'}`}>
                  {password ? analysis.level : 'Enter a password'}
                </span>
              </div>
              <div className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {analysis.length} chars · ~{analysis.entropyBits} bits est.
              </div>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${
                  password ? `${levelStyle.bar} ${levelStyle.width}` : 'w-0'
                }`}
              />
            </div>
          </div>

          {/* Checklist */}
          <div className="grid gap-2 sm:grid-cols-2 text-xs">
            {checkRows.map((row) => (
              <div
                key={row.label}
                className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-3 py-2"
              >
                <CheckCircle2
                  className={`h-4 w-4 shrink-0 ${
                    password && row.ok
                      ? 'text-emerald-500'
                      : 'text-slate-300 dark:text-slate-700'
                  }`}
                />
                <span
                  className={
                    password && row.ok
                      ? 'text-slate-900 dark:text-slate-100 font-medium'
                      : 'text-slate-500 dark:text-slate-400'
                  }
                >
                  {row.label}
                </span>
              </div>
            ))}
          </div>

          {/* Warnings & Suggestions */}
          {password && (
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
              {analysis.warnings.length > 0 && (
                <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-3 space-y-1 text-rose-800 dark:text-rose-200">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5" /> Weak Patterns Detected
                  </div>
                  <ul className="list-disc pl-5 space-y-0.5">
                    {analysis.warnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 space-y-1">
                <div className="font-bold text-slate-900 dark:text-slate-100">
                  Suggestions
                </div>
                <ul className="list-disc pl-5 space-y-0.5 text-slate-600 dark:text-slate-300">
                  {analysis.suggestions.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </section>

        {/* Optional Local Password Generator */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Optional Password Generator
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Uses browser <code className="font-mono">crypto.getRandomValues</code> locally to create a random password for testing or immediate use.
            </p>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Length</span>
                <span className="font-mono font-bold tabular-nums text-blue-600 dark:text-blue-400">
                  {genLength} characters
                </span>
              </div>
              <input
                type="range"
                min={8}
                max={48}
                value={genLength}
                onChange={(e) => setGenLength(Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </div>

            <div className="space-y-2">
              {[
                { label: 'Uppercase (A–Z)', checked: genUpper, set: setGenUpper },
                { label: 'Lowercase (a–z)', checked: genLower, set: setGenLower },
                { label: 'Numbers (0–9)', checked: genNumbers, set: setGenNumbers },
                { label: 'Symbols (!@#$...)', checked: genSymbols, set: setGenSymbols },
              ].map((opt) => (
                <label
                  key={opt.label}
                  className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-3.5 py-2.5 cursor-pointer"
                >
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    {opt.label}
                  </span>
                  <input
                    type="checkbox"
                    checked={opt.checked}
                    onChange={(e) => opt.set(e.target.checked)}
                    className="h-4 w-4 accent-blue-600 rounded"
                  />
                </label>
              ))}
            </div>

            <button
              type="button"
              onClick={handleGenerate}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-xs font-semibold text-white hover:bg-blue-700 transition"
            >
              <RefreshCw className="h-4 w-4" /> Generate Local Password
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
