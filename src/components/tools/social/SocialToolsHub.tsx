import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Cpu,
  Share2,
  Sparkles,
} from 'lucide-react';
import type { CategoryDefinition, ToolDefinition } from '../../../types/tools';
import { TOOLS } from '../../../tools/registry';
import { useWorkspace } from '../../../context/WorkspaceContext';
import {
  fetchSocialServerStatus,
  type SocialServerStatus,
} from '../../../utils/socialAiClient';
import { ToolCard } from '../../ToolCard';
import { SharedSocialWorkspace } from './SharedSocialWorkspace';
import {
  CategoryHeroShell,
  sortCategoryTools,
  type CategorySortMode,
} from '../../categories/CategoryMarketplaceShared';

interface SocialToolsHubProps {
  category: CategoryDefinition;
  onBackHome: () => void;
  onBrowseCategories?: () => void;
  onOpenTool: (toolId: string) => void;
}

const SOCIAL_GROUPS: Array<{
  id: 'all' | 'captions' | 'identity' | 'planning';
  label: string;
  ids: string[];
}> = [
  { id: 'all', label: 'All Social Tools (8)', ids: [] },
  {
    id: 'captions',
    label: 'Captions & Video',
    ids: [
      'instagram-caption-generator',
      'tiktok-caption-generator',
      'youtube-description-generator',
    ],
  },
  {
    id: 'identity',
    label: 'Hashtags & Identity',
    ids: ['social-hashtag-generator', 'social-bio-generator', 'username-generator'],
  },
  {
    id: 'planning',
    label: 'Ideas & Calendar',
    ids: ['post-idea-generator', 'content-calendar-maker'],
  },
];

export const SocialToolsHub: React.FC<SocialToolsHubProps> = ({
  category,
  onBackHome,
  onBrowseCategories,
  onOpenTool,
}) => {
  const { favorites, recentTools, language } = useWorkspace();
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | 'captions' | 'identity' | 'planning'>('all');
  const [sortMode, setSortMode] = useState<CategorySortMode>('default');
  const [serverStatus, setServerStatus] = useState<SocialServerStatus | null>(null);

  useEffect(() => {
    fetchSocialServerStatus().then(setServerStatus);
  }, []);

  const allCategoryTools = useMemo(() => TOOLS.filter((t) => t.category === 'social'), []);

  const toolMap = useMemo(() => {
    const map = new Map<string, ToolDefinition>();
    allCategoryTools.forEach((t) => map.set(t.id, t));
    return map;
  }, [allCategoryTools]);

  const favoriteSocialTools = useMemo(
    () => favorites.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [favorites, toolMap]
  );

  const recentSocialTools = useMemo(
    () => recentTools.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [recentTools, toolMap]
  );

  const filteredTools = useMemo(() => {
    const grp = SOCIAL_GROUPS.find((g) => g.id === groupFilter);
    const q = searchQuery.trim().toLowerCase();
    const filtered = allCategoryTools.filter((tool) => {
      if (groupFilter !== 'all' && grp && !grp.ids.includes(tool.id)) return false;
      if (!q) return true;
      const haystack = `${tool.name} ${tool.shortDescription} ${tool.keywords.join(' ')}`.toLowerCase();
      return q
        .split(/\s+/)
        .filter(Boolean)
        .every((tok) => haystack.includes(tok));
    });
    return sortCategoryTools(filtered, sortMode, recentTools, language);
  }, [allCategoryTools, groupFilter, language, recentTools, searchQuery, sortMode]);

  return (
    <div className="space-y-10">
      <CategoryHeroShell
        category={category}
        toolCount={allCategoryTools.length}
        statusNote="Shared creator workspace & calendar sync"
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search social tools (e.g. instagram caption, tiktok, youtube, hashtags, bio, calendar)..."
        searchAriaLabel="Search Social Media Tools"
        groups={SOCIAL_GROUPS}
        activeGroup={groupFilter}
        onGroupChange={(id) => setGroupFilter(id as 'all' | 'captions' | 'identity' | 'planning')}
        sortMode={sortMode}
        onSortChange={setSortMode}
        onBackHome={onBackHome}
        onBrowseCategories={onBrowseCategories}
      />

      {/* Honest Processing & Capability Overview */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 grid gap-4 md:grid-cols-3 text-xs">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-slate-900 dark:text-slate-100">
              100% Built-In & Ready Offline
            </div>
            <p className="text-slate-600 dark:text-slate-400 mt-0.5">
              Instagram & TikTok Captions, YouTube Descriptions, Hashtags, Bios, Usernames, Post Ideas, Calendar & Workspace run directly in your browser without requiring API keys.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <Share2 className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-slate-900 dark:text-slate-100">
              Real Limits, Exports & Honest Checks
            </div>
            <p className="text-slate-600 dark:text-slate-400 mt-0.5">
              Live character counters for TikTok (80), IG (150/2,200), X (160/280) & YouTube (5,000), RFC-4180 CSV & PDF exports, and manual handle verification links (never guessed).
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          {serverStatus?.geminiConfigured ? (
            <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          ) : (
            <Cpu className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
          )}
          <div>
            <div className="font-bold text-slate-900 dark:text-slate-100">
              Optional Server AI:{' '}
              {serverStatus?.geminiConfigured ? `Connected (${serverStatus.model})` : 'Not Configured'}
            </div>
            <p className="text-slate-600 dark:text-slate-400 mt-0.5">
              {serverStatus?.geminiConfigured
                ? 'Optional Gemini AI enhancement is active alongside built-in template engines across caption, hashtag, bio, handle & idea tools.'
                : 'Running entirely on deterministic creator template engines. When a server GEMINI_API_KEY is present, optional AI Assist buttons unlock automatically.'}
            </p>
          </div>
        </div>
      </section>

      {/* Favorites & Recently Used */}
      {(favoriteSocialTools.length > 0 || recentSocialTools.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {favoriteSocialTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Favorite Social Tools
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {favoriteSocialTools.slice(0, 4).map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => onOpenTool(tool.id)}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-left hover:border-blue-500 transition flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-9 w-9 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {tool.name}
                        </span>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {recentSocialTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Recently Used Social Tools
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {recentSocialTools.slice(0, 4).map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => onOpenTool(tool.id)}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-left hover:border-blue-500 transition flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-9 w-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {tool.name}
                        </span>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Main 8 Tools Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            {SOCIAL_GROUPS.find((g) => g.id === groupFilter)?.label || 'Social Media Tools'}
          </h2>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {filteredTools.length} tools
          </span>
        </div>
        {filteredTools.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No social media tools match "{searchQuery}". Clear the search to view all 8 tools.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} onOpen={onOpenTool} />
            ))}
          </div>
        )}
      </section>

      {/* Shared Social Workspace */}
      <SharedSocialWorkspace onOpenTool={onOpenTool} />
    </div>
  );
};
