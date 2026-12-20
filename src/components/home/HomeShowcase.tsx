import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Bot,
  Briefcase,
  Camera,
  Clock,
  FileText,
  FolderOpen,
  Heart,
  History,
  Image as ImageIcon,
  Pin,
  QrCode,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import { CATEGORIES, getCategoryById, getToolById, TOOLS } from '../../tools/registry';
import type { CategoryId, ToolDefinition } from '../../types/tools';
import type { TranslationBundle, LanguageCode, DateFormatPattern } from '../../i18n/translations';
import { INTERNATIONAL_CURRENCIES } from '../../i18n/translations';
import { getLocalizedCategory, getLocalizedTool } from '../../i18n/catalogTranslations';
import { heroStudioPrism } from '../../assets/images';
import { ToolCard } from '../ToolCard';
import { TodayDigestWidget } from '../TodayDigestWidget';
import { PWAInstallButton } from '../PWAInstallButton';
import { LifeHubLogo } from '../LifeHubLogo';
import { SponsoredPlacementsSection } from '../../config/monetization';
import { AdUnit } from '../ads/AdUnit';
import { useWorkspace } from '../../context/WorkspaceContext';
import { computePersonalizedRecommendations } from '../../utils/dashboardStorage';
import type { DashboardSectionId } from '../../types/dashboard';
import type { AICategoryFocus } from '../../types/ai';
import type { WorkspaceSectionId } from '../../types/workspace';
import { buildInviteSharePayload } from '../../utils/shareUtils';
import {
  executeGlobalSearchAction,
  searchGlobalIndex,
  type GlobalSearchFilter,
  type GlobalSearchItem,
} from '../../utils/globalSearch';
import { useGlobalSearchData } from '../../utils/useGlobalSearchIndex';
import { safeParseApiJson } from '../../utils/safeApiJson';

interface HomeShowcaseProps {
  t: TranslationBundle;
  language: LanguageCode;
  currency: string;
  setCurrency: (code: string) => void;
  measurementSystem: 'metric' | 'imperial';
  setMeasurementSystem: (sys: 'metric' | 'imperial') => void;
  dateFormat: DateFormatPattern;
  setDateFormat: (fmt: DateFormatPattern) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  searchFocused: boolean;
  setSearchFocused: (focused: boolean) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  searchBoxRef: React.RefObject<HTMLDivElement | null>;
  pinnedToolList: ToolDefinition[];
  togglePinnedTool: (toolId: string) => void;
  recentlyUsedList: ToolDefinition[];
  favoriteToolList: ToolDefinition[];
  popularTools: ToolDefinition[];
  recommendedTools: ToolDefinition[];
  recentAddedTools: ToolDefinition[];
  onOpenTool: (toolId: string) => void;
  onSelectCategory: (categoryId: CategoryId) => void;
  onBrowseCategories: () => void;
  onOpenWorkspace: (section?: WorkspaceSectionId) => void;
  onOpenFavorites: () => void;
  onOpenRecent: () => void;
  onOpenCommandPalette: () => void;
  onOpenSearchPage: (query: string, filter?: GlobalSearchFilter) => void;
  onOpenCustomizer: () => void;
  onOpenAssistant: (starterPrompt?: string, topic?: AICategoryFocus) => void;
}

const AI_QUICK_PROMPTS: Array<{ label: string; topic: AICategoryFocus; prompt: string }> = [
  {
    label: 'Draft an email or bio',
    topic: 'writing',
    prompt: 'Help me write a clear, professional introduction bio for my portfolio.',
  },
  {
    label: 'Plan my study week',
    topic: 'education',
    prompt: 'Create a realistic 5-day study revision plan with 45-minute focus blocks.',
  },
  {
    label: 'Price a freelance project',
    topic: 'business',
    prompt: 'Help me outline transparent pricing tiers and invoice terms for a client project.',
  },
  {
    label: 'Find the right tool',
    topic: 'general',
    prompt: 'Which LifeHub tools should I use to compress a PDF, resize an image, and build a CV?',
  },
];

interface FeaturedToolItem {
  key: string;
  toolId: string;
  name: string;
  categoryLabel: string;
  description: string;
  iconColor: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const HomeShowcase: React.FC<HomeShowcaseProps> = ({
  t,
  language,
  currency,
  setCurrency,
  measurementSystem,
  setMeasurementSystem,
  dateFormat,
  setDateFormat,
  searchQuery,
  setSearchQuery,
  searchFocused,
  setSearchFocused,
  searchInputRef,
  searchBoxRef,
  pinnedToolList,
  togglePinnedTool,
  recentlyUsedList,
  favoriteToolList,
  popularTools,
  recommendedTools,
  recentAddedTools,
  onOpenTool,
  onSelectCategory,
  onBrowseCategories,
  onOpenWorkspace,
  onOpenFavorites,
  onOpenRecent,
  onOpenCommandPalette,
  onOpenSearchPage,
  onOpenCustomizer,
  onOpenAssistant,
}) => {
  const {
    dashboardPrefs,
    favorites,
    recentTools,
    searchHistory,
    recordSearchQuery,
    clearSearchHistory,
    removeRecentTool,
    clearRecentTools,
    toggleCategoryVisibility,
    openShareModal,
    calendarNotes,
    wallpaperCreations,
    documentRecords,
    graphicDesigns,
    writingDocuments,
    careerItems,
  } = useWorkspace();

  const { index: globalSearchIndex, suggestedTerms } = useGlobalSearchData();

  const liveSearchItems = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return searchGlobalIndex(globalSearchIndex, searchQuery, 'relevance').map((entry) => entry.item);
  }, [globalSearchIndex, searchQuery]);

  const handleOpenSearchItem = (item: GlobalSearchItem) => {
    if (searchQuery.trim().length >= 2) {
      recordSearchQuery(searchQuery);
    }
    setSearchFocused(false);
    executeGlobalSearchAction(item.action, {
      onOpenTool,
      onSelectCategory,
      onNavigateWorkspace: (sec) => onOpenWorkspace(sec),
      onOpenAssistant: () => onOpenAssistant(),
    });
  };

  const handleSubmitFullSearch = () => {
    const trimmed = searchQuery.trim();
    if (trimmed.length >= 2) {
      recordSearchQuery(trimmed);
    }
    setSearchFocused(false);
    onOpenSearchPage(trimmed);
  };

  const [regionalOpen, setRegionalOpen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [popularExpanded, setPopularExpanded] = useState(false);
  const [aiStatus, setAiStatus] = useState<{ checked: boolean; configured: boolean }>({
    checked: false,
    configured: true,
  });

  useEffect(() => {
    let active = true;
    fetch('/api/ai/status')
      .then((res) => (res.ok ? safeParseApiJson<{ configured?: boolean }>(res) : null))
      .then((parsed) => {
        if (!active || !parsed || !parsed.ok) return;
        setAiStatus({ checked: true, configured: Boolean(parsed.data.configured) });
      })
      .catch(() => {
        if (active) {
          setAiStatus({ checked: true, configured: false });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const hiddenCategorySet = useMemo(
    () => new Set<CategoryId>(dashboardPrefs.hiddenCategories),
    [dashboardPrefs.hiddenCategories]
  );

  const visibleCategories = useMemo(
    () => CATEGORIES.filter((c) => !hiddenCategorySet.has(c.id)),
    [hiddenCategorySet]
  );

  // Featured / Popular categories driven by genuine usage counts when present, otherwise curated
  const spotlightCategories = useMemo(() => {
    const usageByCategory: Partial<Record<CategoryId, number>> = {};
    for (const tool of TOOLS) {
      const opens = dashboardPrefs.toolUsageCounts[tool.id] || 0;
      if (opens > 0) {
        usageByCategory[tool.category] = (usageByCategory[tool.category] || 0) + opens;
      }
    }

    const activeRanked = visibleCategories
      .map((cat) => ({ cat, opens: usageByCategory[cat.id] || 0 }))
      .filter((entry) => entry.opens > 0)
      .sort((a, b) => b.opens - a.opens);

    if (activeRanked.length >= 2) {
      return {
        label: t.popularTools,
        items: activeRanked.slice(0, 3).map((e) => e.cat),
      };
    }

    const fallbackIds: CategoryId[] = ['business', 'image', 'pdf'];
    const fallbackItems = fallbackIds
      .map((id) => visibleCategories.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));

    return {
      label: t.categoriesHeading,
      items: fallbackItems.length > 0 ? fallbackItems : visibleCategories.slice(0, 3),
    };
  }, [dashboardPrefs.toolUsageCounts, t.categoriesHeading, t.popularTools, visibleCategories]);

  const savedWorkspaceCount = useMemo(
    () =>
      pinnedToolList.length +
      calendarNotes.length +
      wallpaperCreations.length +
      documentRecords.length +
      graphicDesigns.length +
      writingDocuments.length +
      careerItems.length,
    [
      careerItems.length,
      calendarNotes.length,
      documentRecords.length,
      graphicDesigns.length,
      pinnedToolList.length,
      wallpaperCreations.length,
      writingDocuments.length,
    ]
  );

  // Ordered favorites honoring user's favoriteOrder preference
  const orderedFavoriteTools = useMemo(() => {
    const map = new Map<string, ToolDefinition>();
    for (const tool of favoriteToolList) {
      map.set(tool.id, tool);
    }
    const result: ToolDefinition[] = [];
    const added = new Set<string>();
    for (const tid of dashboardPrefs.favoriteOrder) {
      const tool = map.get(tid);
      if (tool && !added.has(tid)) {
        result.push(tool);
        added.add(tid);
      }
    }
    for (const tool of favoriteToolList) {
      if (!added.has(tool.id)) {
        result.push(tool);
        added.add(tool.id);
      }
    }
    return result;
  }, [dashboardPrefs.favoriteOrder, favoriteToolList]);

  const quickAccessToolList = useMemo(
    () =>
      dashboardPrefs.quickAccessTools
        .map(getToolById)
        .filter((tool): tool is ToolDefinition => Boolean(tool)),
    [dashboardPrefs.quickAccessTools]
  );

  const personalizedRecs = useMemo(
    () =>
      computePersonalizedRecommendations({
        recentTools,
        favorites,
        toolUsageCounts: dashboardPrefs.toolUsageCounts,
        interestCategories: dashboardPrefs.interestCategories,
        hiddenCategories: dashboardPrefs.hiddenCategories,
        curatedFallback: recommendedTools,
        limit: 8,
      }),
    [
      dashboardPrefs.hiddenCategories,
      dashboardPrefs.interestCategories,
      dashboardPrefs.toolUsageCounts,
      favorites,
      recentTools,
      recommendedTools,
    ]
  );

  // Genuine usage-driven Popular Tools with honest fallback when insufficient usage data exists
  const popularSelection = useMemo(() => {
    const usageEntries = Object.entries(dashboardPrefs.toolUsageCounts).filter(
      ([tid, count]) => count > 0 && Boolean(getToolById(tid))
    );
    const totalOpens = usageEntries.reduce((acc, [, count]) => acc + count, 0);
    const hasEnoughUsage = usageEntries.length >= 3 && totalOpens >= 3;

    if (!hasEnoughUsage) {
      const filtered = popularTools.filter((tool) => !hiddenCategorySet.has(tool.category));
      return {
        mode: 'curated' as const,
        subtitle: t.popularSubtitle,
        tools: filtered.length > 0 ? filtered : popularTools,
      };
    }

    const sortedUsageTools = usageEntries
      .sort((a, b) => b[1] - a[1])
      .map(([tid]) => getToolById(tid))
      .filter((tool): tool is ToolDefinition => Boolean(tool))
      .filter((tool) => !hiddenCategorySet.has(tool.category));

    const seen = new Set(sortedUsageTools.map((tool) => tool.id));
    const blended = [...sortedUsageTools];
    for (const tool of popularTools) {
      if (!seen.has(tool.id) && !hiddenCategorySet.has(tool.category)) {
        blended.push(tool);
        seen.add(tool.id);
      }
    }

    return {
      mode: 'usage' as const,
      subtitle: t.popularSubtitle,
      tools: blended,
    };
  }, [dashboardPrefs.toolUsageCounts, hiddenCategorySet, popularTools, t.popularSubtitle]);

  const visibleNewTools = useMemo(() => {
    const filtered = recentAddedTools.filter((tool) => !hiddenCategorySet.has(tool.category));
    return (filtered.length > 0 ? filtered : recentAddedTools).slice(-8).reverse();
  }, [hiddenCategorySet, recentAddedTools]);

  const displayedPopular = popularExpanded
    ? popularSelection.tools
    : popularSelection.tools.slice(0, 8);

  // 6 curated featured tools from distinct categories, each opening an actual working tool
  const featuredItems = useMemo<FeaturedToolItem[]>(() => {
    const specs: Array<{
      key: string;
      toolId: string;
      icon: React.ComponentType<{ className?: string }>;
      iconColor: string;
      fallbackDesc: string;
    }> = [
      {
        key: 'featured-photo-editor',
        toolId: 'photo-editor',
        icon: Camera,
        iconColor: 'text-[#2878FF] dark:text-[#66A3FF]',
        fallbackDesc: 'Crop, resize, retouch color, apply filters, captions, and clean frames locally.',
      },
      {
        key: 'featured-pdf-merger',
        toolId: 'pdf-merger',
        icon: FileText,
        iconColor: 'text-[#7654E8] dark:text-[#A78FFF]',
        fallbackDesc: 'Combine, reorder, and export multiple PDF documents securely in your browser.',
      },
      {
        key: 'featured-business-name',
        toolId: 'business-name-generator',
        icon: Briefcase,
        iconColor: 'text-amber-500 dark:text-amber-400',
        fallbackDesc: 'Generate memorable brand names across 26+ industries with instant CSV/PDF export.',
      },
      {
        key: 'featured-cv-builder',
        toolId: 'career-cv-builder',
        icon: UserCheck,
        iconColor: 'text-emerald-600 dark:text-emerald-400',
        fallbackDesc: 'Build clean, ATS-ready resumes with saved drafts and crisp print-ready PDF export.',
      },
      {
        key: 'featured-wallpaper-4k',
        toolId: '4k-hd-wallpaper-creator',
        icon: Sparkles,
        iconColor: 'text-sky-600 dark:text-sky-400',
        fallbackDesc: 'Design crisp 4K Ultra HD desktop and mobile wallpapers with gradients and lighting.',
      },
      {
        key: 'featured-qr-generator',
        toolId: 'qr-generator',
        icon: QrCode,
        iconColor: 'text-cyan-600 dark:text-cyan-400',
        fallbackDesc: 'Create high-resolution PNG or SVG QR codes for links, Wi-Fi, WhatsApp, and vCards.',
      },
    ];

    return specs
      .map((spec) => {
        const raw = getToolById(spec.toolId);
        if (!raw) return null;
        const localized = getLocalizedTool(raw, language);
        const rawCat = getCategoryById(raw.category);
        const localizedCat = rawCat ? getLocalizedCategory(rawCat, language) : undefined;
        return {
          key: spec.key,
          toolId: raw.id,
          name: localized.name,
          categoryLabel: localizedCat?.name ?? raw.category,
          description: localized.shortDescription || spec.fallbackDesc,
          iconColor: spec.iconColor,
          icon: spec.icon,
        };
      })
      .filter((entry): entry is FeaturedToolItem => entry !== null);
  }, [language]);

  const cardGridClass =
    dashboardPrefs.cardLayout === 'compact'
      ? 'grid gap-3 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
      : dashboardPrefs.cardLayout === 'detailed'
      ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
      : 'grid gap-4 sm:grid-cols-2 lg:grid-cols-4';

  const visibleSections = useMemo(
    () =>
      dashboardPrefs.sectionOrder.filter(
        (secId) => !dashboardPrefs.hiddenSections.includes(secId)
      ),
    [dashboardPrefs.hiddenSections, dashboardPrefs.sectionOrder]
  );

  // Render the prominent Search inside the Welcome Hero whenever Welcome is visible & Search isn't moved separately
  const welcomeIdx = visibleSections.indexOf('welcome');
  const searchIdx = visibleSections.indexOf('search');
  const integrateSearchInHero =
    welcomeIdx !== -1 && (searchIdx === -1 || searchIdx === welcomeIdx + 1);

  const renderSearchBar = (insideHero: boolean) => (
    <div ref={searchBoxRef} className="relative z-20">
      <div
        className={`flex items-center rounded-2xl border transition-shadow ${
          insideHero
            ? 'border-slate-300/90 dark:border-[#2878FF]/40 bg-white/95 dark:bg-[#081426]/85 shadow-sm dark:shadow-[0_12px_30px_-14px_rgba(0,0,0,0.65)] focus-within:ring-2 focus-within:ring-[#2878FF]'
            : 'border-slate-300/90 dark:border-[#2878FF]/35 bg-white/95 dark:bg-[#102442]/92 backdrop-blur-xl shadow-sm focus-within:ring-2 focus-within:ring-[#2878FF]'
        } px-3.5 sm:px-4`}
      >
        <Search className="h-5 w-5 text-[#2878FF] dark:text-[#66A3FF] shrink-0" />
        <input
          ref={searchInputRef}
          type="text"
          value={searchQuery}
          onFocus={() => setSearchFocused(true)}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setSearchFocused(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleSubmitFullSearch();
            }
          }}
          placeholder={t.searchPlaceholder}
          aria-label={t.searchPlaceholder}
          className="w-full bg-transparent px-3 py-3.5 sm:py-4 text-sm sm:text-base text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#AFC4E8]/75 focus:outline-none"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              searchInputRef.current?.focus();
            }}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            aria-label={t.commonClear}
          >
            <X className="h-4 w-4" />
          </button>
        )}
        {searchQuery.trim() && (
          <button
            type="button"
            onClick={handleSubmitFullSearch}
            className="me-1 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110 transition shrink-0"
          >
            {t.commonSearch}
          </button>
        )}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          title={`${t.commandPaletteBtn} (Ctrl+K)`}
          className="ms-1 hidden sm:inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#172C49] px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-500 dark:text-[#AFC4E8] hover:border-[#2878FF] transition shrink-0"
        >
          Ctrl+K
        </button>
      </div>

      {/* Quick suggestions under hero search */}
      {insideHero && !searchFocused && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-500 dark:text-[#AFC4E8]/80 me-1">{t.popularSearches}:</span>
          {suggestedTerms.slice(0, 6).map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => {
                setSearchQuery(term);
                setSearchFocused(true);
                searchInputRef.current?.focus();
              }}
              className="rounded-lg border border-slate-200/80 dark:border-[#2878FF]/25 bg-white/80 dark:bg-[#172C49]/80 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-[#AFC4E8] hover:text-slate-950 dark:hover:text-white hover:border-[#2878FF] transition"
            >
              {term}
            </button>
          ))}
        </div>
      )}

      {searchFocused && (
        <div className="absolute start-0 end-0 z-30 mt-2 rounded-2xl border border-slate-200 dark:border-[#2878FF]/35 bg-white/98 dark:bg-[#102442]/98 backdrop-blur-xl p-3 shadow-2xl">
          {searchQuery.trim() === '' ? (
            <div className="space-y-3 p-1">
              {searchHistory.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-[#AFC4E8]">
                      <Clock className="h-3.5 w-3.5" /> {t.searchRecentSearches}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void clearSearchHistory();
                      }}
                      className="text-[11px] font-semibold text-rose-500 hover:underline"
                    >
                      {t.commonClear}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 px-1">
                    {searchHistory.slice(0, 6).map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => {
                          setSearchQuery(term);
                          searchInputRef.current?.focus();
                        }}
                        className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#172C49] px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-white hover:border-[#2878FF] transition"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-500 dark:text-[#AFC4E8] px-2">
                  {t.popularSearches}
                </div>
                <div className="flex flex-wrap gap-2 px-1">
                  {suggestedTerms.slice(0, 6).map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => {
                        setSearchQuery(term);
                        searchInputRef.current?.focus();
                      }}
                      className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#172C49] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-white hover:border-[#2878FF] transition"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : liveSearchItems.length === 0 ? (
            <div className="p-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500 dark:text-[#AFC4E8]">
              <span>{t.noSearchResults}</span>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                className="text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
              >
                {t.commonClear}
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-[#2878FF]/15">
                {liveSearchItems.slice(0, 10).map((item) => {
                  const Icon = item.icon || Sparkles;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleOpenSearchItem(item)}
                      className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-start hover:bg-slate-100/80 dark:hover:bg-[#172C49] transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.thumbnailUrl ? (
                          <div className="h-9 w-9 rounded-lg overflow-hidden border border-slate-200/70 dark:border-[#2878FF]/25 bg-slate-100 dark:bg-[#081426] shrink-0">
                            <img
                              src={item.thumbnailUrl}
                              alt={item.title}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          </div>
                        ) : (
                          <div className="h-9 w-9 rounded-lg bg-slate-100 dark:bg-[#081426] border border-slate-200/70 dark:border-[#2878FF]/25 flex items-center justify-center shrink-0">
                            <Icon className="h-4 w-4 text-[#2878FF] dark:text-[#66A3FF]" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {item.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-[#AFC4E8] truncate">
                            {item.typeLabel} · {item.description}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 text-slate-400 dark:text-[#AFC4E8] shrink-0 rtl:rotate-180" />
                    </button>
                  );
                })}
              </div>
              <div className="border-t border-slate-100 dark:border-[#2878FF]/20 pt-2 px-2 flex items-center justify-between gap-2">
                <span className="text-xs text-slate-500 dark:text-[#AFC4E8] tabular-nums">
                  {liveSearchItems.length}
                </span>
                <button
                  type="button"
                  onClick={handleSubmitFullSearch}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
                >
                  <span>{t.viewAll}</span>
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  const renderSection = (sectionId: DashboardSectionId) => {
    switch (sectionId) {
      case 'welcome':
        return (
          <section
            key="welcome"
            id="home-welcome"
            className="relative rounded-3xl border border-slate-200/90 dark:border-[#2878FF]/25 bg-gradient-to-br from-white via-blue-50/45 to-violet-50/50 dark:from-[#081426] dark:via-[#102442] dark:to-[#161945] p-5 sm:p-8 lg:p-10 shadow-sm dark:shadow-[0_24px_60px_-28px_rgba(40,120,255,0.28)]"
          >
            {/* Subtle minimal blue-violet lighting */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl"
            >
              <div className="absolute -top-28 -left-24 h-72 w-72 rounded-full bg-[#2878FF]/10 dark:bg-[#2878FF]/18 blur-3xl" />
              <div className="absolute -bottom-32 right-6 h-80 w-80 rounded-full bg-[#7654E8]/10 dark:bg-[#7654E8]/18 blur-3xl" />
            </div>

            <div className="relative z-10 space-y-6">
              {/* Quiet top utility bar inside hero */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-medium text-slate-600 dark:text-[#AFC4E8] tabular-nums">
                  {TOOLS.length} {t.toolsCountSuffix} · {CATEGORIES.length} {t.navCategories}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onOpenCustomizer}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/85 dark:bg-[#172C49]/85 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF] transition whitespace-nowrap"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 text-[#2878FF] dark:text-[#66A3FF]" />
                    <span>{t.customizeDashboardBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegionalOpen((o) => !o)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                      regionalOpen
                        ? 'border-[#2878FF] bg-blue-50 text-blue-700 dark:bg-[#172C49] dark:text-white'
                        : 'border-slate-200 dark:border-[#2878FF]/25 bg-white/85 dark:bg-[#172C49]/85 text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]'
                    }`}
                  >
                    <span>{currency}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openShareModal(buildInviteSharePayload())}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/85 dark:bg-[#172C49]/85 px-3 py-1.5 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:border-[#2878FF] transition whitespace-nowrap"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>{t.footerShare}</span>
                  </button>
                  <PWAInstallButton label={t.installApp} />
                </div>
              </div>

              {regionalOpen && (
                <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/30 bg-white/95 dark:bg-[#102442]/95 p-3.5 grid gap-3 sm:grid-cols-3">
                  <label className="block text-xs">
                    <span className="font-medium text-slate-500 dark:text-[#AFC4E8]">
                      {t.currencyLabel}
                    </span>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#172C49] px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-white"
                    >
                      {INTERNATIONAL_CURRENCIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="text-xs">
                    <span className="font-medium text-slate-500 dark:text-[#AFC4E8]">
                      {t.measurementLabel}
                    </span>
                    <div className="mt-1 grid grid-cols-2 gap-1.5">
                      {(['metric', 'imperial'] as const).map((sys) => (
                        <button
                          key={sys}
                          type="button"
                          onClick={() => setMeasurementSystem(sys)}
                          className={`rounded-lg border py-1.5 text-xs font-semibold ${
                            measurementSystem === sys
                              ? 'border-[#2878FF] bg-blue-50 text-blue-700 dark:bg-[#172C49] dark:text-white'
                              : 'border-slate-200 dark:border-[#2878FF]/25 text-slate-600 dark:text-[#AFC4E8]'
                          }`}
                        >
                          {sys === 'metric' ? t.metricLabel : t.imperialLabel}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="block text-xs">
                    <span className="font-medium text-slate-500 dark:text-[#AFC4E8]">
                      {t.dateFormatLabel}
                    </span>
                    <select
                      value={dateFormat}
                      onChange={(e) => setDateFormat(e.target.value as DateFormatPattern)}
                      className="mt-1 w-full rounded-lg border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#172C49] px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
                    >
                      <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                      <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                      <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                    </select>
                  </label>
                </div>
              )}

              <div className="grid gap-8 lg:grid-cols-12 items-center">
                <div className="lg:col-span-7 space-y-5">
                  <div className="space-y-3">
                    <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-slate-950 dark:text-white text-balance leading-[1.12]">
                      {t.heroTitle}
                    </h1>
                    <p className="text-sm sm:text-base lg:text-lg text-slate-600 dark:text-[#AFC4E8] max-w-2xl leading-relaxed">
                      {t.heroSubtitle}
                    </p>
                  </div>

                  {integrateSearchInHero && renderSearchBar(true)}
                </div>

                {/* Clean calm Hero Studio Visual (desktop & tablet framed) */}
                <div className="lg:col-span-5">
                  <div className="aspect-[16/10] w-full overflow-hidden rounded-2xl border border-slate-200/80 dark:border-[#2878FF]/25 bg-gradient-to-br from-blue-100 to-violet-100 dark:from-[#102442] dark:to-[#172C49]">
                    {!heroImgFailed ? (
                      <img
                        src={heroStudioPrism}
                        alt="Minimalist studio glass prisms representing LifeHub modular utilities"
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgFailed(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center bg-[#081426]">
                        <LifeHubLogo variant="loading" surface="dark" showTagline />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
        );

      case 'search':
        if (integrateSearchInHero) return null;
        return (
          <section key="search" id="home-search" className="relative z-20">
            {renderSearchBar(false)}
          </section>
        );

      case 'quick-access':
        return (
          <section key="quick-access" id="home-quick-access" className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Zap className="h-5 w-5 text-[#2878FF] dark:text-[#66A3FF]" />
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                    {t.quickAccessHeading}
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8] mt-0.5">
                  {t.quickAccessSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenCustomizer}
                className="text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{t.customizeDashboardBtn}</span>
              </button>
            </div>

            {/* 4 Clean Play Store Quick-Access Cards */}
            <div className="grid gap-3.5 sm:gap-4 grid-cols-2 lg:grid-cols-4">
              <button
                type="button"
                onClick={onOpenFavorites}
                className="lh-card group text-start rounded-2xl border border-slate-200/90 dark:border-[#2878FF]/20 bg-white/95 dark:bg-[#172C49]/95 p-4 sm:p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#2878FF]/60 flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 dark:bg-[#102442] border border-blue-100 dark:border-[#2878FF]/25 text-[#2878FF] dark:text-[#66A3FF]">
                    <Heart className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-mono text-slate-500 dark:text-[#AFC4E8] tabular-nums">
                    {favorites.length}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-[#2878FF] dark:group-hover:text-[#66A3FF] transition-colors">
                    {t.savedFavorites}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-[#AFC4E8] line-clamp-2 leading-relaxed">
                    {t.pinnedDockEmpty}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF]">
                  <span>{t.viewAll}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
                </div>
              </button>

              <button
                type="button"
                onClick={onOpenRecent}
                className="lh-card group text-start rounded-2xl border border-slate-200/90 dark:border-[#2878FF]/20 bg-white/95 dark:bg-[#172C49]/95 p-4 sm:p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#2878FF]/60 flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 dark:bg-[#102442] border border-indigo-100 dark:border-[#2878FF]/25 text-[#7654E8] dark:text-[#A78FFF]">
                    <History className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-mono text-slate-500 dark:text-[#AFC4E8] tabular-nums">
                    {recentlyUsedList.length}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-[#2878FF] dark:group-hover:text-[#66A3FF] transition-colors">
                    {t.recentlyUsed}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-[#AFC4E8] line-clamp-2 leading-relaxed">
                    {t.recentSubtitle}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF]">
                  <span>{t.seeRecent}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenWorkspace()}
                className="lh-card group text-start rounded-2xl border border-slate-200/90 dark:border-[#2878FF]/20 bg-white/95 dark:bg-[#172C49]/95 p-4 sm:p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#2878FF]/60 flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 dark:bg-[#102442] border border-sky-100 dark:border-[#2878FF]/25 text-sky-600 dark:text-sky-400">
                    <FolderOpen className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-mono text-slate-500 dark:text-[#AFC4E8] tabular-nums">
                    {savedWorkspaceCount}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-[#2878FF] dark:group-hover:text-[#66A3FF] transition-colors">
                    {t.workspaceTitle}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-[#AFC4E8] line-clamp-2 leading-relaxed">
                    {t.workspaceSubtitle}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF]">
                  <span>{t.commonOpen}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenAssistant()}
                className="lh-card group text-start rounded-2xl border border-slate-200/90 dark:border-[#2878FF]/25 bg-gradient-to-br from-white to-violet-50/50 dark:from-[#172C49] dark:to-[#1B2252] p-4 sm:p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#7654E8]/70 flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#2878FF] to-[#7654E8] text-white shadow-sm">
                    <Bot className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-medium text-slate-500 dark:text-[#AFC4E8]">
                    AI
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-[#2878FF] dark:group-hover:text-[#66A3FF] transition-colors">
                    {t.aiTitle}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-[#AFC4E8] line-clamp-2 leading-relaxed">
                    {t.aiSubtitle}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF]">
                  <span>{t.startChattingLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
                </div>
              </button>
            </div>

            {/* Pinned Quick Dock (clean flat bar, only shown cleanly when user pins tools or wants quick dock) */}
            {pinnedToolList.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-[#AFC4E8] me-1">
                  <Pin className="h-3.5 w-3.5 text-[#7654E8] dark:text-[#A78FFF]" />
                  {t.pinnedDockHeading}:
                </span>
                {pinnedToolList.map((tool) => {
                  const Icon = tool.icon;
                  const locTool = getLocalizedTool(tool, language);
                  return (
                    <div
                      key={tool.id}
                      className="inline-flex items-center rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenTool(tool.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-white hover:text-[#2878FF] dark:hover:text-[#66A3FF]"
                      >
                        <Icon className="h-3.5 w-3.5 text-[#2878FF] dark:text-[#66A3FF]" />
                        <span>{locTool.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => togglePinnedTool(tool.id)}
                        aria-label={`${t.unpinTool}: ${locTool.name}`}
                        className="px-2 py-1.5 text-slate-400 hover:text-rose-500 border-s border-slate-200 dark:border-[#2878FF]/20"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Custom Quick-Access Tool Selection (only when user picked tools in Customizer) */}
            {quickAccessToolList.length > 0 &&
              quickAccessToolList.some(
                (tool, idx) =>
                  tool.id !== ['photo-editor', 'pdf-merger', 'career-cv-builder', 'qr-generator', 'json-formatter', 'to-do-list'][idx]
              ) && (
                <div className={cardGridClass}>
                  {quickAccessToolList.map((tool) => (
                    <ToolCard
                      key={tool.id}
                      tool={tool}
                      onOpen={onOpenTool}
                      layout={dashboardPrefs.cardLayout}
                    />
                  ))}
                </div>
              )}

            <TodayDigestWidget
              heading={t.todayDigestHeading}
              onOpenTool={onOpenTool}
              onOpenWorkspace={onOpenWorkspace}
            />
          </section>
        );

      case 'ai-shortcut':
        return (
          <section
            key="ai-shortcut"
            id="home-ai-shortcut"
            className="lh-card rounded-3xl border border-blue-200/90 dark:border-[#2878FF]/30 bg-gradient-to-r from-blue-50/75 via-white to-violet-50/75 dark:from-[#081426] dark:via-[#102442] dark:to-[#18184B] p-6 sm:p-7 space-y-4 shadow-sm dark:shadow-[0_16px_40px_-20px_rgba(2,8,22,0.85)]"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-4 min-w-0">
                <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#2878FF] to-[#7654E8] text-white flex items-center justify-center shrink-0 shadow-[0_8px_22px_-6px_rgba(40,120,255,0.55)]">
                  <Bot className="h-6 w-6" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-[#AFC4E8]">
                    <span>{t.aiTitle}</span>
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-950 dark:text-white">
                    {t.aiTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8] leading-relaxed max-w-2xl">
                    {t.aiSubtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenAssistant()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] hover:brightness-110 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_24px_-6px_rgba(40,120,255,0.6)] transition whitespace-nowrap shrink-0"
              >
                <Sparkles className="h-4 w-4" />
                <span>{t.startChattingLabel}</span>
              </button>
            </div>

            {aiStatus.checked && !aiStatus.configured ? (
              <div className="rounded-2xl border border-amber-300/70 dark:border-amber-500/35 bg-amber-50/90 dark:bg-amber-950/35 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>
                  {t.aiUnconfiguredNote}
                </span>
              </div>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {(
                  [
                    { label: t.aiSuggestion1, topic: 'career' as AICategoryFocus },
                    { label: t.aiSuggestion2, topic: 'business' as AICategoryFocus },
                    { label: t.aiSuggestion3, topic: 'education' as AICategoryFocus },
                    { label: t.aiSuggestion7, topic: 'general' as AICategoryFocus },
                  ]
                ).map((qp, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onOpenAssistant(qp.label, qp.topic)}
                    className="text-start rounded-xl border border-slate-200/90 dark:border-[#2878FF]/20 bg-white/90 dark:bg-[#172C49]/90 px-3.5 py-2.5 hover:border-[#2878FF] transition flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-semibold text-slate-800 dark:text-white truncate">
                      {qp.label}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#2878FF] dark:text-[#66A3FF] shrink-0 rtl:-scale-x-100" />
                  </button>
                ))}
              </div>
            )}
          </section>
        );

      case 'favorites':
        return (
          <section key="favorites" id="home-favorites" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bookmark className="h-5 w-5 text-[#2878FF] dark:text-[#66A3FF]" />
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                  {t.savedFavorites}
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenCustomizer}
                  className="text-xs font-medium text-slate-500 dark:text-[#AFC4E8] hover:text-[#2878FF] dark:hover:text-white"
                >
                  {t.customizeDashboardBtn}
                </button>
                {orderedFavoriteTools.length > 0 && (
                  <button
                    type="button"
                    onClick={onOpenFavorites}
                    className="text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline tabular-nums"
                  >
                    {t.viewAll} ({orderedFavoriteTools.length})
                  </button>
                )}
              </div>
            </div>

            {orderedFavoriteTools.length === 0 ? (
              <div className="lh-card rounded-2xl border border-slate-200 dark:border-[#2878FF]/20 bg-white/90 dark:bg-[#172C49]/90 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8]">
                  {t.emptyFavorites}
                </p>
                <button
                  type="button"
                  onClick={onBrowseCategories}
                  className="rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 shrink-0"
                >
                  {t.browseToolsBtn}
                </button>
              </div>
            ) : (
              <div className={cardGridClass}>
                {orderedFavoriteTools.slice(0, 8).map((tool) => (
                  <ToolCard
                    key={tool.id}
                    tool={tool}
                    onOpen={onOpenTool}
                    layout={dashboardPrefs.cardLayout}
                  />
                ))}
              </div>
            )}
          </section>
        );

      case 'recent':
        return (
          <section key="recent" id="home-recent" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <History className="h-5 w-5 text-[#2878FF] dark:text-[#66A3FF]" />
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                    {t.jumpBackIn}
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8] mt-0.5">
                  {t.recentSubtitle}
                </p>
              </div>
              {recentlyUsedList.length > 0 && (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      void clearRecentTools();
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-[#AFC4E8] hover:text-rose-500 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{t.searchClearHistory}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenRecent}
                    className="text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline tabular-nums whitespace-nowrap"
                  >
                    {t.seeRecent} ({recentlyUsedList.length})
                  </button>
                </div>
              )}
            </div>

            {recentlyUsedList.length > 0 ? (
              <div className="grid gap-3.5 sm:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
                {recentlyUsedList.slice(0, 8).map((tool) => {
                  const Icon = tool.icon;
                  const rawCat = getCategoryById(tool.category);
                  const cat = rawCat ? getLocalizedCategory(rawCat, language) : undefined;
                  const locTool = getLocalizedTool(tool, language);
                  return (
                    <div
                      key={tool.id}
                      className="lh-card group relative rounded-2xl border border-slate-200/90 dark:border-[#2878FF]/20 bg-white/95 dark:bg-[#172C49]/95 p-4 flex flex-col justify-between gap-3 hover:border-[#2878FF]/60 transition-all duration-150"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenTool(tool.id)}
                          className={`flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 dark:bg-[#102442] border border-slate-200/70 dark:border-[#2878FF]/25 ${cat?.accentColor || 'text-[#2878FF] dark:text-[#66A3FF]'}`}
                          aria-label={`${t.openToolLabel}: ${locTool.name}`}
                        >
                          <Icon className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void removeRecentTool(tool.id);
                          }}
                          aria-label={`${t.commonDelete}: ${locTool.name}`}
                          title={t.commonDelete}
                          className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-slate-400 dark:text-[#AFC4E8]/80 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-[#102442] transition-colors"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenTool(tool.id)}
                        className="text-start space-y-1 flex-1"
                      >
                        <div className="text-[11px] font-medium text-[#2878FF] dark:text-[#66A3FF]">
                          {cat?.shortName}
                        </div>
                        <div className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-white group-hover:text-[#2878FF] dark:group-hover:text-[#66A3FF] truncate">
                          {locTool.name}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-[#AFC4E8] line-clamp-2 leading-relaxed">
                          {locTool.shortDescription}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenTool(tool.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline pt-1"
                      >
                        <span>{t.openToolLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="lh-card rounded-2xl border border-slate-200/90 dark:border-[#2878FF]/20 bg-white/90 dark:bg-[#172C49]/90 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Clock className="h-5 w-5 text-slate-400 dark:text-[#AFC4E8] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {t.recentlyUsed}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-[#AFC4E8] mt-0.5">
                      {t.emptyRecent}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {['photo-editor', 'pdf-merger', 'qr-generator'].map((id) => {
                    const starter = getToolById(id);
                    if (!starter) return null;
                    const locStarter = getLocalizedTool(starter, language);
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onOpenTool(id)}
                        className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF] transition"
                      >
                        {locStarter.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        );

      case 'recommended':
        return (
          <section key="recommended" id="home-recommended" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-[#7654E8] dark:text-[#A78FFF]" />
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                    {t.recommendedTools}
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8] mt-0.5">
                  {t.recommendedSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenCustomizer}
                className="text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline whitespace-nowrap"
              >
                {t.customizeDashboardBtn}
              </button>
            </div>

            <div className={cardGridClass}>
              {personalizedRecs.tools.map((tool) => (
                <ToolCard
                  key={tool.id}
                  tool={tool}
                  onOpen={onOpenTool}
                  layout={dashboardPrefs.cardLayout}
                />
              ))}
            </div>
          </section>
        );

      case 'categories':
        return (
          <section key="categories" id="home-categories" className="space-y-6 scroll-mt-20">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                  {t.categoriesHeading}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8] mt-0.5">
                  {t.categoriesSubtitle}
                </p>
              </div>
              <div className="flex items-center gap-3">
                {dashboardPrefs.hiddenCategories.length > 0 && (
                  <button
                    type="button"
                    onClick={onOpenCustomizer}
                    className="text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline whitespace-nowrap"
                  >
                    {dashboardPrefs.hiddenCategories.length} · {t.customizeDashboardBtn}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onBrowseCategories}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] hover:brightness-110 px-4 py-2 text-xs font-semibold text-white shadow-sm transition whitespace-nowrap"
                >
                  <span>{t.viewDirectory}</span>
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </button>
              </div>
            </div>

            {visibleCategories.length === 0 ? (
              <div className="lh-card rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/90 dark:bg-[#172C49]/90 p-6 text-center space-y-2.5">
                <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
                  {t.noCategoriesMatch}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    for (const cid of dashboardPrefs.hiddenCategories) {
                      void toggleCategoryVisibility(cid);
                    }
                  }}
                  className="rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-4 py-2 text-xs font-semibold text-white hover:brightness-110"
                >
                  {t.categoryGroupAll}
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Compact Popular / Featured Categories Highlight */}
                {spotlightCategories.items.length > 0 && (
                  <div className="rounded-2xl border border-slate-200/80 dark:border-[#2878FF]/25 bg-gradient-to-r from-blue-50/50 via-white to-violet-50/50 dark:from-[#0D1E3A] dark:via-[#102442] dark:to-[#18184B] p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF]">
                        <Sparkles className="h-3.5 w-3.5 text-[#7654E8] dark:text-[#A78FFF]" />
                        {spotlightCategories.label}
                      </span>
                      <button
                        type="button"
                        onClick={onBrowseCategories}
                        className="text-xs font-semibold text-slate-600 dark:text-[#AFC4E8] hover:text-[#2878FF] dark:hover:text-white transition"
                      >
                        {t.viewDirectory} ({CATEGORIES.length}) →
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {spotlightCategories.items.map((rawCat) => {
                        const cat = getLocalizedCategory(rawCat, language);
                        const Icon = cat.icon;
                        const count = TOOLS.filter((item) => item.category === cat.id).length;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => onSelectCategory(cat.id)}
                            className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/95 px-3.5 py-3 text-start hover:border-[#2878FF] transition"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#2878FF] to-[#7654E8] text-white shrink-0">
                                <Icon className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                                  {cat.name}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-[#AFC4E8] font-mono tabular-nums">
                                  {count} {t.toolsCountSuffix}
                                </div>
                              </div>
                            </div>
                            <ArrowRight className="h-3.5 w-3.5 text-[#2878FF] dark:text-[#66A3FF] shrink-0 rtl:rotate-180" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 12 Official Categories Grid */}
                <div className="grid gap-3.5 sm:gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
                  {visibleCategories.map((rawCat, index) => {
                    const cat = getLocalizedCategory(rawCat, language);
                    const Icon = cat.icon;
                    const count = TOOLS.filter((toolItem) => toolItem.category === cat.id).length;
                    if (count === 0) return null;
                    const isViolet = index % 2 === 1;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => onSelectCategory(cat.id)}
                        className="lh-card group text-start rounded-2xl border border-slate-200/90 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/95 p-3.5 sm:p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#2878FF]/70 shadow-sm dark:shadow-[0_12px_28px_-16px_rgba(2,8,22,0.85)] flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div
                              className={`flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border ${
                                isViolet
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
                          <p className="text-[11px] sm:text-xs text-slate-600 dark:text-[#AFC4E8] line-clamp-2 leading-relaxed">
                            {cat.description}
                          </p>
                        </div>
                        <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF]">
                          <span>{t.openCategoryLabel}</span>
                          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        );

      case 'popular':
        return (
          <section key="popular" id="home-popular" className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                  {t.popularTools}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8] mt-0.5">
                  {popularSelection.subtitle}
                </p>
              </div>
              {popularSelection.tools.length > 8 && (
                <button
                  type="button"
                  onClick={() => setPopularExpanded((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline tabular-nums whitespace-nowrap"
                >
                  <span>
                    {popularExpanded
                      ? t.showLessTab
                      : `${t.viewAll} (${popularSelection.tools.length})`}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </button>
              )}
            </div>

            <div className={cardGridClass}>
              {displayedPopular.map((tool) => (
                <ToolCard
                  key={tool.id}
                  tool={tool}
                  onOpen={onOpenTool}
                  layout={dashboardPrefs.cardLayout}
                />
              ))}
            </div>
          </section>
        );

      case 'new':
        return (
          <section key="new" id="home-new" className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <ImageIcon className="h-5 w-5 text-sky-600 dark:text-sky-400" />
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                    {t.newToolsTab}
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8] mt-0.5">
                  {t.newToolsSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={onBrowseCategories}
                className="text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                {t.exploreAllToolsCta} ({TOOLS.length}) <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
              </button>
            </div>

            <div className={cardGridClass}>
              {visibleNewTools.map((tool) => (
                <ToolCard
                  key={tool.id}
                  tool={tool}
                  onOpen={onOpenTool}
                  layout={dashboardPrefs.cardLayout}
                />
              ))}
            </div>
          </section>
        );
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="space-y-10 sm:space-y-12"
    >
      {/* Render all visible dashboard sections in the user's configured order */}
      {visibleSections.map((secId, index) => {
        const anchorIndex = visibleSections.includes('search') && !integrateSearchInHero
          ? visibleSections.indexOf('search')
          : 0;
        return (
          <React.Fragment key={secId}>
            {renderSection(secId)}
            {index === anchorIndex && (
              <section id="home-featured" className="space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                      {t.featuredToolsHeading}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8] mt-0.5">
                      {t.featuredSubtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onBrowseCategories}
                    className="text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    {t.exploreAllToolsCta} ({TOOLS.length}) <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
                  </button>
                </div>

                <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
                  {featuredItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => onOpenTool(item.toolId)}
                        className="lh-card group text-start rounded-2xl border border-slate-200/90 dark:border-[#2878FF]/20 bg-white/95 dark:bg-[#172C49]/95 p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#2878FF]/60 shadow-sm dark:shadow-[0_12px_28px_-16px_rgba(2,8,22,0.85)] flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 dark:bg-[#102442] border border-slate-200/70 dark:border-[#2878FF]/25 shrink-0">
                              <Icon className={`h-5 w-5 ${item.iconColor}`} />
                            </div>
                            <span className="text-xs font-medium text-slate-500 dark:text-[#AFC4E8] truncate">
                              {item.categoryLabel}
                            </span>
                          </div>
                          <div className="space-y-1">
                            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white group-hover:text-[#2878FF] dark:group-hover:text-[#66A3FF] transition-colors">
                              {item.name}
                            </h3>
                            <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8] line-clamp-2 leading-relaxed">
                              {item.description}
                            </p>
                          </div>
                        </div>
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF]">
                          <span>{t.openToolLabel}</span>
                          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
            {index === anchorIndex && (
              <AdUnit placement="homeTopBanner" variant="horizontal" />
            )}
          </React.Fragment>
        );
      })}

      {/* Share LifeHub with Friends */}
      <section className="lh-card rounded-3xl border border-slate-200/90 dark:border-[#2878FF]/25 bg-gradient-to-br from-white via-blue-50/40 to-violet-50/40 dark:from-[#0D1E3A] dark:via-[#102442] dark:to-[#18174A] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-950 dark:text-white">
            {t.inviteFriendsTitle}
          </h2>
          <p className="text-sm text-slate-600 dark:text-[#AFC4E8] leading-relaxed">
            {t.inviteFriendsDesc}
          </p>
        </div>
        <button
          type="button"
          onClick={() => openShareModal(buildInviteSharePayload())}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl lh-accent-bg hover:brightness-110 px-5 py-3 text-sm font-semibold text-white shadow-sm shrink-0 transition"
        >
          <Share2 className="h-4 w-4" />
          <span>{t.inviteFriendsBtn}</span>
        </button>
      </section>

      {/* Monetization slots (consent-gated, hidden unless configured) */}
      <AdUnit placement="homeBottomBanner" variant="horizontal" />
      <SponsoredPlacementsSection />
    </motion.div>
  );
};
