import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Cloud,
  Download,
} from 'lucide-react';
import type { CategoryDefinition, ToolDefinition } from '../../../types/tools';
import { TOOLS } from '../../../tools/registry';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { ToolCard } from '../../ToolCard';
import {
  CategoryHeroShell,
  sortCategoryTools,
  type CategorySortMode,
} from '../../categories/CategoryMarketplaceShared';

interface CareerToolsHubProps {
  category: CategoryDefinition;
  onBackHome: () => void;
  onBrowseCategories?: () => void;
  onOpenTool: (toolId: string) => void;
}

const CAREER_GROUPS: Array<{
  id: 'all' | 'docs' | 'planning' | 'tracking';
  label: string;
  ids: string[];
}> = [
  { id: 'all', label: 'All Career Tools (10)', ids: [] },
  {
    id: 'docs',
    label: 'CV, Letters & Bios',
    ids: ['career-cv-builder', 'job-application-letter-maker', 'professional-bio-generator'],
  },
  {
    id: 'planning',
    label: 'Tasks, Schedules & Checklists',
    ids: ['to-do-list', 'daily-planner', 'task-checklist-maker'],
  },
  {
    id: 'tracking',
    label: 'Goals, Meetings, Projects & Habits',
    ids: ['goal-tracker', 'meeting-notes-maker', 'project-planner', 'habit-tracker'],
  },
];

export const CareerToolsHub: React.FC<CareerToolsHubProps> = ({
  category,
  onBackHome,
  onBrowseCategories,
  onOpenTool,
}) => {
  const { favorites, recentTools, user, careerItems, language } = useWorkspace();
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | 'docs' | 'planning' | 'tracking'>('all');
  const [sortMode, setSortMode] = useState<CategorySortMode>('default');

  const allCategoryTools = useMemo(() => TOOLS.filter((t) => t.category === 'career'), []);

  const toolMap = useMemo(() => {
    const map = new Map<string, ToolDefinition>();
    allCategoryTools.forEach((t) => map.set(t.id, t));
    return map;
  }, [allCategoryTools]);

  const favoriteCareerTools = useMemo(
    () => favorites.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [favorites, toolMap]
  );

  const recentCareerTools = useMemo(
    () => recentTools.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [recentTools, toolMap]
  );

  const filteredTools = useMemo(() => {
    const grp = CAREER_GROUPS.find((g) => g.id === groupFilter);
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
        statusNote={`${careerItems.length} saved items`}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search career & productivity tools (e.g. cv, resume, letter, bio, to-do, planner, goal, meeting, habit)..."
        searchAriaLabel="Search Career & Productivity Tools"
        groups={CAREER_GROUPS}
        activeGroup={groupFilter}
        onGroupChange={(id) => setGroupFilter(id as 'all' | 'docs' | 'planning' | 'tracking')}
        sortMode={sortMode}
        onSortChange={setSortMode}
        onBackHome={onBackHome}
        onBrowseCategories={onBrowseCategories}
      />

      {/* Honest Persistence & Export Highlights */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 grid gap-4 md:grid-cols-3 text-xs">
        <div className="flex items-start gap-2.5">
          <Cloud className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-slate-900 dark:text-slate-100">
              {user ? 'Cloud Sync Active' : 'Local Workspace + Optional Sync'}
            </div>
            <p className="text-slate-600 dark:text-slate-400 mt-0.5">
              {user
                ? 'Signed in — your CVs, tasks, plans, goals, meeting notes, projects, and habits sync cleanly with your account.'
                : 'Works immediately in your browser storage without sign-in. Sign in anytime to sync across devices.'}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-slate-900 dark:text-slate-100">
              Grounded Career Documents
            </div>
            <p className="text-slate-600 dark:text-slate-400 mt-0.5">
              CVs, application letters, and professional bios use only the real skills, experience, and achievements you provide—never invented credentials.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <Download className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-slate-900 dark:text-slate-100">
              Instant PDF, CSV, TXT & Print Exports
            </div>
            <p className="text-slate-600 dark:text-slate-400 mt-0.5">
              Export print-ready vector PDFs for CVs, cover letters, daily plans, meeting minutes, checklists, project plans, and habit reports.
            </p>
          </div>
        </div>
      </section>

      {/* Favorites & Recently Used */}
      {(favoriteCareerTools.length > 0 || recentCareerTools.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {favoriteCareerTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Favorite Career & Productivity Tools
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {favoriteCareerTools.slice(0, 4).map((tool) => {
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

          {recentCareerTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Recently Used Career Tools
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {recentCareerTools.slice(0, 4).map((tool) => {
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

      {/* Main 10 Tools Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            {CAREER_GROUPS.find((g) => g.id === groupFilter)?.label || 'Career & Productivity Tools'}
          </h2>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {filteredTools.length} tools
          </span>
        </div>

        {filteredTools.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No career & productivity tools match &quot;{searchQuery}&quot;. Clear the search to view all 10 tools.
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
