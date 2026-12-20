import React, { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  CalendarPlus,
  Check,
  Copy,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useNotifications } from '../../../context/NotificationContext';
import type {
  CalendarPlatform,
  PostIdeaPillar,
  PostIdeaSuggestion,
} from '../../../types/social';
import { generatePostIdeas } from '../../../utils/socialEngines';
import { callServerSocialAi, fetchSocialServerStatus } from '../../../utils/socialAiClient';
import { setPendingSocialLaunch } from '../../../utils/socialStorage';

const PLATFORMS: CalendarPlatform[] = [
  'Instagram',
  'TikTok',
  'YouTube',
  'X / Twitter',
  'LinkedIn',
  'Facebook',
  'Threads',
];

const PILLARS: Array<{ id: 'all' | PostIdeaPillar; label: string }> = [
  { id: 'all', label: 'All Pillars' },
  { id: 'educational', label: 'Educational' },
  { id: 'entertaining', label: 'Entertaining' },
  { id: 'promotional', label: 'Promotional' },
  { id: 'inspirational', label: 'Inspirational' },
  { id: 'storytelling', label: 'Storytelling' },
  { id: 'engagement', label: 'Engagement' },
];

export const PostIdeaGeneratorTool: React.FC = () => {
  const { saveSocialWorkspaceItem } = useWorkspace();
  const { notify } = useNotifications();

  const [platform, setPlatform] = useState<CalendarPlatform>('Instagram');
  const [niche, setNiche] = useState('');
  const [audience, setAudience] = useState('');
  const [pillar, setPillar] = useState<'all' | PostIdeaPillar>('all');
  const [seed, setSeed] = useState(0);

  const [ideas, setIdeas] = useState<PostIdeaSuggestion[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [geminiReady, setGeminiReady] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  useEffect(() => {
    fetchSocialServerStatus().then((s) => setGeminiReady(s.geminiConfigured));
  }, []);

  const runGenerate = (nextPlatform = platform, nextPillar = pillar, nextSeed = seed) => {
    const out = generatePostIdeas({
      platform: nextPlatform,
      niche: niche || 'small business branding & design',
      audience: audience || 'freelancers and solo creators',
      pillar: nextPillar,
      seed: nextSeed,
    });
    setIdeas(out);
  };

  useEffect(() => {
    runGenerate('Instagram', 'all', 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMore = () => {
    const next = seed + 1;
    setSeed(next);
    runGenerate(platform, pillar, next);
  };

  const handleAiIdeas = async () => {
    if (!niche.trim()) {
      notify({
        title: 'Enter your niche first',
        message: 'Provide a topic or niche so AI can craft relevant post ideas.',
        type: 'warning',
      });
      return;
    }
    setAiBusy(true);
    const res = await callServerSocialAi<{
      ideas: Array<{ title: string; description: string; hook: string; callToAction: string }>;
    }>('post-idea', niche, {
      platform,
      pillar: pillar === 'all' ? 'educational' : pillar,
      audience,
    });
    setAiBusy(false);

    if (!res.available) {
      notify({ title: 'Built-In Idea Engine Active', message: res.reason, type: 'info' });
      handleMore();
      return;
    }

    const aiList = (res.result.ideas || []).filter((i) => i && i.title);
    if (aiList.length === 0) {
      handleMore();
      return;
    }

    setIdeas(
      aiList.map((item, idx) => ({
        id: `idea_ai_${Date.now()}_${idx}`,
        pillar: pillar === 'all' ? 'educational' : pillar,
        platform,
        format: platform === 'YouTube' ? 'Video' : platform === 'TikTok' ? 'Reel / Short' : 'Carousel',
        title: item.title,
        description: item.description,
        hook: item.hook,
        callToAction: item.callToAction,
        sourceEngine: 'gemini-ai',
      }))
    );
  };

  const formatIdeaText = (idea: PostIdeaSuggestion) =>
    `${idea.title}\nPlatform: ${idea.platform} (${idea.format}) | Pillar: ${idea.pillar}\nHook: ${idea.hook}\nSummary: ${idea.description}\nCTA: ${idea.callToAction}`;

  const handleCopy = async (idea: PostIdeaSuggestion) => {
    await navigator.clipboard.writeText(formatIdeaText(idea));
    setCopiedId(idea.id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const handleSave = async (idea: PostIdeaSuggestion) => {
    await saveSocialWorkspaceItem({
      kind: 'post-idea',
      platform: idea.platform,
      toolId: 'post-idea-generator',
      title: idea.title.slice(0, 120),
      folder: 'Post Ideas',
      content: formatIdeaText(idea),
      tags: [idea.platform.toLowerCase(), idea.pillar],
      favorite: false,
    });
    notify({
      title: 'Post idea saved',
      message: 'Saved to Shared Social Workspace (Post Ideas).',
      type: 'success',
    });
  };

  const handleSendToCalendar = (idea: PostIdeaSuggestion) => {
    setPendingSocialLaunch({
      toolId: 'content-calendar-maker',
      title: idea.title.slice(0, 120),
      content: `${idea.hook}\n\n${idea.description}`,
      platform: idea.platform,
      contentType: idea.format,
      notes: `Pillar: ${idea.pillar} | CTA: ${idea.callToAction}`,
    });
    window.location.hash = '#tool/content-calendar-maker';
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Target Platform
            </label>
            <select
              value={platform}
              onChange={(e) => {
                const nextP = e.target.value as CalendarPlatform;
                setPlatform(nextP);
                runGenerate(nextP, pillar, seed);
              }}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100"
            >
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Your Niche / Topic
            </label>
            <input
              type="text"
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
              placeholder="e.g. specialty coffee, home fitness, web design"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Target Audience
            </label>
            <input
              type="text"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              placeholder="e.g. busy parents, beginner founders"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {PILLARS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPillar(p.id);
                  runGenerate(platform, p.id, seed);
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  pillar === p.id
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => runGenerate(platform, pillar, seed)}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition"
            >
              Generate Ideas
            </button>
            <button
              type="button"
              onClick={handleMore}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
            >
              <RefreshCw className="h-3.5 w-3.5" /> More Ideas
            </button>
            {geminiReady && (
              <button
                type="button"
                disabled={aiBusy}
                onClick={handleAiIdeas}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {aiBusy ? 'Generating...' : 'AI Ideas'}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {ideas.map((idea) => (
          <article
            key={idea.id}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span className="uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  {idea.pillar} · {idea.format}
                </span>
                <span>{idea.sourceEngine === 'gemini-ai' ? 'Gemini AI' : 'Built-In Engine'}</span>
              </div>

              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                {idea.title}
              </h3>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5 text-xs text-slate-700 dark:text-slate-300">
                <span className="font-bold text-slate-900 dark:text-slate-100">Hook: </span>
                {idea.hook}
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {idea.description}
              </p>

              <p className="text-xs text-slate-700 dark:text-slate-300">
                <span className="font-bold">CTA: </span>
                {idea.callToAction}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => handleSendToCalendar(idea)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition"
              >
                <CalendarPlus className="h-3.5 w-3.5" /> Add to Calendar
              </button>
              <button
                type="button"
                onClick={() => handleSave(idea)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
              >
                <BookmarkPlus className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" /> Save
              </button>
              <button
                type="button"
                onClick={() => handleCopy(idea)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
              >
                {copiedId === idea.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </>
                )}
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
