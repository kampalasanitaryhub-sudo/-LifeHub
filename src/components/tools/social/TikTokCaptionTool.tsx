import React, { useEffect, useState } from 'react';
import { BookmarkPlus, Check, Copy, Hash, RefreshCw, Sparkles } from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useNotifications } from '../../../context/NotificationContext';
import type { TikTokCaptionStyle } from '../../../types/social';
import {
  evaluatePlatformLimit,
  generateTikTokCaptions,
} from '../../../utils/socialEngines';
import { callServerSocialAi, fetchSocialServerStatus } from '../../../utils/socialAiClient';

const TIKTOK_STYLES: Array<{ id: TikTokCaptionStyle; label: string }> = [
  { id: 'funny', label: 'Funny' },
  { id: 'trendy', label: 'Trendy' },
  { id: 'educational', label: 'Educational' },
  { id: 'promotional', label: 'Promotional' },
  { id: 'storytelling', label: 'Storytelling' },
];

const TIKTOK_CTAS = [
  '',
  'Save this for later!',
  'Comment your thoughts below 👇',
  'Follow for part 2!',
  'Share with a friend who needs this.',
];

export const TikTokCaptionTool: React.FC = () => {
  const { saveSocialWorkspaceItem } = useWorkspace();
  const { notify } = useNotifications();

  const [topic, setTopic] = useState('');
  const [style, setStyle] = useState<TikTokCaptionStyle>('trendy');
  const [includeEmojis, setIncludeEmojis] = useState(true);
  const [ctaText, setCtaText] = useState(TIKTOK_CTAS[1]);
  const [seed, setSeed] = useState(0);

  const [captions, setCaptions] = useState<Array<{ id: string; text: string; engine: 'template' | 'ai' }>>([]);
  const [suggestedHashtags, setSuggestedHashtags] = useState<string[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [geminiReady, setGeminiReady] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  useEffect(() => {
    fetchSocialServerStatus().then((s) => setGeminiReady(s.geminiConfigured));
  }, []);

  const runGenerate = (nextSeed = seed) => {
    const out = generateTikTokCaptions({
      topic: topic || '3 editing shortcuts that cut video prep time in half',
      style,
      includeEmojis,
      ctaText,
      seed: nextSeed,
    });
    setCaptions(out.captions.map((c) => ({ id: c.id, text: c.text, engine: 'template' })));
    setSuggestedHashtags(out.suggestedHashtags);
    setActiveIdx(0);
  };

  useEffect(() => {
    runGenerate(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMore = () => {
    const next = seed + 1;
    setSeed(next);
    runGenerate(next);
  };

  const handleAiGenerate = async () => {
    if (!topic.trim()) {
      notify({
        title: 'Enter video topic',
        message: 'Describe your TikTok clip so AI can write tailored captions.',
        type: 'warning',
      });
      return;
    }
    setAiBusy(true);
    const res = await callServerSocialAi<{ captions: string[]; hashtags: string[] }>(
      'tiktok-caption',
      topic,
      { style, includeEmojis, ctaText }
    );
    setAiBusy(false);

    if (!res.available) {
      notify({ title: 'Built-In Engine Active', message: res.reason, type: 'info' });
      handleMore();
      return;
    }

    const aiCaptions = (res.result.captions || []).filter((c) => typeof c === 'string' && c.trim());
    if (aiCaptions.length === 0) {
      handleMore();
      return;
    }
    setCaptions(aiCaptions.map((text, idx) => ({ id: `tt_ai_${Date.now()}_${idx}`, text, engine: 'ai' })));
    if (Array.isArray(res.result.hashtags) && res.result.hashtags.length > 0) {
      setSuggestedHashtags(
        res.result.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).slice(0, 8)
      );
    }
    setActiveIdx(0);
  };

  const updateCaptionText = (idx: number, next: string) => {
    setCaptions((prev) => prev.map((c, i) => (i === idx ? { ...c, text: next } : c)));
  };

  const appendHashtag = (tag: string) => {
    const current = captions[activeIdx];
    if (!current) return;
    if (current.text.includes(tag)) return;
    updateCaptionText(activeIdx, `${current.text.trim()} ${tag}`);
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const handleSave = async (text: string) => {
    await saveSocialWorkspaceItem({
      kind: 'caption',
      platform: 'TikTok',
      toolId: 'tiktok-caption-generator',
      title: topic.trim() ? `TikTok: ${topic.trim().slice(0, 70)}` : `TikTok ${style} caption`,
      folder: 'TikTok',
      content: text,
      tags: ['tiktok', style],
      favorite: false,
    });
    notify({ title: 'Saved to Workspace', message: 'TikTok caption saved under TikTok folder.', type: 'success' });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Video Topic or Clip Description
          </label>
          <textarea
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            rows={3}
            placeholder="e.g. Day in the life of a solo designer, 1-minute iced matcha recipe..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Caption Style</span>
          <div className="flex flex-wrap gap-1.5">
            {TIKTOK_STYLES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStyle(s.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  style === s.id
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-xs font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={includeEmojis}
            onChange={(e) => setIncludeEmojis(e.target.checked)}
            className="rounded border-slate-300 text-blue-600"
          />
          <span>Include Emojis</span>
        </label>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Optional CTA Suffix
          </label>
          <select
            value={ctaText}
            onChange={(e) => setCtaText(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
          >
            {TIKTOK_CTAS.map((c) => (
              <option key={c || 'none'} value={c}>
                {c || 'No CTA suffix'}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <Hash className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span>Click to append hashtag to Caption #{activeIdx + 1}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {suggestedHashtags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => appendHashtag(tag)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:border-blue-500"
              >
                + {tag}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => runGenerate(seed)}
            className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition"
          >
            Generate TikTok Captions
          </button>
          <button
            type="button"
            onClick={handleMore}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
          >
            <RefreshCw className="h-3.5 w-3.5" /> More
          </button>
          {geminiReady && (
            <button
              type="button"
              disabled={aiBusy}
              onClick={handleAiGenerate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {aiBusy ? 'Generating...' : 'AI Drafts'}
            </button>
          )}
        </div>
      </div>

      <div className="lg:col-span-7 space-y-3">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
          Short, Catchy TikTok Captions
        </h2>
        {captions.map((cap, idx) => {
          const limit = evaluatePlatformLimit(cap.text, 'tiktokCaption');
          return (
            <div
              key={cap.id}
              onClick={() => setActiveIdx(idx)}
              className={`rounded-2xl border p-4 space-y-3 transition ${
                activeIdx === idx
                  ? 'border-blue-600 bg-white dark:bg-slate-900 shadow-sm'
                  : 'border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Option {idx + 1} · {cap.engine === 'ai' ? 'Gemini AI' : 'Built-In Template'}
                </span>
                <span className="font-mono tabular-nums">
                  {limit.length} chars {limit.length <= 150 ? '(Clean above-fold fit)' : ''}
                </span>
              </div>

              <textarea
                value={cap.text}
                onChange={(e) => updateCaptionText(idx, e.target.value)}
                rows={3}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(cap.id, cap.text)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition"
                >
                  {copiedId === cap.id ? (
                    <>
                      <Check className="h-3.5 w-3.5" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleSave(cap.text)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
                >
                  <BookmarkPlus className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  Save to Workspace
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
