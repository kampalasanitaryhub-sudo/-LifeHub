import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Bookmark, Clock } from 'lucide-react';
import type { CategoryDefinition, ToolDefinition } from '../../../types/tools';
import { TOOLS } from '../../../tools/registry';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { ToolCard } from '../../ToolCard';
import {
  CategoryHeroShell,
  sortCategoryTools,
  type CategorySortMode,
} from '../../categories/CategoryMarketplaceShared';

interface EverydayToolsHubProps {
  category: CategoryDefinition;
  onBackHome: () => void;
  onBrowseCategories?: () => void;
  onOpenTool: (toolId: string) => void;
}

const EVERYDAY_GROUPS: Array<{
  id: 'all' | 'calculators' | 'time-dates' | 'converters-utilities';
  label: string;
  ids: string[];
}> = [
  { id: 'all', label: 'All Everyday Tools (12)', ids: [] },
  {
    id: 'calculators',
    label: 'Calculators',
    ids: ['calculator', 'scientific-calculator', 'percentage-calculator'],
  },
  {
    id: 'time-dates',
    label: 'Time & Dates',
    ids: ['age-calculator', 'date-calculator', 'stopwatch', 'timer', 'calendar-planner', 'timezone-converter'],
  },
  {
    id: 'converters-utilities',
    label: 'Converters & Utilities',
    ids: ['unit-converter', 'password-generator', 'qr-scanner'],
  },
];

export const EverydayToolsHub: React.FC<EverydayToolsHubProps> = ({
  category,
  onBackHome,
  onBrowseCategories,
  onOpenTool,
}) => {
  const { favorites, recentTools, user, language } = useWorkspace();
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<
    'all' | 'calculators' | 'time-dates' | 'converters-utilities'
  >('all');
  const [sortMode, setSortMode] = useState<CategorySortMode>('default');

  const allEverydayTools = useMemo(() => TOOLS.filter((t) => t.category === 'everyday'), []);

  const toolMap = useMemo(() => {
    const map = new Map<string, ToolDefinition>();
    allEverydayTools.forEach((t) => map.set(t.id, t));
    return map;
  }, [allEverydayTools]);

  const favoriteEverydayTools = useMemo(
    () => favorites.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [favorites, toolMap]
  );

  const recentEverydayTools = useMemo(
    () => recentTools.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [recentTools, toolMap]
  );

  const filteredTools = useMemo(() => {
    const grp = EVERYDAY_GROUPS.find((g) => g.id === groupFilter);
    const q = searchQuery.trim().toLowerCase();
    const filtered = allEverydayTools.filter((tool) => {
      if (groupFilter !== 'all' && grp && !grp.ids.includes(tool.id)) return false;
      if (!q) return true;
      const haystack = `${tool.name} ${tool.shortDescription} ${tool.keywords.join(' ')}`.toLowerCase();
      return q
        .split(/\s+/)
        .filter(Boolean)
        .every((tok) => haystack.includes(tok));
    });
    return sortCategoryTools(filtered, sortMode, recentTools, language);
  }, [allEverydayTools, groupFilter, language, recentTools, searchQuery, sortMode]);

  return (
    <div className="space-y-10">
      <CategoryHeroShell
        category={category}
        toolCount={allEverydayTools.length}
        statusNote={user?.emailVerified ? 'Calendar Cloud Sync Active' : 'Local Browser Workspace'}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search calculators, converters, timer, calendar, time zones, QR scanner..."
        searchAriaLabel="Search Everyday Utility Tools"
        groups={EVERYDAY_GROUPS}
        activeGroup={groupFilter}
        onGroupChange={(id) =>
          setGroupFilter(id as 'all' | 'calculators' | 'time-dates' | 'converters-utilities')
        }
        sortMode={sortMode}
        onSortChange={setSortMode}
        onBackHome={onBackHome}
        onBrowseCategories={onBrowseCategories}
      />

      {/* Favorites & Recently Used Quick Access */}
      {(favoriteEverydayTools.length > 0 || recentEverydayTools.length > 0) && (
        <div className="grid gap-6 md:grid-cols-2">
          {favoriteEverydayTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Favorite Everyday Tools
                </h2>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {favoriteEverydayTools.slice(0, 4).map((tool) => {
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

          {recentEverydayTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Recently Used
                </h2>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {recentEverydayTools.slice(0, 4).map((tool) => {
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

      {/* Main 12 Tools Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            {EVERYDAY_GROUPS.find((g) => g.id === groupFilter)?.label || 'Everyday Utility Tools'}
          </h2>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {filteredTools.length} tools
          </span>
        </div>

        {filteredTools.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              No everyday tools matched "{searchQuery}".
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
