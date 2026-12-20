import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Clock,
  FolderOpen,
  LayoutTemplate,
  Palette,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { CategoryDefinition, ToolDefinition } from '../../../types/tools';
import type { DesignTemplateCategory } from '../../../types/graphicDesign';
import { DESIGN_TEMPLATE_CATEGORIES } from '../../../types/graphicDesign';
import { TOOLS } from '../../../tools/registry';
import { DESIGN_TEMPLATES } from '../../../tools/designTemplates';
import { setPendingDesignLaunch } from '../../../utils/graphicDesignStorage';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { ToolCard } from '../../ToolCard';
import {
  CategoryHeroShell,
  sortCategoryTools,
  type CategorySortMode,
} from '../../categories/CategoryMarketplaceShared';

interface DesignToolsHubProps {
  category: CategoryDefinition;
  onBackHome: () => void;
  onBrowseCategories?: () => void;
  onOpenTool: (toolId: string) => void;
}

const DESIGN_GROUPS: Array<{
  id: 'all' | 'branding' | 'social' | 'print' | 'career';
  label: string;
  ids: string[];
}> = [
  { id: 'all', label: 'All Graphic Tools (14)', ids: [] },
  {
    id: 'branding',
    label: 'Branding & Palettes',
    ids: ['logo-maker', 'business-card-designer', 'business-flyer-maker', 'color-palette-generator'],
  },
  {
    id: 'social',
    label: 'Social & YouTube',
    ids: [
      'social-media-post-designer',
      'social-thumbnail-maker',
      'youtube-banner-maker',
      'instagram-post-designer',
    ],
  },
  {
    id: 'print',
    label: 'Cards, Posters & Awards',
    ids: [
      'poster-flyer-maker',
      'card-maker',
      'birthday-invitation-designer',
      'wedding-invitation-designer',
      'greeting-card-maker',
      'certificate-maker',
    ],
  },
  {
    id: 'career',
    label: 'CV & Resume Builder',
    ids: ['cv-resume-builder'],
  },
];

const FOURTEEN_GRAPHIC_TOOL_IDS = new Set<string>([
  'logo-maker',
  'poster-flyer-maker',
  'card-maker',
  'birthday-invitation-designer',
  'wedding-invitation-designer',
  'social-media-post-designer',
  'social-thumbnail-maker',
  'youtube-banner-maker',
  'business-flyer-maker',
  'business-card-designer',
  'certificate-maker',
  'instagram-post-designer',
  'greeting-card-maker',
  'color-palette-generator',
]);

export const DesignToolsHub: React.FC<DesignToolsHubProps> = ({
  category,
  onBackHome,
  onBrowseCategories,
  onOpenTool,
}) => {
  const { favorites, recentTools, graphicDesigns, deleteGraphicDesign, savedColorPalettes, language } =
    useWorkspace();
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | 'branding' | 'social' | 'print' | 'career'>(
    'all'
  );
  const [sortMode, setSortMode] = useState<CategorySortMode>('default');
  const [selectedTemplateCat, setSelectedTemplateCat] = useState<'all' | DesignTemplateCategory>('all');

  const allCategoryTools = useMemo(() => TOOLS.filter((t) => t.category === 'design'), []);

  const toolMap = useMemo(() => {
    const map = new Map<string, ToolDefinition>();
    allCategoryTools.forEach((t) => map.set(t.id, t));
    return map;
  }, [allCategoryTools]);

  const favoriteDesignTools = useMemo(
    () => favorites.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [favorites, toolMap]
  );

  const recentDesignTools = useMemo(
    () => recentTools.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [recentTools, toolMap]
  );

  const filteredTools = useMemo(() => {
    const activeGrp = DESIGN_GROUPS.find((g) => g.id === groupFilter);
    const q = searchQuery.trim().toLowerCase();

    const filtered = allCategoryTools.filter((tool) => {
      if (groupFilter === 'all') {
        if (!q && !FOURTEEN_GRAPHIC_TOOL_IDS.has(tool.id)) {
          return false;
        }
      } else if (activeGrp && !activeGrp.ids.includes(tool.id)) {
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
  }, [allCategoryTools, groupFilter, language, recentTools, searchQuery, sortMode]);

  const cvTool = toolMap.get('cv-resume-builder');

  const visibleTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return DESIGN_TEMPLATES.filter((tpl) => {
      if (selectedTemplateCat !== 'all' && tpl.category !== selectedTemplateCat) return false;
      if (!q) return true;
      return `${tpl.name} ${tpl.category} ${tpl.description} ${tpl.tags.join(' ')}`
        .toLowerCase()
        .includes(q);
    }).slice(0, 12);
  }, [searchQuery, selectedTemplateCat]);

  const launchTemplate = (toolId: string, templateId: string) => {
    setPendingDesignLaunch({ toolId, templateId });
    onOpenTool(toolId);
  };

  const reopenProject = (toolId: string, projectId: string) => {
    setPendingDesignLaunch({ toolId, projectId });
    onOpenTool(toolId);
  };

  return (
    <div className="space-y-10">
      <CategoryHeroShell
        category={category}
        toolCount={allCategoryTools.length}
        statusNote="PNG, JPG, SVG & Print PDF"
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search design tools or templates (e.g. logo, wedding, thumbnail, certificate, flyer)..."
        searchAriaLabel="Search Graphic Design Tools"
        groups={DESIGN_GROUPS}
        activeGroup={groupFilter}
        onGroupChange={(id) =>
          setGroupFilter(id as 'all' | 'branding' | 'social' | 'print' | 'career')
        }
        sortMode={sortMode}
        onSortChange={setSortMode}
        onBackHome={onBackHome}
        onBrowseCategories={onBrowseCategories}
      />

      {/* Favorites & Recently Used */}
      {(favoriteDesignTools.length > 0 || recentDesignTools.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {favoriteDesignTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Favourite Design Tools
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {favoriteDesignTools.slice(0, 4).map((tool) => {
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

          {recentDesignTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Recently Used Tools
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {recentDesignTools.slice(0, 4).map((tool) => {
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

      {/* Main Design Tools Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            {DESIGN_GROUPS.find((g) => g.id === groupFilter)?.label || 'Graphic Design Tools'}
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

        {/* Preserved CV & Resume Builder quick banner when viewing All 14 */}
        {groupFilter === 'all' && !searchQuery && cvTool && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                <Sparkles className="h-3.5 w-3.5" /> Also in Design Studio
              </div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                {cvTool.name}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">{cvTool.shortDescription}</p>
            </div>
            <button
              type="button"
              onClick={() => onOpenTool(cvTool.id)}
              className="rounded-xl bg-slate-900 dark:bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700 shrink-0"
            >
              Open CV Builder →
            </button>
          </div>
        )}
      </section>

      {/* Editable Template Library Browser (All 16 Categories) */}
      <section className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <LayoutTemplate className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                Customizable Templates Library
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Every template opens inside an interactive editor where you can modify text, fonts, colors, images, shapes, and layout.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedTemplateCat('all')}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              selectedTemplateCat === 'all'
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
            }`}
          >
            All 16 Categories ({DESIGN_TEMPLATES.length})
          </button>
          {DESIGN_TEMPLATE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedTemplateCat(cat)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                selectedTemplateCat === cat
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-blue-500'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {visibleTemplates.map((tpl) => {
            const bg = tpl.pages[0]?.background;
            const bgCss =
              bg?.mode === 'gradient'
                ? `linear-gradient(${bg.gradientAngle}deg, ${bg.gradientStart}, ${bg.gradientEnd})`
                : bg?.mode === 'transparent'
                ? 'linear-gradient(135deg, #e2e8f0, #cbd5e1)'
                : bg?.solidColor || '#0F172A';
            const firstText = tpl.pages[0]?.elements.find((e) => e.type === 'text');
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => launchTemplate(tpl.toolId, tpl.id)}
                className="group text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden hover:border-blue-500 transition flex flex-col"
              >
                <div
                  className="h-32 p-4 flex flex-col justify-between relative"
                  style={{ background: bgCss }}
                >
                  <span className="inline-block self-start rounded-md bg-black/45 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                    {tpl.category}
                  </span>
                  <div className="text-sm font-bold text-white drop-shadow line-clamp-2">
                    {firstText && firstText.type === 'text' ? firstText.text : tpl.name}
                  </div>
                </div>
                <div className="p-3.5 space-y-1 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                      {tpl.name}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                      {tpl.description}
                    </p>
                  </div>
                  <div className="pt-2 text-[11px] font-semibold text-blue-600 dark:text-blue-400 flex items-center justify-between">
                    <span>Customize in Studio</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* My Saved Designs & Saved Palettes */}
      {(graphicDesigns.length > 0 || savedColorPalettes.length > 0) && (
        <section className="space-y-6 border-t border-slate-200 dark:border-slate-800 pt-8">
          {graphicDesigns.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <FolderOpen className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                  My Saved Designs ({graphicDesigns.length})
                </h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {graphicDesigns.map((proj) => (
                  <div
                    key={proj.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => reopenProject(proj.toolId, proj.id)}
                      className="text-left flex-1 flex flex-col"
                    >
                      <div className="h-36 w-full bg-slate-100 dark:bg-slate-950 flex items-center justify-center overflow-hidden">
                        {proj.previewDataUrl ? (
                          <img
                            src={proj.previewDataUrl}
                            alt={proj.title}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <Sparkles className="h-6 w-6 text-blue-500" />
                        )}
                      </div>
                      <div className="p-3 space-y-0.5">
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {proj.title}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {proj.category} · {proj.pages.length} {proj.pages.length > 1 ? 'pages' : 'page'}
                        </div>
                      </div>
                    </button>
                    <div className="px-3 pb-3 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => reopenProject(proj.toolId, proj.id)}
                        className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Edit Design
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteGraphicDesign(proj.id)}
                        aria-label={`Delete ${proj.title}`}
                        className="text-slate-400 hover:text-rose-500 p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {savedColorPalettes.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Palette className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                    Saved Color Palettes ({savedColorPalettes.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenTool('color-palette-generator')}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Open Generator →
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {savedColorPalettes.slice(0, 8).map((pal) => (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() => onOpenTool('color-palette-generator')}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-left space-y-2 hover:border-blue-500"
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {pal.title}
                    </div>
                    <div className="flex h-6 rounded-lg overflow-hidden">
                      {pal.colors.map((c, idx) => (
                        <span key={idx} className="flex-1" style={{ backgroundColor: c }} />
                      ))}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
