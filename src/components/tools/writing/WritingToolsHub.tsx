import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Cpu,
  Globe,
  Sparkles,
} from 'lucide-react';
import type { CategoryDefinition, ToolDefinition } from '../../../types/tools';
import type { WritingToolId } from '../../../types/writing';
import { TOOLS } from '../../../tools/registry';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { setPendingWritingLaunch } from '../../../utils/writingStorage';
import {
  fetchWritingServerStatus,
  type WritingServerStatus,
} from '../../../utils/writingAiClient';
import { ToolCard } from '../../ToolCard';
import { SharedWritingWorkspace } from './SharedWritingWorkspace';
import {
  CategoryHeroShell,
  sortCategoryTools,
  type CategorySortMode,
} from '../../categories/CategoryMarketplaceShared';

interface WritingToolsHubProps {
  category: CategoryDefinition;
  onBackHome: () => void;
  onBrowseCategories?: () => void;
  onOpenTool: (toolId: string) => void;
}

const WRITING_GROUPS: Array<{
  id: 'all' | 'editing' | 'social' | 'letters' | 'language';
  label: string;
  ids: string[];
}> = [
  { id: 'all', label: 'All Writing Tools (13)', ids: [] },
  {
    id: 'editing',
    label: 'Editing & Analysis',
    ids: ['text-formatter', 'word-counter', 'grammar-checker', 'paragraph-summarizer', 'sentence-rewriter'],
  },
  {
    id: 'social',
    label: 'Captions & Hashtags',
    ids: ['caption-generator', 'hashtag-generator'],
  },
  {
    id: 'letters',
    label: 'Emails, Letters & Stories',
    ids: ['professional-email-generator', 'cover-letter-maker', 'letter-generator', 'story-writer'],
  },
  {
    id: 'language',
    label: 'Translation & Vocabulary',
    ids: ['text-translator', 'vocabulary-builder'],
  },
];

export const WritingToolsHub: React.FC<WritingToolsHubProps> = ({
  category,
  onBackHome,
  onBrowseCategories,
  onOpenTool,
}) => {
  const { favorites, recentTools, language } = useWorkspace();
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<
    'all' | 'editing' | 'social' | 'letters' | 'language'
  >('all');
  const [sortMode, setSortMode] = useState<CategorySortMode>('default');
  const [serverStatus, setServerStatus] = useState<WritingServerStatus | null>(null);

  useEffect(() => {
    fetchWritingServerStatus().then(setServerStatus);
  }, []);

  const allCategoryTools = useMemo(() => TOOLS.filter((t) => t.category === 'writing'), []);

  const toolMap = useMemo(() => {
    const map = new Map<string, ToolDefinition>();
    allCategoryTools.forEach((t) => map.set(t.id, t));
    return map;
  }, [allCategoryTools]);

  const favoriteWritingTools = useMemo(
    () => favorites.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [favorites, toolMap]
  );

  const recentWritingTools = useMemo(
    () => recentTools.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [recentTools, toolMap]
  );

  const filteredTools = useMemo(() => {
    const grp = WRITING_GROUPS.find((g) => g.id === groupFilter);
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

  const handleOpenInTool = (targetToolId: string, content: string, title: string) => {
    setPendingWritingLaunch({
      toolId: targetToolId as WritingToolId,
      content,
      title,
    });
    onOpenTool(targetToolId);
  };

  return (
    <div className="space-y-10">
      <CategoryHeroShell
        category={category}
        toolCount={allCategoryTools.length}
        statusNote="Shared draft workspace"
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search writing tools (e.g. grammar, summarize, email, cover letter, translate, vocabulary)..."
        searchAriaLabel="Search Writing & Language Tools"
        groups={WRITING_GROUPS}
        activeGroup={groupFilter}
        onGroupChange={(id) =>
          setGroupFilter(id as 'all' | 'editing' | 'social' | 'letters' | 'language')
        }
        sortMode={sortMode}
        onSortChange={setSortMode}
        onBackHome={onBackHome}
        onBrowseCategories={onBrowseCategories}
      />

      {/* Honest Processing & API Capability Overview */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 grid gap-4 md:grid-cols-3 text-xs">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-slate-900 dark:text-slate-100">
              100% Built-In & Offline Ready
            </div>
            <p className="text-slate-600 dark:text-slate-400 mt-0.5">
              Text Formatter, Word Counter, Local Grammar Rules, Extractive Summarizer, Captions, Hashtags, Emails, Cover Letters, Letters, Rewriter, Vocabulary Builder & Workspace run directly without keys.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <Globe className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-slate-900 dark:text-slate-100">
              Free Public APIs (No Account Key Required)
            </div>
            <p className="text-slate-600 dark:text-slate-400 mt-0.5">
              Grammar Deep Check (LanguageTool Public API) and 26-language Text Translator (MyMemory API) work via server proxy whenever online.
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
                ? 'Optional AI enhancement is active in Summarizer, Grammar Checker, Story Writer, Rewriter, and Translator.'
                : 'Running entirely on deterministic local engines & free public APIs. Add a server GEMINI_API_KEY anytime to unlock optional generative AI actions.'}
            </p>
          </div>
        </div>
      </section>

      {/* Favorites & Recently Used */}
      {(favoriteWritingTools.length > 0 || recentWritingTools.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {favoriteWritingTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Favorite Writing Tools
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {favoriteWritingTools.slice(0, 4).map((tool) => {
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

          {recentWritingTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Recently Used Writing Tools
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {recentWritingTools.slice(0, 4).map((tool) => {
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

      {/* Main 13 Tools Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            {WRITING_GROUPS.find((g) => g.id === groupFilter)?.label || 'Writing & Language Tools'}
          </h2>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {filteredTools.length} tools
          </span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} onOpen={onOpenTool} />
          ))}
        </div>
      </section>

      {/* Shared Writing Workspace */}
      <SharedWritingWorkspace onOpenInTool={handleOpenInTool} />
    </div>
  );
};
