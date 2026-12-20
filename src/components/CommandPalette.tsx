import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Clock,
  HelpCircle,
  Layers,
  Pin,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { CategoryId } from '../types/tools';
import type { WorkspaceSectionId } from '../types/workspace';
import type { HelpTab } from './HelpCentrePage';
import { CATEGORIES, TOOLS } from '../tools/registry';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  executeGlobalSearchAction,
  getDynamicFilterOptions,
  matchesGlobalFilter,
  searchGlobalIndex,
  type GlobalSearchFilter,
  type GlobalSearchItem,
} from '../utils/globalSearch';
import { useGlobalSearchData } from '../utils/useGlobalSearchIndex';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onOpenTool: (toolId: string) => void;
  onOpenCategory: (categoryId: CategoryId) => void;
  onOpenWorkspace: (section?: WorkspaceSectionId) => void;
  onOpenAssistant: () => void;
  onOpenSearchPage: (query: string, filter?: GlobalSearchFilter) => void;
  onOpenHelpCentre?: (tab?: HelpTab) => void;
}

const PaletteRowThumb: React.FC<{ item: GlobalSearchItem }> = ({ item }) => {
  const [failed, setFailed] = useState(false);
  const Icon = item.icon || Layers;

  useEffect(() => {
    setFailed(false);
  }, [item.thumbnailUrl]);

  if (item.thumbnailUrl && !failed) {
    return (
      <div className="h-9 w-9 rounded-xl overflow-hidden border border-slate-200 dark:border-[#2878FF]/30 bg-slate-100 dark:bg-[#081426] shrink-0">
        <img
          src={item.thumbnailUrl}
          alt={item.title}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div className="h-9 w-9 rounded-xl bg-slate-100 dark:bg-[#102442] border border-transparent dark:border-[#2878FF]/25 flex items-center justify-center shrink-0">
      <Icon className="h-4 w-4 text-[#2878FF] dark:text-[#66A3FF] shrink-0" />
    </div>
  );
};

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  onOpenTool,
  onOpenCategory,
  onOpenWorkspace,
  onOpenAssistant,
  onOpenSearchPage,
  onOpenHelpCentre,
}) => {
  const {
    pinnedTools,
    searchHistory,
    recordSearchQuery,
    clearSearchHistory,
    t,
  } = useWorkspace();
  const { index, popularTools, suggestedTerms } = useGlobalSearchData();

  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<GlobalSearchFilter>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setScope('all');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const allMatches = useMemo(() => {
    if (!query.trim()) return [];
    return searchGlobalIndex(index, query, 'relevance').map((e) => e.item);
  }, [index, query]);

  const filterOptions = useMemo(() => getDynamicFilterOptions(allMatches, t), [allMatches, t]);

  useEffect(() => {
    if (query.trim() && filterOptions.length > 0 && !filterOptions.some((f) => f.id === scope)) {
      setScope('all');
    }
  }, [filterOptions, query, scope]);

  const displayedResults = useMemo(() => {
    if (!query.trim()) {
      // Empty query: pinned tools first, then real popular tools
      const seen = new Set<string>();
      const out: GlobalSearchItem[] = [];
      for (const pid of pinnedTools) {
        const match = index.find((it) => it.kind === 'tool' && it.toolId === pid);
        if (match && !seen.has(match.key)) {
          seen.add(match.key);
          out.push(match);
        }
      }
      for (const pt of popularTools) {
        const match = index.find((it) => it.kind === 'tool' && it.toolId === pt.id);
        if (match && !seen.has(match.key)) {
          seen.add(match.key);
          out.push(match);
        }
      }
      return out.slice(0, 10);
    }
    return allMatches.filter((item) => matchesGlobalFilter(item, scope)).slice(0, 18);
  }, [allMatches, index, pinnedTools, popularTools, query, scope]);

  const totalFilteredCount = useMemo(() => {
    if (!query.trim()) return displayedResults.length;
    return allMatches.filter((item) => matchesGlobalFilter(item, scope)).length;
  }, [allMatches, displayedResults.length, query, scope]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, scope]);

  if (!open) return null;

  const openEntry = (item: GlobalSearchItem) => {
    if (query.trim().length >= 2) {
      recordSearchQuery(query);
    }
    executeGlobalSearchAction(item.action, {
      onOpenTool,
      onSelectCategory: onOpenCategory,
      onNavigateWorkspace: onOpenWorkspace,
      onOpenAssistant,
    });
    onClose();
  };

  const openFullResults = () => {
    if (query.trim().length >= 2) {
      recordSearchQuery(query);
    }
    onOpenSearchPage(query.trim(), scope);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (displayedResults.length ? (prev + 1) % displayedResults.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        displayedResults.length ? (prev - 1 + displayedResults.length) % displayedResults.length : 0
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (e.shiftKey && query.trim()) {
        openFullResults();
      } else if (displayedResults[activeIndex]) {
        openEntry(displayedResults[activeIndex]);
      } else if (query.trim()) {
        openFullResults();
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/70 backdrop-blur-sm px-4 pt-12 sm:pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={handleKeyDown}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 dark:border-[#2878FF]/35 bg-white dark:bg-[#081426] shadow-2xl">
        {/* Search Input Row */}
        <div className="flex items-center gap-2.5 border-b border-slate-200 dark:border-[#2878FF]/20 px-4 py-3.5">
          <Search className="h-5 w-5 text-blue-600 dark:text-[#2878FF] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
            className="w-full bg-transparent text-sm sm:text-base text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#AFC4E8]/75 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label={t.commonClear}
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:text-[#AFC4E8] dark:hover:bg-[#172C49]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={openFullResults}
            className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#172C49] px-2.5 py-1.5 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:border-[#2878FF] transition whitespace-nowrap shrink-0"
          >
            {t.searchResultsTitle}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.commonClose}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:text-[#AFC4E8] dark:hover:bg-[#172C49] hover:text-slate-700 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Dynamic Scope Filter Row (only shows filters that apply when searching) */}
        {query.trim() && filterOptions.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-[#2878FF]/20 px-4 py-2 bg-slate-50/70 dark:bg-[#102442]/80">
            <div className="flex flex-wrap items-center gap-1">
              {filterOptions.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScope(tab.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition whitespace-nowrap ${
                    scope === tab.id
                      ? 'bg-gradient-to-r from-[#2878FF] to-[#7654E8] text-white'
                      : 'text-slate-600 dark:text-[#AFC4E8] hover:bg-slate-200/70 dark:hover:bg-[#172C49]'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>
              ))}
            </div>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-[#AFC4E8]/75 font-mono">
              {t.searchShortcutHint}
            </span>
          </div>
        ) : !query.trim() ? (
          <div className="border-b border-slate-100 dark:border-[#2878FF]/20 px-4 py-2.5 bg-slate-50/70 dark:bg-[#102442]/80 space-y-2">
            {searchHistory.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-[#AFC4E8]">
                    <Clock className="h-3 w-3" /> {t.searchRecentSearches}:
                  </span>
                  {searchHistory.slice(0, 5).map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setQuery(term)}
                      className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-white hover:border-[#2878FF]"
                    >
                      {term}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void clearSearchHistory();
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-500 hover:underline"
                >
                  <Trash2 className="h-3 w-3" /> {t.commonClear}
                </button>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-[#AFC4E8]">
                {t.popularSearches}:
              </span>
              {suggestedTerms.slice(0, 6).map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setQuery(term)}
                  className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-[#AFC4E8] hover:border-[#2878FF] hover:text-slate-900 dark:hover:text-white"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto divide-y divide-slate-100 dark:divide-[#2878FF]/15">
          {query.trim() && displayedResults.length === 0 ? (
            <div className="px-6 py-10 text-center space-y-3">
              <Sparkles className="h-6 w-6 text-slate-400 mx-auto" />
              <p className="text-sm text-slate-600 dark:text-[#AFC4E8]">
                {t.searchNoResultsTitle} — “{query}”
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="rounded-xl border border-slate-200 dark:border-[#2878FF]/30 px-3.5 py-1.5 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:border-[#2878FF]"
              >
                {t.commonClear}
              </button>
            </div>
          ) : (
            <>
              {!query.trim() && (
                <div className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-[#AFC4E8]/75 bg-slate-50/40 dark:bg-[#081426]">
                  {pinnedTools.length > 0 ? `${t.pinnedDockHeading} · ${t.popularTools}` : `${t.popularTools} (${TOOLS.length} · ${CATEGORIES.length})`}
                </div>
              )}
              {displayedResults.map((entry, idx) => {
                const isActive = idx === activeIndex;
                const isPinned = entry.kind === 'tool' && entry.toolId && pinnedTools.includes(entry.toolId);
                return (
                  <button
                    key={entry.key}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => openEntry(entry)}
                    className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-start transition ${
                      isActive
                        ? 'bg-blue-50 dark:bg-[#172C49]'
                        : 'hover:bg-slate-50 dark:hover:bg-[#102442]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PaletteRowThumb item={entry} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          <span className="truncate">{entry.title}</span>
                          <span className="text-[11px] font-normal text-[#2878FF] dark:text-[#66A3FF] shrink-0">
                            {entry.typeLabel}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-[#AFC4E8] truncate">
                          {entry.description}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isPinned && <Pin className="h-3.5 w-3.5 text-[#2878FF]" />}
                      <ArrowRight
                        className={`h-4 w-4 transition rtl:rotate-180 ${
                          isActive ? 'text-blue-600 dark:text-blue-400 translate-x-0.5' : 'text-slate-400'
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </>
          )}
        </div>

        {/* Footer Action to View Full Results Page */}
        {query.trim() ? (
          <div className="border-t border-slate-200 dark:border-[#2878FF]/20 bg-slate-50/90 dark:bg-[#102442]/90 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-[#AFC4E8] tabular-nums">
              {totalFilteredCount}
            </span>
            <div className="flex items-center gap-3">
              {onOpenHelpCentre && (
                <button
                  type="button"
                  onClick={() => {
                    const qLower = query.trim().toLowerCase();
                    const tab: HelpTab =
                      qLower.includes('tutorial') || qLower.includes('guide')
                        ? 'tutorials'
                        : qLower.includes('error') || qLower.includes('fix') || qLower.includes('issue')
                        ? 'troubleshooting'
                        : qLower.includes('contact') || qLower.includes('support') || qLower.includes('feedback')
                        ? 'support'
                        : 'all';
                    onOpenHelpCentre(tab);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-[#AFC4E8] hover:text-[#2878FF]"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>{t.navHelp}</span>
                </button>
              )}
              <button
                type="button"
                onClick={openFullResults}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
              >
                <span>{t.viewAll}</span>
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </button>
            </div>
          </div>
        ) : (
          onOpenHelpCentre && (
            <div className="border-t border-slate-200 dark:border-[#2878FF]/20 bg-slate-50/90 dark:bg-[#102442]/90 px-4 py-2 flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 dark:text-[#AFC4E8]">{t.helpTitle}</span>
              <button
                type="button"
                onClick={() => {
                  onOpenHelpCentre('all');
                  onClose();
                }}
                className="inline-flex items-center gap-1 font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>{t.navHelp}</span>
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
};
