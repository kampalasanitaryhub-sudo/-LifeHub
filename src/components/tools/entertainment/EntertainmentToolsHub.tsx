import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  Bookmark,
  CheckCircle2,
  Clock,
  Flame,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { CategoryDefinition, ToolDefinition } from '../../../types/tools';
import { TOOLS } from '../../../tools/registry';
import { ENTERTAINMENT_BADGES } from '../../../tools/entertainmentContentBank';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { getEarnedBadgeIds, getLocalIsoDate, makeDailyKey } from '../../../utils/entertainmentEngines';
import { ToolCard } from '../../ToolCard';
import {
  CategoryHeroShell,
  sortCategoryTools,
  type CategorySortMode,
} from '../../categories/CategoryMarketplaceShared';

interface EntertainmentToolsHubProps {
  category: CategoryDefinition;
  onBackHome: () => void;
  onBrowseCategories?: () => void;
  onOpenTool: (toolId: string) => void;
}

const ENT_GROUPS: Array<{
  id: 'all' | 'brain' | 'quizzes-trivia' | 'word-memory-puzzle' | 'party-studio';
  label: string;
  ids: string[];
}> = [
  { id: 'all', label: 'All Entertainment (11)', ids: [] },
  {
    id: 'brain',
    label: 'Riddles & Brain',
    ids: ['riddles', 'brain-teasers', 'daily-jokes'],
  },
  {
    id: 'quizzes-trivia',
    label: 'Quizzes & Trivia',
    ids: ['fun-quizzes', 'trivia-games'],
  },
  {
    id: 'word-memory-puzzle',
    label: 'Word, Memory & Puzzles',
    ids: ['word-games', 'memory-games', 'puzzle-games'],
  },
  {
    id: 'party-studio',
    label: 'Party & Wallpaper Studio',
    ids: ['random-name-picker', 'spin-the-wheel', 'free-wallpapers'],
  },
];

const DAILY_CHALLENGE_CARDS: Array<{
  kind: 'riddle' | 'trivia' | 'brain-teaser' | 'memory' | 'word';
  toolId: string;
  title: string;
  subtitle: string;
}> = [
  { kind: 'riddle', toolId: 'riddles', title: 'Daily Riddle', subtitle: 'Fresh daily riddle' },
  { kind: 'trivia', toolId: 'trivia-games', title: 'Daily Trivia', subtitle: '5-question sprint' },
  { kind: 'brain-teaser', toolId: 'brain-teasers', title: 'Daily Brain Teaser', subtitle: 'Logic & reasoning' },
  { kind: 'memory', toolId: 'memory-games', title: 'Daily Memory', subtitle: 'Recall level challenge' },
  { kind: 'word', toolId: 'word-games', title: 'Daily Word', subtitle: 'Scramble bonus word' },
];

export const EntertainmentToolsHub: React.FC<EntertainmentToolsHubProps> = ({
  category,
  onBackHome,
  onBrowseCategories,
  onOpenTool,
}) => {
  const { favorites, recentTools, user, entertainmentProgress, language } = useWorkspace();
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<
    'all' | 'brain' | 'quizzes-trivia' | 'word-memory-puzzle' | 'party-studio'
  >('all');
  const [sortMode, setSortMode] = useState<CategorySortMode>('default');

  const todayKey = getLocalIsoDate();
  const earnedBadgeIds = useMemo(
    () => getEarnedBadgeIds(entertainmentProgress),
    [entertainmentProgress]
  );

  const allEntTools = useMemo(() => TOOLS.filter((t) => t.category === 'entertainment'), []);

  const toolMap = useMemo(() => {
    const map = new Map<string, ToolDefinition>();
    allEntTools.forEach((t) => map.set(t.id, t));
    return map;
  }, [allEntTools]);

  const favoriteEntTools = useMemo(
    () => favorites.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [favorites, toolMap]
  );

  const recentEntTools = useMemo(
    () => recentTools.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [recentTools, toolMap]
  );

  const filteredTools = useMemo(() => {
    const grp = ENT_GROUPS.find((g) => g.id === groupFilter);
    const q = searchQuery.trim().toLowerCase();
    const filtered = allEntTools.filter((tool) => {
      if (groupFilter !== 'all' && grp && !grp.ids.includes(tool.id)) return false;
      if (!q) return true;
      const haystack = `${tool.name} ${tool.shortDescription} ${tool.keywords.join(' ')}`.toLowerCase();
      return q
        .split(/\s+/)
        .filter(Boolean)
        .every((tok) => haystack.includes(tok));
    });
    return sortCategoryTools(filtered, sortMode, recentTools, language);
  }, [allEntTools, groupFilter, language, recentTools, searchQuery, sortMode]);

  return (
    <div className="space-y-10">
      <CategoryHeroShell
        category={category}
        toolCount={allEntTools.length}
        statusNote={user?.emailVerified ? 'Cloud Scores Sync Active' : 'Saved Locally in Browser'}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search riddles, trivia, wheel, word search, memory, jigsaw, jokes..."
        searchAriaLabel="Search Entertainment & Fun Tools"
        groups={ENT_GROUPS}
        activeGroup={groupFilter}
        onGroupChange={(id) =>
          setGroupFilter(
            id as 'all' | 'brain' | 'quizzes-trivia' | 'word-memory-puzzle' | 'party-studio'
          )
        }
        sortMode={sortMode}
        onSortChange={setSortMode}
        onBackHome={onBackHome}
        onBrowseCategories={onBrowseCategories}
      />

      {/* Personal Stats, Streaks & Daily Entertainment Challenges */}
      <section className="rounded-3xl border border-slate-200 dark:border-[#2878FF]/30 bg-gradient-to-br from-slate-900 via-[#081426] to-[#102442] text-white p-6 sm:p-7 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#66A3FF]">
              <Sparkles className="h-4 w-4" /> Daily Entertainment Challenges · {todayKey}
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white">
              Keep your daily play streak going
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
            <div className="rounded-xl bg-[#172C49] border border-[#2878FF]/25 px-3.5 py-2">
              <span className="text-[#AFC4E8] block font-sans text-[11px]">Total Points</span>
              <span className="text-base font-bold text-[#66A3FF]">
                {entertainmentProgress.totalScore}
              </span>
            </div>
            <div className="rounded-xl bg-[#172C49] border border-[#2878FF]/25 px-3.5 py-2">
              <span className="text-[#AFC4E8] block font-sans text-[11px]">Daily Streak</span>
              <span className="text-base font-bold text-amber-400 inline-flex items-center gap-1">
                <Flame className="h-4 w-4" /> {entertainmentProgress.dailyStreak}d
              </span>
            </div>
            <div className="rounded-xl bg-[#172C49] border border-[#2878FF]/25 px-3.5 py-2">
              <span className="text-[#AFC4E8] block font-sans text-[11px]">Badges Earned</span>
              <span className="text-base font-bold text-emerald-400 inline-flex items-center gap-1">
                <Award className="h-4 w-4" /> {earnedBadgeIds.length}/{ENTERTAINMENT_BADGES.length}
              </span>
            </div>
          </div>
        </div>

        {/* 5 Daily Challenges Grid */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {DAILY_CHALLENGE_CARDS.map((ch) => {
            const done = entertainmentProgress.completedDailyKeys.includes(
              makeDailyKey(todayKey, ch.kind)
            );
            return (
              <button
                key={ch.kind}
                type="button"
                onClick={() => onOpenTool(ch.toolId)}
                className={`rounded-2xl border p-4 text-left transition flex flex-col justify-between gap-2 ${
                  done
                    ? 'border-emerald-500/40 bg-emerald-950/30'
                    : 'border-[#2878FF]/25 bg-[#172C49]/90 hover:border-[#2878FF]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white">{ch.title}</span>
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  ) : (
                    <ArrowUpRight className="h-4 w-4 text-[#AFC4E8] shrink-0" />
                  )}
                </div>
                <div className="text-xs text-[#AFC4E8]">
                  {done ? 'Completed today' : ch.subtitle}
                </div>
              </button>
            );
          })}
        </div>

        {/* Badges Row */}
        <div className="pt-2 border-t border-[#2878FF]/20">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#AFC4E8] mb-3">
            <Trophy className="h-4 w-4 text-amber-400" /> Achievement Milestones
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {ENTERTAINMENT_BADGES.slice(0, 4).map((badge) => {
              const unlocked = earnedBadgeIds.includes(badge.id);
              return (
                <div
                  key={badge.id}
                  className={`rounded-xl border px-3 py-2.5 text-xs ${
                    unlocked
                      ? 'border-amber-500/40 bg-amber-950/20 text-amber-200'
                      : 'border-[#2878FF]/20 bg-[#172C49]/60 text-[#AFC4E8]'
                  }`}
                >
                  <div className="font-bold text-white">{badge.title}</div>
                  <div className="text-[11px] opacity-85">{badge.description}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Favorites & Recently Played Quick Access */}
      {(favoriteEntTools.length > 0 || recentEntTools.length > 0 || entertainmentProgress.recentHistory.length > 0) && (
        <div className="grid gap-6 md:grid-cols-2">
          {favoriteEntTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Favorite Games & Activities
                </h2>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {favoriteEntTools.slice(0, 4).map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => onOpenTool(tool.id)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-left hover:border-blue-500 transition flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                        <span className="text-xs font-semibold truncate">{tool.name}</span>
                      </div>
                      <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {(recentEntTools.length > 0 || entertainmentProgress.recentHistory.length > 0) && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Recent Play & Scores
                </h2>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {entertainmentProgress.recentHistory.length > 0
                  ? entertainmentProgress.recentHistory.slice(0, 4).map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => onOpenTool(h.toolId)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-left hover:border-blue-500 transition flex items-center justify-between gap-2"
                      >
                        <span className="text-xs font-semibold truncate">{h.label}</span>
                        <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400 shrink-0">
                          +{h.score}
                        </span>
                      </button>
                    ))
                  : recentEntTools.slice(0, 4).map((tool) => {
                      const Icon = tool.icon;
                      return (
                        <button
                          key={tool.id}
                          type="button"
                          onClick={() => onOpenTool(tool.id)}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-left hover:border-blue-500 transition flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon className="h-4 w-4 text-slate-500 shrink-0" />
                            <span className="text-xs font-semibold truncate">{tool.name}</span>
                          </div>
                          <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        </button>
                      );
                    })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Main Entertainment & Fun Tools Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            {ENT_GROUPS.find((g) => g.id === groupFilter)?.label || 'Entertainment & Fun'}
          </h2>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {filteredTools.length} tools
          </span>
        </div>

        {filteredTools.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              No entertainment tools matched "{searchQuery}".
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setGroupFilter('all');
              }}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} onOpen={onOpenTool} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
