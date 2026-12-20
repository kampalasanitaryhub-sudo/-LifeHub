import type { CategoryId } from './tools';

export type DashboardSectionId =
  | 'welcome'
  | 'search'
  | 'ai-shortcut'
  | 'quick-access'
  | 'favorites'
  | 'recent'
  | 'recommended'
  | 'categories'
  | 'popular'
  | 'new';

export type CardLayoutMode = 'grid' | 'compact' | 'detailed';

export interface DashboardPreferences {
  sectionOrder: DashboardSectionId[];
  hiddenSections: DashboardSectionId[];
  hiddenCategories: CategoryId[];
  quickAccessTools: string[];
  favoriteOrder: string[];
  interestCategories: CategoryId[];
  cardLayout: CardLayoutMode;
  toolUsageCounts: Record<string, number>;
  updatedAt: number;
}

export const ALL_DASHBOARD_SECTIONS: DashboardSectionId[] = [
  'welcome',
  'search',
  'ai-shortcut',
  'quick-access',
  'favorites',
  'recent',
  'recommended',
  'categories',
  'popular',
  'new',
];

export const DASHBOARD_SECTION_META: Record<
  DashboardSectionId,
  { label: string; description: string }
> = {
  welcome: {
    label: 'Welcome Section',
    description: 'LifeHub hero banner, greeting, and studio showcase preview.',
  },
  search: {
    label: 'Search Bar',
    description: 'Instant tool search bar with live suggestions and Ctrl+K shortcut.',
  },
  'ai-shortcut': {
    label: 'LifeHub AI Assistant Shortcut',
    description: 'Quick banner & starter prompts to open LifeHub AI directly.',
  },
  'quick-access': {
    label: 'Quick Access',
    description: 'Curated 1-click utility dock, pinned tools, and Today in LifeHub digest.',
  },
  favorites: {
    label: 'Favourite Tools',
    description: 'Your bookmarked tools in your custom preferred order.',
  },
  recent: {
    label: 'Recently Used Tools',
    description: 'Instant return to tools you actually opened recently.',
  },
  recommended: {
    label: 'Recommended Tools',
    description: 'Smart picks grounded in your actual tool activity and selected interests.',
  },
  categories: {
    label: 'All Categories',
    description: 'Directory showcase of LifeHub tool suites (respects hidden categories).',
  },
  popular: {
    label: 'Popular Tools',
    description: 'Most widely used LifeHub creative, document, developer, and career utilities.',
  },
  new: {
    label: 'New Tools',
    description: 'Latest additions across Wallpaper Studio, Career & Developer Suites.',
  },
};

export const DEFAULT_QUICK_ACCESS_TOOLS: string[] = [
  'photo-editor',
  'pdf-merger',
  'career-cv-builder',
  'qr-generator',
  'json-formatter',
  'to-do-list',
];

export const DEFAULT_DASHBOARD_PREFERENCES: DashboardPreferences = {
  sectionOrder: [...ALL_DASHBOARD_SECTIONS],
  hiddenSections: [],
  hiddenCategories: [],
  quickAccessTools: [...DEFAULT_QUICK_ACCESS_TOOLS],
  favoriteOrder: [],
  interestCategories: [],
  cardLayout: 'grid',
  toolUsageCounts: {},
  updatedAt: 0,
};
