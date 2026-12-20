import React, { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  RefreshCw,
  Smile,
  Sparkles,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useNotifications } from '../../../context/NotificationContext';
import type { InstagramCaptionStyle } from '../../../types/social';
import {
  COMMON_CTAS,
  evaluatePlatformLimit,
  generateInstagramCaptions,
  SOCIAL_EMOJI_GROUPS,
} from '../../../utils/socialEngines';
import { callServerSocialAi, fetchSocialServerStatus } from '../../../utils/socialAiClient';
import { DEFAULT_SOCIAL_FOLDERS } from '../../../utils/socialStorage';

const STYLES: Array<{ id: InstagramCaptionStyle; label: string }> = [
  { id: 'short', label: 'Short' },
  { id: 'long', label: 'Long' },
  { id: 'funny', label: 'Funny' },
  { id: 'inspirational', label: 'Inspirational' },
  { id: 'professional', label: 'Professional' },
  { id: 'romantic', label: 'Romantic' },
  { id: 'aesthetic', label: 'Aesthetic' },
];

export const InstagramCaptionTool: React.FC = () => {
  const { saveSocialWorkspaceItem } = useWorkspace();
  const { notify } = useNotifications();

  const [topic, setTopic] = useState('');
  const [style, setStyle] = useState<InstagramCaptionStyle>('aesthetic');
  const [includeEmojis, setIncludeEmojis] = useState(true);
  const [includeCta, setIncludeCta] = useState(true);
  const [ctaText, setCtaText] = useState(COMMON_CTAS[0]);
  const [folder, setFolder] = useState(DEFAULT_SOCIAL_FOLDERS[1]); // Instagram
  const [seed, setSeed] = useState(0);

  const [captions, setCaptions] = useState<Array<{ id: string; text: string; engine: 'template' | 'ai' }>>([]);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [geminiReady, setGeminiReady] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  useEffect(() => {
    fetchSocialServerStatus().then((s) => setGeminiReady(s.geminiConfigured));
  }, []);

  const runTemplateGenerate = (nextSeed = seed) => {
    const generated = generateInstagramCaptions({
      topic: topic || 'everyday creative progress and behind-the-scenes studio light',
      style,
      includeEmojis,
      includeCta,
      ctaText,
      seed: nextSeed,
    });
    setCaptions(generated.map((g) => ({ id: g.id, text: g.text, engine: 'template' })));
    setActiveIdx(0);
  };

  useEffect(() => {
    runTemplateGenerate(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGenerateMore = () => {
    const next = seed + 1;
    setSeed(next);
    runTemplateGenerate(next);
  };

  const handleAiGenerate = async () => {
    if (!topic.trim()) {
      notify({
        title: 'Enter a topic first',
        message: 'Describe your photo, product, or niche so AI can draft relevant captions.',
        type: 'warning',
      });
      return;
    }
    setAiBusy(true);
    const res = await callServerSocialAi<{ captions: string[] }>('instagram-caption', topic, {
      style,
      includeEmojis,
      includeCta,
      ctaText,
    });
    setAiBusy(false);

    if (!res.available) {
      notify({ title: 'Using Built-In Engine', message: res.reason, type: 'info' });
      handleGenerateMore();
      return;
    }

    const aiList = (res.result.captions || []).filter((c) => typeof c === 'string' && c.trim());
    if (aiList.length === 0) {
      handleGenerateMore();
      return;
    }
    setCaptions(aiList.map((text, idx) => ({ id: `ig_ai_${Date.now()}_${idx}`, text, engine: 'ai' })));
    setActiveIdx(0);
  };

  const updateCaptionText = (idx: number, nextText: string) => {
    setCaptions((prev) => prev.map((c, i) => (i === idx ? { ...c, text: nextText } : c)));
  };

  const insertEmoji = (emoji: string) => {
    if (!captions[activeIdx]) return;
    const current = captions[activeIdx].text;
    updateCaptionText(activeIdx, `${current}${current.endsWith(' ') ? '' : ' '}${emoji}`);
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const handleSave = async (text: string) => {
    await saveSocialWorkspaceItem({
      kind: 'caption',
      platform: 'Instagram',
      toolId: 'instagram-caption-generator',
      title: topic.trim() ? `IG: ${topic.trim().slice(0, 70)}` : `Instagram ${style} caption`,
      folder,
      content: text,
      tags: ['instagram', style],
      favorite: false,
    });
    notify({
      title: 'Caption saved',
      message: `Saved to Shared Social Workspace (${folder}).`,
      type: 'success',
    });
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Controls */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Topic, Photo Description or Business Niche
            </label>
            <textarea
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              rows={3}
              placeholder="e.g. Weekend pastry launch at our bakery, morning workspace coffee, portrait photo..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Caption Style</span>
            <div className="flex flex-wrap gap-1.5">
              {STYLES.map((s) => (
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

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={includeEmojis}
                onChange={(e) => setIncludeEmojis(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              <span>Include Emojis</span>
            </label>

            <label className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={includeCta}
                onChange={(e) => setIncludeCta(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              <span>Include Call to Action</span>
            </label>
          </div>

          {includeCta && (
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Call to Action (CTA)
              </label>
              <select
                value={COMMON_CTAS.includes(ctaText) ? ctaText : 'custom'}
                onChange={(e) => {
                  if (e.target.value !== 'custom') setCtaText(e.target.value);
                }}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                {COMMON_CTAS.map((cta) => (
                  <option key={cta} value={cta}>
                    {cta}
                  </option>
                ))}
                <option value="custom">Custom CTA...</option>
              </select>
              <input
                type="text"
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value)}
                placeholder="Write a custom CTA..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Smile className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" /> Quick Emoji Insert (Selected Caption #{activeIdx + 1})
            </span>
            <div className="flex flex-wrap gap-1.5">
              {SOCIAL_EMOJI_GROUPS.flatMap((g) => g.emojis).map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => insertEmoji(em)}
                  className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:border-blue-500 text-sm"
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => runTemplateGenerate(seed)}
              className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition"
            >
              Generate Captions
            </button>
            <button
              type="button"
              onClick={handleGenerateMore}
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

        {/* Results */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Caption Suggestions (Editable Inline)
            </h2>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400">Save Folder:</span>
              <select
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-semibold"
              >
                {DEFAULT_SOCIAL_FOLDERS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {captions.map((cap, idx) => {
            const limit = evaluatePlatformLimit(cap.text, 'instagramCaption');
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
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Option {idx + 1} · {cap.engine === 'ai' ? 'Gemini AI' : 'Built-In Template'}
                  </span>
                  <span
                    className={`font-mono tabular-nums ${
                      limit.overLimit ? 'text-rose-500 font-bold' : ''
                    }`}
                  >
                    {limit.length} / {limit.maxChars} chars ·{' '}
                    {limit.length <= 125 ? 'Fits before "...more"' : 'Expands with "...more"'}
                  </span>
                </div>

                <textarea
                  value={cap.text}
                  onChange={(e) => updateCaptionText(idx, e.target.value)}
                  rows={4}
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
                        <Copy className="h-3.5 w-3.5" /> Copy Caption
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
    </div>
  );
};
