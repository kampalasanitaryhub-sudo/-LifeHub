import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, ListChecks, Sparkles } from 'lucide-react';
import type { SummaryLength, SummaryResult } from '../../../types/writing';
import { summarizeTextLocal } from '../../../utils/writingEngines';
import {
  callServerWritingAi,
  fetchWritingServerStatus,
} from '../../../utils/writingAiClient';
import { consumePendingWritingLaunch } from '../../../utils/writingStorage';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { WritingWorkspaceBar } from './WritingWorkspaceBar';

export const ParagraphSummarizerTool: React.FC = () => {
  const { writingDocuments } = useWorkspace();
  const [text, setText] = useState(
    'Clear writing helps readers grasp complex concepts in half the time. When every paragraph opens with a crisp topic sentence, people scan quickly without losing nuance. Supporting data and real-world examples anchor abstract statements in practice, making reports far more persuasive.\n\nIn team environments, concise summaries save hours across busy schedules. Instead of forcing colleagues to decode long email threads, well-structured summaries highlight decisions, risks, and immediate next steps. Over time, consistent editing habits elevate both individual clarity and organizational alignment.'
  );
  const [depth, setDepth] = useState<SummaryLength>('medium');
  const [aiResult, setAiResult] = useState<SummaryResult | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [geminiAvailable, setGeminiAvailable] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  useEffect(() => {
    fetchWritingServerStatus().then((s) => setGeminiAvailable(s.geminiConfigured));
  }, []);

  useEffect(() => {
    const pending = consumePendingWritingLaunch('paragraph-summarizer');
    if (pending?.content) {
      setText(pending.content);
    } else if (pending?.documentId) {
      const found = writingDocuments.find((d) => d.id === pending.documentId);
      if (found) setText(found.content);
    }
  }, [writingDocuments]);

  const localResult = useMemo(() => summarizeTextLocal(text, depth), [text, depth]);
  const activeResult = aiResult ?? localResult;
  const usingAi = Boolean(aiResult);

  const handleRunServerAi = async () => {
    if (!text.trim() || aiBusy) return;
    setAiBusy(true);
    setAiNotice(null);
    try {
      const res = await callServerWritingAi<{ summary?: string; keyPoints?: string[] }>(
        'summarize',
        text,
        { length: depth }
      );
      if (res.available && res.result.summary) {
        const origWords = text.trim().split(/\s+/).filter(Boolean).length;
        const sumText = res.result.summary.trim();
        const sumWords = sumText ? sumText.split(/\s+/).length : 0;
        setAiResult({
          summaryText: sumText,
          keyPoints: Array.isArray(res.result.keyPoints) ? res.result.keyPoints : [],
          originalWordCount: origWords,
          summaryWordCount: sumWords,
          compressionPercent: origWords > 0 ? Math.max(1, Math.round((sumWords / origWords) * 100)) : 0,
        });
        setAiNotice(`Summarized via Server AI (${res.model}) strictly grounded in your source text.`);
      } else if (!res.available) {
        setAiNotice(res.reason);
      }
    } finally {
      setAiBusy(false);
    }
  };

  const formattedExport = useMemo(() => {
    if (!activeResult.summaryText) return '';
    const bullets = activeResult.keyPoints.map((kp) => `• ${kp}`).join('\n');
    return `${activeResult.summaryText}\n\nKey Points:\n${bullets}`;
  }, [activeResult]);

  const handleCopySummary = async () => {
    if (!formattedExport) return;
    try {
      await navigator.clipboard.writeText(formattedExport);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'short', label: 'Short Summary' },
                { id: 'medium', label: 'Medium Summary' },
                { id: 'detailed', label: 'Detailed Summary' },
              ] as Array<{ id: SummaryLength; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setDepth(opt.id);
                  setAiResult(null);
                  setAiNotice(null);
                }}
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  depth === opt.id
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {geminiAvailable && (
              <button
                type="button"
                disabled={aiBusy || !text.trim()}
                onClick={handleRunServerAi}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-40"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {aiBusy ? 'Summarizing...' : 'AI Abstract Summary'}
              </button>
            )}
            <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {usingAi ? 'Server Gemini AI' : 'Local Extractive Engine'}
            </span>
          </div>
        </div>

        <textarea
          rows={9}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (aiResult) setAiResult(null);
          }}
          placeholder="Paste long paragraphs or articles here to extract core points without invented details..."
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
        />

        {aiNotice && (
          <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/40 px-3.5 py-2 text-xs text-blue-800 dark:text-blue-200">
            {aiNotice}
          </div>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Summary Output
            </h3>
            <div className="flex items-center gap-2 text-xs font-mono text-slate-500 tabular-nums">
              <span>
                {activeResult.summaryWordCount} / {activeResult.originalWordCount} words ({activeResult.compressionPercent}%)
              </span>
              <button
                type="button"
                disabled={!formattedExport}
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-sans font-semibold hover:border-blue-500 disabled:opacity-40"
              >
                {copiedSummary ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedSummary ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          {activeResult.summaryText ? (
            <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
              {activeResult.summaryText}
            </p>
          ) : (
            <p className="text-sm text-slate-500">
              Enter two or more clear sentences above to generate a summary.
            </p>
          )}

          <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
            Source-grounded guarantee: {usingAi ? 'Server AI summarizes strictly from provided sentences.' : 'The built-in extractive engine ranks and selects sentences verbatim from your text—zero fabricated details.'}
          </p>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Extracted Key Points
            </h3>
          </div>
          {activeResult.keyPoints.length > 0 ? (
            <ul className="space-y-2 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300 list-disc pl-5">
              {activeResult.keyPoints.map((pt, idx) => (
                <li key={idx}>{pt}</li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500">No key points extracted yet.</p>
          )}
        </div>
      </div>

      <WritingWorkspaceBar
        toolId="paragraph-summarizer"
        defaultTitle="Summary Notes"
        defaultFolder="Essays & Articles"
        content={formattedExport || text}
        downloadFilename="paragraph-summary.txt"
        onLoadDraft={(draft) => {
          setText(draft);
          setAiResult(null);
        }}
      />
    </div>
  );
};
