import React, { useCallback, useState } from 'react';
import { Check, Copy, Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import { generateCryptoPassword } from '../../../utils/everydayEngines';

export const PasswordGeneratorTool: React.FC = () => {
  const [length, setLength] = useState<number>(16);
  const [uppercase, setUppercase] = useState<boolean>(true);
  const [lowercase, setLowercase] = useState<boolean>(true);
  const [numbers, setNumbers] = useState<boolean>(true);
  const [symbols, setSymbols] = useState<boolean>(true);
  const [excludeAmbiguous, setExcludeAmbiguous] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  // Strictly ephemeral React state — never saved to localStorage, sessionStorage, or Firestore
  const [generated, setGenerated] = useState(() =>
    generateCryptoPassword({
      length: 16,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: false,
    })
  );

  const regenerate = useCallback(
    (overrides?: Partial<{
      length: number;
      uppercase: boolean;
      lowercase: boolean;
      numbers: boolean;
      symbols: boolean;
      excludeAmbiguous: boolean;
    }>) => {
      const nextOpts = {
        length: overrides?.length ?? length,
        uppercase: overrides?.uppercase ?? uppercase,
        lowercase: overrides?.lowercase ?? lowercase,
        numbers: overrides?.numbers ?? numbers,
        symbols: overrides?.symbols ?? symbols,
        excludeAmbiguous: overrides?.excludeAmbiguous ?? excludeAmbiguous,
      };
      setGenerated(generateCryptoPassword(nextOpts));
      setCopied(false);
    },
    [excludeAmbiguous, length, lowercase, numbers, symbols, uppercase]
  );

  const handleCopy = async () => {
    if (!generated.password) return;
    try {
      await navigator.clipboard.writeText(generated.password);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const strengthColor =
    generated.strengthLabel === 'Very Strong'
      ? 'bg-emerald-500'
      : generated.strengthLabel === 'Strong'
        ? 'bg-blue-600'
        : generated.strengthLabel === 'Fair'
          ? 'bg-amber-500'
          : 'bg-rose-500';

  const strengthWidth =
    generated.strengthLabel === 'Very Strong'
      ? '100%'
      : generated.strengthLabel === 'Strong'
        ? '75%'
        : generated.strengthLabel === 'Fair'
          ? '50%'
          : '25%';

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-6">
        {/* Password Output Box */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="font-mono text-lg sm:text-2xl font-bold tracking-wider text-slate-950 dark:text-white break-all select-all">
              {generated.password || 'Select at least one character option'}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => regenerate()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Regenerate
              </button>
              <button
                type="button"
                onClick={handleCopy}
                disabled={!generated.password}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-40 transition"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          {generated.error ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {generated.error}
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Strength: {generated.strengthLabel}
                </span>
                <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {generated.entropyBits} bits of entropy
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${strengthColor}`}
                  style={{ width: strengthWidth }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Length Control */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="pw-length-range" className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Password Length
            </label>
            <input
              type="number"
              min={4}
              max={64}
              value={length}
              onChange={(e) => {
                const next = Math.max(4, Math.min(64, Math.round(Number(e.target.value) || 12)));
                setLength(next);
                regenerate({ length: next });
              }}
              aria-label="Password length numeric"
              className="w-20 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 text-center font-mono text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums"
            />
          </div>
          <input
            id="pw-length-range"
            type="range"
            min={6}
            max={64}
            value={length}
            onChange={(e) => {
              const next = Number(e.target.value);
              setLength(next);
              regenerate({ length: next });
            }}
            className="w-full accent-blue-600"
          />
          <div className="flex justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <span>6 chars</span>
            <span>16 chars (Recommended)</span>
            <span>64 chars</span>
          </div>
        </div>

        {/* Character Toggles */}
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            {
              label: 'Uppercase Letters (A–Z)',
              checked: uppercase,
              onChange: (val: boolean) => {
                setUppercase(val);
                regenerate({ uppercase: val });
              },
            },
            {
              label: 'Lowercase Letters (a–z)',
              checked: lowercase,
              onChange: (val: boolean) => {
                setLowercase(val);
                regenerate({ lowercase: val });
              },
            },
            {
              label: 'Numbers (0–9)',
              checked: numbers,
              onChange: (val: boolean) => {
                setNumbers(val);
                regenerate({ numbers: val });
              },
            },
            {
              label: 'Symbols (!@#$%^&*)',
              checked: symbols,
              onChange: (val: boolean) => {
                setSymbols(val);
                regenerate({ symbols: val });
              },
            },
            {
              label: 'Exclude Ambiguous Characters (0, O, I, l, 1)',
              checked: excludeAmbiguous,
              onChange: (val: boolean) => {
                setExcludeAmbiguous(val);
                regenerate({ excludeAmbiguous: val });
              },
            },
          ].map((opt) => (
            <label
              key={opt.label}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-3 cursor-pointer hover:border-blue-500/60 transition"
            >
              <span className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200">
                {opt.label}
              </span>
              <input
                type="checkbox"
                checked={opt.checked}
                onChange={(e) => opt.onChange(e.target.checked)}
                className="h-4 w-4 accent-blue-600"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Zero-Storage Privacy Guarantee & Guidance */}
      <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
          <ShieldCheck className="h-5 w-5 shrink-0" />
          <h3 className="font-display text-sm font-bold">Zero-Storage Security</h3>
        </div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          Passwords are generated directly in your device memory using{' '}
          <code className="font-mono text-slate-900 dark:text-slate-100">
            window.crypto.getRandomValues()
          </code>{' '}
          with unbiased rejection sampling. Generated passwords are{' '}
          <strong>never saved to localStorage, browser history, or cloud databases</strong>.
        </p>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
            <Lock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>Best-Practice Guidance</span>
          </div>
          <ul className="space-y-1.5 list-disc pl-4">
            <li>Use at least 14–16 characters for banking, email, and primary accounts.</li>
            <li>Aim for 75+ bits of entropy to resist offline brute-force attacks.</li>
            <li>Never reuse generated passwords across separate websites or apps.</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
