import React from 'react';
import { ArrowLeft, ArrowUpDown, LayoutGrid, Search, Share2, X } from 'lucide-react';
import type { CategoryDefinition, ToolDefinition } from '../../types/tools';
import type { LanguageCode } from '../../i18n/translations';
import { getLocalizedCategory, getLocalizedTool } from '../../i18n/catalogTranslations';
import { useWorkspace } from '../../context/WorkspaceContext';
import { buildCategorySharePayload } from '../../utils/shareUtils';

export type CategorySortMode = 'default' | 'alpha' | 'recent';

export interface CategoryGroupTab {
  id: string;
  label: string;
}

export function sortCategoryTools(
  tools: ToolDefinition[],
  sortMode: CategorySortMode,
  recentTools: string[],
  language: LanguageCode = 'en'
): ToolDefinition[] {
  if (sortMode === 'default') return tools;
  const copy = [...tools];
  if (sortMode === 'alpha') {
    return copy.sort((a, b) =>
      getLocalizedTool(a, language).name.localeCompare(getLocalizedTool(b, language).name)
    );
  }
  const rankMap = new Map<string, number>();
  recentTools.forEach((id, index) => rankMap.set(id, index));
  return copy.sort((a, b) => {
    const ra = rankMap.get(a.id);
    const rb = rankMap.get(b.id);
    if (ra !== undefined && rb !== undefined) return ra - rb;
    if (ra !== undefined) return -1;
    if (rb !== undefined) return 1;
    return 0;
  });
}

interface CategoryHeroShellProps {
  category: CategoryDefinition;
  toolCount: number;
  statusNote?: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  searchPlaceholder: string;
  searchAriaLabel: string;
  groups: CategoryGroupTab[];
  activeGroup: string;
  onGroupChange: (id: string) => void;
  sortMode: CategorySortMode;
  onSortChange: (mode: CategorySortMode) => void;
  onBackHome: () => void;
  onBrowseCategories?: () => void;
  children?: React.ReactNode;
}

export const CategoryHeroShell: React.FC<CategoryHeroShellProps> = ({
  category,
  toolCount,
  statusNote,
  searchQuery,
  onSearchChange,
  searchPlaceholder,
  searchAriaLabel,
  groups,
  activeGroup,
  onGroupChange,
  sortMode,
  onSortChange,
  onBackHome,
  onBrowseCategories,
  children,
}) => {
  const { language, t, openShareModal } = useWorkspace();
  const localizedCat = getLocalizedCategory(category, language);
  const CategoryIcon = category.icon;

  return (
    <section className="lh-card relative overflow-hidden rounded-3xl border border-slate-200/90 dark:border-[#2878FF]/30 bg-gradient-to-br from-white via-blue-50/40 to-violet-50/40 dark:from-[#081426] dark:via-[#102442] dark:to-[#161945] p-5 sm:p-8 space-y-6 shadow-sm dark:shadow-[0_24px_60px_-28px_rgba(40,120,255,0.28)]">
      {/* Subtle Blue-Violet Ambient Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#2878FF]/10 dark:bg-[#2878FF]/16 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-[#7654E8]/10 dark:bg-[#7654E8]/16 blur-3xl"
      />

      <div className="relative z-10 space-y-6">
        {/* Top Breadcrumb & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            <button
              type="button"
              onClick={() => (onBrowseCategories ? onBrowseCategories() : onBackHome())}
              className="inline-flex items-center gap-1.5 text-[#2878FF] dark:text-[#66A3FF] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{onBrowseCategories ? 'All Categories' : t.backHome}</span>
            </button>
            {onBrowseCategories && (
              <>
                <span className="text-slate-300 dark:text-[#AFC4E8]/30" aria-hidden="true">
                  /
                </span>
                <button
                  type="button"
                  onClick={onBackHome}
                  className="inline-flex items-center gap-1 text-slate-600 dark:text-[#AFC4E8] hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span>Home</span>
                </button>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-medium text-slate-600 dark:text-[#AFC4E8] tabular-nums">
              {toolCount} {t.toolsCountSuffix}
              {statusNote ? ` · ${statusNote}` : ''}
            </span>
            <button
              type="button"
              onClick={() =>
                openShareModal(
                  buildCategorySharePayload(
                    localizedCat.id,
                    localizedCat.name,
                    localizedCat.description
                  )
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white/90 dark:bg-[#172C49] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF] transition"
            >
              <Share2 className="h-3.5 w-3.5 text-[#2878FF] dark:text-[#66A3FF]" />
              <span>{t.shareCategoryLabel}</span>
            </button>
          </div>
        </div>

        {/* Category Icon, Title & Description */}
        <div className="flex flex-col sm:flex-row sm:items-start gap-4 max-w-3xl">
          <div className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2878FF]/15 to-[#7654E8]/20 dark:from-[#2878FF]/25 dark:to-[#7654E8]/25 border border-[#2878FF]/25 dark:border-[#2878FF]/40 text-[#2878FF] dark:text-[#66A3FF] shrink-0 shadow-sm">
            <CategoryIcon className="h-6 w-6 sm:h-7 sm:w-7" />
          </div>
          <div className="space-y-1.5 min-w-0">
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white text-balance">
              {localizedCat.name}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-[#AFC4E8] leading-relaxed">
              {localizedCat.description}
            </p>
          </div>
        </div>

        {/* Category-specific quick cards or matching preview */}
        {children}

        {/* Search + Group Filters + Sort Selector */}
        <div className="space-y-3">
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-[#2878FF] dark:text-[#66A3FF] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchAriaLabel}
                className="w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#081426]/90 pl-10 pr-9 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#AFC4E8]/70 focus:outline-none focus:ring-2 focus:ring-[#2878FF]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#081426]/90 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] shrink-0">
              <ArrowUpDown className="h-3.5 w-3.5 text-[#2878FF] dark:text-[#66A3FF] shrink-0" />
              <span className="whitespace-nowrap">Sort:</span>
              <select
                value={sortMode}
                onChange={(e) => onSortChange(e.target.value as CategorySortMode)}
                aria-label="Sort tools"
                className="bg-transparent text-slate-900 dark:text-white font-semibold focus:outline-none cursor-pointer"
              >
                <option value="default" className="dark:bg-[#102442]">
                  Default Order
                </option>
                <option value="alpha" className="dark:bg-[#102442]">
                  Alphabetical (A–Z)
                </option>
                <option value="recent" className="dark:bg-[#102442]">
                  Recently Used First
                </option>
              </select>
            </label>
          </div>

          {/* Sub-group filter bar */}
          <div className="flex flex-wrap items-center gap-1.5">
            {groups.map((grp) => {
              const active = activeGroup === grp.id;
              return (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => onGroupChange(grp.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition whitespace-nowrap shrink-0 border ${
                    active
                      ? 'bg-gradient-to-r from-[#2878FF] to-[#7654E8] text-white border-transparent shadow-sm'
                      : 'border-slate-200 dark:border-[#2878FF]/25 bg-white/85 dark:bg-[#172C49]/80 text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF] hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {grp.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
