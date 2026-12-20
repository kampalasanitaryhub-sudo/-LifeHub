import React, { useEffect, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { analyzeWordStats } from '../../../utils/writingEngines';
import { consumePendingWritingLaunch } from '../../../utils/writingStorage';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { WritingWorkspaceBar } from './WritingWorkspaceBar';

export const WordCounterTool: React.FC = () => {
  const { writingDocuments } = useWorkspace();
  const [text, setText] = useState(
    'Clear writing communicates complex ideas effortlessly. Whether you are drafting an essay, preparing a keynote speech, or refining an article, tracking exact word counts, sentence flow, and estimated speaking duration helps keep your message crisp and engaging.\n\nStart typing or paste any document below for live real-time analysis right inside your browser.'
  );

  useEffect(() => {
    const pending = consumePendingWritingLaunch('word-counter');
    if (pending?.content) {
      setText(pending.content);
    } else if (pending?.documentId) {
      const found = writingDocuments.find((d) => d.id === pending.documentId);
      if (found) setText(found.content);
    }
  }, [writingDocuments]);

  const stats = useMemo(() => analyzeWordStats(text), [text]);

  const cards = [
    { label: 'Words', value: stats.words },
    { label: 'Chars (with spaces)', value: stats.charsWithSpaces },
    { label: 'Chars (no spaces)', value: stats.charsWithoutSpaces },
    { label: 'Sentences', value: stats.sentences },
    { label: 'Paragraphs', value: stats.paragraphs },
    { label: 'Reading Time', value: stats.readingLabel },
    { label: 'Speaking Time', value: stats.speakingLabel },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {cards.map((m) => (
          <div
            key={m.label}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5"
          >
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{m.label}</div>
            <div className="mt-1 text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
              {m.value}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Live Text Editor (Reading speed ~200 WPM · Speaking speed ~135 WPM)
          </span>
          <button
            type="button"
            onClick={() => setText('')}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:border-rose-500"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Clear
          </button>
        </div>

        <textarea
          rows={11}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Start typing or paste your text to see instant live counts..."
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
        />
      </div>

      {stats.topKeywords.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Top Keywords (Stop Words Excluded)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {stats.topKeywords.map(([word, count]) => (
              <div
                key={word}
                className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3 py-2 text-xs"
              >
                <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">{word}</span>
                <span className="font-mono text-blue-600 dark:text-blue-400 font-bold tabular-nums">
                  {count}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <WritingWorkspaceBar
        toolId="word-counter"
        defaultTitle="Word Count Draft"
        defaultFolder="Essays & Articles"
        content={text}
        downloadFilename="word-count-draft.txt"
        onLoadDraft={(draft) => setText(draft)}
      />
    </div>
  );
};
