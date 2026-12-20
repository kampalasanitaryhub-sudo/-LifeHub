import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Minimize2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { CodeLanguage, CodeProcessResult, JsonProcessResult } from '../../../types/developer';
import { downloadDeveloperTextFile } from '../../../utils/developerStorage';
import { CodeEditorPanel } from './CodeEditorPanel';

interface FormatterToolShellProps {
  language: CodeLanguage;
  editorLabel: string;
  outputLabel: string;
  sampleCode: string;
  downloadFilename: string;
  downloadMimeType: string;
  placeholder: string;
  securityNote: string;
  processFn: (input: string, mode: 'format' | 'minify', indentSize: 2 | 4) => CodeProcessResult | JsonProcessResult;
}

export const FormatterToolShell: React.FC<FormatterToolShellProps> = ({
  language,
  editorLabel,
  outputLabel,
  sampleCode,
  downloadFilename,
  downloadMimeType,
  placeholder,
  securityNote,
  processFn,
}) => {
  const [input, setInput] = useState<string>(sampleCode);
  const [indentSize, setIndentSize] = useState<2 | 4>(2);
  const [mode, setMode] = useState<'format' | 'minify'>('format');
  const [notice, setNotice] = useState<string | null>(null);

  const result = useMemo(
    () => processFn(input, mode, indentSize),
    [input, mode, indentSize, processFn]
  );

  const primaryErrorLine = result.issues.find((i) => i.severity === 'error')?.line ?? null;
  const savingsPercent =
    result.inputBytes > 0 && mode === 'minify' && result.outputBytes <= result.inputBytes
      ? Math.round(((result.inputBytes - result.outputBytes) / result.inputBytes) * 100)
      : 0;

  const jsonStats = 'stats' in result ? result.stats : undefined;

  return (
    <div className="space-y-5">
      {/* Control Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('format');
              setNotice(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              mode === 'format'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" /> Format & Indent
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('minify');
              setNotice(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              mode === 'minify'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500'
            }`}
          >
            <Minimize2 className="h-3.5 w-3.5" /> Minify
          </button>

          {result.output && (
            <button
              type="button"
              onClick={() => {
                setInput(result.output);
                setNotice('Replaced input with processed code.');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition whitespace-nowrap shrink-0"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" /> Apply Output to Input
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 dark:text-slate-400 font-medium">Indent:</span>
            {([2, 4] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                disabled={mode === 'minify'}
                onClick={() => setIndentSize(sz)}
                className={`rounded-lg px-2.5 py-1 font-mono font-semibold transition disabled:opacity-45 whitespace-nowrap shrink-0 ${
                  indentSize === sz
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {sz} spaces
              </button>
            ))}
          </div>

          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {result.inputBytes.toLocaleString()} B → {result.outputBytes.toLocaleString()} B
            {savingsPercent > 0 && ` (-${savingsPercent}%)`}
          </div>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 px-4 py-2 text-xs text-blue-800 dark:text-blue-200">
          {notice}
        </div>
      )}

      {/* Validation Status Strip */}
      <div
        className={`rounded-2xl border p-3.5 text-xs flex flex-col gap-2 ${
          result.valid
            ? 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
            : 'border-rose-200 dark:border-rose-900/70 bg-rose-50/70 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold">
            {result.valid ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  Valid {language.toUpperCase()} syntax ({result.lineCount} formatted lines)
                </span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>
                  {result.issues.length} syntax {result.issues.length === 1 ? 'issue' : 'issues'} detected
                </span>
              </>
            )}
          </div>

          {jsonStats && result.valid && (
            <div className="font-mono text-[11px] tabular-nums text-emerald-700 dark:text-emerald-300">
              Root: {jsonStats.rootType} · Keys: {jsonStats.keys} · Arrays: {jsonStats.arrays} · Depth: {jsonStats.maxDepth}
            </div>
          )}
        </div>

        {result.issues.length > 0 && (
          <ul className="space-y-1 pl-6 list-disc font-mono text-[11px]">
            {result.issues.slice(0, 6).map((iss, idx) => (
              <li key={idx}>
                <span className="font-bold">
                  Line {iss.line}, Col {iss.column}:
                </span>{' '}
                {iss.message}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Dual Pane Editors */}
      <div className="grid gap-5 lg:grid-cols-2">
        <CodeEditorPanel
          label={editorLabel}
          language={language}
          value={input}
          onChange={setInput}
          placeholder={placeholder}
          errorLine={primaryErrorLine}
          indentSize={indentSize}
          onLoadSample={() => {
            setInput(sampleCode);
            setNotice(null);
          }}
          onPasteNotice={setNotice}
        />

        <CodeEditorPanel
          label={outputLabel}
          language={language}
          value={result.output}
          readOnly
          placeholder="Formatted output will appear here..."
          downloadLabel={`Download .${language === 'javascript' ? 'js' : language}`}
          onDownload={() =>
            downloadDeveloperTextFile(result.output, downloadFilename, downloadMimeType)
          }
          onPasteNotice={setNotice}
        />
      </div>

      {/* Privacy & Safety Note */}
      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 px-1">
        <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
        <span>{securityNote}</span>
      </div>
    </div>
  );
};
