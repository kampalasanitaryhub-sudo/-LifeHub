import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, RefreshCw, Sparkles } from 'lucide-react';
import type { RewriteLengthMode, RewriteStyle } from '../../../types/writing';
import { analyzeWordStats, rewriteTextLocal } from '../../../utils/writingEngines';
import { callServerWritingAi, fetchWritingServerStatus } from '../../../utils/writingAiClient';
import { consumePendingWritingLaunch } from '../../../utils/writingStorage';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { WritingWorkspaceBar } from './WritingWorkspaceBar';

const STYLES: Array<{ id: RewriteStyle; label: string }> = [
  { id: 'simple', label: 'Simple' },
  { id: 'professional', label: 'Professional' },
  { id: 'formal', label: 'Formal' },
  { id: 'friendly', label: 'Friendly' },
  { id: 'academic', label: 'Academic' },
  { id: 'creative', label: 'Creative' },
];

const LENGTH_MODES: Array<{ id: RewriteLengthMode; label: string }> = [
  { id: 'shorter', label: 'Shorter' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'longer', label: 'Longer' },
];

export const SentenceRewriterTool: React.FC = () => {
  const { writingDocuments } = useWorkspace();
  const [originalText, setOriginalText] = useState(
    "We can't commence the meeting until we verify the budget. Basically, we need to get a fast overview so the team doesn't waste time due to the fact that schedules are tight."
  );
  const [style, setStyle] = useState<RewriteStyle>('professional');
  const [lengthMode, setLengthMode] = useState<RewriteLengthMode>('balanced');
  const [aiOutput, setAiOutput] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [geminiAvailable, setGeminiAvailable] = useState(false);
  const [copiedRewritten, setCopiedRewritten] = useState(false);

  useEffect(() => {
    fetchWritingServerStatus().then((st) => setGeminiAvailable(st.geminiConfigured));
  }, []);

  useEffect(() => {
    const pending = consumePendingWritingLaunch('sentence-rewriter');
    if (pending?.content) {
      setOriginalText(pending.content);
    } else if (pending?.documentId) {
      const found = writingDocuments.find((d) => d.id === pending.documentId);
      if (found) setOriginalText(found.content);
    }
  }, [writingDocuments]);

  const localOutput = useMemo(
    () => rewriteTextLocal(originalText, style, lengthMode),
    [originalText, style, lengthMode]
  );

  const displayedOutput = aiOutput ?? localOutput;
  const origStats = useMemo(() => analyzeWordStats(originalText), [originalText]);
  const newStats = useMemo(() => analyzeWordStats(displayedOutput), [displayedOutput]);

  const handleServerAiRewrite = async () => {
    if (!originalText.trim() || aiBusy) return;
    setAiBusy(true);
    setAiNotice(null);
    try {
      const res = await callServerWritingAi<{ rewrittenText?: string }>('rewrite', originalText, {
        style,
        lengthMode,
      });
      if (res.available && res.result.rewrittenText) {
        setAiOutput(res.result.rewrittenText);
        setAiNotice(`Rewritten with Server AI (${res.model}).`);
      } else if (!res.available) {
        setAiNotice(res.reason);
      }
    } finally {
      setAiBusy(false);
    }
  };

  const handleCopyRewritten = async () => {
    if (!displayedOutput.trim()) return;
    try {
      await navigator.clipboard.writeText(displayedOutput);
      setCopiedRewritten(true);
      window.setTimeout(() => setCopiedRewritten(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Target Tone / Rewrite Style (6 Modes)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setStyle(st.id);
                    setAiOutput(null);
                    setAiNotice(null);
                  }}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    style === st.id
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Output Length
            </span>
            <div className="flex flex-wrap gap-1.5">
              {LENGTH_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setLengthMode(m.id);
                    setAiOutput(null);
                  }}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    lengthMode === m.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            Active Engine: {aiOutput ? 'Server Gemini AI' : 'Built-in Local Style Rewriter'}
          </span>

          {geminiAvailable && (
            <button
              type="button"
              disabled={aiBusy || !originalText.trim()}
              onClick={handleServerAiRewrite}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-40"
            >
              {aiBusy ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {aiBusy ? 'Rewriting...' : 'AI Contextual Rewrite'}
            </button>
          )}
        </div>

        {aiNotice && (
          <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/40 px-3.5 py-2 text-xs text-blue-800 dark:text-blue-200">
            {aiNotice}
          </div>
        )}
      </div>

      {/* Side-by-Side Comparison */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Original Text
            </h3>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {origStats.words} words · {origStats.charsWithSpaces} chars
            </span>
          </div>
          <textarea
            rows={10}
            value={originalText}
            onChange={(e) => {
              setOriginalText(e.target.value);
              if (aiOutput) setAiOutput(null);
            }}
            placeholder="Paste sentences or paragraphs to rewrite cleanly..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <ArrowRight className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Rewritten Comparison ({style}, {lengthMode})
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {newStats.words} words ({newStats.words - origStats.words >= 0 ? `+${newStats.words - origStats.words}` : newStats.words - origStats.words})
              </span>
              <button
                type="button"
                disabled={!displayedOutput.trim()}
                onClick={handleCopyRewritten}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
              >
                {copiedRewritten ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedRewritten ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <div className="min-h-[248px] rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/40 dark:bg-slate-950 p-4 text-sm leading-relaxed text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
            {displayedOutput || 'Enter text on the left to view the rewritten comparison.'}
          </div>
        </div>
      </div>

      <WritingWorkspaceBar
        toolId="sentence-rewriter"
        defaultTitle={`Rewritten (${style})`}
        defaultFolder="Essays & Articles"
        content={displayedOutput || originalText}
        downloadFilename={`rewritten-${style}.txt`}
        onLoadDraft={(draft) => {
          setOriginalText(draft);
          setAiOutput(null);
        }}
      />
    </div>
  );
};
