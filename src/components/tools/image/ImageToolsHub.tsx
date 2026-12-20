import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Clock,
  Download,
  FolderOpen,
  Trash2,
} from 'lucide-react';
import type { CategoryDefinition, ToolDefinition } from '../../../types/tools';
import { TOOLS } from '../../../tools/registry';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { ToolCard } from '../../ToolCard';
import {
  deleteSavedImageProject,
  listSavedImageProjects,
  setPendingReopenProjectId,
  type SavedImageProject,
} from '../../../utils/imageProjectsStorage';
import {
  CategoryHeroShell,
  sortCategoryTools,
  type CategorySortMode,
} from '../../categories/CategoryMarketplaceShared';

interface ImageToolsHubProps {
  category: CategoryDefinition;
  onBackHome: () => void;
  onBrowseCategories?: () => void;
  onOpenTool: (toolId: string) => void;
}

const TOOL_GROUPS: Array<{
  id: 'all' | 'optimize' | 'retouch' | 'studio';
  label: string;
  ids: string[];
}> = [
  { id: 'all', label: 'All 17 Tools', ids: [] },
  {
    id: 'optimize',
    label: 'Optimize & Convert',
    ids: [
      'image-compressor',
      'image-resizer',
      'image-converter',
      'image-format-converter',
      'image-upscaler',
    ],
  },
  {
    id: 'retouch',
    label: 'Crop, Color & Retouch',
    ids: [
      'image-cropper',
      'image-filters',
      'image-brightness-adjuster',
      'image-contrast-adjuster',
      'image-rotator',
      'image-blur-tool',
      'photo-enhancer',
    ],
  },
  {
    id: 'studio',
    label: 'Creative & Studio',
    ids: [
      'photo-editor',
      'background-remover',
      'photo-collage-maker',
      'image-watermark-maker',
      'passport-photo-maker',
    ],
  },
];

export const ImageToolsHub: React.FC<ImageToolsHubProps> = ({
  category,
  onBackHome,
  onBrowseCategories,
  onOpenTool,
}) => {
  const { favorites, recentTools, language } = useWorkspace();
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | 'optimize' | 'retouch' | 'studio'>('all');
  const [sortMode, setSortMode] = useState<CategorySortMode>('default');
  const [savedProjects, setSavedProjects] = useState<SavedImageProject[]>([]);

  useEffect(() => {
    listSavedImageProjects().then(setSavedProjects);
  }, []);

  const allImageTools = useMemo(
    () => TOOLS.filter((tool) => tool.category === 'image'),
    []
  );

  const imageToolMap = useMemo(() => {
    const map = new Map<string, ToolDefinition>();
    allImageTools.forEach((t) => map.set(t.id, t));
    return map;
  }, [allImageTools]);

  const favoriteImageTools = useMemo(
    () => favorites.map((id) => imageToolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [favorites, imageToolMap]
  );

  const recentImageTools = useMemo(
    () => recentTools.map((id) => imageToolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [recentTools, imageToolMap]
  );

  const filteredTools = useMemo(() => {
    const activeGroup = TOOL_GROUPS.find((g) => g.id === groupFilter);
    const q = searchQuery.trim().toLowerCase();

    const filtered = allImageTools.filter((tool) => {
      if (activeGroup && activeGroup.id !== 'all' && !activeGroup.ids.includes(tool.id)) {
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
  }, [allImageTools, groupFilter, language, recentTools, searchQuery, sortMode]);

  const handleReopenProject = (proj: SavedImageProject) => {
    setPendingReopenProjectId(proj.id);
    onOpenTool(proj.toolId);
  };

  const handleDeleteProject = async (id: string) => {
    await deleteSavedImageProject(id);
    setSavedProjects((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div className="space-y-10">
      <CategoryHeroShell
        category={category}
        toolCount={allImageTools.length}
        statusNote="Zero server uploads"
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search image tools (e.g. compressor, passport, background, blur)..."
        searchAriaLabel="Search Image and Photo Tools"
        groups={TOOL_GROUPS}
        activeGroup={groupFilter}
        onGroupChange={(id) => setGroupFilter(id as 'all' | 'optimize' | 'retouch' | 'studio')}
        sortMode={sortMode}
        onSortChange={setSortMode}
        onBackHome={onBackHome}
        onBrowseCategories={onBrowseCategories}
      />

      {/* Favorites & Recently Used */}
      {(favoriteImageTools.length > 0 || recentImageTools.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {favoriteImageTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Favorites
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {favoriteImageTools.slice(0, 4).map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => onOpenTool(tool.id)}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-3.5 text-left hover:border-blue-500/50 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 shrink-0">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {tool.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            Pinned favorite
                          </div>
                        </div>
                      </div>
                      <ArrowUpRight className="h-4 w-4 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {recentImageTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Recently Used Tools
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {recentImageTools.slice(0, 4).map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => onOpenTool(tool.id)}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-3.5 text-left hover:border-blue-500/50 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {tool.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            Recently opened
                          </div>
                        </div>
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

      {/* All 17 Image & Photo Tools Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            All Image & Photo Tools ({filteredTools.length})
          </h2>
          {(searchQuery || groupFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setGroupFilter('all');
              }}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              Show all 17 tools
            </button>
          )}
        </div>

        {filteredTools.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No Image & Photo tools match "{searchQuery}".
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setGroupFilter('all');
              }}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} onOpen={onOpenTool} />
            ))}
          </div>
        )}
      </section>

      {/* Saved Creations & Projects */}
      {savedProjects.length > 0 && (
        <section className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                Saved Creations ({savedProjects.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Reopen saved work in its editor or download directly. Stored locally in your browser.
              </p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {savedProjects.slice(0, 8).map((proj) => (
              <div
                key={proj.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 overflow-hidden flex flex-col justify-between"
              >
                <div className="aspect-[16/10] bg-slate-100 dark:bg-slate-950 overflow-hidden">
                  <img
                    src={proj.previewDataUrl}
                    alt={proj.title}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-3.5 space-y-2.5">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {proj.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {proj.width} × {proj.height}px · {proj.format}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleReopenProject(proj)}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      <FolderOpen className="h-3.5 w-3.5" /> Reopen
                    </button>
                    <a
                      href={proj.previewDataUrl}
                      download={`${proj.title.replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase()}.png`}
                      aria-label={`Download ${proj.title}`}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDeleteProject(proj.id)}
                      aria-label={`Delete ${proj.title}`}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
