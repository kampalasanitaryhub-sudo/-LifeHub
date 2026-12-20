import React, { useMemo, useState } from 'react';
import { Bookmark, Check, Copy, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import type { CaptionLength, CaptionPlatform, CaptionStyle } from '../../../types/writing';
import { generateCaptionsLocal } from '../../../utils/writingEngines';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { WritingWorkspaceBar } from './WritingWorkspaceBar';

const PLATFORMS: Array<{ id: CaptionPlatform; label: string }> = [
  { id: 'social', label: 'Social Post' },
  { id: 'photo', label: 'Photo / Reel' },
  { id: 'business', label: 'Business Page' },
  { id: 'personal', label: 'Personal Update' },
];

const STYLES: Array<{ id: CaptionStyle; label: string }> = [
  { id: 'funny', label: 'Funny' },
  { id: 'romantic', label: 'Romantic' },
  { id: 'inspirational', label: 'Inspirational' },
  { id: 'professional', label: 'Professional' },
  { id: 'aesthetic', label: 'Aesthetic' },
  { id: 'motivational', label: 'Motivational' },
];

const LENGTHS: Array<{ id: CaptionLength; label: string }> = [
  { id: 'short', label: 'Short' },
  { id: 'medium', label: 'Medium' },
  { id: 'long', label: 'Long' },
];

export const CaptionGeneratorTool: React.FC = () => {
  const { writingVocabProgress, updateWritingVocabProgress } = useWorkspace();
  const [topic, setTopic] = useState('weekend coffee & creative planning');
  const [platform, setPlatform] = useState<CaptionPlatform>('social');
  const [style, setStyle] = useState<CaptionStyle>('aesthetic');
  const [length, setLength] = useState<CaptionLength>('medium');
  const [includeEmojis, setIncludeEmojis] = useState(true);
  const [seed, setSeed] = useState(0);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const suggestions = useMemo(
    () =>
      generateCaptionsLocal({
        topic,
        platform,
        style,
        length,
        includeEmojis,
        seed,
      }),
    [topic, platform, style, length, includeEmojis, seed]
  );

  const savedCaptions = writingVocabProgress.savedCaptions ?? [];

  const copyCaption = async (caption: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(caption);
      setCopiedIdx(idx);
      window.setTimeout(() => setCopiedIdx(null), 1500);
    } catch {
      // ignore
    }
  };

  const toggleSaveFavoriteCaption = (caption: string) => {
    const trimmed = caption.trim().slice(0, 400);
    if (!trimmed) return;
    updateWritingVocabProgress((prev) => {
      const current = prev.savedCaptions ?? [];
      const exists = current.includes(trimmed);
      const next = exists
        ? current.filter((c) => c !== trimmed)
        : [trimmed, ...current].slice(0, 50);
      return {
        ...prev,
        savedCaptions: next,
      };
    });
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Controls */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Caption Settings
            </span>
            <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Built-in Caption Engine
            </span>
          </div>

          <label className="block">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Topic, Photo Subject, or Moment
            </span>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. launching our new skincare line, sunset hike, team win"
              className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm"
            />
          </label>

          <div>
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Context / Platform
            </span>
            <div className="grid grid-cols-2 gap-2">
              {PLATFORMS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPlatform(p.id)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    platform === p.id
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Caption Style
            </span>
            <div className="grid grid-cols-3 gap-2">
              {STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStyle(st.id)}
                  className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                    style === st.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Length
            </span>
            <div className="grid grid-cols-3 gap-2">
              {LENGTHS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLength(l.id)}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
                    length === l.id
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 px-3.5 py-2.5 cursor-pointer">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Include optional emojis
            </span>
            <input
              type="checkbox"
              checked={includeEmojis}
              onChange={(e) => setIncludeEmojis(e.target.checked)}
              className="h-4 w-4 accent-blue-600"
            />
          </label>

          <button
            type="button"
            onClick={() => setSeed((s) => s + 1)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition"
          >
            <RefreshCw className="h-4 w-4" /> Generate Fresh Variations
          </button>
        </div>

        {/* Suggestions */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Generated Captions ({suggestions.length})
                </h3>
              </div>
              <span className="text-[11px] text-slate-500 capitalize">
                {style} · {length}
              </span>
            </div>

            <div className="space-y-3">
              {suggestions.map((caption, idx) => {
                const isSaved = savedCaptions.includes(caption.trim().slice(0, 400));
                return (
                  <div
                    key={`${seed}-${idx}`}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-2.5"
                  >
                    <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                      {caption}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyCaption(caption, idx)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        {copiedIdx === idx ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedIdx === idx ? 'Copied' : 'Copy'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSaveFavoriteCaption(caption)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                          isSaved
                            ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500'
                        }`}
                      >
                        <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
                        {isSaved ? 'Saved Favorite' : 'Save Caption'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {savedCaptions.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Your Saved Favorite Captions ({savedCaptions.length})
              </h3>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {savedCaptions.map((cap, idx) => (
                  <div
                    key={idx}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 px-3 py-2 text-xs"
                  >
                    <span className="leading-relaxed text-slate-700 dark:text-slate-200">{cap}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyCaption(cap, 100 + idx)}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"
                        aria-label="Copy saved caption"
                      >
                        {copiedIdx === 100 + idx ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSaveFavoriteCaption(cap)}
                        className="p-1.5 text-slate-400 hover:text-rose-500 rounded"
                        aria-label="Remove saved caption"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <WritingWorkspaceBar
        toolId="caption-generator"
        defaultTitle={`Captions: ${topic.slice(0, 40) || 'Social Post'}`}
        defaultFolder="Social & Captions"
        content={suggestions.join('\n\n')}
        downloadFilename="lifehub-captions.txt"
      />
    </div>
  );
};
