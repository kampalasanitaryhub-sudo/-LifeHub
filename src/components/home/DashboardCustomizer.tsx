import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Check,
  Compass,
  Eye,
  EyeOff,
  LayoutGrid,
  LayoutList,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { CATEGORIES, getToolById, TOOLS } from '../../tools/registry';
import {
  DASHBOARD_SECTION_META,
  type CardLayoutMode,
} from '../../types/dashboard';
import { useWorkspace } from '../../context/WorkspaceContext';
import { getLocalizedCategory, getLocalizedTool } from '../../i18n/catalogTranslations';
import { LifeHubWordmark } from '../LifeHubLogo';
import { AppearanceCentre } from '../AppearanceCentre';

interface DashboardCustomizerProps {
  open: boolean;
  onClose: () => void;
}

type CustomizerTab = 'sections' | 'categories' | 'quick-access' | 'layout';

export const DashboardCustomizer: React.FC<DashboardCustomizerProps> = ({ open, onClose }) => {
  const {
    user,
    language,
    t,
    favorites,
    dashboardPrefs,
    toggleSectionVisibility,
    moveSectionOrder,
    toggleCategoryVisibility,
    toggleQuickAccessTool,
    moveFavoriteOrder,
    toggleInterestCategory,
    setDashboardCardLayout,
    restoreDefaultDashboard,
  } = useWorkspace();

  const [activeTab, setActiveTab] = useState<CustomizerTab>('sections');
  const [toolSearch, setToolSearch] = useState('');

  const orderedFavoriteIds = useMemo(() => {
    const orderSet = new Set<string>();
    const list: string[] = [];
    for (const tid of dashboardPrefs.favoriteOrder) {
      if (favorites.includes(tid) && !orderSet.has(tid) && getToolById(tid)) {
        list.push(tid);
        orderSet.add(tid);
      }
    }
    for (const tid of favorites) {
      if (!orderSet.has(tid) && getToolById(tid)) {
        list.push(tid);
        orderSet.add(tid);
      }
    }
    return list;
  }, [dashboardPrefs.favoriteOrder, favorites]);

  const filteredToolsForQuickAccess = useMemo(() => {
    const q = toolSearch.trim().toLowerCase();
    const list = q
      ? TOOLS.filter((tool) => {
          const loc = getLocalizedTool(tool, language);
          return (
            loc.name.toLowerCase().includes(q) ||
            loc.shortDescription.toLowerCase().includes(q) ||
            tool.name.toLowerCase().includes(q) ||
            tool.category.toLowerCase().includes(q)
          );
        })
      : TOOLS;
    // Show already-selected quick access tools at the top when no search query
    if (!q) {
      const selectedSet = new Set(dashboardPrefs.quickAccessTools);
      return [...list].sort((a, b) => {
        const aSel = selectedSet.has(a.id) ? 1 : 0;
        const bSel = selectedSet.has(b.id) ? 1 : 0;
        return bSel - aSel;
      });
    }
    return list;
  }, [dashboardPrefs.quickAccessTools, language, toolSearch]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Customize Personalized Dashboard"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-3xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#081426] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-[#2878FF]/20 px-5 py-4 bg-slate-50/70 dark:bg-[#102442]/70">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 font-display text-lg font-bold text-slate-900 dark:text-white">
              <SlidersHorizontal className="h-5 w-5 text-blue-600 dark:text-[#2878FF] shrink-0" />
              <LifeHubWordmark variant="compact" />
              <span>{t.customizerTitle}</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
              {t.customizerSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.commonClose}
            className="rounded-xl p-2 text-slate-400 hover:text-slate-700 dark:text-[#AFC4E8] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#172C49]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="border-b border-slate-200 dark:border-[#2878FF]/20 px-5 py-2.5 flex flex-wrap gap-1.5 bg-white dark:bg-[#081426]">
          {(
            [
              { id: 'sections', label: t.customizerTitle },
              { id: 'categories', label: t.navCategories },
              { id: 'quick-access', label: `${t.quickAccessHeading} & ${t.navFavorites}` },
              { id: 'layout', label: t.customizerCardLayoutLabel },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === tab.id
                  ? 'bg-gradient-to-r from-[#2878FF] to-[#7654E8] text-white shadow-xs'
                  : 'text-slate-600 dark:text-[#AFC4E8] hover:bg-slate-100 dark:hover:bg-[#172C49]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === 'sections' && (
            <div className="space-y-2.5">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Choose which sections appear on your homepage and arrange their vertical order.
              </p>
              <div className="space-y-2">
                {dashboardPrefs.sectionOrder.map((secId, idx) => {
                  const meta = DASHBOARD_SECTION_META[secId];
                  const isHidden = dashboardPrefs.hiddenSections.includes(secId);
                  return (
                    <div
                      key={secId}
                      className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition ${
                        isHidden
                          ? 'border-slate-200/70 dark:border-slate-800/70 bg-slate-50/70 dark:bg-slate-900/40 opacity-65'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="truncate">{meta.label}</span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                          {meta.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveSectionOrder(secId, 'up')}
                          aria-label={`Move ${meta.label} up`}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:border-blue-500 disabled:opacity-35"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === dashboardPrefs.sectionOrder.length - 1}
                          onClick={() => moveSectionOrder(secId, 'down')}
                          aria-label={`Move ${meta.label} down`}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:border-blue-500 disabled:opacity-35"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSectionVisibility(secId)}
                          aria-label={isHidden ? `Show ${meta.label}` : `Hide ${meta.label}`}
                          className={`ml-1 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                            isHidden
                              ? 'border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-500'
                              : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                          }`}
                        >
                          {isHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          <span className="hidden sm:inline">{isHidden ? 'Hidden' : 'Visible'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'categories' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Show or hide tool categories on your homepage dashboard. Hidden categories remain accessible anytime from the full Categories directory.
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {CATEGORIES.map((rawCat) => {
                  const cat = getLocalizedCategory(rawCat, language);
                  const Icon = cat.icon;
                  const hidden = dashboardPrefs.hiddenCategories.includes(cat.id);
                  const count = TOOLS.filter((tItem) => tItem.category === cat.id).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCategoryVisibility(cat.id)}
                      className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-start transition ${
                        hidden
                          ? 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/35 opacity-60'
                          : 'border-blue-500/40 bg-blue-50/40 dark:bg-blue-950/25'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`h-9 w-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center justify-center shrink-0 ${cat.accentColor}`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {cat.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {count} {t.toolsCountSuffix}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-lg border shrink-0 ${
                          hidden
                            ? 'border-slate-300 dark:border-slate-700 text-slate-400'
                            : 'border-blue-600 bg-blue-600 text-white'
                        }`}
                      >
                        {hidden ? <EyeOff className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'quick-access' && (
            <div className="space-y-6">
              {/* Reorder Favourite Tools */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <Bookmark className="h-3.5 w-3.5 text-blue-500" />
                    <span>Favourite Tools Order ({orderedFavoriteIds.length})</span>
                  </div>
                </div>
                {orderedFavoriteIds.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 text-xs text-slate-500 dark:text-slate-400">
                    Bookmark tools from any tool card to add them to your Favourites and arrange their display order here.
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {orderedFavoriteIds.map((tid, idx) => {
                      const rawTool = getToolById(tid);
                      if (!rawTool) return null;
                      const tool = getLocalizedTool(rawTool, language);
                      const Icon = rawTool.icon;
                      return (
                        <div
                          key={tid}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon className="h-4 w-4 text-blue-500 shrink-0" />
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {tool.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveFavoriteOrder(tid, 'up')}
                              aria-label={`Move favourite ${tool.name} up`}
                              className="rounded-lg border border-slate-200 dark:border-slate-700 p-1 text-slate-500 hover:border-blue-500 disabled:opacity-35"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === orderedFavoriteIds.length - 1}
                              onClick={() => moveFavoriteOrder(tid, 'down')}
                              aria-label={`Move favourite ${tool.name} down`}
                              className="rounded-lg border border-slate-200 dark:border-slate-700 p-1 text-slate-500 hover:border-blue-500 disabled:opacity-35"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Pick Quick Access Tools */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t.quickAccessHeading} ({dashboardPrefs.quickAccessTools.length}/24)
                  </div>
                </div>
                <div className="relative">
                  <Search className="h-4 w-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={toolSearch}
                    onChange={(e) => setToolSearch(e.target.value)}
                    placeholder={t.filterCategoriesPlaceholder}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 ps-9 pe-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div className="grid gap-2 sm:grid-cols-2 max-h-64 overflow-y-auto pe-1">
                  {filteredToolsForQuickAccess.slice(0, 40).map((rawTool) => {
                    const tool = getLocalizedTool(rawTool, language);
                    const selected = dashboardPrefs.quickAccessTools.includes(rawTool.id);
                    const Icon = rawTool.icon;
                    return (
                      <button
                        key={rawTool.id}
                        type="button"
                        onClick={() => toggleQuickAccessTool(rawTool.id)}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-start transition ${
                          selected
                            ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                            : 'border-slate-200 dark:border-slate-800 hover:border-blue-500/60'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Icon className="h-4 w-4 text-blue-500 shrink-0" />
                          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {tool.name}
                          </span>
                        </div>
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-md border shrink-0 ${
                            selected
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-300 dark:border-slate-700'
                          }`}
                        >
                          {selected && <Check className="h-3 w-3" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'layout' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50/70 dark:bg-[#102442]/60 p-4">
                <AppearanceCentre compact />
              </div>

              {/* Card Layout Switcher */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#AFC4E8]">
                  {t.customizerCardLayoutLabel}
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {(
                    [
                      {
                        id: 'grid' as CardLayoutMode,
                        label: t.customizerLayoutGrid,
                        icon: LayoutGrid,
                      },
                      {
                        id: 'compact' as CardLayoutMode,
                        label: t.customizerLayoutCompact,
                        icon: LayoutList,
                      },
                      {
                        id: 'detailed' as CardLayoutMode,
                        label: t.customizerLayoutDetailed,
                        icon: Compass,
                      },
                    ] as const
                  ).map((mode) => {
                    const Icon = mode.icon;
                    const active = dashboardPrefs.cardLayout === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setDashboardCardLayout(mode.id)}
                        className={`rounded-2xl border p-4 text-start transition ${
                          active
                            ? 'border-blue-600 dark:border-[#2878FF] bg-blue-50/70 dark:bg-[#172C49] ring-1 ring-blue-500/40'
                            : 'border-slate-200 dark:border-[#2878FF]/25 hover:border-blue-500/50'
                        }`}
                      >
                        <Icon className={`h-5 w-5 ${active ? 'text-blue-600 dark:text-[#2878FF]' : 'text-slate-400'}`} />
                        <div className="mt-2.5 text-sm font-bold text-slate-900 dark:text-white">
                          {mode.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Personal Interests for Recommendations */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#AFC4E8]">
                  <Sparkles className="h-3.5 w-3.5 text-[#7654E8]" />
                  <span>{t.recommendedTools}</span>
                </div>
                <div className="grid gap-2 grid-cols-2 sm:grid-cols-3">
                  {CATEGORIES.map((rawCat) => {
                    const cat = getLocalizedCategory(rawCat, language);
                    const selected = dashboardPrefs.interestCategories.includes(cat.id);
                    const Icon = cat.icon;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => toggleInterestCategory(cat.id)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-start text-xs font-semibold transition ${
                          selected
                            ? 'border-[#7654E8] bg-violet-50/70 dark:bg-[#1E2052] text-violet-800 dark:text-white'
                            : 'border-slate-200 dark:border-[#2878FF]/25 text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]/50'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{cat.shortName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-[#2878FF]/20 px-5 py-3.5 bg-slate-50/70 dark:bg-[#102442]/80">
          <button
            type="button"
            onClick={restoreDefaultDashboard}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-white hover:border-rose-500 hover:text-rose-600 dark:hover:text-rose-400 transition"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t.customizerResetBtn}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-5 py-2 text-xs font-semibold text-white hover:brightness-110 transition shadow-sm"
          >
            {t.commonClose}
          </button>
        </div>
      </div>
    </div>
  );
};
