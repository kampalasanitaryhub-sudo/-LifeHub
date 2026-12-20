import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, CheckCheck, RefreshCw, Sparkles, X } from 'lucide-react';
import type { EnglishDialect, GrammarSuggestion } from '../../../types/writing';
import { analyzeGrammarLocal } from '../../../utils/writingEngines';
import {
  callServerWritingAi,
  fetchLanguageToolCheck,
  fetchWritingServerStatus,
} from '../../../utils/writingAiClient';
import { consumePendingWritingLaunch } from '../../../utils/writingStorage';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { WritingWorkspaceBar } from './WritingWorkspaceBar';

export const GrammarCheckerTool: React.FC = () => {
  const { writingDocuments } = useWorkspace();
  const [text, setText] = useState(
    'this is a example paragraph with a few common mistakes. i recieve alot of emails every morning , and my favorite colour in the center is blue .'
  );
  const [dialect, setDialect] = useState<EnglishDialect>('en-US');
  const [suggestions, setSuggestions] = useState<GrammarSuggestion[]>([]);
  const [rejectedKeys, setRejectedKeys] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [checkingOnline, setCheckingOnline] = useState(false);
  const [serviceNotice, setServiceNotice] = useState<string>(
    'Built-in local spelling, grammar & dialect rules active. Use "Deep Check (LanguageTool API)" for broader contextual grammar verification.'
  );
  const [activeEngineLabel, setActiveEngineLabel] = useState<'Local Rule Engine' | 'LanguageTool Public API' | 'Gemini AI (Server)'>('Local Rule Engine');
  const [geminiAvailable, setGeminiAvailable] = useState(false);

  useEffect(() => {
    fetchWritingServerStatus().then((st) => setGeminiAvailable(st.geminiConfigured));
  }, []);

  useEffect(() => {
    const pending = consumePendingWritingLaunch('grammar-checker');
    if (pending?.content) {
      setText(pending.content);
    } else if (pending?.documentId) {
      const found = writingDocuments.find((d) => d.id === pending.documentId);
      if (found) setText(found.content);
    }
  }, [writingDocuments]);

  // Re-run fast local analysis whenever text or dialect changes (unless user already loaded LanguageTool results for current text)
  useEffect(() => {
    const local = analyzeGrammarLocal(text, dialect).filter(
      (s) => !rejectedKeys.has(`${s.offset}:${s.original}:${s.replacement || ''}`)
    );
    setSuggestions(local);
    setActiveEngineLabel('Local Rule Engine');
  }, [dialect, rejectedKeys, text]);

  const runLanguageToolCheck = async () => {
    if (!text.trim()) return;
    setCheckingOnline(true);
    try {
      const res = await fetchLanguageToolCheck(text, dialect);
      if (res.ok) {
        const mapped: GrammarSuggestion[] = res.matches
          .map((m, idx): GrammarSuggestion => {
            const orig = text.slice(m.offset, m.offset + m.length);
            const catName = (m.rule?.category?.name || '').toLowerCase();
            const cat: GrammarSuggestion['category'] = catName.includes('typo') || catName.includes('spell')
              ? 'Spelling'
              : catName.includes('punct')
              ? 'Punctuation'
              : catName.includes('style')
              ? 'Style'
              : 'Grammar';
            const rep = m.replacements?.[0]?.value ?? null;
            return {
              id: `lt-${idx}-${m.offset}`,
              offset: m.offset,
              length: m.length,
              original: orig,
              replacement: rep,
              category: cat,
              title: m.shortMessage || (rep ? `"${orig}" → "${rep}"` : 'Grammar advisory'),
              explanation: m.message,
              source: 'languagetool',
              status: 'pending',
            };
          })
          .filter((s) => !rejectedKeys.has(`${s.offset}:${s.original}:${s.replacement || ''}`));

        setSuggestions(mapped);
        setActiveEngineLabel('LanguageTool Public API');
        setServiceNotice(
          `Checked via LanguageTool Public API (${dialect}). Found ${mapped.length} potential issue(s). Automated tools are helpful aids and never guarantee 100% accuracy.`
        );
      } else {
        setServiceNotice(res.error);
      }
    } finally {
      setCheckingOnline(false);
    }
  };

  const runGeminiGrammar = async () => {
    if (!text.trim()) return;
    setCheckingOnline(true);
    try {
      const aiRes = await callServerWritingAi<{
        issues?: Array<{
          original: string;
          replacement: string;
          category: string;
          explanation: string;
        }>;
      }>('grammar', text, { dialect });
      if (aiRes.available && Array.isArray(aiRes.result.issues)) {
        const mapped: GrammarSuggestion[] = [];
        for (let i = 0; i < aiRes.result.issues.length; i++) {
          const item = aiRes.result.issues[i];
          const idx = text.indexOf(item.original);
          if (idx >= 0) {
            mapped.push({
              id: `gm-${i}-${idx}`,
              offset: idx,
              length: item.original.length,
              original: item.original,
              replacement: item.replacement || null,
              category: 'Grammar',
              title: `"${item.original}" → "${item.replacement}"`,
              explanation: item.explanation,
              source: 'gemini',
              status: 'pending',
            });
          }
        }
        setSuggestions(mapped);
        setActiveEngineLabel('Gemini AI (Server)');
        setServiceNotice(
          `Reviewed by Server Gemini AI (${aiRes.model}, ${dialect}). Always verify suggestions carefully—no automated checker is infallible.`
        );
      } else if (!aiRes.available) {
        setServiceNotice(aiRes.reason);
      }
    } finally {
      setCheckingOnline(false);
    }
  };

  const acceptSuggestion = (item: GrammarSuggestion) => {
    if (!item.replacement) return;
    const before = text.slice(0, item.offset);
    const actualSlice = text.slice(item.offset, item.offset + item.length);
    if (actualSlice === item.original) {
      const after = text.slice(item.offset + item.length);
      setText(`${before}${item.replacement}${after}`);
    } else {
      setText((prev) => prev.replace(item.original, item.replacement!));
    }
  };

  const rejectSuggestion = (item: GrammarSuggestion) => {
    const key = `${item.offset}:${item.original}:${item.replacement || ''}`;
    setRejectedKeys((prev) => new Set(prev).add(key));
    setSuggestions((prev) => prev.filter((s) => s.id !== item.id));
  };

  const acceptAllSuggestions = () => {
    const actionable = [...suggestions]
      .filter((s) => s.replacement !== null)
      .sort((a, b) => b.offset - a.offset);
    let updated = text;
    for (const item of actionable) {
      if (updated.slice(item.offset, item.offset + item.length) === item.original) {
        updated = `${updated.slice(0, item.offset)}${item.replacement}${updated.slice(item.offset + item.length)}`;
      }
    }
    setText(updated);
  };

  // Compute live preview segments with inline error highlighting
  const highlightedSegments = useMemo(() => {
    const sorted = [...suggestions]
      .filter((s) => s.offset >= 0 && s.offset + s.length <= text.length)
      .sort((a, b) => a.offset - b.offset);

    const nodes: React.ReactNode[] = [];
    let cursor = 0;

    sorted.forEach((s) => {
      if (s.offset < cursor) return;
      if (s.offset > cursor) {
        nodes.push(<span key={`t-${cursor}`}>{text.slice(cursor, s.offset)}</span>);
      }
      const badgeColor =
        s.category === 'Spelling'
          ? 'bg-rose-500/20 border-b-2 border-rose-500 text-rose-200 dark:text-rose-200'
          : s.category === 'Punctuation'
          ? 'bg-amber-500/20 border-b-2 border-amber-500'
          : 'bg-blue-500/20 border-b-2 border-blue-500';
      nodes.push(
        <button
          key={s.id}
          type="button"
          onClick={() => setSelectedId(s.id)}
          title={`${s.title}: ${s.explanation}`}
          className={`inline rounded px-0.5 font-medium transition ${badgeColor} ${
            selectedId === s.id ? 'ring-2 ring-blue-500' : ''
          }`}
        >
          {text.slice(s.offset, s.offset + s.length)}
        </button>
      );
      cursor = s.offset + s.length;
    });

    if (cursor < text.length) {
      nodes.push(<span key={`t-end`}>{text.slice(cursor)}</span>);
    }
    return nodes;
  }, [selectedId, suggestions, text]);

  // Compute full auto-corrected preview string
  const correctedVersion = useMemo(() => {
    const actionable = [...suggestions]
      .filter((s) => s.replacement !== null)
      .sort((a, b) => b.offset - a.offset);
    let out = text;
    for (const s of actionable) {
      if (out.slice(s.offset, s.offset + s.length) === s.original) {
        out = `${out.slice(0, s.offset)}${s.replacement}${out.slice(s.offset + s.length)}`;
      }
    }
    return out;
  }, [suggestions, text]);

  const actionableCount = suggestions.filter((s) => s.replacement !== null).length;

  return (
    <div className="space-y-5">
      {/* Dialect & Engine Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">English Standard:</span>
          {([
            { id: 'en-US', label: 'American English (US)' },
            { id: 'en-GB', label: 'British English (UK)' },
          ] as const).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setDialect(opt.id);
                setRejectedKeys(new Set());
              }}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                dialect === opt.id
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={checkingOnline || !text.trim()}
            onClick={runLanguageToolCheck}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checkingOnline ? 'animate-spin' : ''}`} />
            Deep Check (LanguageTool API)
          </button>
          {geminiAvailable && (
            <button
              type="button"
              disabled={checkingOnline || !text.trim()}
              onClick={runGeminiGrammar}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/40 bg-blue-50 dark:bg-blue-950/40 px-3.5 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 disabled:opacity-40"
            >
              <Sparkles className="h-3.5 w-3.5" /> Server AI Proofread
            </button>
          )}
        </div>
      </div>

      {/* Honest Accuracy & Engine Notice */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/80 px-4 py-2.5 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
        <AlertCircle className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-slate-900 dark:text-slate-100">{activeEngineLabel}:</span>{' '}
          {serviceNotice}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Editable Input + Highlighted Review + Corrected Preview */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                1. Edit Text
              </span>
              <button
                type="button"
                onClick={() => {
                  setText('');
                  setRejectedKeys(new Set());
                }}
                className="text-xs font-semibold text-slate-500 hover:text-rose-500"
              >
                Clear Text
              </button>
            </div>
            <textarea
              rows={7}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setRejectedKeys(new Set());
              }}
              placeholder="Paste or type text to check spelling, grammar, and punctuation..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3.5 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                2. Highlighted Issues (Click any highlight)
              </span>
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-rose-500" /> Spelling
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-blue-500" /> Grammar
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-amber-500" /> Punctuation
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-sm leading-relaxed text-slate-900 dark:text-slate-100 whitespace-pre-wrap min-h-[110px]">
              {text ? highlightedSegments : <span className="text-slate-400">Your highlighted text preview will appear here.</span>}
            </div>
          </div>

          {actionableCount > 0 && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Suggested Corrected Version Preview
                </span>
                <button
                  type="button"
                  onClick={acceptAllSuggestions}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCheck className="h-3.5 w-3.5" /> Apply All ({actionableCount})
                </button>
              </div>
              <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                {correctedVersion}
              </p>
            </div>
          )}
        </div>

        {/* Right: Suggestions Panel */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3 h-fit">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Review Suggestions ({suggestions.length})
            </h3>
            {actionableCount > 0 && (
              <button
                type="button"
                onClick={acceptAllSuggestions}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                Accept All
              </button>
            )}
          </div>

          {suggestions.length === 0 ? (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-500/20 p-4 text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed">
              No remaining issues flagged for {dialect === 'en-GB' ? 'British' : 'American'} English. You can also run Deep Check (LanguageTool API) for contextual phrase checks.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
              {suggestions.map((item) => (
                <div
                  key={item.id}
                  onClick={() => setSelectedId(item.id)}
                  className={`rounded-xl border p-3.5 space-y-2 transition cursor-pointer ${
                    selectedId === item.id
                      ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {item.category}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {item.source === 'languagetool'
                        ? 'LanguageTool'
                        : item.source === 'gemini'
                        ? 'Gemini AI'
                        : 'Local rule'}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {item.explanation}
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    {item.replacement !== null && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          acceptSuggestion(item);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700"
                      >
                        <Check className="h-3 w-3" /> Accept
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        rejectSuggestion(item);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-slate-500"
                    >
                      <X className="h-3 w-3" /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <WritingWorkspaceBar
        toolId="grammar-checker"
        defaultTitle="Proofread Draft"
        defaultFolder="Essays & Articles"
        content={text}
        downloadFilename="proofread-text.txt"
        onLoadDraft={(draft) => {
          setText(draft);
          setRejectedKeys(new Set());
        }}
      />
    </div>
  );
};
