import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Copy,
  Download,
  Edit3,
  Eye,
  Folder,
  HardDrive,
  Image as ImageIcon,
  Palette,
  Search,
  Share2,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { DesignProject, SavedColorPalette } from '../../types/graphicDesign';
import type { WorkspaceFolderRecord } from '../../types/workspace';
import { projectHasCustomMedia, setPendingDesignLaunch } from '../../utils/graphicDesignStorage';
import { setPendingReopenProjectId, type SavedImageProject } from '../../utils/imageProjectsStorage';
import { setPendingWallpaperLaunch, type SavedWallpaperCreation } from '../../utils/wallpaperStorage';
import {
  SHARES_CHANGED_EVENT,
  findActiveShareForSourceKey,
  type ShareDraftRequest,
} from '../../utils/shareService';
import { workspaceItemKey } from '../../utils/workspaceStorage';
import type { ConfirmDialogState, PreviewModalState } from './WorkspaceModals';
import { formatRelativeTime, triggerBlobDownload, triggerDataUrlDownload } from './workspaceHelpers';

type DesignFilterKind = 'all' | 'graphic' | 'wallpaper' | 'image' | 'palette';

interface UnifiedDesignEntry {
  key: string;
  id: string;
  kind: Exclude<DesignFilterKind, 'all'>;
  kindLabel: string;
  title: string;
  meta: string;
  updatedAt: number;
  previewDataUrl?: string;
  paletteColors?: string[];
  localDeviceNote?: string;
  rawDesign?: DesignProject;
  rawWallpaper?: SavedWallpaperCreation;
  rawImageProject?: SavedImageProject;
  rawPalette?: SavedColorPalette;
}

interface WorkspaceDesignsSectionProps {
  folders: WorkspaceFolderRecord[];
  folderLookup: Map<string, WorkspaceFolderRecord>;
  onOpenTool: (toolId: string) => void;
  onRequestPreview: (state: PreviewModalState) => void;
  onRequestShareCreation?: (opts: { draft: ShareDraftRequest; onDownload?: () => void }) => void;
  onRequestRename: (title: string, currentName: string, onSave: (nextName: string) => Promise<void>) => void;
  onRequestAssignFolder: (itemKey: string, itemTitle: string) => void;
  onRequestConfirm: (state: ConfirmDialogState) => void;
}

export const WorkspaceDesignsSection: React.FC<WorkspaceDesignsSectionProps> = ({
  folders,
  folderLookup,
  onOpenTool,
  onRequestPreview,
  onRequestShareCreation,
  onRequestRename,
  onRequestAssignFolder,
  onRequestConfirm,
}) => {
  const {
    graphicDesigns,
    renameGraphicDesign,
    duplicateGraphicDesign,
    deleteGraphicDesign,
    wallpaperCreations,
    saveWallpaperCreation,
    renameWallpaperCreation,
    deleteWallpaperCreation,
    imageProjects,
    renameImageProject,
    deleteImageProject,
    savedColorPalettes,
    saveColorPalette,
    deleteColorPalette,
    t,
  } = useWorkspace();

  const [search, setSearch] = useState('');
  const [filterKind, setFilterKind] = useState<DesignFilterKind>('all');
  const [sortBy, setSortBy] = useState<'updated-desc' | 'updated-asc' | 'title-asc'>('updated-desc');
  const [folderFilter, setFolderFilter] = useState<string>('ALL');
  const [, setShareTick] = useState(0);

  React.useEffect(() => {
    const refresh = () => setShareTick((n) => n + 1);
    window.addEventListener(SHARES_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(SHARES_CHANGED_EVENT, refresh);
  }, []);

  const unifiedDesigns = useMemo<UnifiedDesignEntry[]>(() => {
    const items: UnifiedDesignEntry[] = [];

    for (const d of graphicDesigns) {
      const pageW = d.pages[0]?.width ?? 1080;
      const pageH = d.pages[0]?.height ?? 1080;
      items.push({
        key: workspaceItemKey('design', d.id),
        id: d.id,
        kind: 'graphic',
        kindLabel: d.category || 'Graphic Design',
        title: d.title,
        meta: `${pageW}×${pageH} px · ${d.pages.length} page${d.pages.length === 1 ? '' : 's'}`,
        updatedAt: d.updatedAt,
        previewDataUrl: d.previewDataUrl,
        localDeviceNote: projectHasCustomMedia(d.pages)
          ? 'Uploaded photo layers stay on this device'
          : undefined,
        rawDesign: d,
      });
    }

    for (const wp of wallpaperCreations) {
      items.push({
        key: workspaceItemKey('wall', wp.id),
        id: wp.id,
        kind: 'wallpaper',
        kindLabel: 'Wallpaper Studio',
        title: wp.title,
        meta: `${wp.width}×${wp.height} px`,
        updatedAt: wp.updatedAt,
        previewDataUrl: wp.previewDataUrl,
        localDeviceNote: wp.hasCustomPhoto
          ? 'Custom wallpaper photo stays on this device'
          : undefined,
        rawWallpaper: wp,
      });
    }

    for (const img of imageProjects) {
      items.push({
        key: workspaceItemKey('imgproj', img.id),
        id: img.id,
        kind: 'image',
        kindLabel: 'Image Studio',
        title: img.title,
        meta: `${img.width}×${img.height} px`,
        updatedAt: img.updatedAt,
        previewDataUrl: img.previewDataUrl,
        localDeviceNote: 'Image project stored on this device',
        rawImageProject: img,
      });
    }

    for (const pal of savedColorPalettes) {
      items.push({
        key: workspaceItemKey('palette', pal.id),
        id: pal.id,
        kind: 'palette',
        kindLabel: 'Color Palette',
        title: pal.title,
        meta: `${pal.colors.length} color swatches`,
        updatedAt: pal.updatedAt,
        paletteColors: pal.colors,
        rawPalette: pal,
      });
    }

    return items.sort((a, b) => b.updatedAt - a.updatedAt);
  }, [graphicDesigns, imageProjects, savedColorPalettes, wallpaperCreations]);

  const filteredDesigns = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = unifiedDesigns.filter((item) => {
      if (filterKind !== 'all' && item.kind !== filterKind) return false;
      if (folderFilter !== 'ALL') {
        const assigned = folderLookup.get(item.key);
        if (folderFilter === 'UNFILED' && assigned) return false;
        if (folderFilter !== 'UNFILED' && assigned?.id !== folderFilter) return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.kindLabel.toLowerCase().includes(q) ||
        item.meta.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'updated-asc') return a.updatedAt - b.updatedAt;
      if (sortBy === 'title-asc') return a.title.localeCompare(b.title);
      return b.updatedAt - a.updatedAt;
    });
  }, [filterKind, folderFilter, folderLookup, search, sortBy, unifiedDesigns]);

  const handleOpenEditor = (item: UnifiedDesignEntry) => {
    if (item.kind === 'graphic' && item.rawDesign) {
      setPendingDesignLaunch({ toolId: item.rawDesign.toolId, projectId: item.id });
      onOpenTool(item.rawDesign.toolId);
      return;
    }
    if (item.kind === 'wallpaper') {
      setPendingWallpaperLaunch(item.id);
      onOpenTool(item.rawWallpaper?.design?.sourceToolId || 'free-wallpapers');
      return;
    }
    if (item.kind === 'image' && item.rawImageProject) {
      setPendingReopenProjectId(item.id);
      onOpenTool(item.rawImageProject.toolId || 'image-filters');
      return;
    }
    onOpenTool('color-palette-generator');
  };

  const handleDownload = (item: UnifiedDesignEntry) => {
    if (item.previewDataUrl) {
      triggerDataUrlDownload(
        item.previewDataUrl,
        `${item.title.replace(/[^\w\-]+/g, '_') || 'design'}.png`
      );
      return;
    }
    if (item.paletteColors) {
      const content = [
        `${item.title}`,
        `Generated by LifeHub Color Palette Generator`,
        '',
        ...item.paletteColors.map((hex, i) => `Color ${i + 1}: ${hex}`),
      ].join('\n');
      triggerBlobDownload(
        new Blob([content], { type: 'text/plain;charset=utf-8' }),
        `${item.title.replace(/[^\w\-]+/g, '_') || 'palette'}.txt`
      );
    }
  };

  const handleRename = (item: UnifiedDesignEntry) => {
    onRequestRename(t.commonRename, item.title, async (newName) => {
      if (item.kind === 'graphic') await renameGraphicDesign(item.id, newName);
      else if (item.kind === 'wallpaper') await renameWallpaperCreation(item.id, newName);
      else if (item.kind === 'image') await renameImageProject(item.id, newName);
      else if (item.rawPalette) {
        await saveColorPalette({
          ...item.rawPalette,
          title: newName,
          updatedAt: Date.now(),
        });
      }
    });
  };

  const handleDuplicate = async (item: UnifiedDesignEntry) => {
    if (item.kind === 'graphic') {
      await duplicateGraphicDesign(item.id);
      return;
    }
    if (item.kind === 'wallpaper' && item.rawWallpaper) {
      const now = Date.now();
      await saveWallpaperCreation({
        ...item.rawWallpaper,
        id: `wp_${now}_${Math.random().toString(36).slice(2, 6)}`,
        title: `${item.rawWallpaper.title} (Copy)`.slice(0, 90),
        updatedAt: now,
      });
    }
  };

  const handleDelete = (item: UnifiedDesignEntry) => {
    onRequestConfirm({
      title: t.wsConfirmDeleteTitle,
      message: `${t.wsConfirmDeleteDesc} ("${item.title}")`,
      confirmLabel: t.commonDelete,
      onConfirm: async () => {
        if (item.kind === 'graphic') await deleteGraphicDesign(item.id);
        else if (item.kind === 'wallpaper') await deleteWallpaperCreation(item.id);
        else if (item.kind === 'image') await deleteImageProject(item.id);
        else await deleteColorPalette(item.id);
      },
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            {t.wsNavDesigns}
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
            Posters, logos, flyers, wallpapers, edited photos, and color palettes ready to reopen or export.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onOpenTool('free-wallpapers')}
            className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#102442] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]"
          >
            + Wallpaper Studio
          </button>
          <button
            type="button"
            onClick={() => onOpenTool('poster-flyer-maker')}
            className="rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-3.5 py-1.5 text-xs font-semibold text-white hover:brightness-110"
          >
            + Graphic Editor
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442]/90 p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.wsSearchPlaceholder}
              className="w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#172C49] ps-9 pe-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#2878FF]"
            />
          </div>
          <div className="flex flex-wrap sm:flex-nowrap gap-2">
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'updated-desc' | 'updated-asc' | 'title-asc')
              }
              aria-label="Sort designs"
              className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#172C49] px-3 py-2 text-xs font-medium text-slate-700 dark:text-white"
            >
              <option value="updated-desc">Newest Updated</option>
              <option value="updated-asc">Oldest First</option>
              <option value="title-asc">Title (A–Z)</option>
            </select>
            <select
              value={folderFilter}
              onChange={(e) => setFolderFilter(e.target.value)}
              aria-label="Filter designs by folder"
              className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#172C49] px-3 py-2 text-xs font-medium text-slate-700 dark:text-white"
            >
              <option value="ALL">{t.commonAll}</option>
              <option value="UNFILED">Unfiled</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: t.commonAll },
              { id: 'graphic', label: 'Graphic Designs' },
              { id: 'wallpaper', label: 'Wallpapers' },
              { id: 'image', label: 'Image Studio' },
              { id: 'palette', label: 'Color Palettes' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterKind(tab.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                filterKind === tab.id
                  ? 'bg-[#7654E8] text-white'
                  : 'bg-slate-100 dark:bg-[#172C49] text-slate-600 dark:text-[#AFC4E8] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filteredDesigns.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-[#2878FF]/25 p-8 text-center space-y-2.5">
          <Palette className="mx-auto h-7 w-7 text-slate-400 dark:text-[#AFC4E8]" />
          <p className="text-sm font-semibold text-slate-700 dark:text-white">
            {t.wsEmptyDesigns}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredDesigns.map((item) => {
            const folder = folderLookup.get(item.key);
            return (
              <div
                key={item.key}
                className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442]/90 overflow-hidden flex flex-col justify-between hover:border-[#2878FF]/45 transition"
              >
                {/* Thumbnail Preview */}
                <button
                  type="button"
                  onClick={() =>
                    onRequestPreview({
                      title: item.title,
                      subtitle: `${item.kindLabel} · ${item.meta}`,
                      imageUrl: item.previewDataUrl,
                      paletteColors: item.paletteColors,
                      textContent: item.localDeviceNote,
                      openLabel: t.commonOpen,
                      onOpenTool: () => handleOpenEditor(item),
                      downloadLabel: item.paletteColors ? t.commonExport : t.commonDownload,
                      onDownload: () => handleDownload(item),
                    })
                  }
                  className="relative h-36 w-full bg-slate-100 dark:bg-[#081426] flex items-center justify-center overflow-hidden group text-start"
                >
                  {item.previewDataUrl ? (
                    <img
                      src={item.previewDataUrl}
                      alt={item.title}
                      className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  ) : item.paletteColors ? (
                    <div className="flex h-full w-full">
                      {item.paletteColors.map((hex) => (
                        <div key={hex} className="flex-1 h-full" style={{ backgroundColor: hex }} />
                      ))}
                    </div>
                  ) : (
                    <ImageIcon className="h-8 w-8 text-slate-400" />
                  )}
                  <span className="absolute end-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-lg bg-slate-950/75 px-2 py-1 text-[10px] font-semibold text-white">
                    <Eye className="h-3 w-3" />
                    {t.commonPreview}
                  </span>
                </button>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#2878FF] dark:text-[#66A3FF]">
                        {item.kindLabel}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatRelativeTime(item.updatedAt, t)}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">{item.meta}</p>
                    {item.localDeviceNote && (
                      <p className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-300">
                        <HardDrive className="h-3 w-3 shrink-0" />
                        <span>{item.localDeviceNote}</span>
                      </p>
                    )}
                    {folder && (
                      <p className="inline-flex items-center gap-1 text-[11px] text-[#2878FF] dark:text-[#66A3FF]">
                        <Folder className="h-3 w-3 shrink-0" />
                        <span>{folder.name}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-[#2878FF]/15">
                    <button
                      type="button"
                      onClick={() => handleOpenEditor(item)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#2878FF]/12 px-2.5 py-1 text-[11px] font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:bg-[#2878FF]/20"
                    >
                      <span>{t.commonEdit}</span>
                      <ArrowUpRight className="h-3 w-3 rtl:-scale-x-100" />
                    </button>
                    {(item.previewDataUrl || item.paletteColors) && (
                      <button
                        type="button"
                        onClick={() => handleDownload(item)}
                        aria-label={`${t.commonDownload} ${item.title}`}
                        className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 p-1.5 text-slate-500 dark:text-[#AFC4E8] hover:text-[#2878FF]"
                      >
                        <Download className="h-3 w-3" />
                      </button>
                    )}
                    {onRequestShareCreation && (() => {
                      const isShared = Boolean(findActiveShareForSourceKey(item.key));
                      const sourceToolId =
                        item.kind === 'graphic'
                          ? item.rawDesign?.toolId || 'poster-flyer-maker'
                          : item.kind === 'wallpaper'
                          ? item.rawWallpaper?.design?.sourceToolId || 'free-wallpapers'
                          : item.kind === 'image'
                          ? item.rawImageProject?.toolId || 'image-filters'
                          : 'color-palette-generator';
                      return (
                        <button
                          type="button"
                          onClick={() =>
                            onRequestShareCreation({
                              draft: {
                                sourceKey: item.key,
                                itemKind: item.kind,
                                title: item.title,
                                subtitle: `${item.kindLabel} · ${item.meta}`,
                                toolId: sourceToolId,
                                previewDataUrl: item.previewDataUrl,
                                paletteColors: item.paletteColors,
                              },
                              onDownload:
                                item.previewDataUrl || item.paletteColors
                                  ? () => handleDownload(item)
                                  : undefined,
                            })
                          }
                          aria-label={`${t.footerShare} ${item.title}`}
                          title={isShared ? t.shareActiveBadge : t.footerShare}
                          className={`rounded-lg border p-1.5 transition ${
                            isShared
                              ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300'
                              : 'border-slate-200 dark:border-[#2878FF]/25 text-slate-500 dark:text-[#AFC4E8] hover:text-[#2878FF]'
                          }`}
                        >
                          <Share2 className="h-3 w-3" />
                        </button>
                      );
                    })()}
                    {(item.kind === 'graphic' || item.kind === 'wallpaper') && (
                      <button
                        type="button"
                        onClick={() => void handleDuplicate(item)}
                        title="Duplicate design"
                        aria-label={`Duplicate ${item.title}`}
                        className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 p-1.5 text-slate-500 dark:text-[#AFC4E8] hover:text-[#2878FF]"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRename(item)}
                      aria-label={`${t.commonRename} ${item.title}`}
                      className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 p-1.5 text-slate-500 dark:text-[#AFC4E8] hover:text-[#2878FF]"
                    >
                      <Edit3 className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestAssignFolder(item.key, item.title)}
                      aria-label={`${t.wsNavFolders} - ${item.title}`}
                      className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 p-1.5 text-slate-500 dark:text-[#AFC4E8] hover:text-[#2878FF]"
                    >
                      <Folder className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      aria-label={`${t.commonDelete} ${item.title}`}
                      className="rounded-lg border border-rose-500/20 p-1.5 text-rose-500 hover:bg-rose-500/10 ms-auto"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
