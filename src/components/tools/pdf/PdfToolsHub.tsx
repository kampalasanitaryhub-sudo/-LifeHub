import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Bookmark, Clock } from 'lucide-react';
import type { CategoryDefinition, ToolDefinition } from '../../../types/tools';
import { TOOLS } from '../../../tools/registry';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { ToolCard } from '../../ToolCard';
import { DocumentWorkspacePanel } from './DocumentWorkspacePanel';
import {
  CategoryHeroShell,
  sortCategoryTools,
  type CategorySortMode,
} from '../../categories/CategoryMarketplaceShared';

interface PdfToolsHubProps {
  category: CategoryDefinition;
  onBackHome: () => void;
  onBrowseCategories?: () => void;
  onOpenTool: (toolId: string) => void;
}

const PDF_TOOL_GROUPS: Array<{
  id: 'all' | 'convert' | 'organize' | 'security';
  label: string;
  ids: string[];
}> = [
  { id: 'all', label: 'All 17 Tools', ids: [] },
  {
    id: 'convert',
    label: 'Convert, Scan & Compress',
    ids: [
      'document-scanner',
      'pdf-compressor',
      'pdf-to-word',
      'word-to-pdf',
      'pdf-to-images',
      'images-to-pdf',
    ],
  },
  {
    id: 'organize',
    label: 'Organize, Edit & Read',
    ids: [
      'pdf-merger',
      'pdf-splitter',
      'pdf-organizer',
      'pdf-extractor',
      'pdf-rotator',
      'pdf-watermark',
      'pdf-page-numbers',
      'pdf-viewer',
    ],
  },
  {
    id: 'security',
    label: 'Security & Sign',
    ids: ['pdf-protector', 'pdf-unlocker', 'pdf-signer'],
  },
];

export const PdfToolsHub: React.FC<PdfToolsHubProps> = ({
  category,
  onBackHome,
  onBrowseCategories,
  onOpenTool,
}) => {
  const { favorites, recentTools, language } = useWorkspace();
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | 'convert' | 'organize' | 'security'>(
    'all'
  );
  const [sortMode, setSortMode] = useState<CategorySortMode>('default');

  const allPdfTools = useMemo(() => TOOLS.filter((tool) => tool.category === 'pdf'), []);

  const pdfToolMap = useMemo(() => {
    const map = new Map<string, ToolDefinition>();
    allPdfTools.forEach((t) => map.set(t.id, t));
    return map;
  }, [allPdfTools]);

  const favoritePdfTools = useMemo(
    () => favorites.map((id) => pdfToolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [favorites, pdfToolMap]
  );

  const recentPdfTools = useMemo(
    () =>
      recentTools.map((id) => pdfToolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [recentTools, pdfToolMap]
  );

  const filteredTools = useMemo(() => {
    const activeGroup = PDF_TOOL_GROUPS.find((g) => g.id === groupFilter);
    const q = searchQuery.trim().toLowerCase();

    const filtered = allPdfTools.filter((tool) => {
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
  }, [allPdfTools, groupFilter, language, recentTools, searchQuery, sortMode]);

  return (
    <div className="space-y-10">
      <CategoryHeroShell
        category={category}
        toolCount={allPdfTools.length}
        statusNote="Zero document uploads"
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search PDF & scanner tools (e.g. scan, ocr, compress, word, sign, protect)..."
        searchAriaLabel="Search PDF and Document Tools"
        groups={PDF_TOOL_GROUPS}
        activeGroup={groupFilter}
        onGroupChange={(id) => setGroupFilter(id as 'all' | 'convert' | 'organize' | 'security')}
        sortMode={sortMode}
        onSortChange={setSortMode}
        onBackHome={onBackHome}
        onBrowseCategories={onBrowseCategories}
      />

      {/* Favorites & Recently Used */}
      {(favoritePdfTools.length > 0 || recentPdfTools.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {favoritePdfTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Favorites
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {favoritePdfTools.slice(0, 4).map((tool) => {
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

          {recentPdfTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  Recently Used Tools
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {recentPdfTools.slice(0, 4).map((tool) => {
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

      {/* All 17 PDF & Document Tools Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            All PDF & Document Tools ({filteredTools.length})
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
              No PDF & Document tools match "{searchQuery}".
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

      {/* Shared Document Workspace */}
      <DocumentWorkspacePanel onOpenTool={onOpenTool} />
    </div>
  );
};
