import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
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

interface DeveloperToolsHubProps {
  category: CategoryDefinition;
  onBackHome: () => void;
  onBrowseCategories?: () => void;
  onOpenTool: (toolId: string) => void;
}

const DEVELOPER_GROUPS: Array<{
  id: 'all' | 'formatters' | 'web' | 'security';
  label: string;
  ids: string[];
}> = [
  { id: 'all', label: 'All Developer Tools (9)', ids: [] },
  {
    id: 'formatters',
    label: 'Code Formatters & JSON',
    ids: ['html-formatter', 'css-formatter', 'javascript-formatter', 'json-formatter'],
  },
  {
    id: 'web',
    label: 'Design, Meta & Preview',
    ids: [
      'colour-code-converter',
      'website-meta-tag-generator',
      'html-previewer',
      'css-gradient-generator',
    ],
  },
  {
    id: 'security',
    label: 'Security & Passwords',
    ids: ['password-strength-checker'],
  },
];

export const DeveloperToolsHub: React.FC<DeveloperToolsHubProps> = ({
  category,
  onBackHome,
  onBrowseCategories,
  onOpenTool,
}) => {
  const { favorites, recentTools, language } = useWorkspace();
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | 'formatters' | 'web' | 'security'>('all');
  const [sortMode, setSortMode] = useState<CategorySortMode>('default');

  const allCategoryTools = useMemo(() => TOOLS.filter((t) => t.category === 'developer'), []);

  const toolMap = useMemo(() => {
    const map = new Map<string, ToolDefinition>();
    allCategoryTools.forEach((t) => map.set(t.id, t));
    return map;
  }, [allCategoryTools]);

  const favoriteDeveloperTools = useMemo(
    () => favorites.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [favorites, toolMap]
  );

  const recentDeveloperTools = useMemo(
    () => recentTools.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [recentTools, toolMap]
  );

  const filteredTools = useMemo(() => {
    const grp = DEVELOPER_GROUPS.find((g) => g.id === groupFilter);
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
        statusNote="Browser-local code & website utilities"
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search developer tools (e.g. html, css, javascript, json, hex, meta tags, gradient, password)..."
        searchAriaLabel="Search Developer & Website Tools"
        groups={DEVELOPER_GROUPS}
        activeGroup={groupFilter}
        onGroupChange={(id) => setGroupFilter(id as 'all' | 'formatters' | 'web' | 'security')}
        sortMode={sortMode}
        onSortChange={setSortMode}
        onBackHome={onBackHome}
        onBrowseCategories={onBrowseCategories}
      />

      {/* Honest Processing & Security Overview */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 grid gap-4 md:grid-cols-3 text-xs">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-slate-900 dark:text-slate-100">
              100% Browser-Local Processing
            </div>
            <p className="text-slate-600 dark:text-slate-400 mt-0.5">
              HTML, CSS, JavaScript (AST-parsed), JSON validation, colours, meta tags, gradients, and password checks execute directly in memory on your device.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-slate-900 dark:text-slate-100">
              Sandboxed Preview Isolation
            </div>
            <p className="text-slate-600 dark:text-slate-400 mt-0.5">
              HTML Previewer renders inside an isolated null-origin iframe (<code className="font-mono">sandbox=&quot;allow-scripts&quot;</code>) without access to LifeHub storage or sessions, and the JS Formatter never executes code.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <Lock className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-slate-900 dark:text-slate-100">
              Zero Password or Private Code Retention
            </div>
            <p className="text-slate-600 dark:text-slate-400 mt-0.5">
              Passwords and source snippets are never persisted to storage, logged, or transmitted. Download formatted files or zipped preview projects anytime.
            </p>
          </div>
        </div>
      </section>

      {/* Favorites & Recently Used */}
      {(favoriteDeveloperTools.length > 0 || recentDeveloperTools.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {favoriteDeveloperTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Favorite Developer Tools
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {favoriteDeveloperTools.slice(0, 4).map((tool) => {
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

          {recentDeveloperTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Recently Used Developer Tools
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {recentDeveloperTools.slice(0, 4).map((tool) => {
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

      {/* Main 9 Tools Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            {DEVELOPER_GROUPS.find((g) => g.id === groupFilter)?.label || 'Developer & Website Tools'}
          </h2>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {filteredTools.length} tools
          </span>
        </div>

        {filteredTools.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No developer tools match &quot;{searchQuery}&quot;. Clear the search to view all 9 tools.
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
