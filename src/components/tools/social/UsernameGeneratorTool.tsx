import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Info,
  RefreshCw,
  Sparkles,
  Star,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useNotifications } from '../../../context/NotificationContext';
import type { UsernameStyle } from '../../../types/social';
import {
  buildUsernameCheckLinks,
  generateUsernames,
} from '../../../utils/socialEngines';
import { callServerSocialAi, fetchSocialServerStatus } from '../../../utils/socialAiClient';

const USERNAME_STYLES: Array<{ id: UsernameStyle; label: string }> = [
  { id: 'short', label: 'Short' },
  { id: 'aesthetic', label: 'Aesthetic' },
  { id: 'professional', label: 'Professional' },
  { id: 'creative', label: 'Creative' },
  { id: 'business', label: 'Business' },
  { id: 'catchy', label: 'Catchy' },
];

export const UsernameGeneratorTool: React.FC = () => {
  const {
    socialWorkspaceItems,
    saveSocialWorkspaceItem,
    deleteSocialWorkspaceItem,
  } = useWorkspace();
  const { notify } = useNotifications();

  const [name, setName] = useState('');
  const [keyword, setKeyword] = useState('');
  const [niche, setNiche] = useState('');
  const [style, setStyle] = useState<UsernameStyle>('catchy');
  const [includeDots, setIncludeDots] = useState(true);
  const [includeUnderscores, setIncludeUnderscores] = useState(false);
  const [includeNumbers, setIncludeNumbers] = useState(false);
  const [seed, setSeed] = useState(0);

  const [handles, setHandles] = useState<Array<{ handle: string; engine: 'template' | 'ai' }>>([]);
  const [inspectHandle, setInspectHandle] = useState<string>('');
  const [copiedHandle, setCopiedHandle] = useState<string | null>(null);
  const [geminiReady, setGeminiReady] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  useEffect(() => {
    fetchSocialServerStatus().then((s) => setGeminiReady(s.geminiConfigured));
  }, []);

  const savedUsernameMap = useMemo(() => {
    const map = new Map<string, string>();
    socialWorkspaceItems
      .filter((i) => i.kind === 'username')
      .forEach((i) => map.set(i.content.replace(/^@/, '').toLowerCase(), i.id));
    return map;
  }, [socialWorkspaceItems]);

  const runGenerate = (nextSeed = seed) => {
    const list = generateUsernames({
      name: name || 'alex',
      keyword: keyword || 'studio',
      niche: niche || 'design',
      style,
      includeDots,
      includeUnderscores,
      includeNumbers,
      seed: nextSeed,
    });
    setHandles(list.map((h) => ({ handle: h.handle, engine: 'template' })));
    if (list[0]) setInspectHandle(list[0].handle);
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
    const seedText = [name, keyword, niche].filter(Boolean).join(', ');
    if (!seedText.trim()) {
      notify({
        title: 'Enter a name or keyword',
        message: 'Provide at least one name, keyword, or niche first.',
        type: 'warning',
      });
      return;
    }
    setAiBusy(true);
    const res = await callServerSocialAi<{ usernames: string[] }>('username', seedText, { style });
    setAiBusy(false);

    if (!res.available) {
      notify({ title: 'Built-In Handle Engine Active', message: res.reason, type: 'info' });
      handleMore();
      return;
    }

    const aiList = (res.result.usernames || [])
      .map((u) => String(u).trim().replace(/^@/, '').toLowerCase().replace(/[^a-z0-9._]/g, ''))
      .filter((u) => u.length >= 3)
      .slice(0, 18);

    if (aiList.length === 0) {
      handleMore();
      return;
    }
    setHandles(aiList.map((handle) => ({ handle, engine: 'ai' })));
    setInspectHandle(aiList[0]);
  };

  const handleCopy = async (handle: string) => {
    await navigator.clipboard.writeText(`@${handle}`);
    setCopiedHandle(handle);
    window.setTimeout(() => setCopiedHandle(null), 1500);
  };

  const toggleFavoriteHandle = async (handle: string) => {
    const existingId = savedUsernameMap.get(handle.toLowerCase());
    if (existingId) {
      await deleteSocialWorkspaceItem(existingId);
      notify({ title: 'Removed handle', message: `@${handle} removed from Workspace.`, type: 'info' });
    } else {
      await saveSocialWorkspaceItem({
        kind: 'username',
        platform: 'General',
        toolId: 'username-generator',
        title: `@${handle}`,
        folder: 'Bios & Handles',
        content: `@${handle}`,
        tags: ['username', style],
        favorite: true,
      });
      notify({
        title: 'Handle saved',
        message: `@${handle} saved to Shared Workspace (Bios & Handles).`,
        type: 'success',
      });
    }
  };

  const checkLinks = inspectHandle ? buildUsernameCheckLinks(inspectHandle) : [];

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Your Name or Brand Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Jordan Rivera"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Keyword
              </label>
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="e.g. pixel, brew, craft"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Niche
              </label>
              <input
                type="text"
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                placeholder="e.g. photography, fitness"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Preferred Style
            </span>
            <div className="flex flex-wrap gap-1.5">
              {USERNAME_STYLES.map((s) => (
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

          <div className="grid gap-2 sm:grid-cols-3 text-xs">
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeDots}
                onChange={(e) => setIncludeDots(e.target.checked)}
              />
              <span>Dots (.)</span>
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeUnderscores}
                onChange={(e) => setIncludeUnderscores(e.target.checked)}
              />
              <span>Underscore (_)</span>
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeNumbers}
                onChange={(e) => setIncludeNumbers(e.target.checked)}
              />
              <span>Numbers</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => runGenerate(seed)}
              className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition"
            >
              Generate Usernames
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
                {aiBusy ? 'Working...' : 'AI Ideas'}
              </button>
            )}
          </div>
        </div>

        {/* Manual Availability Verification Card */}
        {inspectHandle && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Verify @{inspectHandle} Manually
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-start gap-1.5">
                <Info className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <span>
                  Live handle availability is not guessed offline. Open any profile link below to check directly on that platform.
                </span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {checkLinks.map((link) => (
                <a
                  key={link.platform}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition"
                >
                  <span>{link.platform}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="lg:col-span-7 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            Generated Handles ({handles.length})
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {savedUsernameMap.size} saved in Workspace Vault
          </span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {handles.map((item) => {
            const isSaved = savedUsernameMap.has(item.handle.toLowerCase());
            const isSelected = inspectHandle === item.handle;
            return (
              <div
                key={item.handle}
                onClick={() => setInspectHandle(item.handle)}
                className={`rounded-2xl border p-3.5 flex items-center justify-between gap-2 cursor-pointer transition ${
                  isSelected
                    ? 'border-blue-600 bg-white dark:bg-slate-900 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 hover:border-blue-500/60'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                    @{item.handle}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {item.handle.length} chars · {item.engine === 'ai' ? 'Gemini AI' : style}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => handleCopy(item.handle)}
                    aria-label={`Copy @${item.handle}`}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
                  >
                    {copiedHandle === item.handle ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFavoriteHandle(item.handle)}
                    aria-label={isSaved ? `Unsave @${item.handle}` : `Save @${item.handle}`}
                    className={`p-2 rounded-lg border transition ${
                      isSaved
                        ? 'border-amber-500 bg-amber-500/10 text-amber-500'
                        : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-amber-500'
                    }`}
                  >
                    <Star className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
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
