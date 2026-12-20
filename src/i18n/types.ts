export type LanguageCode =
  | 'en'
  | 'sw'
  | 'fr'
  | 'ar'
  | 'es'
  | 'pt'
  | 'de'
  | 'it'
  | 'zh'
  | 'hi'
  | 'lg'
  | 'tr'
  | 'id'
  | 'ja'
  | 'ko';

export type MeasurementSystem = 'metric' | 'imperial';
export type DateFormatPattern = 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY';

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  englishName: string;
  nativeName: string;
  flag: string;
  region: string;
  dir: 'ltr' | 'rtl';
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'EN', englishName: 'English', nativeName: 'English', flag: '🇬🇧', region: 'Global', dir: 'ltr' },
  { code: 'sw', label: 'SW', englishName: 'Swahili', nativeName: 'Kiswahili', flag: '🇹🇿', region: 'East Africa', dir: 'ltr' },
  { code: 'fr', label: 'FR', englishName: 'French', nativeName: 'Français', flag: '🇫🇷', region: 'Europe & Africa', dir: 'ltr' },
  { code: 'ar', label: 'AR', englishName: 'Arabic', nativeName: 'العربية', flag: '🇸🇦', region: 'MENA', dir: 'rtl' },
  { code: 'es', label: 'ES', englishName: 'Spanish', nativeName: 'Español', flag: '🇪🇸', region: 'Europe & Americas', dir: 'ltr' },
  { code: 'pt', label: 'PT', englishName: 'Portuguese', nativeName: 'Português', flag: '🇵🇹', region: 'Europe & Americas', dir: 'ltr' },
  { code: 'de', label: 'DE', englishName: 'German', nativeName: 'Deutsch', flag: '🇩🇪', region: 'DACH', dir: 'ltr' },
  { code: 'it', label: 'IT', englishName: 'Italian', nativeName: 'Italiano', flag: '🇮🇹', region: 'Europe', dir: 'ltr' },
  { code: 'zh', label: 'ZH', englishName: 'Chinese (Simplified)', nativeName: '简体中文', flag: '🇨🇳', region: 'East Asia', dir: 'ltr' },
  { code: 'hi', label: 'HI', englishName: 'Hindi', nativeName: 'हिन्दी', flag: '🇮🇳', region: 'South Asia', dir: 'ltr' },
  { code: 'lg', label: 'LG', englishName: 'Luganda', nativeName: 'Oluganda', flag: '🇺🇬', region: 'Uganda', dir: 'ltr' },
  { code: 'tr', label: 'TR', englishName: 'Turkish', nativeName: 'Türkçe', flag: '🇹🇷', region: 'Türkiye', dir: 'ltr' },
  { code: 'id', label: 'ID', englishName: 'Indonesian', nativeName: 'Bahasa Indonesia', flag: '🇮🇩', region: 'Southeast Asia', dir: 'ltr' },
  { code: 'ja', label: 'JA', englishName: 'Japanese', nativeName: '日本語', flag: '🇯🇵', region: 'East Asia', dir: 'ltr' },
  { code: 'ko', label: 'KO', englishName: 'Korean', nativeName: '한국어', flag: '🇰🇷', region: 'East Asia', dir: 'ltr' },
];

export const SUPPORTED_LANGUAGE_CODES: readonly LanguageCode[] = LANGUAGES.map((l) => l.code);

const SUPPORTED_LANGUAGE_SET = new Set<string>(SUPPORTED_LANGUAGE_CODES);

export function isSupportedLanguage(value: unknown): value is LanguageCode {
  return typeof value === 'string' && SUPPORTED_LANGUAGE_SET.has(value);
}

export function getLanguageOption(code: LanguageCode): LanguageOption {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
}

export const INTERNATIONAL_CURRENCIES = [
  { code: 'USD', symbol: '$', label: 'USD ($)' },
  { code: 'EUR', symbol: '€', label: 'EUR (€)' },
  { code: 'GBP', symbol: '£', label: 'GBP (£)' },
  { code: 'UGX', symbol: 'UGX ', label: 'UGX' },
  { code: 'KES', symbol: 'KES ', label: 'KES' },
  { code: 'CAD', symbol: 'CA$', label: 'CAD (CA$)' },
  { code: 'AUD', symbol: 'A$', label: 'AUD (A$)' },
  { code: 'INR', symbol: '₹', label: 'INR (₹)' },
];

export function formatIntlDate(date: Date | string, pattern: DateFormatPattern): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return String(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  if (pattern === 'DD/MM/YYYY') return `${day}/${m}/${y}`;
  if (pattern === 'MM/DD/YYYY') return `${m}/${day}/${y}`;
  return `${y}-${m}-${day}`;
}

export interface TranslationBundle {
  // Navigation & Core Chrome
  navExplore: string;
  navCategories: string;
  navFavorites: string;
  navRecent: string;
  navAbout: string;
  navHelp: string;
  navWorkspace: string;
  navProfile: string;
  mobileHome: string;
  mobileCategories: string;
  mobileWorkspace: string;
  mobileFavorites: string;
  mobileRecent: string;
  mobileProfile: string;
  signIn: string;
  signOut: string;
  accountLabel: string;
  guestModeLabel: string;
  signedInLabel: string;
  initializingWorkspace: string;
  somethingWentWrong: string;
  tryAgainBtn: string;

  // Language Selector
  languageSelectorLabel: string;
  languageModalTitle: string;
  languageModalSubtitle: string;
  languageSearchPlaceholder: string;
  currentLanguageLabel: string;
  languageSelectedBadge: string;
  clearSelectionBtn: string;
  resetToEnglishBtn: string;
  noLanguagesMatch: string;
  allLanguagesHeading: string;
  languageSavedMsg: string;

  // Hero & Home
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  heroStatTools: string;
  heroStatPrivacy: string;
  heroStatSync: string;
  heroAiCta: string;
  searchPlaceholder: string;
  popularSearches: string;
  browseAllTools: string;
  darkMode: string;
  lightMode: string;
  systemMode: string;
  installApp: string;
  jumpBackIn: string;
  seeRecent: string;
  categoriesHeading: string;
  categoriesSubtitle: string;
  viewDirectory: string;
  popularTools: string;
  trendingTools: string;
  recommendedTools: string;
  recentlyAdded: string;
  allCategoriesHeading: string;
  savedFavorites: string;
  recentlyUsed: string;
  backHome: string;
  allToolsLink: string;
  saveTool: string;
  savedTool: string;
  moreInCategory: string;
  viewAll: string;
  pinnedDockHeading: string;
  pinnedDockEmpty: string;
  pinTool: string;
  unpinTool: string;
  featuredToolsHeading: string;
  showAllTab: string;
  showLessTab: string;
  todayDigestHeading: string;
  continueWorkflowLabel: string;
  exploreToolsCta: string;
  searchHeaderLabel: string;
  quickAccessHeading: string;
  newToolsTab: string;
  exploreAllToolsCta: string;
  openToolLabel: string;
  startChattingLabel: string;
  customizeDashboardBtn: string;
  quickAccessSubtitle: string;
  featuredSubtitle: string;
  popularSubtitle: string;
  recentSubtitle: string;
  recommendedSubtitle: string;
  newToolsSubtitle: string;

  // Categories Directory & Tools
  categoryGroupAll: string;
  categoryGroupWork: string;
  categoryGroupCreative: string;
  categoryGroupStudy: string;
  categoryGroupDev: string;
  categoriesDirectoryTitle: string;
  categoriesDirectoryDesc: string;
  filterCategoriesPlaceholder: string;
  openCategoryLabel: string;
  noCategoriesMatch: string;
  toolPrivacyNote: string;
  toolsCountSuffix: string;
  browserLocalLabel: string;
  liveFeedLabel: string;
  emptyFavorites: string;
  emptyRecent: string;
  browseToolsBtn: string;
  instructionsLabel: string;

  // Dashboard Customizer & Digest
  customizerTitle: string;
  customizerSubtitle: string;
  customizerResetBtn: string;
  customizerCardLayoutLabel: string;
  customizerLayoutGrid: string;
  customizerLayoutCompact: string;
  customizerLayoutDetailed: string;
  digestProjectsLabel: string;
  digestTasksLabel: string;
  digestSavedLabel: string;

  // Footer
  footerTagline: string;
  footerAbout: string;
  footerContact: string;
  footerPrivacy: string;
  footerTerms: string;
  footerHelp: string;
  footerFeedback: string;
  footerTutorials: string;
  footerShare: string;
  footerCopyright: string;

  // Global Search & Command Palette
  commandPaletteBtn: string;
  noSearchResults: string;
  searchModalSubtitle: string;
  searchResultsTitle: string;
  searchFilterAll: string;
  searchFilterTools: string;
  searchFilterCategories: string;
  searchFilterProjects: string;
  searchFilterDocuments: string;
  searchFilterDesigns: string;
  searchFilterAi: string;
  searchFilterTasks: string;
  searchFilterHelp: string;
  searchSortRelevance: string;
  searchSortAz: string;
  searchSortRecent: string;
  searchRecentSearches: string;
  searchClearHistory: string;
  searchNoResultsTitle: string;
  searchNoResultsHint: string;
  searchShortcutHint: string;
  searchTypeTool: string;
  searchTypeCategory: string;
  searchTypeProject: string;
  searchTypeDocument: string;
  searchTypeDesign: string;
  searchTypeFolder: string;
  searchTypeAi: string;
  searchTypeTask: string;
  searchTypeHelp: string;
  searchTypeCloudFile: string;

  // Regional & Share & Appearance & Sync
  regionalSettingsLabel: string;
  measurementLabel: string;
  metricLabel: string;
  imperialLabel: string;
  dateFormatLabel: string;
  currencyLabel: string;
  shareToolLabel: string;
  shareCategoryLabel: string;
  inviteFriendsTitle: string;
  inviteFriendsDesc: string;
  inviteFriendsBtn: string;
  copyLinkLabel: string;
  copiedLabel: string;
  appearanceTitle: string;
  appearanceSubtitle: string;
  restoreDefaultBtn: string;
  syncStatusLabel: string;
  syncNowBtn: string;

  // Workspace Hub
  workspaceTitle: string;
  workspaceSubtitle: string;
  wsNavOverview: string;
  wsNavProjects: string;
  wsNavTasks: string;
  wsNavDocuments: string;
  wsNavDesigns: string;
  wsNavAi: string;
  wsNavFolders: string;
  wsNavStorage: string;
  wsNavFavorites: string;
  wsNavRecent: string;
  wsNewProjectBtn: string;
  wsNewTaskBtn: string;
  wsNewFolderBtn: string;
  wsUploadFileBtn: string;
  wsSearchPlaceholder: string;
  wsEmptyProjects: string;
  wsEmptyDocuments: string;
  wsEmptyDesigns: string;
  wsEmptyTasks: string;
  wsEmptyFolders: string;
  wsEmptyAi: string;
  wsEmptyStorage: string;
  wsConfirmDeleteTitle: string;
  wsConfirmDeleteDesc: string;
  wsSyncStatusSynced: string;
  wsSyncStatusLocal: string;
  wsTaskCompletedLabel: string;
  wsTaskPendingLabel: string;
  wsCloudSignInNotice: string;

  // Profile, Notifications, Auth, PWA
  profileTitle: string;
  profileSubtitle: string;
  profileTabOverview: string;
  profileTabSettings: string;
  profileTabAppearance: string;
  profileTabNotifications: string;
  profileTabSecurity: string;
  profileEditName: string;
  profileEditBio: string;
  profileSaveChanges: string;
  profileLanguageTitle: string;
  profileLanguageDesc: string;
  profileChangeLanguageBtn: string;
  notificationsTitle: string;
  notificationsEmpty: string;
  notificationsMarkAllRead: string;
  notificationsClearAll: string;
  notificationsSettingsHeading: string;
  authWelcomeTitle: string;
  authWelcomeSubtitle: string;
  authContinueGoogle: string;
  authGuestNote: string;
  pwaOfflineBanner: string;

  // Help Centre & Tutorials Chrome
  helpTitle: string;
  helpSubtitle: string;
  helpSearchPlaceholder: string;
  helpTabOverview: string;
  helpTabGettingStarted: string;
  helpTabTutorials: string;
  helpTabFaq: string;
  helpTabTroubleshoot: string;
  helpTabContact: string;
  helpFeedbackTitle: string;
  helpFeedbackName: string;
  helpFeedbackEmail: string;
  helpFeedbackTopic: string;
  helpFeedbackMessage: string;
  helpFeedbackSubmit: string;
  helpFeedbackSuccess: string;
  helpFeedbackError: string;
  helpNoResults: string;

  // AI Assistant Interface
  aiTitle: string;
  aiSubtitle: string;
  aiWelcomeMessage: string;
  aiPromptPlaceholder: string;
  aiSendBtn: string;
  aiStopBtn: string;
  aiNewChatBtn: string;
  aiClearChatBtn: string;
  aiHistoryHeading: string;
  aiNoHistory: string;
  aiCopyBtn: string;
  aiCopiedBtn: string;
  aiRegenerateBtn: string;
  aiSaveToWorkspaceBtn: string;
  aiSavedToWorkspaceMsg: string;
  aiThinkingLabel: string;
  aiSuggestion1: string;
  aiSuggestion2: string;
  aiSuggestion3: string;
  aiSuggestion4: string;
  aiSuggestion5: string;
  aiSuggestion6: string;
  aiSuggestion7: string;
  aiTopicGeneral: string;
  aiTopicWriting: string;
  aiTopicBusiness: string;
  aiTopicStudy: string;
  aiTopicCareer: string;
  aiTopicCreative: string;
  aiPrivacyNote: string;
  aiUnconfiguredNote: string;

  // Common Buttons, Forms, States & Relative Time
  commonSave: string;
  commonSaving: string;
  commonSaved: string;
  commonCancel: string;
  commonConfirm: string;
  commonDelete: string;
  commonRename: string;
  commonEdit: string;
  commonOpen: string;
  commonClose: string;
  commonCreate: string;
  commonSearch: string;
  commonClear: string;
  commonAll: string;
  commonBack: string;
  commonDownload: string;
  commonExport: string;
  commonPreview: string;
  commonLoading: string;
  commonSuccess: string;
  commonError: string;
  commonYes: string;
  commonNo: string;
  commonContinue: string;
  commonRefresh: string;
  commonActions: string;
  justNowLabel: string;
  minutesAgoSuffix: string;
  hoursAgoSuffix: string;
  daysAgoSuffix: string;

  // Step 7: Share, Invitation, Permissions & Unavailable Links
  shareCreationLabel: string;
  shareModalDirectLinkLabel: string;
  shareModalChannelsLabel: string;
  shareModalCopyMessageLabel: string;
  shareModalMessageCopiedLabel: string;
  shareModalNativeShareBtn: string;
  shareModalFallbackNote: string;
  sharePermissionTitle: string;
  sharePermissionPrivacyNote: string;
  sharePermissionCheckboxLabel: string;
  shareCreateLinkBtn: string;
  shareRevokeAccessBtn: string;
  shareRevokedBadge: string;
  shareActiveBadge: string;
  shareManageLinksTitle: string;
  shareManageLinksSubtitle: string;
  shareNoLinksEmpty: string;
  shareTryToolBtn: string;
  shareUnavailableTitle: string;
  shareRevokedTitle: string;
  shareRevokedDesc: string;
  shareNotFoundDesc: string;
}
