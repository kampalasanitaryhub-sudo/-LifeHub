import React, { useEffect, useState } from 'react';
import { RotateCcw, Undo2 } from 'lucide-react';
import { analyzeWordStats, formatTextAction, type TextFormatAction } from '../../../utils/writingEngines';
import { consumePendingWritingLaunch } from '../../../utils/writingStorage';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { WritingWorkspaceBar } from './WritingWorkspaceBar';

const FORMAT_ACTIONS: Array<{ id: TextFormatAction; label: string; group: string }> = [
  { id: 'uppercase', label: 'UPPERCASE', group: 'Case' },
  { id: 'lowercase', label: 'lowercase', group: 'Case' },
  { id: 'sentence-case', label: 'Sentence case', group: 'Case' },
  { id: 'title-case', label: 'Title Case', group: 'Case' },
  { id: 'remove-extra-spaces', label: 'Remove Extra Spaces', group: 'Cleanup' },
  { id: 'remove-duplicate-lines', label: 'Remove Duplicate Lines', group: 'Cleanup' },
  { id: 'trim-lines', label: 'Trim Line Edges', group: 'Cleanup' },
  { id: 'sort-lines', label: 'Sort Lines A–Z', group: 'Cleanup' },
  { id: 'add-line-breaks', label: 'Add Line Breaks (Paragraphs)', group: 'Paragraphs' },
  { id: 'remove-line-breaks', label: 'Remove Line Breaks', group: 'Paragraphs' },
  { id: 'format-paragraphs', label: 'Format Paragraphs', group: 'Paragraphs' },
];

export const TextFormatterTool: React.FC = () => {
  const { writingDocuments } = useWorkspace();
  const [text, setText] = useState(
    '  welcome to lifehub   writing tools.\nthis is   an example paragraph with extra spaces ,   lowercase starts , and duplicate lines.\nthis is an example paragraph.\nthis is an example paragraph.  '
  );
  const [history, setHistory] = useState<string[]>([]);
  const [lastAction, setLastAction] = useState<string | null>(null);

  useEffect(() => {
    const pending = consumePendingWritingLaunch('text-formatter');
    if (pending?.content) {
      setText(pending.content);
    } else if (pending?.documentId) {
      const found = writingDocuments.find((d) => d.id === pending.documentId);
      if (found) setText(found.content);
    }
  }, [writingDocuments]);

  const stats = analyzeWordStats(text);

  const runAction = (action: TextFormatAction, label: string) => {
    setHistory((prev) => [text, ...prev].slice(0, 20));
    setText(formatTextAction(text, action));
    setLastAction(label);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const [previous, ...rest] = history;
    setText(previous);
    setHistory(rest);
    setLastAction('Undid last format');
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Formatting Actions {lastAction ? `· Applied: ${lastAction}` : ''}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={history.length === 0}
              onClick={handleUndo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold disabled:opacity-40 hover:border-blue-500"
            >
              <Undo2 className="h-3.5 w-3.5" /> Undo
            </button>
            <button
              type="button"
              onClick={() => {
                setHistory((prev) => [text, ...prev].slice(0, 20));
                setText('');
                setLastAction('Cleared');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:border-rose-500"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Clear
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {FORMAT_ACTIONS.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => runAction(btn.id, btn.label)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition"
            >
              {btn.label}
            </button>
          ))}
        </div>

        <textarea
          rows={11}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste or type your text here to convert case, remove spaces, deduplicate lines, or format paragraphs..."
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
        />

        <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
          {stats.words} words · {stats.charsWithSpaces} chars · {stats.lines} lines · {stats.paragraphs} paragraphs
        </div>
      </div>

      <WritingWorkspaceBar
        toolId="text-formatter"
        defaultTitle="Formatted Document"
        defaultFolder="General"
        content={text}
        downloadFilename="formatted-text.txt"
        onLoadDraft={(draft) => setText(draft)}
      />
    </div>
  );
};
