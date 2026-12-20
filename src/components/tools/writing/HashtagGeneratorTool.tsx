import React, { useMemo, useState } from 'react';
import { Check, Copy, Hash, Info, Shuffle } from 'lucide-react';
import type { HashtagPlatform } from '../../../types/writing';
import { generateHashtagsLocal } from '../../../utils/writingEngines';
import { WritingWorkspaceBar } from './WritingWorkspaceBar';

const PLATFORMS: Array<{ id: HashtagPlatform; label: string }> = [
  { id: 'instagram', label: 'Instagram' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'youtube', label: 'YouTube' },
];

export const HashtagGeneratorTool: React.FC = () => {
  const [topic, setTopic] = useState('modern coffee shop photography');
  const [platform, setPlatform] = useState<HashtagPlatform>('instagram');
  const [variation, setVariation] = useState(0);
  const [deselected, setDeselected] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);

  const groups = useMemo(
    () => generateHashtagsLocal(topic, platform, variation),
    [topic, platform, variation]
  );

  const allTags = useMemo(
    () => Array.from(new Set([...groups.broad, ...groups.niche, ...groups.specific])),
    [groups]
  );

  const selectedTags = useMemo(
    () => allTags.filter((tag) => !deselected.has(tag)),
    [allTags, deselected]
  );

  const toggleTag = (tag: string) => {
    setDeselected((prev) => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag);
      else next.add(tag);
      return next;
    });
  };

  const handleCopy = async () => {
    if (selectedTags.length === 0) return;
    try {
      await navigator.clipboard.writeText(selectedTags.join(' '));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  const renderGroup = (title: string, subtitle: string, tags: string[]) => (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
      <div>
        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">{title}</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {tags.map((tag) => {
          const active = !deselected.has(tag);
          return (
            <button
              key={tag}
              type="button"
              onClick={() => toggleTag(tag)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 text-slate-400 line-through'
              }`}
            >
              {tag}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-12 items-end">
          <label className="sm:col-span-6 block">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Topic, Niche, or Keywords
            </span>
            <input
              type="text"
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                setDeselected(new Set());
              }}
              placeholder="e.g. minimalist interior design, wedding planner, morning workout"
              className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm"
            />
          </label>

          <div className="sm:col-span-4">
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Target Platform
            </span>
            <div className="grid grid-cols-3 gap-2">
              {PLATFORMS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPlatform(p.id);
                    setDeselected(new Set());
                  }}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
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

          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={() => {
                setVariation((v) => v + 1);
                setDeselected(new Set());
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-blue-600 py-2.5 px-3 text-xs font-semibold text-white hover:opacity-95"
            >
              <Shuffle className="h-3.5 w-3.5" /> Shuffle
            </button>
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
          <Info className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <span>
            Structured topic tags generated locally from your keywords for Instagram, TikTok, and YouTube. Tap any tag below to toggle it in or out before copying—no fake viral reach promises.
          </span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {renderGroup('Broad Discovery Tags', 'Wide category reach across the platform', groups.broad)}
        {renderGroup('Niche Community Tags', 'Focused communities related to your subject', groups.niche)}
        {renderGroup('Specific Post Tags', 'Descriptive tags tailored to format & intent', groups.specific)}
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <Hash className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            Selected Tags ({selectedTags.length})
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDeselected(new Set())}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold"
            >
              Select All
            </button>
            <button
              type="button"
              disabled={selectedTags.length === 0}
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied Selected' : 'Copy Selected'}
            </button>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs font-mono text-slate-700 dark:text-slate-200 leading-relaxed">
          {selectedTags.length > 0 ? selectedTags.join(' ') : 'No hashtags selected.'}
        </div>
      </div>

      <WritingWorkspaceBar
        toolId="hashtag-generator"
        defaultTitle={`Hashtags: ${topic.slice(0, 40) || 'Social'}`}
        defaultFolder="Social & Captions"
        content={selectedTags.join(' ')}
        downloadFilename="lifehub-hashtags.txt"
      />
    </div>
  );
};
