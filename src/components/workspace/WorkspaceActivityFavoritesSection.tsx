import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Clock,
  Heart,
  History,
  Search,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { getCategoryById, getToolById } from '../../tools/registry';
import { getLocalizedCategory, getLocalizedTool } from '../../i18n/catalogTranslations';
import type { WorkspaceSectionId } from '../../types/workspace';
import type { ConfirmDialogState } from './WorkspaceModals';
import {
  describeItemKeySection,
  formatRelativeTime,
  type ResolvedWorkspaceItemRef,
} from './workspaceHelpers';

export const WorkspaceFavoritesSection: React.FC<{
  onOpenTool: (toolId: string) => void;
}> = ({ onOpenTool }) => {
  const { favorites, toggleFavorite, t, language } = useWorkspace();
  const [search, setSearch] = useState('');

  const favTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return favorites
      .map((id) => getToolById(id))
      .filter((t): t is NonNullable<typeof t> => Boolean(t))
      .filter((tool) => {
        if (!q) return true;
        const localized = getLocalizedTool(tool, language);
        const rawCat = getCategoryById(tool.category);
        const cat = rawCat ? getLocalizedCategory(rawCat, language) : undefined;
        return (
          tool.name.toLowerCase().includes(q) ||
          tool.shortDescription.toLowerCase().includes(q) ||
          localized.name.toLowerCase().includes(q) ||
          localized.shortDescription.toLowerCase().includes(q) ||
          tool.category.toLowerCase().includes(q) ||
          (cat?.name.toLowerCase().includes(q) ?? false)
        );
      });
  }, [favorites, language, search]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
          {t.wsNavFavorites}
        </h2>
        <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
          {t.savedFavorites}
        </p>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.wsSearchPlaceholder}
          className="w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#102442] ps-9 pe-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#2878FF]"
        />
      </div>

      {favTools.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-[#2878FF]/25 p-8 text-center space-y-2.5">
          <Heart className="mx-auto h-7 w-7 text-slate-400 dark:text-[#AFC4E8]" />
          <p className="text-sm font-semibold text-slate-700 dark:text-white">
            {t.emptyFavorites}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {favTools.map((tool) => {
            const localizedTool = getLocalizedTool(tool, language);
            const rawCat = getCategoryById(tool.category);
            const localizedCat = rawCat ? getLocalizedCategory(rawCat, language) : undefined;
            return (
              <div
                key={tool.id}
                className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442]/90 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/12 text-rose-500 shrink-0">
                        <Wrench className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {localizedTool.name}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-[#AFC4E8] truncate">
                          {localizedCat?.name || tool.category.replace(/-/g, ' ')}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(tool.id)}
                      aria-label={`${t.commonDelete} ${localizedTool.name}`}
                      className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10 shrink-0"
                    >
                      <Heart className="h-3.5 w-3.5 fill-current" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-[#AFC4E8]/85 line-clamp-2">
                    {localizedTool.shortDescription}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenTool(tool.id)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2878FF]/12 py-2 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:bg-[#2878FF]/20"
                >
                  <span>{t.openToolLabel}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const WorkspaceRecentSection: React.FC<{
  allItems: ResolvedWorkspaceItemRef[];
  onNavigateSection: (section: WorkspaceSectionId) => void;
  onOpenTool: (toolId: string) => void;
  onOpenItem?: (itemKey: string) => void;
  onRequestConfirm: (state: ConfirmDialogState) => void;
}> = ({ allItems, onNavigateSection, onOpenTool, onOpenItem, onRequestConfirm }) => {
  const { recentTools, removeRecentTool, clearRecentTools, t, language } = useWorkspace();

  const recentToolsList = useMemo(
    () =>
      recentTools
        .map((id) => getToolById(id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [recentTools]
  );

  const sortedSavedItems = useMemo(
    () => [...allItems].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 24),
    [allItems]
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
          {t.wsNavRecent}
        </h2>
        <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
          {t.recentSubtitle}
        </p>
      </div>

      {/* Recently Saved Workspace Creations */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442]/90 p-5 space-y-3.5">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#2878FF]" />
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            {t.wsNavRecent} ({sortedSavedItems.length})
          </h3>
        </div>

        {sortedSavedItems.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-[#AFC4E8] py-4 text-center">
            {t.emptyRecent}
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-[#2878FF]/15">
            {sortedSavedItems.map((item) => (
              <div
                key={item.itemKey}
                className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-[#AFC4E8] truncate">
                    {item.kindLabel} · {item.subtitle}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] text-slate-400">
                    {formatRelativeTime(item.updatedAt, t)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenItem
                        ? onOpenItem(item.itemKey)
                        : onNavigateSection(describeItemKeySection(item.itemKey))
                    }
                    className="rounded-lg bg-[#2878FF]/12 px-2.5 py-1 text-[11px] font-semibold text-[#2878FF] dark:text-[#66A3FF]"
                  >
                    {t.commonOpen}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recently Used Tools */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442]/90 p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#7654E8]" />
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {t.recentlyUsed} ({recentToolsList.length})
            </h3>
          </div>
          {recentToolsList.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onRequestConfirm({
                  title: t.wsConfirmDeleteTitle,
                  message: t.wsConfirmDeleteDesc,
                  confirmLabel: t.commonClear,
                  onConfirm: async () => {
                    await clearRecentTools();
                  },
                })
              }
              className="text-xs font-semibold text-rose-500 hover:underline"
            >
              {t.commonClear}
            </button>
          )}
        </div>

        {recentToolsList.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-[#AFC4E8] py-4 text-center">
            {t.emptyRecent}
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {recentToolsList.map((tool) => {
              const localizedTool = getLocalizedTool(tool, language);
              const rawCat = getCategoryById(tool.category);
              const localizedCat = rawCat ? getLocalizedCategory(rawCat, language) : undefined;
              return (
                <div
                  key={tool.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/15 bg-slate-50 dark:bg-[#172C49]/80 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {localizedTool.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-[#AFC4E8] truncate">
                      {localizedCat?.name || tool.category.replace(/-/g, ' ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenTool(tool.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#2878FF]/12 px-2.5 py-1 text-[11px] font-semibold text-[#2878FF] dark:text-[#66A3FF]"
                    >
                      <span>{t.commonOpen}</span>
                      <ArrowUpRight className="h-3 w-3 rtl:-scale-x-100" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeRecentTool(tool.id)}
                      aria-label={`${t.commonDelete} ${localizedTool.name}`}
                      className="rounded-lg p-1 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
