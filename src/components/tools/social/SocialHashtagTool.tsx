import React, { useEffect, useState } from 'react';
import { BookmarkPlus, Check, Copy, Info, Plus, RefreshCw, Sparkles, X } from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useNotifications } from '../../../context/NotificationContext';
import type { HashtagGroupsResult } from '../../../types/social';
import { generateSocialHashtags } from '../../../utils/socialEngines';
import { callServerSocialAi, fetchSocialServerStatus } from '../../../utils/socialAiClient';

export const SocialHashtagTool: React.FC = () => {
  const { saveSocialWorkspaceItem } = useWorkspace();
  const { notify } = useNotifications();

  const [topic, setTopic] = useState('');
  const [platform, setPlatform] = useState<'Instagram' | 'TikTok' | 'YouTube'>('Instagram');
  const [seed, setSeed] = useState(0);

  const [groups, setGroups] = useState<HashtagGroupsResult>({ broad: [], niche: [], specific: [] });
  const [guidance, setGuidance] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState('');
  const [copied, setCopied] = useState(false);
  const [engineSource, setEngineSource] = useState<'template' | 'ai'>('template');
  const [geminiReady, setGeminiReady] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  useEffect(() => {
    fetchSocialServerStatus().then((s) => setGeminiReady(s.geminiConfigured));
  }, []);

  const runGenerate = (nextPlatform = platform, nextSeed = seed) => {
    const res = generateSocialHashtags({
      topic: topic || 'digital design and daily workflow',
      platform: nextPlatform,
      seed: nextSeed,
    });
    setGroups({ broad: res.broad, niche: res.niche, specific: res.specific });
    setGuidance(res.guidance);
    setSelectedTags(res.recommendedMix);
    setEngineSource('template');
  };

  useEffect(() => {
    runGenerate('Instagram', 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMore = () => {
    const next = seed + 1;
    setSeed(next);
    runGenerate(platform, next);
  };

  const handleAiGenerate = async () => {
    if (!topic.trim()) {
      notify({
        title: 'Enter a topic first',
        message: 'Provide keywords or a niche to generate tailored hashtags.',
        type: 'warning',
      });
      return;
    }
    setAiBusy(true);
    const res = await callServerSocialAi<HashtagGroupsResult>('hashtags', topic, { platform });
    setAiBusy(false);

    if (!res.available) {
      notify({ title: 'Using Built-In Tag Builder', message: res.reason, type: 'info' });
      handleMore();
      return;
    }

    const norm = (arr?: string[]) =>
      Array.from(
        new Set(
          (arr || [])
            .map((t) => String(t).trim().toLowerCase().replace(/[^a-z0-9#]/g, ''))
            .map((t) => (t.startsWith('#') ? t : `#${t}`))
            .filter((t) => t.length > 1)
        )
      );

    const broad = norm(res.result.broad);
    const niche = norm(res.result.niche);
    const specific = norm(res.result.specific);
    if (broad.length + niche.length + specific.length === 0) {
      handleMore();
      return;
    }
    setGroups({ broad, niche, specific });
    setSelectedTags(
      Array.from(new Set([...broad.slice(0, 3), ...niche.slice(0, 4), ...specific.slice(0, 4)]))
    );
    setEngineSource('ai');
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customTag
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '')
      .replace(/[^a-z0-9#]/g, '');
    if (!cleaned) return;
    const tag = cleaned.startsWith('#') ? cleaned : `#${cleaned}`;
    if (!selectedTags.includes(tag)) {
      setSelectedTags((prev) => [...prev, tag]);
    }
    setCustomTag('');
  };

  const selectedString = selectedTags.join(' ');

  const handleCopy = async () => {
    if (!selectedString) return;
    await navigator.clipboard.writeText(selectedString);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const handleSave = async () => {
    if (!selectedString) return;
    await saveSocialWorkspaceItem({
      kind: 'hashtags',
      platform,
      toolId: 'social-hashtag-generator',
      title: topic.trim() ? `${platform} Hashtags: ${topic.trim().slice(0, 60)}` : `${platform} Hashtag Set`,
      folder: platform,
      content: selectedString,
      tags: selectedTags.map((t) => t.replace('#', '')).slice(0, 30),
      favorite: false,
    });
    notify({
      title: 'Hashtags saved',
      message: `Saved ${selectedTags.length} hashtags to Shared Workspace (${platform}).`,
      type: 'success',
    });
  };

  const renderGroup = (title: string, desc: string, list: string[]) => (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
          {title}
        </h3>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">{desc}</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {list.map((tag) => {
          const active = selectedTags.includes(tag);
          return (
            <button
              key={tag}
              type="button"
              onClick={() => toggleTag(tag)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                active
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-blue-500'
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
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Topic, Keyword or Niche
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. home espresso bar, minimalist desk setup, small skincare brand..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Platform Combination Preset
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(['Instagram', 'TikTok', 'YouTube'] as const).map((plat) => (
                <button
                  key={plat}
                  type="button"
                  onClick={() => {
                    setPlatform(plat);
                    runGenerate(plat, seed);
                  }}
                  className={`rounded-xl py-2 text-xs font-semibold transition ${
                    platform === plat
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500'
                  }`}
                >
                  {plat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => runGenerate(platform, seed)}
              className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition"
            >
              Generate Hashtags
            </button>
            <button
              type="button"
              onClick={handleMore}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Shuffle
            </button>
            {geminiReady && (
              <button
                type="button"
                disabled={aiBusy}
                onClick={handleAiGenerate}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {aiBusy ? 'Building...' : 'AI Tags'}
              </button>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-400">
            <Info className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <span>
              {guidance} Tags are organized structurally ({engineSource === 'ai' ? 'Gemini AI' : 'Built-In Engine'}) without unverified live reach or trending claims.
            </span>
          </div>
        </div>

        {/* Selected Staging Box */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              Selected Mix ({selectedTags.length})
            </h3>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() =>
                  setSelectedTags(Array.from(new Set([...groups.broad, ...groups.niche, ...groups.specific])))
                }
                className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() => setSelectedTags([])}
                className="font-semibold text-slate-500 hover:text-rose-500"
              >
                Clear
              </button>
            </div>
          </div>

          <form onSubmit={handleAddCustom} className="flex items-center gap-2">
            <input
              type="text"
              value={customTag}
              onChange={(e) => setCustomTag(e.target.value)}
              placeholder="Add custom #tag..."
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:border-blue-500"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </form>

          {selectedTags.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
              Click any hashtag on the right to add or remove it from your selection.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
              {selectedTags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600/10 text-blue-700 dark:text-blue-300 px-2 py-1 text-xs font-medium"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => toggleTag(tag)}
                    aria-label={`Remove ${tag}`}
                    className="hover:text-rose-500"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={selectedTags.length === 0}
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" /> Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" /> Copy Selected
                </>
              )}
            </button>
            <button
              type="button"
              disabled={selectedTags.length === 0}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 disabled:opacity-50 transition"
            >
              <BookmarkPlus className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              Save to Workspace
            </button>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 space-y-4">
        {renderGroup('Broad Discovery Hashtags', 'High-level category tags that anchor the main subject.', groups.broad)}
        {renderGroup('Niche Community Hashtags', 'Targeted keywords connecting directly with your core audience.', groups.niche)}
        {renderGroup(`Specific ${platform} Hashtags`, `Tailored format and long-tail ${platform} descriptors.`, groups.specific)}
      </div>
    </div>
  );
};
