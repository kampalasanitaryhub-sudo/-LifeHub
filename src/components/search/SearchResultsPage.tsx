import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  ArrowUpRight,
  Clock,
  FolderOpen,
  Heart,
  Layers,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { CategoryId } from '../../types/tools';
import type { WorkspaceSectionId } from '../../types/workspace';
import { useWorkspace } from '../../context/WorkspaceContext';
import { getCategoryById } from '../../tools/registry';
import { getLocalizedCategory, getLocalizedTool } from '../../i18n/catalogTranslations';
import {
  executeGlobalSearchAction,
  getDynamicFilterOptions,
  matchesGlobalFilter,
  searchGlobalIndex,
  type GlobalSearchFilter,
  type GlobalSearchItem,
  type GlobalSearchSort,
} from '../../utils/globalSearch';
import { useGlobalSearchData } from '../../utils/useGlobalSearchIndex';

interface SearchResultsPageProps {
  initialQuery: string;
  initialFilter?: GlobalSearchFilter;
  initialSort?: GlobalSearchSort;
  onSyncUrlParams: (q: string, filter: GlobalSearchFilter, sort: GlobalSearchSort) => void;
  onBackHome: () => void;
  onOpenTool: (toolId: string) => void;
  onSelectCategory: (categoryId: CategoryId) => void;
  onBrowseCategories: () => void;
  onNavigateWorkspace: (section?: WorkspaceSectionId) => void;
  onOpenAssistant: () => void;
  onOpenCommandPalette: () => void;
}

const SearchThumbnail: React.FC<{ item: GlobalSearchItem }> = ({ item }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const Icon = item.icon || Layers;

  useEffect(() => {
    setImgFailed(false);
  }, [item.thumbnailUrl]);

  if (item.thumbnailUrl && !imgFailed) {
    return (
      <div className="h-12 w-12 rounded-xl overflow-hidden border border-slate-200 dark:border-[#2878FF]/30 bg-slate-100 dark:bg-[#081426] shrink-0">
        <img
          src={item.thumbnailUrl}
          alt={item.title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div className="h-12 w-12 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-100 dark:bg-[#102442] flex items-center justify-center shrink-0">
      <Icon className="h-5 w-5 text-[#2878FF] dark:text-[#66A3FF]" />
    </div>
  );
};

export const SearchResultsPage: React.FC<SearchResultsPageProps> = ({
  initialQuery,
  initialFilter = 'all',
  initialSort = 'relevance',
  onSyncUrlParams,
  onBackHome,
  onOpenTool,
  onSelectCategory,
  onBrowseCategories,
  onNavigateWorkspace,
  onOpenAssistant,
  onOpenCommandPalette,
}) => {
  const {
    language,
    t,
    favorites,
    toggleFavorite,
    searchHistory,
    recordSearchQuery,
    removeSearchHistoryItem,
    clearSearchHistory,
  } = useWorkspace();

  const { index, popularTools, suggestedTerms } = useGlobalSearchData();

  const [query, setQuery] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<GlobalSearchFilter>(initialFilter);
  const [sortMode, setSortMode] = useState<GlobalSearchSort>(initialSort);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Sync incoming hash query updates
  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setActiveFilter(initialFilter);
  }, [initialFilter]);

  useEffect(() => {
    setSortMode(initialSort);
  }, [initialSort]);

  // All matched results across tools, categories, workspace & favourites
  const allMatches = useMemo(() => {
    if (!query.trim()) return [];
    return searchGlobalIndex(index, query, sortMode).map((entry) => entry.item);
  }, [index, query, sortMode]);

  // Dynamic filters containing ONLY non-empty result groups
  const filterOptions = useMemo(() => getDynamicFilterOptions(allMatches, t), [allMatches, t]);

  // Ensure activeFilter stays valid as query results change dynamically
  useEffect(() => {
    if (filterOptions.length > 0 && !filterOptions.some((f) => f.id === activeFilter)) {
      setActiveFilter('all');
    }
  }, [activeFilter, filterOptions]);

  const filteredMatches = useMemo(
    () => allMatches.filter((item) => matchesGlobalFilter(item, activeFilter)),
    [activeFilter, allMatches]
  );

  const handleApplyQuery = (nextQuery: string, saveToHistory = false) => {
    setQuery(nextQuery);
    onSyncUrlParams(nextQuery, activeFilter, sortMode);
    if (saveToHistory && nextQuery.trim().length >= 2) {
      recordSearchQuery(nextQuery);
    }
  };

  const handleOpenItem = (item: GlobalSearchItem) => {
    if (query.trim().length >= 2) {
      recordSearchQuery(query);
    }
    executeGlobalSearchAction(item.action, {
      onOpenTool,
      onSelectCategory,
      onNavigateWorkspace,
      onOpenAssistant,
    });
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header & Back Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>{t.backHome}</span>
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
            {t.searchResultsTitle}
          </h1>
          <p className="text-sm text-slate-600 dark:text-[#AFC4E8]">
            {t.searchModalSubtitle} (<span className="tabular-nums font-semibold">{index.length}</span>)
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#172C49] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF] transition"
        >
          <Search className="h-3.5 w-3.5 text-[#2878FF] dark:text-[#66A3FF]" />
          <span>{t.commandPaletteBtn}</span>
          <span className="hidden sm:inline font-mono text-[11px] text-slate-400 dark:text-[#AFC4E8]">
            Ctrl+K
          </span>
        </button>
      </div>

      {/* Main Search Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim().length >= 2) {
            recordSearchQuery(query);
          }
          onSyncUrlParams(query, activeFilter, sortMode);
        }}
        className="flex items-center gap-2 rounded-2xl border border-slate-300 dark:border-[#2878FF]/40 bg-white dark:bg-[#102442] px-4 shadow-sm focus-within:ring-2 focus-within:ring-[#2878FF]"
      >
        <Search className="h-5 w-5 text-[#2878FF] dark:text-[#66A3FF] shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => handleApplyQuery(e.target.value, false)}
          placeholder={t.searchPlaceholder}
          aria-label={t.searchPlaceholder}
          className="w-full bg-transparent py-3.5 sm:py-4 text-sm sm:text-base text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#AFC4E8]/75 focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setActiveFilter('all');
              onSyncUrlParams('', 'all', sortMode);
              inputRef.current?.focus();
            }}
            aria-label={t.commonClear}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-[#172C49] hover:text-slate-700 dark:hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <button
          type="submit"
          className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 transition shrink-0"
        >
          {t.commonSearch}
        </button>
      </form>

      {/* Active Query Results View */}
      {query.trim() ? (
        <div className="space-y-5">
          {allMatches.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#2878FF]/20 pb-4">
              {/* Dynamic Relevance Filters (only shown when matches exist) */}
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="tablist"
                aria-label="Filter search results"
              >
                {filterOptions.map((opt) => {
                  const selected = activeFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => {
                        setActiveFilter(opt.id);
                        onSyncUrlParams(query, opt.id, sortMode);
                      }}
                      className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                        selected
                          ? 'bg-gradient-to-r from-[#2878FF] to-[#7654E8] text-white shadow-sm'
                          : 'border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49]/85 text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF] hover:text-slate-950 dark:hover:text-white'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span
                        className={`tabular-nums text-[11px] ${
                          selected ? 'text-white/90' : 'text-slate-400 dark:text-[#AFC4E8]/80'
                        }`}
                      >
                        {opt.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Sort Control */}
              <div className="flex items-center gap-2 shrink-0">
                <ArrowUpDown className="h-3.5 w-3.5 text-slate-400 dark:text-[#AFC4E8]" />
                <select
                  id="global-search-sort"
                  aria-label={t.searchSortRelevance}
                  value={sortMode}
                  onChange={(e) => {
                    const nextSort = e.target.value as GlobalSearchSort;
                    setSortMode(nextSort);
                    onSyncUrlParams(query, activeFilter, nextSort);
                  }}
                  className="rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#172C49] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#2878FF]"
                >
                  <option value="relevance">{t.searchSortRelevance}</option>
                  <option value="alpha">{t.searchSortAz}</option>
                </select>
              </div>
            </div>
          )}

          {/* No Results Helpful Empty State */}
          {filteredMatches.length === 0 ? (
            <div className="lh-card rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/90 p-8 sm:p-10 text-center space-y-5">
              <div className="h-12 w-12 mx-auto rounded-2xl bg-blue-50 dark:bg-[#102442] border border-blue-200 dark:border-[#2878FF]/30 flex items-center justify-center">
                <Search className="h-6 w-6 text-[#2878FF] dark:text-[#66A3FF]" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                  {t.searchNoResultsTitle}: “{query}”
                </h2>
                <p className="text-sm text-slate-600 dark:text-[#AFC4E8]">
                  {t.searchNoResultsHint}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setActiveFilter('all');
                    onSyncUrlParams('', 'all', sortMode);
                    inputRef.current?.focus();
                  }}
                  className="rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-4 py-2.5 text-xs font-semibold text-white hover:brightness-110 transition"
                >
                  {t.commonClear}
                </button>
                <button
                  type="button"
                  onClick={onBrowseCategories}
                  className="rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442] px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF] transition"
                >
                  {t.viewDirectory}
                </button>
              </div>
              <div className="pt-2 border-t border-slate-200/80 dark:border-[#2878FF]/15 flex flex-wrap items-center justify-center gap-1.5">
                <span className="text-xs text-slate-500 dark:text-[#AFC4E8] me-1">{t.popularSearches}:</span>
                {suggestedTerms.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => handleApplyQuery(term, true)}
                    className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF] hover:text-slate-950 dark:hover:text-white transition"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#AFC4E8]">
                <span>
                  <strong className="tabular-nums text-slate-800 dark:text-white">{filteredMatches.length}</strong>{' '}
                  · “{query.trim()}”
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredMatches.map((item) => {
                  const isToolFav = item.kind === 'tool' && item.toolId ? favorites.includes(item.toolId) : false;
                  return (
                    <div
                      key={item.key}
                      className="lh-card group flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/90 p-5 hover:border-[#2878FF] transition"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <SearchThumbnail item={item} />
                            <div className="min-w-0">
                              <h3 className="text-sm sm:text-base font-bold text-slate-950 dark:text-white truncate">
                                {item.title}
                              </h3>
                              <p className="text-xs font-medium text-[#2878FF] dark:text-[#66A3FF] truncate">
                                {item.typeLabel}
                              </p>
                            </div>
                          </div>

                          {item.kind === 'tool' && item.toolId && (
                            <button
                              type="button"
                              onClick={() => toggleFavorite(item.toolId!)}
                              aria-label={isToolFav ? `Remove ${item.title} from favourites` : `Add ${item.title} to favourites`}
                              className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl border transition shrink-0 ${
                                isToolFav
                                  ? 'border-rose-200 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/40 text-rose-500'
                                  : 'border-slate-200 dark:border-[#2878FF]/20 text-slate-400 hover:text-rose-500 hover:border-rose-300'
                              }`}
                            >
                              <Heart className={`h-4 w-4 ${isToolFav ? 'fill-current' : ''}`} />
                            </button>
                          )}
                        </div>

                        <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-[#AFC4E8] line-clamp-2">
                          {item.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#2878FF]/15">
                        <span className="text-[11px] text-slate-400 dark:text-[#AFC4E8]/75">
                          {item.kind === 'tool'
                            ? t.searchTypeTool
                            : item.kind === 'category'
                            ? t.searchTypeCategory
                            : item.kind === 'project'
                            ? t.searchTypeProject
                            : item.kind === 'document'
                            ? t.searchTypeDocument
                            : item.kind === 'design'
                            ? t.searchTypeDesign
                            : item.kind === 'task'
                            ? t.searchTypeTask
                            : item.kind === 'folder'
                            ? t.searchTypeFolder
                            : item.kind === 'cloudfile'
                            ? t.searchTypeCloudFile
                            : t.searchTypeAi}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleOpenItem(item)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 transition"
                        >
                          <span>{t.commonOpen}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Empty Query Discovery View: Recent Search History + Suggested Terms + Popular Tools */
        <div className="space-y-8">
          {searchHistory.length > 0 && (
            <section className="lh-card rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/90 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#2878FF] dark:text-[#66A3FF]" />
                  <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
                    {t.searchRecentSearches}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void clearSearchHistory();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t.searchClearHistory}</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {searchHistory.map((term) => (
                  <div
                    key={term}
                    className="inline-flex items-center rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#102442] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => handleApplyQuery(term, true)}
                      className="px-3 py-2 text-xs font-semibold text-slate-800 dark:text-white hover:text-[#2878FF] dark:hover:text-[#66A3FF] transition"
                    >
                      {term}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void removeSearchHistoryItem(term);
                      }}
                      aria-label={`${t.commonDelete} ${term}`}
                      className="pe-2.5 ps-1 py-2 text-slate-400 hover:text-rose-500 transition"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Suggested Searches */}
          <section className="space-y-3">
            <h2 className="font-display text-base font-bold text-slate-950 dark:text-white">
              {t.popularSearches}
            </h2>
            <div className="flex flex-wrap gap-2">
              {suggestedTerms.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => handleApplyQuery(term, true)}
                  className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF] hover:text-slate-950 dark:hover:text-white transition"
                >
                  {term}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  onNavigateWorkspace();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-3.5 py-2 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:border-[#2878FF] transition"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                <span>{t.navWorkspace}</span>
              </button>
            </div>
          </section>

          {/* Popular Tools */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#7654E8] dark:text-[#A78FFF]" />
                <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                  {t.popularTools}
                </h2>
              </div>
              <button
                type="button"
                onClick={onBrowseCategories}
                className="text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
              >
                {t.viewDirectory} →
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {popularTools.map((tool) => {
                const Icon = tool.icon;
                const rawCat = getCategoryById(tool.category);
                const locCat = rawCat ? getLocalizedCategory(rawCat, language) : undefined;
                const locTool = getLocalizedTool(tool, language);
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => onOpenTool(tool.id)}
                    className="lh-card text-start rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/90 p-4 hover:border-[#2878FF] transition flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2.5">
                      <div className="h-10 w-10 rounded-xl bg-slate-100 dark:bg-[#102442] border border-slate-200 dark:border-[#2878FF]/25 flex items-center justify-center">
                        <Icon className="h-5 w-5 text-[#2878FF] dark:text-[#66A3FF]" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-950 dark:text-white">
                          {locTool.name}
                        </div>
                        <div className="text-xs text-[#2878FF] dark:text-[#66A3FF]">
                          {locCat?.shortName || tool.category}
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-[#AFC4E8] line-clamp-2">
                        {locTool.shortDescription}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF]">
                      <span>{t.commonOpen}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
