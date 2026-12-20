import { CATEGORIES, getCategoryById, getToolById, TOOLS } from '../tools/registry';
import {
  ALL_DASHBOARD_SECTIONS,
  DEFAULT_DASHBOARD_PREFERENCES,
  DEFAULT_QUICK_ACCESS_TOOLS,
  type CardLayoutMode,
  type DashboardPreferences,
  type DashboardSectionId,
} from '../types/dashboard';
import type { CategoryId, ToolDefinition } from '../types/tools';

const STORAGE_KEY = 'lifehub_dashboard_prefs_v1';

const VALID_SECTIONS = new Set<string>(ALL_DASHBOARD_SECTIONS);
const VALID_CATEGORIES = new Set<string>(CATEGORIES.map((c) => c.id));

export function parseToolUsageJson(raw: unknown): Record<string, number> {
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw) as unknown;
      return sanitizeToolUsageCounts(parsed);
    } catch {
      return {};
    }
  }
  return sanitizeToolUsageCounts(raw);
}

export function sanitizeToolUsageCounts(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const entries = Object.entries(raw as Record<string, unknown>)
    .filter(([k, v]) => typeof k === 'string' && getToolById(k) && typeof v === 'number' && Number.isFinite(v) && v > 0)
    .map(([k, v]) => [k, Math.min(999999, Math.round(v as number))] as const)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 120);

  const out: Record<string, number> = {};
  for (const [k, v] of entries) {
    out[k] = v;
  }
  return out;
}

export function sanitizeDashboardPreferences(raw: unknown): DashboardPreferences {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_DASHBOARD_PREFERENCES };
  }
  const obj = raw as Record<string, unknown>;

  // Ensure every section exists in sectionOrder cleanly without duplicates
  const rawOrder = Array.isArray(obj.sectionOrder)
    ? obj.sectionOrder.filter((s): s is DashboardSectionId => typeof s === 'string' && VALID_SECTIONS.has(s))
    : [];
  const sectionOrder: DashboardSectionId[] = [];
  for (const sec of rawOrder) {
    if (!sectionOrder.includes(sec)) sectionOrder.push(sec);
  }
  for (const sec of ALL_DASHBOARD_SECTIONS) {
    if (!sectionOrder.includes(sec)) sectionOrder.push(sec);
  }

  const hiddenSections = Array.isArray(obj.hiddenSections)
    ? Array.from(
        new Set(
          obj.hiddenSections.filter(
            (s): s is DashboardSectionId => typeof s === 'string' && VALID_SECTIONS.has(s)
          )
        )
      ).slice(0, 12)
    : [];

  const hiddenCategories = Array.isArray(obj.hiddenCategories)
    ? Array.from(
        new Set(
          obj.hiddenCategories.filter(
            (c): c is CategoryId => typeof c === 'string' && VALID_CATEGORIES.has(c)
          )
        )
      ).slice(0, 15)
    : [];

  const quickAccessTools = Array.isArray(obj.quickAccessTools)
    ? Array.from(
        new Set(
          obj.quickAccessTools.filter(
            (tid): tid is string => typeof tid === 'string' && Boolean(getToolById(tid))
          )
        )
      ).slice(0, 24)
    : [...DEFAULT_QUICK_ACCESS_TOOLS];

  const favoriteOrder = Array.isArray(obj.favoriteOrder)
    ? Array.from(
        new Set(
          obj.favoriteOrder.filter(
            (tid): tid is string => typeof tid === 'string' && Boolean(getToolById(tid))
          )
        )
      ).slice(0, 50)
    : [];

  const interestCategories = Array.isArray(obj.interestCategories)
    ? Array.from(
        new Set(
          obj.interestCategories.filter(
            (c): c is CategoryId => typeof c === 'string' && VALID_CATEGORIES.has(c)
          )
        )
      ).slice(0, 15)
    : [];

  const cardLayout: CardLayoutMode =
    obj.cardLayout === 'compact' || obj.cardLayout === 'detailed' ? obj.cardLayout : 'grid';

  const toolUsageCounts =
    typeof obj.toolUsageJson === 'string'
      ? parseToolUsageJson(obj.toolUsageJson)
      : sanitizeToolUsageCounts(obj.toolUsageCounts);

  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : Date.now();

  return {
    sectionOrder,
    hiddenSections,
    hiddenCategories,
    quickAccessTools,
    favoriteOrder,
    interestCategories,
    cardLayout,
    toolUsageCounts,
    updatedAt,
  };
}

export function readLocalDashboardPrefs(): DashboardPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DASHBOARD_PREFERENCES };
    return sanitizeDashboardPreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_DASHBOARD_PREFERENCES };
  }
}

export function writeLocalDashboardPrefs(prefs: DashboardPreferences): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function serializeToolUsageBounded(counts: Record<string, number>): string {
  const clean = sanitizeToolUsageCounts(counts);
  let json = JSON.stringify(clean);
  if (json.length <= 7800) return json;
  const entries = Object.entries(clean).slice(0, 60);
  const trimmed: Record<string, number> = {};
  for (const [k, v] of entries) trimmed[k] = v;
  json = JSON.stringify(trimmed);
  return json.length <= 7800 ? json : '{}';
}

export function buildFirestoreDashboardPrefsPayload(prefs: DashboardPreferences) {
  return {
    sectionOrder: prefs.sectionOrder.slice(0, 12),
    hiddenSections: prefs.hiddenSections.slice(0, 12),
    hiddenCategories: prefs.hiddenCategories.slice(0, 15),
    quickAccessTools: prefs.quickAccessTools.slice(0, 24),
    favoriteOrder: prefs.favoriteOrder.slice(0, 50),
    interestCategories: prefs.interestCategories.slice(0, 15),
    cardLayout: prefs.cardLayout,
    toolUsageJson: serializeToolUsageBounded(prefs.toolUsageCounts),
  };
}

export interface PersonalizedRecommendationResult {
  tools: ToolDefinition[];
  mode: 'activity-and-interests' | 'activity-only' | 'interests-only' | 'starter';
  summaryLabel: string;
}

export function computePersonalizedRecommendations(params: {
  recentTools: string[];
  favorites: string[];
  toolUsageCounts: Record<string, number>;
  interestCategories: CategoryId[];
  hiddenCategories: CategoryId[];
  curatedFallback: ToolDefinition[];
  limit?: number;
}): PersonalizedRecommendationResult {
  const {
    recentTools,
    favorites,
    toolUsageCounts,
    interestCategories,
    hiddenCategories,
    curatedFallback,
    limit = 8,
  } = params;

  const hiddenSet = new Set<CategoryId>(hiddenCategories);
  const categoryScores = new Map<CategoryId, number>();

  // Weight real tool opens highest
  let totalActivitySignals = 0;
  for (const [toolId, count] of Object.entries(toolUsageCounts)) {
    const tool = getToolById(toolId);
    if (!tool || hiddenSet.has(tool.category)) continue;
    categoryScores.set(tool.category, (categoryScores.get(tool.category) ?? 0) + Math.min(count, 20) * 3);
    totalActivitySignals += count;
  }

  recentTools.forEach((toolId, idx) => {
    const tool = getToolById(toolId);
    if (!tool || hiddenSet.has(tool.category)) return;
    categoryScores.set(tool.category, (categoryScores.get(tool.category) ?? 0) + Math.max(1, 6 - idx));
    totalActivitySignals += 1;
  });

  favorites.forEach((toolId) => {
    const tool = getToolById(toolId);
    if (!tool || hiddenSet.has(tool.category)) return;
    categoryScores.set(tool.category, (categoryScores.get(tool.category) ?? 0) + 4);
    totalActivitySignals += 1;
  });

  const activeInterests = interestCategories.filter((c) => !hiddenSet.has(c));
  activeInterests.forEach((catId) => {
    categoryScores.set(catId, (categoryScores.get(catId) ?? 0) + 8);
  });

  const hasActivity = totalActivitySignals > 0;
  const hasInterests = activeInterests.length > 0;

  if (!hasActivity && !hasInterests) {
    return {
      tools: curatedFallback.filter((t) => !hiddenSet.has(t.category)).slice(0, limit),
      mode: 'starter',
      summaryLabel:
        'Starter curated tools — open tools or select interests in Customize Dashboard for personalized recommendations.',
    };
  }

  const rankedCats = Array.from(categoryScores.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([cid]) => cid);

  const interactedSet = new Set<string>([...recentTools, ...favorites]);
  const selected: ToolDefinition[] = [];
  const seen = new Set<string>();

  // First pass: fresh tools inside top affinity categories not yet bookmarked/used
  for (const cid of rankedCats) {
    const inCat = TOOLS.filter(
      (tool) => tool.category === cid && !interactedSet.has(tool.id) && !seen.has(tool.id)
    );
    // Prefer recommended/popular items in that category first
    inCat.sort((a, b) => {
      const scoreA = (a.collections?.includes('recommended') ? 2 : 0) + (a.collections?.includes('popular') ? 1 : 0);
      const scoreB = (b.collections?.includes('recommended') ? 2 : 0) + (b.collections?.includes('popular') ? 1 : 0);
      return scoreB - scoreA;
    });
    for (const tool of inCat.slice(0, 3)) {
      if (selected.length < limit) {
        selected.push(tool);
        seen.add(tool.id);
      }
    }
  }

  // Second pass: allow already-used/favorited tools in top categories if still fewer than limit
  if (selected.length < limit) {
    for (const cid of rankedCats) {
      const inCat = TOOLS.filter((tool) => tool.category === cid && !seen.has(tool.id));
      for (const tool of inCat) {
        if (selected.length < limit) {
          selected.push(tool);
          seen.add(tool.id);
        }
      }
    }
  }

  // Fill remainder from visible curated fallback
  for (const tool of curatedFallback) {
    if (selected.length >= limit) break;
    if (!seen.has(tool.id) && !hiddenSet.has(tool.category)) {
      selected.push(tool);
      seen.add(tool.id);
    }
  }

  const topCatNames = rankedCats
    .slice(0, 2)
    .map((cid) => getCategoryById(cid)?.shortName ?? cid);

  const mode =
    hasActivity && hasInterests
      ? 'activity-and-interests'
      : hasActivity
      ? 'activity-only'
      : 'interests-only';

  const summaryLabel =
    mode === 'activity-and-interests'
      ? `Tailored from your recent tool usage and interests in ${topCatNames.join(' & ')}.`
      : mode === 'activity-only'
      ? `Based on your real activity in ${topCatNames.join(' & ')}.`
      : `Matched to your selected interests in ${topCatNames.join(' & ')}.`;

  return {
    tools: selected,
    mode,
    summaryLabel,
  };
}
