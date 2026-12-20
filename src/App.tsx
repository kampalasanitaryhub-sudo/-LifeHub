import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Briefcase,
  ChevronDown,
  CircleUserRound,
  FolderOpen,
  Globe,
  Grid2X2,
  Heart,
  HelpCircle,
  Home,
  LogIn,
  LogOut,
  Moon,
  Search,
  Share2,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { CATEGORIES, getCategoryById, getToolById, TOOLS } from './tools/registry';
import type { CategoryId, ToolDefinition } from './types/tools';
import type { AICategoryFocus } from './types/ai';
import { NotificationProvider } from './context/NotificationContext';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { NotificationBell, ToastStack } from './components/NotificationCenter';
import { LifeHubLoadingScreen, LifeHubLogo } from './components/LifeHubLogo';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToolCard } from './components/ToolCard';
import { CommandPalette } from './components/CommandPalette';
import { HomeShowcase } from './components/home/HomeShowcase';
import { DashboardCustomizer } from './components/home/DashboardCustomizer';
import { InfoModal, type InfoModalPage } from './components/InfoModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import type { HelpTab } from './components/HelpCentrePage';
import { ShareModal } from './components/ShareModal';
import type { UnavailableDestinationReason } from './components/share/UnavailableDestinationPage';
import { ConsentProvider, useConsent } from './context/ConsentContext';
import { CookieConsentBanner } from './components/ads/CookieConsentBanner';
import { AdUnit } from './components/ads/AdUnit';

const ToolRunner = lazy(() => import('./components/ToolRunner').then((m) => ({ default: m.ToolRunner })));
const WorkspaceHub = lazy(() => import('./components/WorkspaceHub').then((m) => ({ default: m.WorkspaceHub })));
const LifeHubAIPage = lazy(() => import('./components/ai/LifeHubAIPage').then((m) => ({ default: m.LifeHubAIPage })));
const ImageToolsHub = lazy(() => import('./components/tools/image/ImageToolsHub').then((m) => ({ default: m.ImageToolsHub })));
const PdfToolsHub = lazy(() => import('./components/tools/pdf/PdfToolsHub').then((m) => ({ default: m.PdfToolsHub })));
const DesignToolsHub = lazy(() => import('./components/tools/design/DesignToolsHub').then((m) => ({ default: m.DesignToolsHub })));
const WritingToolsHub = lazy(() => import('./components/tools/writing/WritingToolsHub').then((m) => ({ default: m.WritingToolsHub })));
const BusinessToolsHub = lazy(() => import('./components/tools/business/BusinessToolsHub').then((m) => ({ default: m.BusinessToolsHub })));
const StudyToolsHub = lazy(() => import('./components/tools/study/StudyToolsHub').then((m) => ({ default: m.StudyToolsHub })));
const EverydayToolsHub = lazy(() => import('./components/tools/everyday/EverydayToolsHub').then((m) => ({ default: m.EverydayToolsHub })));
const EntertainmentToolsHub = lazy(() => import('./components/tools/entertainment/EntertainmentToolsHub').then((m) => ({ default: m.EntertainmentToolsHub })));
const SocialToolsHub = lazy(() => import('./components/tools/social/SocialToolsHub').then((m) => ({ default: m.SocialToolsHub })));
const DeveloperToolsHub = lazy(() => import('./components/tools/developer/DeveloperToolsHub').then((m) => ({ default: m.DeveloperToolsHub })));
const CareerToolsHub = lazy(() => import('./components/tools/career/CareerToolsHub').then((m) => ({ default: m.CareerToolsHub })));
const WallpaperStudioHub = lazy(() => import('./components/tools/wallpaper/WallpaperStudioHub').then((m) => ({ default: m.WallpaperStudioHub })));
const ProfilePage = lazy(() => import('./components/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const HelpCentrePage = lazy(() => import('./components/HelpCentrePage').then((m) => ({ default: m.HelpCentrePage })));
const CategoriesDirectoryPage = lazy(() => import('./components/categories/CategoriesDirectoryPage').then((m) => ({ default: m.CategoriesDirectoryPage })));
const SearchResultsPage = lazy(() => import('./components/search/SearchResultsPage').then((m) => ({ default: m.SearchResultsPage })));
const SharedCreationPage = lazy(() => import('./components/share/SharedCreationPage').then((m) => ({ default: m.SharedCreationPage })));
const UnavailableDestinationPage = lazy(() => import('./components/share/UnavailableDestinationPage').then((m) => ({ default: m.UnavailableDestinationPage })));
import {
  buildCategorySharePayload,
  buildInviteSharePayload,
} from './utils/shareUtils';
import { setPendingWorkspaceSection } from './utils/workspaceStorage';
import type { GlobalSearchFilter, GlobalSearchSort } from './utils/globalSearch';
import type { WorkspaceSectionId } from './types/workspace';
import { getLanguageOption } from './i18n/translations';
import { getLocalizedCategory } from './i18n/catalogTranslations';
import { LanguageSelector } from './components/LanguageSelector';

type ActiveRoute =
  | { type: 'home' }
  | { type: 'categories' }
  | { type: 'workspace' }
  | { type: 'assistant' }
  | { type: 'profile' }
  | { type: 'help'; tab?: HelpTab }
  | { type: 'category'; categoryId: CategoryId }
  | { type: 'favorites' }
  | { type: 'recent' }
  | { type: 'search'; query: string; filter?: GlobalSearchFilter; sort?: GlobalSearchSort }
  | { type: 'tool'; toolId: string }
  | { type: 'share'; shareId: string }
  | { type: 'unavailable'; reason: UnavailableDestinationReason; slug?: string };

const VALID_SEARCH_FILTERS: GlobalSearchFilter[] = [
  'all',
  'tools',
  'categories',
  'projects',
  'documents',
  'designs',
  'favorites',
];

function buildSearchHash(query: string, filter: GlobalSearchFilter = 'all', sort: GlobalSearchSort = 'relevance'): string {
  const params = new URLSearchParams();
  if (query.trim()) params.set('q', query.trim());
  if (filter && filter !== 'all') params.set('filter', filter);
  if (sort && sort !== 'relevance') params.set('sort', sort);
  const qs = params.toString();
  return qs ? `#search?${qs}` : '#search';
}

function parseHashRoute(): ActiveRoute {
  const rawHash = window.location.hash.replace(/^#/, '');
  const [hash, queryString = ''] = rawHash.split('?');
  if (!hash || hash === 'home' || hash === 'login' || hash === 'register') {
    return { type: 'home' };
  }
  if (hash === 'categories') return { type: 'categories' };
  if (hash === 'workspace') return { type: 'workspace' };
  if (hash === 'assistant') return { type: 'assistant' };
  if (hash === 'profile') return { type: 'profile' };
  if (hash === 'search') {
    const params = new URLSearchParams(queryString);
    const q = params.get('q') || '';
    const fRaw = params.get('filter') as GlobalSearchFilter | null;
    const sRaw = params.get('sort') as GlobalSearchSort | null;
    return {
      type: 'search',
      query: q,
      filter: fRaw && VALID_SEARCH_FILTERS.includes(fRaw) ? fRaw : 'all',
      sort: sRaw === 'alpha' ? 'alpha' : 'relevance',
    };
  }
  if (hash === 'help') {
    const params = new URLSearchParams(queryString);
    const tabParam = params.get('tab');
    const validTabs: HelpTab[] = ['all', 'getting-started', 'tutorials', 'troubleshooting', 'faq', 'support'];
    const tab = tabParam && validTabs.includes(tabParam as HelpTab) ? (tabParam as HelpTab) : undefined;
    return { type: 'help', tab };
  }
  if (hash === 'tutorials') return { type: 'help', tab: 'tutorials' };
  if (hash === 'support') return { type: 'help', tab: 'support' };
  if (hash === 'favorites') return { type: 'favorites' };
  if (hash === 'recent') return { type: 'recent' };
  if (hash.startsWith('share/')) {
    const shareId = hash.slice('share/'.length).trim();
    if (shareId) return { type: 'share', shareId };
    return { type: 'unavailable', reason: 'share-not-found' };
  }
  if (hash.startsWith('category/')) {
    const cid = hash.slice('category/'.length) as CategoryId;
    if (getCategoryById(cid)) return { type: 'category', categoryId: cid };
    return { type: 'unavailable', reason: 'category-not-found', slug: cid };
  }
  if (hash.startsWith('tool/')) {
    const tid = hash.slice('tool/'.length);
    if (getToolById(tid)) return { type: 'tool', toolId: tid };
    return { type: 'unavailable', reason: 'tool-not-found', slug: tid };
  }
  return { type: 'unavailable', reason: 'route-not-found', slug: hash };
}

const LifeHubShell: React.FC = () => {
  const {
    user,
    authLoading,
    authBusy,
    authError,
    authCanRetryRedirect,
    clearAuthError,
    signInWithGoogle,
    signInWithGoogleRedirect,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    signOutUser,
    resolvedTheme,
    toggleTheme,
    appearance,
    userProfile,
    favorites,
    pinnedTools,
    togglePinnedTool,
    recentTools,
    recordToolUsage,
    removeRecentTool,
    clearRecentTools,
    language,
    t,
    currency,
    setCurrency,
    measurementSystem,
    setMeasurementSystem,
    dateFormat,
    setDateFormat,
    sharePayload,
    openShareModal,
    closeShareModal,
  } = useWorkspace();
  const { openPreferences: openCookiePreferences } = useConsent();

  const [route, setRoute] = useState<ActiveRoute>(() => parseHashRoute());
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [infoModal, setInfoModal] = useState<InfoModalPage>(null);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(() => {
    const hash = window.location.hash.replace(/^#/, '');
    if (hash === 'login') return 'login';
    if (hash === 'register') return 'register';
    return null;
  });
  const [bootSettled, setBootSettled] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [aiLaunchState, setAiLaunchState] = useState<{
    prompt?: string;
    topic?: AICategoryFocus;
  } | null>(null);
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const lastDirectRecordedToolRef = useRef<string | null>(null);
  const recordToolUsageRef = useRef(recordToolUsage);
  recordToolUsageRef.current = recordToolUsage;

  const activeRouteToolId = route.type === 'tool' ? route.toolId : null;
  useEffect(() => {
    if (!activeRouteToolId) {
      lastDirectRecordedToolRef.current = null;
      return;
    }
    if (lastDirectRecordedToolRef.current === activeRouteToolId) {
      lastDirectRecordedToolRef.current = null;
      return;
    }
    recordToolUsageRef.current(activeRouteToolId);
  }, [activeRouteToolId]);

  useEffect(() => {
    const timer = window.setTimeout(() => setBootSettled(true), 600);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (user && authModalMode) {
      setAuthModalMode(null);
      if (window.location.hash === '#login' || window.location.hash === '#register') {
        window.location.hash = '#home';
      }
    }
  }, [authModalMode, user]);

  useEffect(() => {
    const onHashChange = () => {
      const h = window.location.hash.replace(/^#/, '');
      if (h === 'login') {
        setAuthModalMode('login');
      } else if (h === 'register') {
        setAuthModalMode('register');
      } else {
        setRoute(parseHashRoute());
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Keyboard shortcuts: Cmd/Ctrl+K Command Palette & '/' Search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((open) => !open);
        return;
      }
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        if (searchInputRef.current) {
          searchInputRef.current.focus();
        } else {
          setCommandPaletteOpen(true);
        }
      } else if (e.key === 'Escape') {
        setSearchFocused(false);
        setAccountMenuOpen(false);
        setLangMenuOpen(false);
        setCommandPaletteOpen(false);
        setCustomizerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close search dropdown on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const navigateTo = (next: ActiveRoute) => {
    let hash = '#home';
    if (next.type === 'categories') hash = '#categories';
    else if (next.type === 'workspace') hash = '#workspace';
    else if (next.type === 'assistant') hash = '#assistant';
    else if (next.type === 'profile') hash = '#profile';
    else if (next.type === 'help') hash = next.tab ? `#help?tab=${next.tab}` : '#help';
    else if (next.type === 'favorites') hash = '#favorites';
    else if (next.type === 'recent') hash = '#recent';
    else if (next.type === 'search') hash = buildSearchHash(next.query, next.filter, next.sort);
    else if (next.type === 'category') hash = `#category/${next.categoryId}`;
    else if (next.type === 'tool') hash = `#tool/${next.toolId}`;
    else if (next.type === 'share') hash = `#share/${next.shareId}`;

    if (window.location.hash !== hash) {
      window.location.hash = hash;
    } else {
      setRoute(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setSearchFocused(false);
    setAccountMenuOpen(false);
    setLangMenuOpen(false);
  };

  const navigateToWorkspaceSection = (section?: WorkspaceSectionId) => {
    if (section) {
      setPendingWorkspaceSection(section);
      const targetHash = `#workspace?section=${section}`;
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      } else {
        setRoute({ type: 'workspace' });
      }
      setSearchFocused(false);
      return;
    }
    navigateTo({ type: 'workspace' });
  };

  const openAssistant = (starterPrompt?: string, topic?: AICategoryFocus) => {
    if (starterPrompt || topic) {
      setAiLaunchState({ prompt: starterPrompt, topic });
    }
    navigateTo({ type: 'assistant' });
  };

  const handleNotificationRoute = (targetRoute: string) => {
    if (targetRoute === '#dashboard-customizer') {
      navigateTo({ type: 'home' });
      setCustomizerOpen(true);
      return;
    }
    const cleanHash = targetRoute.startsWith('#') ? targetRoute : `#${targetRoute}`;
    if (window.location.hash !== cleanHash) {
      window.location.hash = cleanHash;
    } else {
      setRoute(parseHashRoute());
    }
  };

  const openTool = (toolId: string) => {
    lastDirectRecordedToolRef.current = toolId;
    recordToolUsage(toolId);
    navigateTo({ type: 'tool', toolId });
  };

  const popularTools = useMemo(
    () => TOOLS.filter((t) => t.collections?.includes('popular')),
    []
  );
  const recommendedTools = useMemo(
    () => TOOLS.filter((t) => t.collections?.includes('recommended')),
    []
  );
  const recentAddedTools = useMemo(
    () => TOOLS.filter((t) => t.collections?.includes('recent')),
    []
  );

  const favoriteToolList = useMemo(
    () => favorites.map(getToolById).filter((t): t is ToolDefinition => Boolean(t)),
    [favorites]
  );

  const pinnedToolList = useMemo(
    () => pinnedTools.map(getToolById).filter((t): t is ToolDefinition => Boolean(t)),
    [pinnedTools]
  );

  const recentlyUsedList = useMemo(
    () => recentTools.map(getToolById).filter((t): t is ToolDefinition => Boolean(t)),
    [recentTools]
  );

  const activeTool = route.type === 'tool' ? getToolById(route.toolId) : undefined;
  const rawActiveCategory = route.type === 'category' ? getCategoryById(route.categoryId) : undefined;
  const activeCategory = rawActiveCategory ? getLocalizedCategory(rawActiveCategory, language) : undefined;

  const activeAvatarUrl = userProfile.photoURL || user?.photoURL || '';
  const activeDisplayName = userProfile.displayName || user?.displayName || user?.email || t.accountLabel;
  const activeLanguageMeta = getLanguageOption(language);

  useEffect(() => {
    setAvatarImgFailed(false);
  }, [activeAvatarUrl]);

  if (authLoading && !bootSettled) {
    return <LifeHubLoadingScreen fullScreen message={t.initializingWorkspace} />;
  }

  return (
    <div className="relative min-h-screen flex flex-col bg-transparent text-slate-900 dark:text-white pb-16 lg:pb-0">
      <AmbientBackdrop
        theme={resolvedTheme}
        backgroundAppearance={appearance.backgroundAppearance}
      />

      {/* Sticky Top Navigation — Strictly 3 zones with clean spacing */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-[#2878FF]/20 bg-white/85 dark:bg-[#081426]/82 backdrop-blur-xl no-print transition-colors duration-300">
        <div className="mx-auto flex h-14 sm:h-16 max-w-7xl items-center justify-between gap-1.5 sm:gap-2 lg:gap-5 px-2.5 sm:px-5 lg:px-8">
          {/* Zone 1: Brand mark */}
          <button
            type="button"
            onClick={() => navigateTo({ type: 'home' })}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg shrink-0"
            aria-label="LifeHub Home"
          >
            <LifeHubLogo variant="header" showTagline />
          </button>

          {/* Zone 2: Strictly 5 Main Navigation Destinations (matching mobile bottom nav order) */}
          <nav
            aria-label="Main navigation"
            className="hidden lg:flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-[#AFC4E8]"
          >
            {[
              {
                id: 'home' as const,
                label: t.mobileHome,
                active: route.type === 'home',
              },
              {
                id: 'categories' as const,
                label: t.navCategories,
                active: route.type === 'categories' || route.type === 'category',
              },
              {
                id: 'workspace' as const,
                label: t.navWorkspace,
                active: route.type === 'workspace',
              },
              {
                id: 'favorites' as const,
                label: t.navFavorites,
                active: route.type === 'favorites',
              },
              {
                id: 'profile' as const,
                label: t.navProfile,
                active: route.type === 'profile',
              },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={item.active ? 'page' : undefined}
                onClick={() => navigateTo({ type: item.id })}
                className={`relative px-3 py-1.5 rounded-xl whitespace-nowrap shrink-0 transition-colors ${
                  item.active
                    ? 'text-[#2878FF] dark:text-white bg-blue-50/90 dark:bg-[#172C49] font-semibold'
                    : 'hover:text-slate-950 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-[#102442]/70'
                }`}
              >
                <span>{item.label}</span>
                {item.active && (
                  <span
                    aria-hidden="true"
                    className="absolute start-3 end-3 -bottom-[1px] h-0.5 rounded-full bg-gradient-to-r from-[#2878FF] to-[#7654E8]"
                  />
                )}
              </button>
            ))}
          </nav>

          {/* Zone 3: Search Access + Notifications + Language Switcher + Account Profile */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label={t.searchHeaderLabel}
              className="inline-flex h-8 sm:h-9 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 lg:px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition whitespace-nowrap shrink-0"
            >
              <Search className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span className="hidden lg:inline">{t.searchHeaderLabel}</span>
            </button>
            <NotificationBell onNavigateRoute={handleNotificationRoute} />
            <button
              type="button"
              onClick={() => setLangMenuOpen(true)}
              aria-label={t.languageModalTitle}
              aria-expanded={langMenuOpen}
              data-testid="header-language-btn"
              className="inline-flex h-8 sm:h-9 items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 sm:px-2 lg:px-2.5 text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition whitespace-nowrap shrink-0"
            >
              <span aria-hidden="true" className="text-sm leading-none">
                {activeLanguageMeta.flag}
              </span>
              <Globe className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 hidden sm:block" />
              <span>{activeLanguageMeta.label}</span>
              <ChevronDown className="h-3 w-3 opacity-70 hidden sm:block" />
            </button>

            <div className="relative shrink-0">
              {authLoading ? (
                <div className="h-9 w-24 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
              ) : user ? (
                <>
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((o) => !o)}
                    aria-expanded={accountMenuOpen}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    {activeAvatarUrl && !avatarImgFailed ? (
                      <img
                        src={activeAvatarUrl}
                        alt={activeDisplayName}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarImgFailed(true)}
                        className="h-6 w-6 rounded-full object-cover border border-blue-500/40"
                      />
                    ) : (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white">
                        {activeDisplayName.charAt(0).toUpperCase()}
                      </span>
                    )}
                    <span className="max-w-[110px] truncate hidden sm:inline">
                      {activeDisplayName}
                    </span>
                    <ChevronDown className="h-3 w-3 opacity-70" />
                  </button>
                  {accountMenuOpen && (
                    <div className="absolute end-0 mt-2 w-64 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-xl space-y-2.5 z-50">
                      <div className="flex items-center gap-2.5 px-1.5 py-1">
                        {activeAvatarUrl && !avatarImgFailed ? (
                          <img
                            src={activeAvatarUrl}
                            alt={activeDisplayName}
                            referrerPolicy="no-referrer"
                            className="h-9 w-9 rounded-full object-cover border border-blue-500/40 shrink-0"
                          />
                        ) : (
                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white shrink-0">
                            {activeDisplayName.charAt(0).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {activeDisplayName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {user.email || t.signedInLabel}
                          </div>
                        </div>
                      </div>
                      <div className="border-t border-slate-200 dark:border-slate-800 pt-2 space-y-1">
                        <button
                          type="button"
                          onClick={() => navigateTo({ type: 'profile' })}
                          className="w-full flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <CircleUserRound className="h-3.5 w-3.5 text-[#2878FF]" /> {t.navProfile}
                        </button>
                        <button
                          type="button"
                          onClick={() => navigateTo({ type: 'workspace' })}
                          className="w-full flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <FolderOpen className="h-3.5 w-3.5 text-blue-500" /> {t.navWorkspace}
                        </button>
                        <button
                          type="button"
                          onClick={() => navigateTo({ type: 'help' })}
                          className="w-full flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <HelpCircle className="h-3.5 w-3.5 text-violet-500" /> {t.navHelp}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            setAccountMenuOpen(false);
                            await signOutUser();
                          }}
                          className="w-full flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <LogOut className="h-3.5 w-3.5" /> {t.signOut}
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => setAuthModalMode('login')}
                  aria-label={t.signIn}
                  className="inline-flex h-8 sm:h-9 items-center gap-1 sm:gap-1.5 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] hover:brightness-110 px-2 sm:px-3.5 text-[11px] sm:text-xs font-semibold text-white shadow-[0_6px_18px_-6px_rgba(40,120,255,0.55)] disabled:opacity-60 transition whitespace-nowrap shrink-0"
                >
                  <UserIcon className="h-3.5 w-3.5 sm:hidden" />
                  <LogIn className="h-3.5 w-3.5 hidden sm:block" />
                  <span>{authBusy ? t.commonLoading : t.signIn}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {authError && (
        <div className="relative z-10 mx-auto mt-3 max-w-7xl px-4 sm:px-6 lg:px-8 w-full no-print">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-4 py-2.5 text-xs text-rose-800 dark:text-rose-200">
            <span className="flex-1 min-w-[200px]">{authError}</span>
            <div className="flex items-center gap-2 shrink-0">
              {authCanRetryRedirect && (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={signInWithGoogleRedirect}
                  className="rounded-lg bg-[#2878FF] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-600 disabled:opacity-50"
                >
                  Continue with Redirect Sign-In
                </button>
              )}
              <button type="button" onClick={clearAuthError} aria-label="Dismiss auth notice">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="relative z-10 flex-1 min-w-0 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <Suspense fallback={<LifeHubLoadingScreen message={t.commonLoading} />}>
        {route.type === 'tool' && activeTool ? (
          <ErrorBoundary
            key={activeTool.id}
            fallbackTitle={t.somethingWentWrong}
            tryAgainLabel={t.tryAgainBtn}
            backHomeLabel={t.backHome}
            onGoHome={() => navigateTo({ type: 'home' })}
          >
            <ToolRunner
              tool={activeTool}
              onBackHome={() => navigateTo({ type: 'home' })}
              onSelectCategory={(cid) => navigateTo({ type: 'category', categoryId: cid })}
              onOpenTool={openTool}
              onOpenCommandPalette={() => setCommandPaletteOpen(true)}
            />
          </ErrorBoundary>
        ) : route.type === 'assistant' ? (
          <ErrorBoundary
            fallbackTitle={t.somethingWentWrong}
            tryAgainLabel={t.tryAgainBtn}
            backHomeLabel={t.backHome}
            onGoHome={() => navigateTo({ type: 'home' })}
          >
            <LifeHubAIPage
              initialPrompt={aiLaunchState?.prompt}
              initialTopic={aiLaunchState?.topic}
              onConsumeInitialPrompt={() => setAiLaunchState(null)}
              onBackHome={() => navigateTo({ type: 'home' })}
              onOpenTool={openTool}
              onSelectCategory={(cid) => navigateTo({ type: 'category', categoryId: cid })}
            />
          </ErrorBoundary>
        ) : route.type === 'profile' ? (
          <ErrorBoundary
            fallbackTitle={t.somethingWentWrong}
            tryAgainLabel={t.tryAgainBtn}
            backHomeLabel={t.backHome}
            onGoHome={() => navigateTo({ type: 'home' })}
          >
            <ProfilePage
              onBackHome={() => navigateTo({ type: 'home' })}
              onOpenAuth={(mode) => setAuthModalMode(mode)}
              onNavigateFavorites={() => navigateTo({ type: 'favorites' })}
              onNavigateWorkspace={() => navigateTo({ type: 'workspace' })}
              onOpenCustomizer={() => setCustomizerOpen(true)}
              onOpenAssistant={() => openAssistant()}
              onOpenHelpCentre={(tab) => navigateTo({ type: 'help', tab })}
              onOpenInfoModal={(page) => setInfoModal(page)}
            />
          </ErrorBoundary>
        ) : route.type === 'help' ? (
          <ErrorBoundary
            fallbackTitle={t.somethingWentWrong}
            tryAgainLabel={t.tryAgainBtn}
            backHomeLabel={t.backHome}
            onGoHome={() => navigateTo({ type: 'home' })}
          >
            <HelpCentrePage
              onBack={() => navigateTo({ type: 'home' })}
              onOpenTool={openTool}
              onNavigateHash={handleNotificationRoute}
              initialTab={route.tab}
            />
          </ErrorBoundary>
        ) : route.type === 'workspace' ? (
          <ErrorBoundary
            fallbackTitle={t.somethingWentWrong}
            tryAgainLabel={t.tryAgainBtn}
            backHomeLabel={t.backHome}
            onGoHome={() => navigateTo({ type: 'home' })}
          >
            <WorkspaceHub
              onBackHome={() => navigateTo({ type: 'home' })}
              onOpenTool={openTool}
              onOpenAssistant={() => openAssistant()}
              onOpenHelpCentre={(tab) => navigateTo({ type: 'help', tab })}
            />
          </ErrorBoundary>
        ) : route.type === 'category' && activeCategory ? (
          <div className="space-y-6">
            {activeCategory.id === 'image' ? (
              <ImageToolsHub
                category={activeCategory}
                onBackHome={() => navigateTo({ type: 'home' })}
                onBrowseCategories={() => navigateTo({ type: 'categories' })}
                onOpenTool={openTool}
              />
            ) : activeCategory.id === 'pdf' ? (
              <PdfToolsHub
                category={activeCategory}
                onBackHome={() => navigateTo({ type: 'home' })}
                onBrowseCategories={() => navigateTo({ type: 'categories' })}
                onOpenTool={openTool}
              />
            ) : activeCategory.id === 'design' ? (
              <DesignToolsHub
                category={activeCategory}
                onBackHome={() => navigateTo({ type: 'home' })}
                onBrowseCategories={() => navigateTo({ type: 'categories' })}
                onOpenTool={openTool}
              />
            ) : activeCategory.id === 'writing' ? (
              <WritingToolsHub
                category={activeCategory}
                onBackHome={() => navigateTo({ type: 'home' })}
                onBrowseCategories={() => navigateTo({ type: 'categories' })}
                onOpenTool={openTool}
              />
            ) : activeCategory.id === 'study' ? (
              <StudyToolsHub
                category={activeCategory}
                onBackHome={() => navigateTo({ type: 'home' })}
                onBrowseCategories={() => navigateTo({ type: 'categories' })}
                onOpenTool={openTool}
              />
            ) : activeCategory.id === 'everyday' ? (
              <EverydayToolsHub
                category={activeCategory}
                onBackHome={() => navigateTo({ type: 'home' })}
                onBrowseCategories={() => navigateTo({ type: 'categories' })}
                onOpenTool={openTool}
              />
            ) : activeCategory.id === 'entertainment' ? (
              <EntertainmentToolsHub
                category={activeCategory}
                onBackHome={() => navigateTo({ type: 'home' })}
                onBrowseCategories={() => navigateTo({ type: 'categories' })}
                onOpenTool={openTool}
              />
            ) : activeCategory.id === 'social' ? (
              <SocialToolsHub
                category={activeCategory}
                onBackHome={() => navigateTo({ type: 'home' })}
                onBrowseCategories={() => navigateTo({ type: 'categories' })}
                onOpenTool={openTool}
              />
            ) : activeCategory.id === 'developer' ? (
              <DeveloperToolsHub
                category={activeCategory}
                onBackHome={() => navigateTo({ type: 'home' })}
                onBrowseCategories={() => navigateTo({ type: 'categories' })}
                onOpenTool={openTool}
              />
            ) : activeCategory.id === 'career' ? (
              <CareerToolsHub
                category={activeCategory}
                onBackHome={() => navigateTo({ type: 'home' })}
                onBrowseCategories={() => navigateTo({ type: 'categories' })}
                onOpenTool={openTool}
              />
            ) : activeCategory.id === 'business' ? (
              <BusinessToolsHub
                category={activeCategory}
                onBackHome={() => navigateTo({ type: 'home' })}
                onBrowseCategories={() => navigateTo({ type: 'categories' })}
                onOpenTool={openTool}
              />
            ) : activeCategory.id === 'wallpaper' ? (
              <WallpaperStudioHub
                category={activeCategory}
                onBackHome={() => navigateTo({ type: 'home' })}
                onBrowseCategories={() => navigateTo({ type: 'categories' })}
                onOpenTool={openTool}
              />
            ) : (
              <div className="space-y-8">
                <div className="space-y-3 border-b border-slate-200 dark:border-slate-800 pb-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => navigateTo({ type: 'categories' })}
                      className="text-xs font-medium text-[#2878FF] dark:text-[#66A3FF] hover:underline"
                    >
                      ← {t.allCategoriesHeading}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openShareModal(
                          buildCategorySharePayload(
                            activeCategory.id,
                            activeCategory.name,
                            activeCategory.description
                          )
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF] hover:text-[#2878FF] transition"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      <span>{t.shareCategoryLabel}</span>
                    </button>
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                    {activeCategory.name}
                  </h1>
                  <p className="text-sm sm:text-base text-slate-600 dark:text-[#AFC4E8] max-w-2xl">
                    {activeCategory.description}
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {TOOLS.filter((toolItem) => toolItem.category === activeCategory.id).map((tool) => (
                    <ToolCard key={tool.id} tool={tool} onOpen={openTool} />
                  ))}
                </div>
              </div>
            )}
            <AdUnit placement="categoryFeed" variant="in-feed" />
          </div>
        ) : route.type === 'categories' ? (
          <CategoriesDirectoryPage
            onSelectCategory={(cid) => navigateTo({ type: 'category', categoryId: cid })}
            onOpenTool={openTool}
            onBackHome={() => navigateTo({ type: 'home' })}
          />
        ) : route.type === 'favorites' ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
                  {t.savedFavorites} ({favoriteToolList.length})
                </h1>
                <p className="text-sm text-slate-600 dark:text-[#AFC4E8]">
                  {user ? t.wsSyncStatusSynced : t.wsSyncStatusLocal}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPendingWorkspaceSection('favorites');
                    navigateTo({ type: 'workspace' });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#172C49] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF] transition"
                >
                  <Briefcase className="h-3.5 w-3.5 text-[#2878FF] dark:text-[#66A3FF]" />
                  <span>{t.navWorkspace}</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo({ type: 'categories' })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 transition"
                >
                  <Grid2X2 className="h-3.5 w-3.5" />
                  <span>{t.browseToolsBtn}</span>
                </button>
              </div>
            </div>
            {favoriteToolList.length === 0 ? (
              <div className="lh-card rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/90 p-10 text-center space-y-3">
                <p className="text-sm text-slate-600 dark:text-[#AFC4E8]">{t.emptyFavorites}</p>
                <button
                  type="button"
                  onClick={() => navigateTo({ type: 'categories' })}
                  className="rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-5 py-2.5 text-xs font-semibold text-white hover:brightness-110 transition"
                >
                  {t.browseToolsBtn}
                </button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {favoriteToolList.map((tool) => (
                  <ToolCard key={tool.id} tool={tool} onOpen={openTool} />
                ))}
              </div>
            )}
          </div>
        ) : route.type === 'recent' ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="space-y-1">
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                  {t.recentlyUsed}
                </h1>
                <p className="text-sm text-slate-600 dark:text-[#AFC4E8]">
                  {user ? t.wsSyncStatusSynced : t.wsSyncStatusLocal}
                </p>
              </div>
              {recentlyUsedList.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    void clearRecentTools();
                  }}
                  className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:border-rose-400 transition"
                >
                  {t.searchClearHistory}
                </button>
              )}
            </div>
            {recentlyUsedList.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#172C49] p-10 text-center space-y-3">
                <p className="text-sm text-slate-600 dark:text-[#AFC4E8]">{t.emptyRecent}</p>
                <button
                  type="button"
                  onClick={() => navigateTo({ type: 'home' })}
                  className="rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-4 py-2 text-xs font-semibold text-white"
                >
                  {t.browseToolsBtn}
                </button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {recentlyUsedList.map((tool) => (
                  <div key={tool.id} className="relative flex flex-col gap-2">
                    <ToolCard tool={tool} onOpen={openTool} />
                    <button
                      type="button"
                      onClick={() => {
                        void removeRecentTool(tool.id);
                      }}
                      className="self-end text-xs font-medium text-slate-500 dark:text-[#AFC4E8] hover:text-rose-500 transition px-2 py-1"
                    >
                      {t.commonDelete}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : route.type === 'search' ? (
          <ErrorBoundary
            fallbackTitle={t.somethingWentWrong}
            tryAgainLabel={t.tryAgainBtn}
            backHomeLabel={t.backHome}
            onGoHome={() => navigateTo({ type: 'home' })}
          >
            <SearchResultsPage
              initialQuery={route.query}
              initialFilter={route.filter}
              initialSort={route.sort}
              onSyncUrlParams={(q, filter, sort) => {
                const nextHash = buildSearchHash(q, filter, sort);
                if (window.location.hash !== nextHash) {
                  window.history.replaceState(null, '', nextHash);
                }
              }}
              onBackHome={() => navigateTo({ type: 'home' })}
              onOpenTool={openTool}
              onSelectCategory={(cid) => navigateTo({ type: 'category', categoryId: cid })}
              onBrowseCategories={() => navigateTo({ type: 'categories' })}
              onNavigateWorkspace={navigateToWorkspaceSection}
              onOpenAssistant={() => openAssistant()}
              onOpenCommandPalette={() => setCommandPaletteOpen(true)}
            />
          </ErrorBoundary>
        ) : route.type === 'share' ? (
          <ErrorBoundary
            fallbackTitle={t.somethingWentWrong}
            tryAgainLabel={t.tryAgainBtn}
            backHomeLabel={t.backHome}
            onGoHome={() => navigateTo({ type: 'home' })}
          >
            <SharedCreationPage
              shareId={route.shareId}
              onOpenTool={openTool}
              onGoHome={() => navigateTo({ type: 'home' })}
              onBrowseCategories={() => navigateTo({ type: 'categories' })}
              onOpenSearch={() => navigateTo({ type: 'search', query: '' })}
            />
          </ErrorBoundary>
        ) : route.type === 'unavailable' ? (
          <UnavailableDestinationPage
            reason={route.reason}
            slug={route.slug}
            onGoHome={() => navigateTo({ type: 'home' })}
            onBrowseCategories={() => navigateTo({ type: 'categories' })}
            onOpenSearch={() => navigateTo({ type: 'search', query: '' })}
          />
        ) : (
          /* HOMEPAGE */
          <HomeShowcase
            t={t}
            language={language}
            currency={currency}
            setCurrency={setCurrency}
            measurementSystem={measurementSystem}
            setMeasurementSystem={setMeasurementSystem}
            dateFormat={dateFormat}
            setDateFormat={setDateFormat}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            searchFocused={searchFocused}
            setSearchFocused={setSearchFocused}
            searchInputRef={searchInputRef}
            searchBoxRef={searchBoxRef}
            pinnedToolList={pinnedToolList}
            togglePinnedTool={togglePinnedTool}
            recentlyUsedList={recentlyUsedList}
            favoriteToolList={favoriteToolList}
            popularTools={popularTools}
            recommendedTools={recommendedTools}
            recentAddedTools={recentAddedTools}
            onOpenTool={openTool}
            onSelectCategory={(cid) => navigateTo({ type: 'category', categoryId: cid })}
            onBrowseCategories={() => navigateTo({ type: 'categories' })}
            onOpenWorkspace={navigateToWorkspaceSection}
            onOpenFavorites={() => navigateTo({ type: 'favorites' })}
            onOpenRecent={() => navigateTo({ type: 'recent' })}
            onOpenCommandPalette={() => setCommandPaletteOpen(true)}
            onOpenSearchPage={(q, filter) => navigateTo({ type: 'search', query: q, filter })}
            onOpenCustomizer={() => setCustomizerOpen(true)}
            onOpenAssistant={(prompt, topic) => openAssistant(prompt, topic)}
          />
        )}
        </Suspense>
      </main>

      {/* Clean Footer */}
      <footer className="relative z-10 border-t border-slate-200 dark:border-[#2878FF]/20 bg-white/85 dark:bg-[#081426]/92 backdrop-blur-xl no-print transition-colors duration-300">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-sm">
              <LifeHubLogo variant="main" showTagline />
              <p className="text-xs leading-relaxed text-slate-600 dark:text-[#AFC4E8]">
                {t.footerTagline}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-sm text-slate-600 dark:text-[#AFC4E8]">
              <button
                type="button"
                onClick={() => navigateTo({ type: 'search', query: '' })}
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                {t.searchHeaderLabel}
              </button>
              <button
                type="button"
                onClick={() => setInfoModal('about')}
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                {t.footerAbout}
              </button>
              <button
                type="button"
                onClick={() => navigateTo({ type: 'help' })}
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                {t.footerHelp}
              </button>
              <button
                type="button"
                onClick={() => navigateTo({ type: 'help', tab: 'tutorials' })}
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                {t.footerTutorials}
              </button>
              <button
                type="button"
                onClick={() => setInfoModal('privacy')}
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                {t.footerPrivacy}
              </button>
              <button
                type="button"
                onClick={() => setInfoModal('terms')}
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                {t.footerTerms}
              </button>
              <button
                type="button"
                onClick={() => navigateTo({ type: 'help', tab: 'support' })}
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                {t.footerContact}
              </button>
              <button
                type="button"
                onClick={openCookiePreferences}
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                Cookie Preferences
              </button>
              <button
                type="button"
                onClick={() => openShareModal(buildInviteSharePayload())}
                className="inline-flex items-center gap-1.5 text-[#2878FF] dark:text-[#66A3FF] hover:underline font-medium"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>{t.footerShare}</span>
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2878FF]/25 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-white hover:border-[#2878FF] transition-colors"
              >
                {resolvedTheme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                {resolvedTheme === 'light' ? t.darkMode : t.lightMode}
              </button>
            </div>
          </div>

          <div className="border-t border-slate-200/80 dark:border-[#2878FF]/15 pt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#AFC4E8]/80">
            <span>© {new Date().getFullYear()} LifeHub. {t.footerCopyright}</span>
            <span>{t.heroTitle}</span>
          </div>
        </div>
      </footer>

      {/* Mobile & Tablet Bottom Tab Bar (Compact 56px height so total fixed UI stays <15% viewport height) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 border-t border-slate-200 dark:border-[#2878FF]/20 bg-white/92 dark:bg-[#081426]/92 backdrop-blur-xl grid grid-cols-5 items-center no-print"
      >
        {[
          { id: 'home' as const, label: t.mobileHome, icon: Home, active: route.type === 'home' },
          {
            id: 'categories' as const,
            label: t.mobileCategories,
            icon: Grid2X2,
            active: route.type === 'categories' || route.type === 'category',
          },
          {
            id: 'workspace' as const,
            label: t.mobileWorkspace,
            icon: Briefcase,
            active: route.type === 'workspace',
          },
          {
            id: 'favorites' as const,
            label: t.mobileFavorites,
            icon: Heart,
            active: route.type === 'favorites',
          },
          {
            id: 'profile' as const,
            label: t.mobileProfile,
            icon: CircleUserRound,
            active: route.type === 'profile',
          },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={tab.active ? 'page' : undefined}
              onClick={() => navigateTo({ type: tab.id })}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                tab.active
                  ? 'text-[#2878FF] dark:text-[#66A3FF] font-semibold'
                  : 'text-slate-500 dark:text-[#AFC4E8]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate max-w-full px-0.5">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onOpenTool={openTool}
        onOpenCategory={(cid) => navigateTo({ type: 'category', categoryId: cid })}
        onOpenWorkspace={navigateToWorkspaceSection}
        onOpenAssistant={() => openAssistant()}
        onOpenSearchPage={(q, filter) => navigateTo({ type: 'search', query: q, filter })}
        onOpenHelpCentre={(tab) => navigateTo({ type: 'help', tab })}
      />
      <DashboardCustomizer
        open={customizerOpen}
        onClose={() => setCustomizerOpen(false)}
      />
      <LanguageSelector
        variant="modal"
        open={langMenuOpen}
        onClose={() => setLangMenuOpen(false)}
      />

      {/* Persistent Floating LifeHub AI Shortcut */}
      {route.type !== 'assistant' && !commandPaletteOpen && !customizerOpen && !langMenuOpen && (
        <button
          type="button"
          onClick={() => openAssistant()}
          aria-label={t.aiTitle}
          className="fixed bottom-16 end-4 lg:bottom-6 lg:end-6 z-30 inline-flex h-11 items-center gap-2 rounded-2xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] hover:brightness-110 px-3.5 sm:px-4 text-xs font-semibold text-white shadow-[0_10px_28px_-6px_rgba(40,120,255,0.55)] transition hover:-translate-y-0.5 active:scale-[0.98] no-print"
        >
          <Bot className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">{t.aiTitle}</span>
        </button>
      )}

      <OfflineIndicator />
      <ToastStack />
      <ShareModal payload={sharePayload} onClose={closeShareModal} />
      <InfoModal
        page={infoModal}
        onClose={() => setInfoModal(null)}
        onOpenHelpCentre={(tab) => navigateTo({ type: 'help', tab })}
      />
      <CookieConsentBanner onOpenPrivacy={() => setInfoModal('privacy')} />
      <AuthModal
        open={authModalMode !== null}
        initialMode={authModalMode ?? 'login'}
        authBusy={authBusy}
        authError={authError}
        authCanRetryRedirect={authCanRetryRedirect}
        onClearError={clearAuthError}
        onSignInWithGoogle={signInWithGoogle}
        onSignInWithRedirect={signInWithGoogleRedirect}
        onSignInWithEmail={signInWithEmail}
        onSignUpWithEmail={signUpWithEmail}
        onSendPasswordReset={sendPasswordReset}
        onClose={() => {
          setAuthModalMode(null);
          if (window.location.hash === '#login' || window.location.hash === '#register') {
            window.location.hash = '#home';
          }
        }}
      />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary
      fallbackTitle="LifeHub encountered an unexpected error"
      onGoHome={() => {
        window.location.hash = '';
      }}
    >
      <MotionConfig reducedMotion="user">
        <NotificationProvider>
          <ConsentProvider>
            <WorkspaceProvider>
              <LifeHubShell />
            </WorkspaceProvider>
          </ConsentProvider>
        </NotificationProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
