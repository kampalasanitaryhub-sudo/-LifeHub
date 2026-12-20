import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Layers, Search, Share2, Sparkles, X } from 'lucide-react';
import { CATEGORIES, getCategoryById, TOOLS } from '../../tools/registry';
import type { CategoryDefinition, CategoryId } from '../../types/tools';
import { useWorkspace } from '../../context/WorkspaceContext';
import { getLocalizedCategory, getLocalizedTool } from '../../i18n/catalogTranslations';
import { buildCategorySharePayload } from '../../utils/shareUtils';
import { ToolCard } from '../ToolCard';
import { AdUnit } from '../ads/AdUnit';

interface CategoriesDirectoryPageProps {
  onSelectCategory: (categoryId: CategoryId) => void;
  onOpenTool: (toolId: string) => void;
  onBackHome: () => void;
}

type DirectoryFilterId = 'all' | 'work' | 'creative' | 'learning' | 'everyday';

const DIRECTORY_FILTER_DEFS: Array<{
  id: DirectoryFilterId;
  labelKey: 'categoryGroupAll' | 'categoryGroupWork' | 'categoryGroupCreative' | 'categoryGroupStudy' | 'categoryGroupDev';
  categories?: CategoryId[];
}> = [
  { id: 'all', labelKey: 'categoryGroupAll' },
  {
    id: 'work',
    labelKey: 'categoryGroupWork',
    categories: ['business', 'career', 'pdf'],
  },
  {
    id: 'creative',
    labelKey: 'categoryGroupCreative',
    categories: ['image', 'design', 'wallpaper', 'social'],
  },
  {
    id: 'learning',
    labelKey: 'categoryGroupStudy',
    categories: ['writing', 'study'],
  },
  {
    id: 'everyday',
    labelKey: 'categoryGroupDev',
    categories: ['developer', 'everyday', 'entertainment'],
  },
];

export const CategoriesDirectoryPage: React.FC<CategoriesDirectoryPageProps> = ({
  onSelectCategory,
  onOpenTool,
  onBackHome,
}) => {
  const { language, t, dashboardPrefs, openShareModal } = useWorkspace();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<DirectoryFilterId>('all');

  const directoryFilters = useMemo(
    () =>
      DIRECTORY_FILTER_DEFS.map((f) => ({
        id: f.id,
        label: t[f.labelKey],
        categories: f.categories,
      })),
    [t]
  );

  const toolCountsByCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const tool of TOOLS) {
      counts[tool.category] = (counts[tool.category] || 0) + 1;
    }
    return counts;
  }, []);

  // Featured / Popular category driven by genuine usage counts when present, otherwise curated fallback
  const featuredCategoryInfo = useMemo<{
    category: CategoryDefinition;
    reason: string;
    usageCount: number;
  }>(() => {
    const categoryUsage: Partial<Record<CategoryId, number>> = {};
    for (const tool of TOOLS) {
      const opens = dashboardPrefs.toolUsageCounts[tool.id] || 0;
      if (opens > 0) {
        categoryUsage[tool.category] = (categoryUsage[tool.category] || 0) + opens;
      }
    }

    let topCatId: CategoryId | null = null;
    let topUsage = 0;
    for (const cat of CATEGORIES) {
      const count = categoryUsage[cat.id] || 0;
      if (count > topUsage) {
        topUsage = count;
        topCatId = cat.id;
      }
    }

    const chosenRaw =
      (topCatId ? getCategoryById(topCatId) : undefined) ||
      getCategoryById('business') ||
      CATEGORIES[0];

    return {
      category: getLocalizedCategory(chosenRaw, language),
      reason:
        topUsage > 0
          ? t.recommendedTools
          : t.featuredToolsHeading,
      usageCount: topUsage,
    };
  }, [dashboardPrefs.toolUsageCounts, language, t.featuredToolsHeading, t.recommendedTools]);

  const featuredSampleTools = useMemo(
    () =>
      TOOLS.filter((item) => item.category === featuredCategoryInfo.category.id).slice(0, 3),
    [featuredCategoryInfo.category.id]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleCategories = useMemo(() => {
    const filterMeta = directoryFilters.find((f) => f.id === activeFilter);
    return CATEGORIES.filter((rawCat) => {
      if (filterMeta?.categories && !filterMeta.categories.includes(rawCat.id)) {
        return false;
      }
      if (!normalizedQuery) return true;

      const locCat = getLocalizedCategory(rawCat, language);
      const catText = `${locCat.name} ${locCat.shortName} ${locCat.description} ${rawCat.name}`.toLowerCase();
      if (catText.includes(normalizedQuery)) return true;

      // Also include categories whose tools match the query
      return TOOLS.some((tool) => {
        if (tool.category !== rawCat.id) return false;
        const locTool = getLocalizedTool(tool, language);
        const hay = `${locTool.name} ${locTool.shortDescription} ${tool.name} ${tool.keywords.join(' ')}`.toLowerCase();
        return hay.includes(normalizedQuery);
      });
    });
  }, [activeFilter, directoryFilters, language, normalizedQuery]);

  const matchingTools = useMemo(() => {
    if (!normalizedQuery) return [];
    const filterMeta = directoryFilters.find((f) => f.id === activeFilter);
    const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
    return TOOLS.filter((tool) => {
      if (filterMeta?.categories && !filterMeta.categories.includes(tool.category)) {
        return false;
      }
      const locTool = getLocalizedTool(tool, language);
      const rawCat = getCategoryById(tool.category);
      const locCat = rawCat ? getLocalizedCategory(rawCat, language) : undefined;
      const hay = `${locTool.name} ${locTool.shortDescription} ${tool.name} ${locCat?.name ?? ''} ${tool.keywords.join(' ')}`.toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    });
  }, [activeFilter, directoryFilters, language, normalizedQuery]);

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Header Hero */}
      <section className="lh-card relative overflow-hidden rounded-3xl border border-slate-200/90 dark:border-[#2878FF]/30 bg-gradient-to-br from-white via-blue-50/40 to-violet-50/40 dark:from-[#081426] dark:via-[#102442] dark:to-[#161945] p-5 sm:p-8 space-y-6 shadow-sm dark:shadow-[0_24px_60px_-28px_rgba(40,120,255,0.28)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rounded-full bg-[#2878FF]/10 dark:bg-[#2878FF]/18 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-6 h-64 w-64 rounded-full bg-[#7654E8]/10 dark:bg-[#7654E8]/18 blur-3xl"
        />

        <div className="relative z-10 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              <span>{t.backHome}</span>
            </button>
            <div className="text-xs font-medium text-slate-600 dark:text-[#AFC4E8] tabular-nums">
              {CATEGORIES.length} {t.navCategories} · {TOOLS.length} {t.toolsCountSuffix}
            </div>
          </div>

          <div className="space-y-2 max-w-2xl">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white text-balance">
              {t.categoriesDirectoryTitle}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-[#AFC4E8] leading-relaxed">
              {t.categoriesDirectoryDesc}
            </p>
          </div>

          {/* Cross-Marketplace Search Bar */}
          <div className="relative max-w-2xl">
            <Search className="h-4 w-4 text-[#2878FF] dark:text-[#66A3FF] absolute start-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.filterCategoriesPlaceholder}
              aria-label={t.filterCategoriesPlaceholder}
              className="w-full rounded-2xl border border-slate-200 dark:border-[#2878FF]/35 bg-white dark:bg-[#081426]/90 ps-11 pe-10 py-3.5 text-sm sm:text-base text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#AFC4E8]/75 focus:outline-none focus:ring-2 focus:ring-[#2878FF]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t.commonClear}
                className="absolute end-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Category Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {directoryFilters.map((flt) => {
              const active = activeFilter === flt.id;
              return (
                <button
                  key={flt.id}
                  type="button"
                  onClick={() => setActiveFilter(flt.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition whitespace-nowrap border ${
                    active
                      ? 'bg-gradient-to-r from-[#2878FF] to-[#7654E8] text-white border-transparent shadow-sm'
                      : 'border-slate-200 dark:border-[#2878FF]/25 bg-white/85 dark:bg-[#172C49]/85 text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF] hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {flt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured / Popular Category Spotlight (when not actively filtering search away) */}
      {!normalizedQuery && activeFilter === 'all' && (
        <section
          aria-label="Featured Category"
          className="lh-card overflow-hidden rounded-3xl border border-slate-200/90 dark:border-[#2878FF]/30 bg-gradient-to-r from-white via-blue-50/35 to-violet-50/40 dark:from-[#102442] dark:via-[#172C49] dark:to-[#1B2252] p-5 sm:p-7 shadow-sm dark:shadow-[0_18px_40px_-22px_rgba(2,8,22,0.85)]"
        >
          <div className="grid gap-6 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 space-y-3 min-w-0">
              <div className="inline-flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF]">
                <Sparkles className="h-4 w-4 text-[#7654E8] dark:text-[#A78FFF]" />
                <span>{featuredCategoryInfo.reason}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-slate-500 dark:text-[#AFC4E8]">
                  {toolCountsByCategory[featuredCategoryInfo.category.id] || 0} {t.toolsCountSuffix}
                </span>
              </div>

              <div className="flex items-start gap-3.5 min-w-0">
                {(() => {
                  const FeaturedIcon = featuredCategoryInfo.category.icon;
                  return (
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2878FF] to-[#7654E8] text-white shrink-0 shadow-[0_10px_24px_-8px_rgba(40,120,255,0.6)]">
                      <FeaturedIcon className="h-6 w-6" />
                    </div>
                  );
                })()}
                <div className="space-y-1 min-w-0">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-950 dark:text-white">
                    {featuredCategoryInfo.category.name}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8] leading-relaxed max-w-2xl">
                    {featuredCategoryInfo.category.description}
                  </p>
                </div>
              </div>

              <div className="pt-1 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onSelectCategory(featuredCategoryInfo.category.id)}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] hover:brightness-110 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm transition"
                >
                  <span>{featuredCategoryInfo.category.name}</span>
                  <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openShareModal(
                      buildCategorySharePayload(
                        featuredCategoryInfo.category.id,
                        featuredCategoryInfo.category.name,
                        featuredCategoryInfo.category.description
                      )
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442] px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF] hover:text-[#2878FF] transition"
                >
                  <Share2 className="h-4 w-4" />
                  <span>{t.shareCategoryLabel}</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 grid gap-2.5 min-w-0">
              {featuredSampleTools.map((tool) => {
                const ToolIcon = tool.icon;
                const locTool = getLocalizedTool(tool, language);
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => onOpenTool(tool.id)}
                    className="w-full min-w-0 flex items-center justify-between gap-3 rounded-xl border border-slate-200/85 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#081426]/75 px-3.5 py-2.5 text-start hover:border-[#2878FF] transition"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 dark:bg-[#172C49] text-[#2878FF] dark:text-[#66A3FF] shrink-0">
                        <ToolIcon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {locTool.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-[#AFC4E8] truncate">
                          {locTool.shortDescription}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400 dark:text-[#AFC4E8] shrink-0 rtl:rotate-180" />
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {!normalizedQuery && (
        <AdUnit placement="categoriesDirectoryBanner" variant="in-feed" />
      )}

      {/* Matching Categories Grid */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-[#2878FF] dark:text-[#66A3FF]" />
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              {normalizedQuery
                ? `${t.searchFilterCategories} (${visibleCategories.length})`
                : activeFilter === 'all'
                ? `${t.allCategoriesHeading} (${CATEGORIES.length})`
                : `${directoryFilters.find((f) => f.id === activeFilter)?.label} (${visibleCategories.length})`}
            </h2>
          </div>
          {(normalizedQuery || activeFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveFilter('all');
              }}
              className="text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
            >
              {t.commonClear}
            </button>
          )}
        </div>

        {visibleCategories.length === 0 ? (
          <div className="lh-card rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/90 p-8 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-[#AFC4E8]">
              {t.noCategoriesMatch}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveFilter('all');
              }}
              className="rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-4 py-2 text-xs font-semibold text-white"
            >
              {t.categoryGroupAll}
            </button>
          </div>
        ) : (
          <div className="grid gap-3.5 sm:gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
            {visibleCategories.map((rawCat, index) => {
              const cat = getLocalizedCategory(rawCat, language);
              const Icon = cat.icon;
              const count = toolCountsByCategory[cat.id] || 0;
              const isVioletAccent = index % 2 === 1;
              return (
                <div
                  key={cat.id}
                  className="lh-card group rounded-2xl border border-slate-200/90 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/95 p-3.5 sm:p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#2878FF]/70 shadow-sm dark:shadow-[0_14px_30px_-16px_rgba(2,8,22,0.88)] flex flex-col justify-between gap-3.5"
                >
                  <button
                    type="button"
                    onClick={() => onSelectCategory(cat.id)}
                    className="text-start space-y-2.5 focus:outline-none"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-xl border transition-colors ${
                          isVioletAccent
                            ? 'bg-indigo-50 dark:bg-[#102442] border-indigo-200/70 dark:border-[#7654E8]/35 text-[#7654E8] dark:text-[#A78FFF]'
                            : 'bg-blue-50 dark:bg-[#102442] border-blue-200/70 dark:border-[#2878FF]/35 text-[#2878FF] dark:text-[#66A3FF]'
                        }`}
                      >
                        <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                      </div>
                      <span className="text-[11px] sm:text-xs font-mono text-slate-500 dark:text-[#AFC4E8] tabular-nums">
                        {count} {t.toolsCountSuffix}
                      </span>
                    </div>

                    <div className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-[#2878FF] dark:group-hover:text-[#66A3FF] transition-colors leading-snug">
                      {cat.name}
                    </div>

                    <p className="text-[11px] sm:text-xs text-slate-600 dark:text-[#AFC4E8] line-clamp-3 leading-relaxed">
                      {cat.description}
                    </p>
                  </button>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onSelectCategory(cat.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
                    >
                      <span>{t.openCategoryLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openShareModal(
                          buildCategorySharePayload(cat.id, cat.name, cat.description)
                        )
                      }
                      aria-label={`${t.shareCategoryLabel}: ${cat.name}`}
                      title={t.shareCategoryLabel}
                      className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] p-1.5 text-slate-500 dark:text-[#AFC4E8] hover:border-[#2878FF] hover:text-[#2878FF] dark:hover:text-[#66A3FF] transition"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Live Tool Search Results across all categories */}
      {normalizedQuery && matchingTools.length > 0 && (
        <section className="space-y-4 pt-2 border-t border-slate-200 dark:border-[#2878FF]/20">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              {t.searchFilterTools} ({matchingTools.length})
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {matchingTools.slice(0, 12).map((tool) => (
              <ToolCard key={tool.id} tool={tool} onOpen={onOpenTool} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
