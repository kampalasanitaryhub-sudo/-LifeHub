import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Code2,
  Copy,
  Download,
  Eye,
  FileCode2,
  Trash2,
} from 'lucide-react';
import type { CodeLanguage } from '../../../types/developer';

interface TokenSegment {
  text: string;
  cls: string;
}

function tokenizeLineForHighlight(line: string, language: CodeLanguage): TokenSegment[] {
  if (!line) return [{ text: ' ', cls: '' }];

  if (language === 'json') {
    const out: TokenSegment[] = [];
    const re =
      /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}\[\],:]/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line)) !== null) {
      if (m.index > last) {
        out.push({ text: line.slice(last, m.index), cls: 'text-slate-300' });
      }
      if (m[1]) {
        if (m[2]) {
          out.push({ text: m[1], cls: 'text-sky-300 font-medium' });
          out.push({ text: m[2], cls: 'text-slate-400' });
        } else {
          out.push({ text: m[1], cls: 'text-emerald-300' });
        }
      } else if (m[3]) {
        out.push({ text: m[3], cls: 'text-amber-300 font-semibold' });
      } else if (/^[-0-9]/.test(m[0])) {
        out.push({ text: m[0], cls: 'text-cyan-300' });
      } else {
        out.push({ text: m[0], cls: 'text-slate-400' });
      }
      last = m.index + m[0].length;
    }
    if (last < line.length) out.push({ text: line.slice(last), cls: 'text-slate-300' });
    return out;
  }

  if (language === 'html') {
    const out: TokenSegment[] = [];
    const re =
      /(<!--[\s\S]*?-->|<\/?[a-zA-Z0-9:-]+|\/?>|\s+[a-zA-Z0-9:-]+(?==)|="(?:\\.|[^"])*"|='(?:\\.|[^'])*')/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line)) !== null) {
      if (m.index > last) {
        out.push({ text: line.slice(last, m.index), cls: 'text-slate-200' });
      }
      const tok = m[0];
      if (tok.startsWith('<!--')) {
        out.push({ text: tok, cls: 'text-slate-500 italic' });
      } else if (tok.startsWith('</') || tok.startsWith('<') || tok === '>' || tok === '/>') {
        out.push({ text: tok, cls: 'text-sky-400 font-medium' });
      } else if (tok.startsWith('="') || tok.startsWith("='")) {
        out.push({ text: '=', cls: 'text-slate-400' });
        out.push({ text: tok.slice(1), cls: 'text-emerald-300' });
      } else {
        out.push({ text: tok, cls: 'text-amber-300' });
      }
      last = m.index + tok.length;
    }
    if (last < line.length) out.push({ text: line.slice(last), cls: 'text-slate-200' });
    return out;
  }

  if (language === 'css') {
    const out: TokenSegment[] = [];
    const re =
      /(\/\*[\s\S]*?\*\/|@[a-zA-Z-]+|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|#[0-9a-fA-F]{3,8}\b|[a-zA-Z-]+(?=\s*:)|\b\d+(?:\.\d+)?(?:px|rem|em|vh|vw|%|deg|ms|s)?\b|[{}();:,])/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line)) !== null) {
      if (m.index > last) {
        out.push({ text: line.slice(last, m.index), cls: 'text-slate-200' });
      }
      const tok = m[0];
      if (tok.startsWith('/*')) {
        out.push({ text: tok, cls: 'text-slate-500 italic' });
      } else if (tok.startsWith('@')) {
        out.push({ text: tok, cls: 'text-blue-400 font-semibold' });
      } else if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith('#')) {
        out.push({ text: tok, cls: 'text-emerald-300' });
      } else if (/^\d/.test(tok)) {
        out.push({ text: tok, cls: 'text-cyan-300' });
      } else if (/[{}();:,]/.test(tok)) {
        out.push({ text: tok, cls: 'text-slate-400' });
      } else {
        out.push({ text: tok, cls: 'text-sky-300' });
      }
      last = m.index + tok.length;
    }
    if (last < line.length) out.push({ text: line.slice(last), cls: 'text-slate-200' });
    return out;
  }

  // JavaScript
  const out: TokenSegment[] = [];
  const re =
    /(\/\/.*$|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b(?:const|let|var|function|return|if|else|for|while|switch|case|break|default|async|await|try|catch|finally|throw|new|class|extends|import|export|from|typeof|instanceof|true|false|null|undefined)\b|\b\d+(?:\.\d+)?\b|[{}()[\].,:;])/gm;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    if (m.index > last) {
      out.push({ text: line.slice(last, m.index), cls: 'text-slate-200' });
    }
    const tok = m[0];
    if (tok.startsWith('//') || tok.startsWith('/*')) {
      out.push({ text: tok, cls: 'text-slate-500 italic' });
    } else if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith('`')) {
      out.push({ text: tok, cls: 'text-emerald-300' });
    } else if (/^\d/.test(tok)) {
      out.push({ text: tok, cls: 'text-cyan-300' });
    } else if (/^(true|false|null|undefined)$/.test(tok)) {
      out.push({ text: tok, cls: 'text-amber-300 font-semibold' });
    } else if (/^[{}()[\].,:;]$/.test(tok)) {
      out.push({ text: tok, cls: 'text-slate-400' });
    } else {
      out.push({ text: tok, cls: 'text-sky-400 font-medium' });
    }
    last = m.index + tok.length;
  }
  if (last < line.length) out.push({ text: line.slice(last), cls: 'text-slate-200' });
  return out;
}

export const SyntaxCodeViewer: React.FC<{
  code: string;
  language: CodeLanguage;
  errorLine?: number | null;
  heightClass?: string;
  emptyPlaceholder?: string;
}> = ({
  code,
  language,
  errorLine = null,
  heightClass = 'h-72 sm:h-80',
  emptyPlaceholder = 'Output will appear here...',
}) => {
  const lines = useMemo(() => (code ? code.split(/\r?\n/) : []), [code]);

  if (!code) {
    return (
      <div
        className={`${heightClass} rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-slate-500 flex items-center justify-center text-center`}
      >
        {emptyPlaceholder}
      </div>
    );
  }

  return (
    <div
      className={`${heightClass} overflow-auto rounded-xl border border-slate-800 bg-slate-950 font-mono text-xs leading-6 text-slate-200`}
    >
      <div className="min-w-max py-2">
        {lines.map((line, idx) => {
          const lineNum = idx + 1;
          const isError = errorLine === lineNum;
          const segments = tokenizeLineForHighlight(line, language);
          return (
            <div
              key={lineNum}
              className={`flex px-3 ${isError ? 'bg-rose-950/70' : 'hover:bg-slate-900/70'}`}
            >
              <span
                className={`w-10 shrink-0 select-none pr-3 text-right tabular-nums ${
                  isError ? 'text-rose-400 font-bold' : 'text-slate-500'
                }`}
              >
                {lineNum}
              </span>
              <span className="whitespace-pre">
                {segments.map((seg, sIdx) => (
                  <span key={sIdx} className={seg.cls}>
                    {seg.text}
                  </span>
                ))}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface CodeEditorPanelProps {
  label: string;
  language: CodeLanguage;
  value: string;
  onChange?: (next: string) => void;
  readOnly?: boolean;
  placeholder?: string;
  errorLine?: number | null;
  heightClass?: string;
  indentSize?: 2 | 4;
  onLoadSample?: () => void;
  onDownload?: () => void;
  downloadLabel?: string;
  onPasteNotice?: (msg: string) => void;
}

export const CodeEditorPanel: React.FC<CodeEditorPanelProps> = ({
  label,
  language,
  value,
  onChange,
  readOnly = false,
  placeholder = '',
  errorLine = null,
  heightClass = 'h-72 sm:h-80',
  indentSize = 2,
  onLoadSample,
  onDownload,
  downloadLabel = 'Download',
  onPasteNotice,
}) => {
  const [viewMode, setViewMode] = useState<'edit' | 'highlight'>(readOnly ? 'highlight' : 'edit');
  const [copied, setCopied] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);

  const lineCount = useMemo(() => (value ? value.split(/\r?\n/).length : 1), [value]);
  const bytes = useMemo(() => new TextEncoder().encode(value).length, [value]);

  const handleCopy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      onPasteNotice?.('Clipboard access was blocked. Select text and press Ctrl/Cmd+C.');
    }
  };

  const handlePaste = async () => {
    if (!onChange) return;
    try {
      const text = await navigator.clipboard.readText();
      if (text) onChange(text);
    } catch {
      textareaRef.current?.focus();
      onPasteNotice?.('Clipboard read permission blocked — tap inside the editor and paste directly.');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (readOnly || !onChange) return;
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const pad = ' '.repeat(indentSize);
      const next = value.slice(0, start) + pad + value.slice(end);
      onChange(next);
      window.requestAnimationFrame(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = start + pad.length;
          textareaRef.current.selectionEnd = start + pad.length;
        }
      });
    }
  };

  const syncScroll = () => {
    if (gutterRef.current && textareaRef.current) {
      gutterRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <FileCode2 className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
            {label}
          </span>
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
            {lineCount} lines · {bytes.toLocaleString()} B
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!readOnly && (
            <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('edit')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition whitespace-nowrap shrink-0 ${
                  viewMode === 'edit'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Code2 className="h-3 w-3" /> Edit
              </button>
              <button
                type="button"
                onClick={() => setViewMode('highlight')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition whitespace-nowrap shrink-0 ${
                  viewMode === 'highlight'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Eye className="h-3 w-3" /> Highlight
              </button>
            </div>
          )}

          {!readOnly && onLoadSample && (
            <button
              type="button"
              onClick={onLoadSample}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition whitespace-nowrap shrink-0"
            >
              Sample
            </button>
          )}

          {!readOnly && onChange && (
            <button
              type="button"
              onClick={handlePaste}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition whitespace-nowrap shrink-0"
            >
              <ClipboardPaste className="h-3 w-3" /> Paste
            </button>
          )}

          <button
            type="button"
            onClick={handleCopy}
            disabled={!value}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 disabled:opacity-45 transition whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-500" /> Copied
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" /> Copy
              </>
            )}
          </button>

          {onDownload && (
            <button
              type="button"
              onClick={onDownload}
              disabled={!value}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 disabled:opacity-45 transition whitespace-nowrap shrink-0"
            >
              <Download className="h-3 w-3" /> {downloadLabel}
            </button>
          )}

          {!readOnly && onChange && (
            <button
              type="button"
              onClick={() => onChange('')}
              disabled={!value}
              aria-label={`Clear ${label}`}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:border-rose-500 disabled:opacity-45 transition whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3 w-3" /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="p-3 bg-slate-900/95">
        {viewMode === 'highlight' ? (
          <SyntaxCodeViewer
            code={value}
            language={language}
            errorLine={errorLine}
            heightClass={heightClass}
            emptyPlaceholder={placeholder || 'Nothing to display yet.'}
          />
        ) : (
          <div
            className={`${heightClass} flex overflow-hidden rounded-xl border border-slate-800 bg-slate-950 focus-within:ring-2 focus-within:ring-blue-600`}
          >
            {/* Scroll-synced line number gutter */}
            <div
              ref={gutterRef}
              aria-hidden="true"
              className="w-11 shrink-0 overflow-hidden select-none border-r border-slate-800/80 bg-slate-950 py-2 text-right font-mono text-xs leading-6 text-slate-500 tabular-nums"
            >
              {Array.from({ length: Math.max(1, lineCount) }, (_, idx) => {
                const ln = idx + 1;
                const isErr = errorLine === ln;
                return (
                  <div
                    key={ln}
                    className={`pr-2.5 ${
                      isErr ? 'bg-rose-950/80 text-rose-400 font-bold' : ''
                    }`}
                  >
                    {ln}
                  </div>
                );
              })}
            </div>

            <textarea
              ref={textareaRef}
              value={value}
              onChange={(e) => onChange?.(e.target.value)}
              onScroll={syncScroll}
              onKeyDown={handleKeyDown}
              readOnly={readOnly}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              placeholder={placeholder}
              aria-label={label}
              className="flex-1 resize-none overflow-auto bg-transparent px-3 py-2 font-mono text-xs leading-6 text-slate-100 placeholder:text-slate-600 focus:outline-none whitespace-pre"
            />
          </div>
        )}
      </div>
    </div>
  );
};
