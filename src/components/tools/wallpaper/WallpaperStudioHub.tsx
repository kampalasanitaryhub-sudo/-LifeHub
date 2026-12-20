import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Clock,
  Download,
  FolderHeart,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import type { CategoryDefinition, ToolDefinition } from '../../../types/tools';
import { TOOLS } from '../../../tools/registry';
import { WALLPAPER_CATEGORIES, WALLPAPER_TEMPLATES } from '../../../tools/wallpaperCatalog';
import { setPendingWallpaperLaunch } from '../../../utils/wallpaperStorage';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { ToolCard } from '../../ToolCard';
import {
  CategoryHeroShell,
  sortCategoryTools,
  type CategorySortMode,
} from '../../categories/CategoryMarketplaceShared';

interface WallpaperStudioHubProps {
  category: CategoryDefinition;
  onBackHome: () => void;
  onBrowseCategories?: () => void;
  onOpenTool: (toolId: string) => void;
}

type HubFilterGroup = 'all' | 'ai-motion-3d' | 'device-4k' | 'styles-quotes';

const WALLPAPER_GROUPS: Array<{
  id: HubFilterGroup;
  label: string;
  ids: string[];
}> = [
  { id: 'all', label: 'All 14 Tools', ids: [] },
  {
    id: 'ai-motion-3d',
    label: 'AI, Live & 3D',
    ids: ['ai-wallpaper-generator', 'live-wallpaper-creator', '3d-wallpaper-maker'],
  },
  {
    id: 'device-4k',
    label: '4K & Devices',
    ids: ['4k-hd-wallpaper-creator', 'phone-wallpaper-maker', 'desktop-wallpaper-maker'],
  },
  {
    id: 'styles-quotes',
    label: 'Styles, Quotes & Collage',
    ids: [
      'gradient-wallpaper-maker',
      'abstract-wallpaper-generator',
      'nature-wallpaper-creator',
      'islamic-wallpaper-creator',
      'aesthetic-wallpaper-maker',
      'couple-wallpaper-maker',
      'quote-wallpaper-maker',
      'wallpaper-collage-maker',
    ],
  },
];

export const WallpaperStudioHub: React.FC<WallpaperStudioHubProps> = ({
  category,
  onBackHome,
  onBrowseCategories,
  onOpenTool,
}) => {
  const { favorites, recentTools, wallpaperCreations, deleteWallpaperCreation, language } = useWorkspace();
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<HubFilterGroup>('all');
  const [sortMode, setSortMode] = useState<CategorySortMode>('default');
  const [libraryFilter, setLibraryFilter] = useState<'all' | 'favorites'>('all');

  const allWallpaperTools = useMemo(
    () => TOOLS.filter((t) => t.category === 'wallpaper'),
    []
  );

  const toolMap = useMemo(() => {
    const map = new Map<string, ToolDefinition>();
    allWallpaperTools.forEach((t) => map.set(t.id, t));
    return map;
  }, [allWallpaperTools]);

  const favoriteWallpaperTools = useMemo(
    () => favorites.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [favorites, toolMap]
  );

  const recentWallpaperTools = useMemo(
    () => recentTools.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [recentTools, toolMap]
  );

  const filteredTools = useMemo(() => {
    const activeGrp = WALLPAPER_GROUPS.find((g) => g.id === groupFilter);
    const q = searchQuery.trim().toLowerCase();

    const filtered = allWallpaperTools.filter((tool) => {
      if (groupFilter !== 'all' && activeGrp && !activeGrp.ids.includes(tool.id)) {
        return false;
      }
      if (!q) return true;
      const haystack = `${tool.name} ${tool.shortDescription} ${tool.keywords.join(' ')}`.toLowerCase();
      return q
        .split(/\s+/)
        .filter(Boolean)
        .every((tok) => haystack.includes(tok));
    });
    return sortCategoryTools(filtered, sortMode, recentTools, language);
  }, [allWallpaperTools, groupFilter, language, recentTools, searchQuery, sortMode]);

  const visibleSavedWallpapers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return wallpaperCreations.filter((w) => {
      if (libraryFilter === 'favorites' && !w.design?.isFavorite) return false;
      if (!q) return true;
      return `${w.title} ${w.category} ${w.width}x${w.height}`.toLowerCase().includes(q);
    });
  }, [libraryFilter, searchQuery, wallpaperCreations]);

  const reopenWallpaper = (creationId: string, sourceToolId?: string) => {
    setPendingWallpaperLaunch(creationId);
    onOpenTool(sourceToolId || 'phone-wallpaper-maker');
  };

  return (
    <div className="space-y-10">
      <CategoryHeroShell
        category={category}
        toolCount={allWallpaperTools.length}
        statusNote={`PNG, JPG, WebP, GIF & Video · ${wallpaperCreations.length} saved`}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search wallpaper makers (e.g. 4K, iPhone, Islamic, live, 3D, couple, quote, collage)..."
        searchAriaLabel="Search Wallpaper Studio Tools"
        groups={WALLPAPER_GROUPS}
        activeGroup={groupFilter}
        onGroupChange={(id) => setGroupFilter(id as HubFilterGroup)}
        sortMode={sortMode}
        onSortChange={setSortMode}
        onBackHome={onBackHome}
        onBrowseCategories={onBrowseCategories}
      />

      {/* Bookmarked & Recent Tools */}
      {(favoriteWallpaperTools.length > 0 || recentWallpaperTools.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {favoriteWallpaperTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Bookmarked Wallpaper Tools
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {favoriteWallpaperTools.slice(0, 4).map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => onOpenTool(tool.id)}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-left hover:border-blue-500 transition flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-9 w-9 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {tool.name}
                        </span>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {recentWallpaperTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Recently Opened
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {recentWallpaperTools.slice(0, 4).map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => onOpenTool(tool.id)}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-left hover:border-blue-500 transition flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-9 w-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {tool.name}
                        </span>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Main 14 Tools Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            {WALLPAPER_GROUPS.find((g) => g.id === groupFilter)?.label || 'Wallpaper Studio Tools'}
          </h2>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {filteredTools.length} tools
          </span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} onOpen={onOpenTool} />
          ))}
        </div>
      </section>

      {/* Starter Styles & Themes Overview */}
      <section className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Curated Starter Styles ({WALLPAPER_TEMPLATES.length} Themes)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Open any theme directly in our shared editor to adjust colors, resolutions, and layers across {WALLPAPER_CATEGORIES.length} collections.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenTool('4k-hd-wallpaper-creator')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Download className="h-3.5 w-3.5" /> Open 4K Creator
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WALLPAPER_TEMPLATES.slice(0, 8).map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() =>
                onOpenTool(
                  tpl.design.category === 'Islamic'
                    ? 'islamic-wallpaper-creator'
                    : tpl.design.category === 'Abstract'
                    ? 'abstract-wallpaper-generator'
                    : 'aesthetic-wallpaper-maker'
                )
              }
              className="group text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden hover:border-blue-500 transition flex flex-col"
            >
              <div
                className="h-24 p-3 flex items-end"
                style={{
                  background: `linear-gradient(135deg, ${tpl.previewColors[0]}, ${tpl.previewColors[1]}, ${tpl.previewColors[2]})`,
                }}
              >
                <span className="text-xs font-bold text-white drop-shadow truncate">
                  {tpl.design.category}
                </span>
              </div>
              <div className="p-3.5 space-y-1">
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate">
                  {tpl.name}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                  {tpl.subtitle}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Saved Wallpaper Library */}
      {wallpaperCreations.length > 0 && (
        <section className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FolderHeart className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                My Wallpaper Library ({wallpaperCreations.length})
              </h2>
            </div>

            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setLibraryFilter('all')}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                  libraryFilter === 'all'
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                All Saved
              </button>
              <button
                type="button"
                onClick={() => setLibraryFilter('favorites')}
                className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                  libraryFilter === 'favorites'
                    ? 'border-amber-500 bg-amber-500 text-white'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <Star className="h-3 w-3" /> Favourites
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {visibleSavedWallpapers.map((wp) => (
              <div
                key={wp.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => reopenWallpaper(wp.id, wp.design?.sourceToolId)}
                  className="text-left flex-1 flex flex-col"
                >
                  <div className="h-36 w-full bg-slate-100 dark:bg-slate-950 flex items-center justify-center overflow-hidden">
                    {wp.previewDataUrl ? (
                      <img
                        src={wp.previewDataUrl}
                        alt={wp.title}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <Sparkles className="h-6 w-6 text-blue-500" />
                    )}
                  </div>
                  <div className="p-3 space-y-0.5">
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {wp.title}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {wp.category} · {wp.width}×{wp.height}
                    </div>
                  </div>
                </button>
                <div className="px-3 pb-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => reopenWallpaper(wp.id, wp.design?.sourceToolId)}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Edit in Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteWallpaperCreation(wp.id)}
                    aria-label={`Delete ${wp.title}`}
                    className="text-slate-400 hover:text-rose-500 p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
