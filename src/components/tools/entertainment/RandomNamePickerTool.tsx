import React, { useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Shuffle, Trash2, Upload, UserPlus, Users } from 'lucide-react';
import {
  parseParticipantImportText,
  pickRandomNames,
  playGameSound,
} from '../../../utils/entertainmentEngines';

interface SelectionLogEntry {
  id: string;
  winners: string[];
  poolCount: number;
  drawnAt: string;
}

export const RandomNamePickerTool: React.FC = () => {
  const [rawListText, setRawListText] = useState(
    'Amina\nDaniel\nSofia\nLiam\nZara\nNoah\nMaya\nOmar'
  );
  const [singleName, setSingleName] = useState('');
  const [winnerCount, setWinnerCount] = useState(1);
  const [removeAfterDraw, setRemoveAfterDraw] = useState(true);
  const [latestWinners, setLatestWinners] = useState<string[]>([]);
  const [history, setHistory] = useState<SelectionLogEntry[]>([]);
  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const participants = useMemo(
    () =>
      rawListText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean),
    [rawListText]
  );

  const handleAddSingle = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = singleName.trim();
    if (!clean) return;
    setRawListText((prev) => (prev.trim() ? `${prev.trim()}\n${clean}` : clean));
    setSingleName('');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseParticipantImportText(text);
      if (parsed.length === 0) {
        setStatusMessage('No valid names found in the selected file.');
      } else {
        setRawListText((prev) =>
          prev.trim() ? `${prev.trim()}\n${parsed.join('\n')}` : parsed.join('\n')
        );
        setStatusMessage(`Imported ${parsed.length} participant name${parsed.length === 1 ? '' : 's'} from ${file.name}.`);
      }
    } catch {
      setStatusMessage('Failed to read the selected file.');
    }
    e.target.value = '';
  };

  const handleDrawWinners = () => {
    if (participants.length === 0) {
      setStatusMessage('Add or import at least one participant name before drawing.');
      return;
    }
    const { winners, remaining } = pickRandomNames(participants, winnerCount, removeAfterDraw);
    setLatestWinners(winners);
    if (removeAfterDraw) {
      setRawListText(remaining.join('\n'));
    }
    setHistory((prev) => [
      {
        id: `draw_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        winners,
        poolCount: participants.length,
        drawnAt: new Date().toLocaleTimeString(),
      },
      ...prev,
    ]);
    setStatusMessage(null);
    playGameSound('win', true);
  };

  const handleCopyWinners = () => {
    if (latestWinners.length === 0) return;
    navigator.clipboard?.writeText(latestWinners.join(', ')).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const handleExportResults = (format: 'csv' | 'txt') => {
    if (history.length === 0) return;
    const content =
      format === 'csv'
        ? [
            'Round,Drawn At,Pool Size,Winners',
            ...history.map(
              (h, idx) =>
                `${history.length - idx},"${h.drawnAt}",${h.poolCount},"${h.winners.join('; ').replace(/"/g, '""')}"`
            ),
          ].join('\n')
        : history
            .map(
              (h, idx) =>
                `Draw #${history.length - idx} (${h.drawnAt} · Pool: ${h.poolCount}): ${h.winners.join(', ')}`
            )
            .join('\n');

    const blob = new Blob([content], { type: format === 'csv' ? 'text/csv' : 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `random-name-winners.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start max-w-6xl">
      {/* Input & Import Column */}
      <div className="lg:col-span-6 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-blue-500" />
            <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
              Participant Pool ({participants.length})
            </h2>
          </div>

          <div className="flex gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.csv,text/plain,text/csv"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Upload className="h-3.5 w-3.5" /> Import .TXT / .CSV
            </button>
            <button
              type="button"
              onClick={() => {
                setRawListText('');
                setLatestWinners([]);
              }}
              className="min-h-[36px] inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </button>
          </div>
        </div>

        <form onSubmit={handleAddSingle} className="flex gap-2">
          <input
            type="text"
            value={singleName}
            onChange={(e) => setSingleName(e.target.value)}
            placeholder="Add participant name..."
            className="flex-1 min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-sm"
          />
          <button
            type="submit"
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 px-4 text-xs font-semibold text-white"
          >
            <UserPlus className="h-4 w-4" /> Add
          </button>
        </form>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            One name per line (paste directly or edit list)
          </label>
          <textarea
            value={rawListText}
            onChange={(e) => setRawListText(e.target.value)}
            rows={10}
            placeholder="Enter names, one per line..."
            className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        {statusMessage && (
          <div className="rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 px-3.5 py-2 text-xs text-blue-800 dark:text-blue-200">
            {statusMessage}
          </div>
        )}
      </div>

      {/* Draw Controls, Winners & History */}
      <div className="lg:col-span-6 space-y-5">
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block text-xs">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                Number of Winners
              </span>
              <input
                type="number"
                min={1}
                max={Math.max(1, participants.length)}
                value={winnerCount}
                onChange={(e) => setWinnerCount(Math.max(1, Math.round(Number(e.target.value || 1))))}
                className="mt-1.5 w-full min-h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm font-mono font-bold"
              />
            </label>

            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 cursor-pointer self-end min-h-[42px]">
              <input
                type="checkbox"
                checked={removeAfterDraw}
                onChange={(e) => setRemoveAfterDraw(e.target.checked)}
                className="h-4 w-4 rounded text-blue-600"
              />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Remove winners after draw
              </span>
            </label>
          </div>

          <button
            type="button"
            disabled={participants.length === 0}
            onClick={handleDrawWinners}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-sm font-bold text-white transition"
          >
            <Shuffle className="h-4 w-4" />
            Pick {Math.min(winnerCount, Math.max(1, participants.length))} Random{' '}
            {winnerCount === 1 ? 'Winner' : 'Winners'}
          </button>

          {latestWinners.length > 0 && (
            <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-blue-950 text-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-sky-300">
                  Selected {latestWinners.length === 1 ? 'Winner' : 'Winners'}
                </span>
                <button
                  type="button"
                  onClick={handleCopyWinners}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1 text-xs font-semibold"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {latestWinners.map((w, idx) => (
                  <div
                    key={`${w}-${idx}`}
                    className="rounded-xl bg-blue-600/30 border border-sky-400/40 px-4 py-2 text-base font-bold"
                  >
                    {idx + 1}. {w}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Selection History Log */}
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
              Selection History ({history.length})
            </h3>
            {history.length > 0 && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleExportResults('csv')}
                  className="min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-semibold"
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleExportResults('txt')}
                  className="min-h-[34px] inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-semibold"
                >
                  <Download className="h-3.5 w-3.5" /> TXT
                </button>
              </div>
            )}
          </div>

          {history.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No draws yet. Selected winners and timestamps will appear here.
            </p>
          ) : (
            <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {history.map((entry, idx) => (
                <div key={entry.id} className="py-2.5 text-xs flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      Draw #{history.length - idx}: {entry.winners.join(', ')}
                    </div>
                    <div className="text-slate-500">Drawn from {entry.poolCount} names</div>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400 shrink-0">
                    {entry.drawnAt}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
