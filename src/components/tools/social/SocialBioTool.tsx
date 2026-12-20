import React, { useEffect, useState } from 'react';
import { BookmarkPlus, Check, Copy, RefreshCw, Sparkles } from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useNotifications } from '../../../context/NotificationContext';
import type { SocialBioStyle, SocialPlatform } from '../../../types/social';
import { generateSocialBios } from '../../../utils/socialEngines';
import { callServerSocialAi, fetchSocialServerStatus } from '../../../utils/socialAiClient';

const BIO_STYLES: Array<{ id: SocialBioStyle; label: string }> = [
  { id: 'professional', label: 'Professional' },
  { id: 'creative', label: 'Creative' },
  { id: 'funny', label: 'Funny' },
  { id: 'aesthetic', label: 'Aesthetic' },
  { id: 'minimalist', label: 'Minimalist' },
  { id: 'business', label: 'Business' },
];

const PLATFORM_TARGETS: Array<{ platform: SocialPlatform; label: string; maxChars: number }> = [
  { platform: 'Instagram', label: 'Instagram Bio (150)', maxChars: 150 },
  { platform: 'TikTok', label: 'TikTok Bio (80)', maxChars: 80 },
  { platform: 'X / Twitter', label: 'X / Twitter Bio (160)', maxChars: 160 },
  { platform: 'LinkedIn', label: 'LinkedIn Headline (220)', maxChars: 220 },
  { platform: 'Facebook', label: 'Facebook Intro (101)', maxChars: 101 },
  { platform: 'YouTube', label: 'YouTube About (1000)', maxChars: 1000 },
];

export const SocialBioTool: React.FC = () => {
  const { saveSocialWorkspaceItem } = useWorkspace();
  const { notify } = useNotifications();

  const [name, setName] = useState('');
  const [profession, setProfession] = useState('');
  const [interests, setInterests] = useState('');
  const [business, setBusiness] = useState('');
  const [personality, setPersonality] = useState('');
  const [style, setStyle] = useState<SocialBioStyle>('professional');
  const [targetIdx, setTargetIdx] = useState(0);
  const [seed, setSeed] = useState(0);

  const [bios, setBios] = useState<Array<{ id: string; text: string; engine: 'template' | 'ai' }>>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [geminiReady, setGeminiReady] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  const activeTarget = PLATFORM_TARGETS[targetIdx];

  useEffect(() => {
    fetchSocialServerStatus().then((s) => setGeminiReady(s.geminiConfigured));
  }, []);

  const runGenerate = (nextSeed = seed, maxChars = activeTarget.maxChars) => {
    const out = generateSocialBios({
      name,
      profession: profession || 'Digital Creator & Strategist',
      interests: interests || 'visual storytelling, productivity & coffee',
      business,
      personality,
      style,
      maxChars,
      seed: nextSeed,
    });
    setBios(out.map((b) => ({ id: b.id, text: b.text, engine: 'template' })));
  };

  useEffect(() => {
    runGenerate(0, activeTarget.maxChars);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMore = () => {
    const next = seed + 1;
    setSeed(next);
    runGenerate(next, activeTarget.maxChars);
  };

  const handleAiGenerate = async () => {
    const combined = [name, profession, interests, business, personality].filter(Boolean).join(' | ');
    if (!combined.trim()) {
      notify({
        title: 'Add profile details',
        message: 'Enter at least your profession, niche, or business so AI stays accurate.',
        type: 'warning',
      });
      return;
    }
    setAiBusy(true);
    const res = await callServerSocialAi<{ bios: string[] }>('bio', combined, {
      style,
      platform: activeTarget.platform,
      maxLength: activeTarget.maxChars,
    });
    setAiBusy(false);

    if (!res.available) {
      notify({ title: 'Built-In Bio Engine Active', message: res.reason, type: 'info' });
      handleMore();
      return;
    }

    const aiBios = (res.result.bios || []).filter((b) => typeof b === 'string' && b.trim());
    if (aiBios.length === 0) {
      handleMore();
      return;
    }
    setBios(aiBios.map((text, idx) => ({ id: `bio_ai_${Date.now()}_${idx}`, text, engine: 'ai' })));
  };

  const updateBioText = (idx: number, next: string) => {
    setBios((prev) => prev.map((b, i) => (i === idx ? { ...b, text: next } : b)));
  };

  const handleCopy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const handleSave = async (text: string) => {
    await saveSocialWorkspaceItem({
      kind: 'bio',
      platform: activeTarget.platform,
      toolId: 'social-bio-generator',
      title: `${activeTarget.platform} Bio (${style})`,
      folder: 'Bios & Handles',
      content: text,
      tags: ['bio', activeTarget.platform.toLowerCase(), style],
      favorite: false,
    });
    notify({
      title: 'Bio saved',
      message: 'Saved to Shared Social Workspace (Bios & Handles).',
      type: 'success',
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Maya Patel"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Profession / Role
            </label>
            <input
              type="text"
              value={profession}
              onChange={(e) => setProfession(e.target.value)}
              placeholder="e.g. Product Designer"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Interests / Topics You Share
          </label>
          <input
            type="text"
            value={interests}
            onChange={(e) => setInterests(e.target.value)}
            placeholder="e.g. UI tips, ceramics, weekend travel"
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Business / Brand (Optional)
            </label>
            <input
              type="text"
              value={business}
              onChange={(e) => setBusiness(e.target.value)}
              placeholder="e.g. Studio North"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Personality / Vibe Note
            </label>
            <input
              type="text"
              value={personality}
              onChange={(e) => setPersonality(e.target.value)}
              placeholder="e.g. Calm, direct, curious"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Bio Style</span>
          <div className="flex flex-wrap gap-1.5">
            {BIO_STYLES.map((s) => (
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

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Target Platform & Character Limit
          </label>
          <select
            value={targetIdx}
            onChange={(e) => {
              const nextIdx = Number(e.target.value);
              setTargetIdx(nextIdx);
              runGenerate(seed, PLATFORM_TARGETS[nextIdx].maxChars);
            }}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100"
          >
            {PLATFORM_TARGETS.map((t, idx) => (
              <option key={t.platform} value={idx}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => runGenerate(seed, activeTarget.maxChars)}
            className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition"
          >
            Generate Bios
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
              {aiBusy ? 'Drafting...' : 'AI Bios'}
            </button>
          )}
        </div>
      </div>

      <div className="lg:col-span-7 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Platform-Ready Bios ({activeTarget.label})
          </h2>
        </div>

        {bios.map((bio, idx) => {
          const over = bio.text.length > activeTarget.maxChars;
          const pct = Math.min(100, Math.round((bio.text.length / activeTarget.maxChars) * 100));
          return (
            <div
              key={bio.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Bio Option {idx + 1} · {bio.engine === 'ai' ? 'Gemini AI' : 'Built-In Engine'}
                </span>
                <span className={`font-mono tabular-nums font-semibold ${over ? 'text-rose-500' : ''}`}>
                  {bio.text.length} / {activeTarget.maxChars} chars {over ? '(Over Limit)' : ''}
                </span>
              </div>

              <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all ${over ? 'bg-rose-500' : 'bg-blue-600'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <textarea
                value={bio.text}
                onChange={(e) => updateBioText(idx, e.target.value)}
                rows={3}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(bio.id, bio.text)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition"
                >
                  {copiedId === bio.id ? (
                    <>
                      <Check className="h-3.5 w-3.5" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy Bio
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleSave(bio.text)}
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
