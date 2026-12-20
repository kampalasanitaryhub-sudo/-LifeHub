import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  CopyPlus,
  Download,
  Eye,
  FolderHeart,
  ImagePlus,
  Info,
  Layers,
  Maximize2,
  Palette,
  Redo2,
  RotateCcw,
  Save,
  Search,
  Shapes,
  Sliders,
  Sparkles,
  Smile,
  Trash2,
  Type,
  Undo2,
  Wand2,
  X,
} from 'lucide-react';
import {
  DEFAULT_WALLPAPER_DESIGN,
  DIMENSION_PRESETS,
  WALLPAPER_CATEGORIES,
  WALLPAPER_CATALOG,
  WALLPAPER_TEMPLATES,
  type BorderStyleId,
  type GalleryWallpaperItem,
  type OverlayTextureId,
  type PhotoFilterId,
  type ShapeKind,
  type ShapeLayer,
  type StickerKind,
  type StickerLayer,
  type TextLayer,
  type WallpaperDesign,
  type WallpaperLayer,
} from '../../tools/wallpaperCatalog';
import {
  exportDesignToBlob,
  exportGalleryItemToBlob,
  renderDesignToCanvas,
  renderProceduralArtwork,
} from '../../utils/wallpaperRenderer';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useNotifications } from '../../context/NotificationContext';
import type { SavedWallpaperCreation } from '../../utils/wallpaperStorage';

type StudioTab = 'explore' | 'create' | 'creations';
type EditorPanel = 'size' | 'background' | 'effects' | 'layers';

const FONT_OPTIONS = [
  { label: 'Jakarta Sans', value: '"Plus Jakarta Sans", sans-serif' },
  { label: 'Playfair Serif', value: '"Playfair Display", Georgia, serif' },
  { label: 'DM Sans', value: '"DM Sans", sans-serif' },
  { label: 'Oswald Bold', value: '"Oswald", Impact, sans-serif' },
  { label: 'JetBrains Mono', value: '"JetBrains Mono", monospace' },
  { label: 'Classic Georgia', value: 'Georgia, serif' },
];

const SOLID_SWATCHES = [
  '#020617',
  '#0f172a',
  '#1e3a8a',
  '#064e3b',
  '#4c0519',
  '#312e81',
  '#18181b',
  '#fdf2f8',
  '#f8fafc',
];

const CURATED_QUOTES = [
  'Small steps every day build extraordinary results.',
  'Create with purpose. Stay calm and focused.',
  'Verily, with hardship comes ease.',
  'Your future self is watching your habits today.',
  'Peace begins inside a grateful heart.',
  'Be fearless in the pursuit of what sets your soul alight.',
];

const SHAPE_OPTIONS: { id: ShapeKind; label: string }[] = [
  { id: 'circle', label: 'Circle' },
  { id: 'ring', label: 'Ring' },
  { id: 'rounded-rect', label: 'Frame' },
  { id: 'arch', label: 'Arch' },
  { id: 'star', label: 'Star' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'line', label: 'Line' },
];

const STICKER_OPTIONS: { id: StickerKind; label: string }[] = [
  { id: 'heart', label: 'Heart' },
  { id: 'crescent', label: 'Crescent' },
  { id: 'crown', label: 'Crown' },
  { id: 'sparkle', label: 'Sparkle' },
  { id: 'floral', label: 'Floral' },
  { id: 'sunburst', label: 'Sunburst' },
  { id: 'mountain', label: 'Peak' },
  { id: 'camera', label: 'Lens' },
];

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'wallpaper'
  );
}

const GalleryPreviewCard: React.FC<{
  item: GalleryWallpaperItem;
  onPreview: (item: GalleryWallpaperItem) => void;
  onEditInCreator: (item: GalleryWallpaperItem) => void;
}> = ({ item, onPreview, onEditInCreator }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    if (item.sourceType === 'asset' && item.assetSrc && !imgError) return;
    const c = canvasRef.current;
    if (!c) return;
    const w = item.orientation === 'portrait' ? 360 : 520;
    const h = item.orientation === 'portrait' ? 640 : 320;
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (ctx) renderProceduralArtwork(ctx, w, h, item);
  }, [imgError, item]);

  return (
    <div className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col transition hover:border-blue-500/60">
      <div
        onClick={() => onPreview(item)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPreview(item);
          }
        }}
        className="relative aspect-[4/3] bg-slate-900 overflow-hidden cursor-pointer"
      >
        {item.sourceType === 'asset' && item.assetSrc && !imgError ? (
          <img
            src={item.assetSrc}
            alt={item.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <canvas
            ref={canvasRef}
            aria-label={item.title}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent opacity-80" />
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <span className="rounded-md bg-slate-950/75 backdrop-blur-md px-2 py-0.5 text-[10px] font-semibold text-slate-100 border border-white/10">
            {item.category}
          </span>
          <span className="rounded-md bg-blue-600/85 px-2 py-0.5 text-[10px] font-mono text-white">
            {item.orientation === 'portrait' ? '9:16' : '16:9'}
          </span>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPreview(item);
          }}
          aria-label={`Preview ${item.title}`}
          className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-slate-950/80 px-2.5 py-1 text-[11px] font-semibold text-white border border-white/15 hover:bg-blue-600 transition"
        >
          <Maximize2 className="h-3 w-3" /> Preview
        </button>
      </div>

      <div className="p-3.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            {item.title}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
            {item.defaultWidth} × {item.defaultHeight}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onEditInCreator(item)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600/10 text-blue-700 dark:text-blue-300 hover:bg-blue-600 hover:text-white px-3 py-1.5 text-xs font-semibold transition shrink-0"
        >
          <Wand2 className="h-3.5 w-3.5" /> Customize
        </button>
      </div>
    </div>
  );
};

export const WallpaperStudio: React.FC = () => {
  const { user, wallpaperCreations, saveWallpaperCreation, deleteWallpaperCreation } =
    useWorkspace();
  const { notify } = useNotifications();

  const [activeTab, setActiveTab] = useState<StudioTab>('explore');
  const [editorPanel, setEditorPanel] = useState<EditorPanel>('background');

  // Gallery state
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [orientationFilter, setOrientationFilter] = useState<'all' | 'portrait' | 'landscape'>('all');
  const [gallerySearch, setGallerySearch] = useState('');
  const [showApiNote, setShowApiNote] = useState(false);
  const [previewItem, setPreviewItem] = useState<GalleryWallpaperItem | null>(null);
  const [previewResId, setPreviewResId] = useState<string>('android-portrait');
  const [downloadingGallery, setDownloadingGallery] = useState(false);

  // Creator state with Undo/Redo
  const [editingCreationId, setEditingCreationId] = useState<string | null>(null);
  const [design, setDesign] = useState<WallpaperDesign>(() => ({
    ...DEFAULT_WALLPAPER_DESIGN,
    layers: DEFAULT_WALLPAPER_DESIGN.layers.map((l) => ({ ...l })),
  }));
  const [historyPast, setHistoryPast] = useState<WallpaperDesign[]>([]);
  const [historyFuture, setHistoryFuture] = useState<WallpaperDesign[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    DEFAULT_WALLPAPER_DESIGN.layers[0]?.id ?? null
  );
  const [exportBusy, setExportBusy] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const modalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingLayerRef = useRef<{
    layerId: string;
    snapshotPushed: boolean;
  } | null>(null);

  // Filtered Gallery items
  const filteredWallpapers = useMemo(() => {
    const q = gallerySearch.trim().toLowerCase();
    return WALLPAPER_CATALOG.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (orientationFilter !== 'all' && item.orientation !== orientationFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [gallerySearch, orientationFilter, selectedCategory]);

  // Helper to commit design changes with undo history
  const updateDesignWithHistory = useCallback(
    (updater: (prev: WallpaperDesign) => WallpaperDesign) => {
      setDesign((prev) => {
        const next = updater(prev);
        if (next === prev) return prev;
        setHistoryPast((past) => [...past.slice(-24), prev]);
        setHistoryFuture([]);
        return next;
      });
    },
    []
  );

  const undoDesign = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setDesign((current) => {
        setHistoryFuture((future) => [current, ...future.slice(0, 24)]);
        return previous;
      });
      return past.slice(0, -1);
    });
  }, []);

  const redoDesign = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0];
      setDesign((current) => {
        setHistoryPast((past) => [...past.slice(-24), current]);
        return next;
      });
      return future.slice(1);
    });
  }, []);

  const resetDesign = useCallback(() => {
    setHistoryPast((past) => [...past.slice(-24), design]);
    setHistoryFuture([]);
    const fresh: WallpaperDesign = {
      ...DEFAULT_WALLPAPER_DESIGN,
      layers: DEFAULT_WALLPAPER_DESIGN.layers.map((l) => ({ ...l })),
    };
    setDesign(fresh);
    setEditingCreationId(null);
    setSelectedLayerId(fresh.layers[0]?.id ?? null);
    notify({
      title: 'Design reset',
      message: 'Canvas restored to the default starting layout.',
      type: 'info',
    });
  }, [design, notify]);

  // Render live Creator preview canvas cleanly
  useEffect(() => {
    if (activeTab !== 'create') return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    // Preview renders up to 900px max edge for crisp smooth slider interaction, while exports use full resolution
    const scale = Math.min(1, 900 / Math.max(design.width, design.height));
    const pw = Math.max(120, Math.round(design.width * scale));
    const ph = Math.max(120, Math.round(design.height * scale));
    void renderDesignToCanvas(canvas, design, pw, ph);
  }, [activeTab, design]);

  // Render Preview Modal artwork canvas when procedural
  useEffect(() => {
    if (!previewItem) return;
    setPreviewResId(previewItem.orientation === 'portrait' ? 'android-portrait' : 'desktop-fhd');
    if (previewItem.sourceType === 'procedural' && modalCanvasRef.current) {
      const c = modalCanvasRef.current;
      const w = previewItem.orientation === 'portrait' ? 540 : 960;
      const h = previewItem.orientation === 'portrait' ? 960 : 540;
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (ctx) renderProceduralArtwork(ctx, w, h, previewItem);
    }
  }, [previewItem]);

  // Keyboard shortcuts for Undo / Redo inside Creator
  useEffect(() => {
    if (activeTab !== 'create') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redoDesign();
        else undoDesign();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, redoDesign, undoDesign]);

  const openGalleryItemInCreator = (item: GalleryWallpaperItem) => {
    const nextDesign: WallpaperDesign = {
      ...DEFAULT_WALLPAPER_DESIGN,
      title: `${item.title} Remix`,
      category: item.category,
      presetId: item.orientation === 'portrait' ? 'android-portrait' : 'desktop-fhd',
      width: item.defaultWidth,
      height: item.defaultHeight,
      bgMode: 'artwork',
      artworkId: item.id,
      gradientStart: item.palette[0],
      gradientMid: item.palette[1],
      gradientEnd: item.palette[2],
      layers: item.quoteText
        ? []
        : [
            {
              id: `layer_${Date.now()}`,
              kind: 'text',
              subtype: 'custom',
              text: item.title,
              x: 0.5,
              y: 0.82,
              fontFamily: '"Playfair Display", Georgia, serif',
              fontSize: 56,
              fontWeight: '700',
              color: '#ffffff',
              shadow: true,
              align: 'center',
              opacity: 0.92,
              rotation: 0,
            },
          ],
    };
    setHistoryPast((past) => [...past.slice(-24), design]);
    setHistoryFuture([]);
    setEditingCreationId(null);
    setDesign(nextDesign);
    setSelectedLayerId(nextDesign.layers[0]?.id ?? null);
    setPreviewItem(null);
    setActiveTab('create');
    setEditorPanel('layers');
  };

  const applyTemplate = (tplDesign: WallpaperDesign) => {
    const cloned: WallpaperDesign = {
      ...tplDesign,
      layers: tplDesign.layers.map((l) => ({ ...l, id: `${l.id}_${Date.now().toString(36)}` })),
    };
    setHistoryPast((past) => [...past.slice(-24), design]);
    setHistoryFuture([]);
    setEditingCreationId(null);
    setDesign(cloned);
    setSelectedLayerId(cloned.layers[0]?.id ?? null);
    notify({
      title: 'Template loaded',
      message: `"${tplDesign.title}" is ready to customize.`,
      type: 'info',
    });
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please upload a valid image file (PNG, JPG, WebP).');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setPhotoError('Image file exceeds 25 MB limit. Please choose a smaller photograph.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      updateDesignWithHistory((prev) => ({
        ...prev,
        bgMode: 'photo',
        photoDataUrl: dataUrl,
        photoScale: 1,
        photoOffsetX: 0,
        photoOffsetY: 0,
      }));
      notify({
        title: 'Photo added',
        message: 'You can now crop, blur, filter, or add text over your photograph.',
        type: 'success',
      });
    };
    reader.readAsDataURL(file);
  };

  const addTextLayer = (subtype: TextLayer['subtype']) => {
    const id = `txt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newLayer: TextLayer = {
      id,
      kind: 'text',
      subtype,
      text:
        subtype === 'name'
          ? 'YOUR NAME'
          : subtype === 'quote'
          ? CURATED_QUOTES[Math.floor(Math.random() * CURATED_QUOTES.length)]
          : 'Custom Text',
      x: 0.5,
      y: subtype === 'name' ? 0.45 : subtype === 'quote' ? 0.62 : 0.35,
      fontFamily:
        subtype === 'quote'
          ? '"Playfair Display", Georgia, serif'
          : subtype === 'name'
          ? '"Oswald", Impact, sans-serif'
          : '"Plus Jakarta Sans", sans-serif',
      fontSize: subtype === 'name' ? 88 : subtype === 'quote' ? 48 : 60,
      fontWeight: subtype === 'name' ? '800' : '700',
      color: '#ffffff',
      shadow: true,
      align: 'center',
      opacity: 1,
      rotation: 0,
    };
    updateDesignWithHistory((prev) => ({ ...prev, layers: [...prev.layers, newLayer] }));
    setSelectedLayerId(id);
  };

  const addShapeLayer = (shapeKind: ShapeKind) => {
    const id = `shp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newLayer: ShapeLayer = {
      id,
      kind: 'shape',
      shapeKind,
      x: 0.5,
      y: 0.5,
      size: 340,
      color: 'rgba(59,130,246,0.22)',
      strokeColor: '#93c5fd',
      strokeWidth: 4,
      filled: shapeKind !== 'ring' && shapeKind !== 'line',
      opacity: 0.85,
      rotation: 0,
    };
    updateDesignWithHistory((prev) => ({ ...prev, layers: [...prev.layers, newLayer] }));
    setSelectedLayerId(id);
  };

  const addStickerLayer = (stickerKind: StickerKind) => {
    const id = `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newLayer: StickerLayer = {
      id,
      kind: 'sticker',
      stickerKind,
      x: 0.5,
      y: 0.28,
      size: 130,
      color: '#fbbf24',
      accentColor: '#ffffff',
      opacity: 0.96,
      rotation: 0,
    };
    updateDesignWithHistory((prev) => ({ ...prev, layers: [...prev.layers, newLayer] }));
    setSelectedLayerId(id);
  };

  const selectedLayer = design.layers.find((l) => l.id === selectedLayerId) ?? null;

  const updateSelectedLayer = (patch: Partial<WallpaperLayer>) => {
    if (!selectedLayerId) return;
    updateDesignWithHistory((prev) => ({
      ...prev,
      layers: prev.layers.map((l) =>
        l.id === selectedLayerId ? ({ ...l, ...patch } as WallpaperLayer) : l
      ),
    }));
  };

  const moveLayerOrder = (direction: 'up' | 'down') => {
    if (!selectedLayerId) return;
    updateDesignWithHistory((prev) => {
      const idx = prev.layers.findIndex((l) => l.id === selectedLayerId);
      if (idx === -1) return prev;
      const target = direction === 'up' ? idx + 1 : idx - 1;
      if (target < 0 || target >= prev.layers.length) return prev;
      const copy = [...prev.layers];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return { ...prev, layers: copy };
    });
  };

  const deleteSelectedLayer = () => {
    if (!selectedLayerId) return;
    updateDesignWithHistory((prev) => {
      const filtered = prev.layers.filter((l) => l.id !== selectedLayerId);
      setSelectedLayerId(filtered[filtered.length - 1]?.id ?? null);
      return { ...prev, layers: filtered };
    });
  };

  // Drag layers directly on the Canvas via pointer/touch coordinates
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (design.layers.length === 0) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0.03, Math.min(0.97, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.03, Math.min(0.97, (e.clientY - rect.top) / rect.height));

    // Find closest layer near tap/click (top-most wins)
    let hitLayer: WallpaperLayer | null = null;
    let bestDist = 0.16;
    for (let i = design.layers.length - 1; i >= 0; i--) {
      const layer = design.layers[i];
      const dist = Math.hypot(layer.x - nx, layer.y - ny);
      if (dist < bestDist) {
        bestDist = dist;
        hitLayer = layer;
      }
    }

    const active = hitLayer ?? selectedLayer;
    if (!active) return;

    setSelectedLayerId(active.id);
    draggingLayerRef.current = { layerId: active.id, snapshotPushed: false };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = draggingLayerRef.current;
    if (!drag) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0.03, Math.min(0.97, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.03, Math.min(0.97, (e.clientY - rect.top) / rect.height));

    setDesign((prev) => {
      if (!drag.snapshotPushed) {
        drag.snapshotPushed = true;
        setHistoryPast((past) => [...past.slice(-24), prev]);
        setHistoryFuture([]);
      }
      return {
        ...prev,
        layers: prev.layers.map((l) => (l.id === drag.layerId ? { ...l, x: nx, y: ny } : l)),
      };
    });
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingLayerRef.current) return;
    draggingLayerRef.current = null;
    try {
      previewCanvasRef.current?.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleDownloadGalleryModal = async (format: 'png' | 'jpeg') => {
    if (!previewItem) return;
    setDownloadingGallery(true);
    try {
      const preset =
        DIMENSION_PRESETS.find((p) => p.id === previewResId) ?? DIMENSION_PRESETS[0];
      const blob = await exportGalleryItemToBlob(
        previewItem,
        preset.width,
        preset.height,
        format
      );
      const ext = format === 'jpeg' ? 'jpg' : 'png';
      triggerBlobDownload(
        blob,
        `lifehub-${slugify(previewItem.title)}-${preset.width}x${preset.height}.${ext}`
      );
      notify({
        title: 'Wallpaper downloaded',
        message: `${previewItem.title} (${preset.width}×${preset.height} ${ext.toUpperCase()}) ready.`,
        type: 'success',
      });
    } finally {
      setDownloadingGallery(false);
    }
  };

  const handleExportDesign = async (format: 'png' | 'jpeg', multiplier = 1) => {
    setExportBusy(true);
    try {
      const { blob, width, height } = await exportDesignToBlob(design, format, multiplier);
      const ext = format === 'jpeg' ? 'jpg' : 'png';
      triggerBlobDownload(
        blob,
        `lifehub-${slugify(design.title)}-${width}x${height}.${ext}`
      );
      notify({
        title: 'Export complete',
        message: `Downloaded "${design.title}" as ${width}×${height}px ${ext.toUpperCase()}.`,
        type: 'success',
      });
    } catch (err) {
      notify({
        title: 'Export failed',
        message: err instanceof Error ? err.message : 'Unable to export wallpaper.',
        type: 'error',
      });
    } finally {
      setExportBusy(false);
    }
  };

  const handleSaveCreation = async () => {
    setSaveBusy(true);
    try {
      const { thumbnailDataUrl } = await exportDesignToBlob(design, 'jpeg', 0.3);
      const saved = await saveWallpaperCreation({
        id: editingCreationId || `wp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: design.title,
        category: design.category,
        width: design.width,
        height: design.height,
        design,
        previewDataUrl: thumbnailDataUrl,
        updatedAt: Date.now(),
        hasCustomPhoto: Boolean(design.photoDataUrl),
      });
      setEditingCreationId(saved.id);
    } finally {
      setSaveBusy(false);
    }
  };

  const handleOpenSavedCreation = (creation: SavedWallpaperCreation) => {
    setHistoryPast([]);
    setHistoryFuture([]);
    setEditingCreationId(creation.id);
    setDesign({
      ...DEFAULT_WALLPAPER_DESIGN,
      ...creation.design,
      layers: creation.design.layers.map((l) => ({ ...l })),
    });
    setSelectedLayerId(creation.design.layers[0]?.id ?? null);
    setActiveTab('create');
  };

  const handleExportSavedCreation = async (
    creation: SavedWallpaperCreation,
    format: 'png' | 'jpeg'
  ) => {
    const { blob, width, height } = await exportDesignToBlob(creation.design, format, 1);
    const ext = format === 'jpeg' ? 'jpg' : 'png';
    triggerBlobDownload(blob, `lifehub-${slugify(creation.title)}-${width}x${height}.${ext}`);
    notify({
      title: 'Creation downloaded',
      message: `"${creation.title}" exported (${width}×${height}px).`,
      type: 'success',
    });
  };

  return (
    <div className="space-y-6">
      {/* Studio Top Navigation Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2">
        <div className="grid grid-cols-3 gap-1.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab('explore')}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold transition ${
              activeTab === 'explore'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Sparkles className="h-4 w-4 shrink-0" />
            <span>Explore Wallpapers</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('create')}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold transition ${
              activeTab === 'create'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Wand2 className="h-4 w-4 shrink-0" />
            <span>Create Wallpaper</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('creations')}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold transition ${
              activeTab === 'creations'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <FolderHeart className="h-4 w-4 shrink-0" />
            <span>My Creations ({wallpaperCreations.length})</span>
          </button>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 px-2">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {WALLPAPER_CATALOG.length} wallpapers · 18 categories · 4K PNG/JPG
          </span>
          <button
            type="button"
            onClick={() => setShowApiNote((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-blue-500"
          >
            <Info className="h-3.5 w-3.5 text-blue-500" /> Stock APIs Info
          </button>
        </div>
      </div>

      {showApiNote && (
        <div className="rounded-2xl border border-blue-500/30 bg-blue-50/70 dark:bg-blue-950/30 p-4 text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
          <div className="font-semibold text-blue-800 dark:text-blue-300">
            100% Free Built-In Wallpaper Engine (No API Key Required)
          </div>
          <p>
            External stock photo feeds such as Unsplash or Pexels require third-party developer API
            keys and rate-limited quotas. To guarantee LifeHub works completely free forever with
            zero broken links or paywalls, this studio combines bundled high-resolution studio
            artworks, a scalable HTML5 Canvas 4K procedural artwork engine across all 18
            categories, and personal photograph upload + full editing.
          </p>
        </div>
      )}

      {/* ==================== TAB 1: EXPLORE WALLPAPERS ==================== */}
      {activeTab === 'explore' && (
        <div className="space-y-5">
          {/* Search & Orientation Bar */}
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={gallerySearch}
                onChange={(e) => setGallerySearch(e.target.value)}
                placeholder="Search 18 categories: Luxury, Islamic, Nature, Space, Anime, Cars..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 shrink-0">
              {(['all', 'portrait', 'landscape'] as const).map((ori) => (
                <button
                  key={ori}
                  type="button"
                  onClick={() => setOrientationFilter(ori)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    orientationFilter === ori
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {ori === 'all' ? 'All Layouts' : ori === 'portrait' ? 'Mobile 9:16' : 'Desktop 16:9'}
                </button>
              ))}
            </div>
          </div>

          {/* 18 Category Filter Bar */}
          <div className="flex flex-wrap gap-2">
            {(['All', ...WALLPAPER_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  selectedCategory === cat
                    ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-blue-500/60'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredWallpapers.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No wallpapers match your current search and layout filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('All');
                  setOrientationFilter('all');
                  setGallerySearch('');
                }}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Show All {WALLPAPER_CATALOG.length} Wallpapers
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredWallpapers.map((item) => (
                <GalleryPreviewCard
                  key={item.id}
                  item={item}
                  onPreview={setPreviewItem}
                  onEditInCreator={openGalleryItemInCreator}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: CREATE WALLPAPER ==================== */}
      {activeTab === 'create' && (
        <div className="space-y-5">
          {/* 9 Ready-Made Customizable Templates Strip */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Ready-Made Editable Templates ({WALLPAPER_TEMPLATES.length})
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Tap any template to customize text, colors & size
              </span>
            </div>
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {WALLPAPER_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => applyTemplate(tpl.design)}
                  className="shrink-0 w-44 text-left rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-2.5 hover:border-blue-500 transition flex items-center gap-2.5"
                >
                  <div
                    className="h-10 w-8 rounded-lg shrink-0 border border-white/15"
                    style={{
                      background: `linear-gradient(145deg, ${tpl.previewColors[0]}, ${tpl.previewColors[1]}, ${tpl.previewColors[2]})`,
                    }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {tpl.name}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {tpl.design.width}×{tpl.design.height}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Main Studio Workspace: Preview Canvas + Interactive Tool Panels */}
          <div className="grid gap-6 lg:grid-cols-12 items-start">
            {/* Left/Top: Live Interactive Canvas Preview */}
            <div className="lg:col-span-6 space-y-3 lg:sticky lg:top-20">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input
                    type="text"
                    value={design.title}
                    onChange={(e) => setDesign((d) => ({ ...d, title: e.target.value.slice(0, 80) }))}
                    aria-label="Wallpaper title"
                    className="min-w-0 flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={undoDesign}
                      disabled={historyPast.length === 0}
                      title="Undo (Ctrl+Z)"
                      aria-label="Undo"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-xs font-semibold disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Undo2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={redoDesign}
                      disabled={historyFuture.length === 0}
                      title="Redo (Ctrl+Shift+Z)"
                      aria-label="Redo"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-xs font-semibold disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Redo2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={resetDesign}
                      title="Reset design"
                      aria-label="Reset design"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center gap-1"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Reset
                    </button>
                  </div>
                </div>

                {/* Live Canvas Container */}
                <div className="flex flex-col items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-950/80 border border-slate-200/80 dark:border-slate-800 p-3 min-h-[300px]">
                  <canvas
                    ref={previewCanvasRef}
                    onPointerDown={handleCanvasPointerDown}
                    onPointerMove={handleCanvasPointerMove}
                    onPointerUp={handleCanvasPointerUp}
                    onPointerCancel={handleCanvasPointerUp}
                    style={{ touchAction: design.layers.length > 0 ? 'none' : 'auto' }}
                    className="max-h-[420px] w-auto max-w-full rounded-lg shadow-lg border border-slate-300/60 dark:border-slate-700/60 cursor-move"
                  />
                  <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                      {design.width} × {design.height} px
                    </span>
                    <span>·</span>
                    <span>Drag directly on the canvas to reposition text, names & stickers</span>
                  </div>
                </div>

                {/* Export & Save Actions */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    disabled={saveBusy}
                    onClick={handleSaveCreation}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 border border-slate-700 px-3 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5 text-blue-400" />
                    {saveBusy ? 'Saving...' : 'Save Design'}
                  </button>
                  <button
                    type="button"
                    disabled={exportBusy}
                    onClick={() => handleExportDesign('png', 1)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" /> PNG
                  </button>
                  <button
                    type="button"
                    disabled={exportBusy}
                    onClick={() => handleExportDesign('jpeg', 1)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-xs font-semibold hover:border-blue-500 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" /> JPG
                  </button>
                  <button
                    type="button"
                    disabled={exportBusy}
                    onClick={() => handleExportDesign('png', 2)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue-500/40 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 px-3 py-2.5 text-xs font-semibold hover:bg-blue-600 hover:text-white disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> High-Res 2×
                  </button>
                </div>
              </div>
            </div>

            {/* Right/Bottom: Editor Inspector Panels */}
            <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-5">
              {/* Mobile-friendly 4-button Inspector Switcher */}
              <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                {[
                  { id: 'background' as const, label: 'Background', icon: Palette },
                  { id: 'layers' as const, label: 'Text & Art', icon: Type },
                  { id: 'effects' as const, label: 'Filters', icon: Sliders },
                  { id: 'size' as const, label: 'Size', icon: Layers },
                ].map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setEditorPanel(tab.id)}
                      className={`inline-flex flex-col sm:flex-row items-center justify-center gap-1 rounded-lg py-2 px-2 text-[11px] sm:text-xs font-semibold transition ${
                        editorPanel === tab.id
                          ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* PANEL 1: BACKGROUND & PHOTO UPLOAD */}
              {editorPanel === 'background' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'gradient' as const, label: 'Gradient' },
                      { id: 'solid' as const, label: 'Solid Color' },
                      { id: 'photo' as const, label: 'Personal Photo' },
                    ].map((mode) => (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => updateDesignWithHistory((d) => ({ ...d, bgMode: mode.id }))}
                        className={`rounded-xl border py-2 px-2 text-xs font-semibold ${
                          design.bgMode === mode.id
                            ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>

                  {design.bgMode === 'solid' && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-2">
                        {SOLID_SWATCHES.map((swatch) => (
                          <button
                            key={swatch}
                            type="button"
                            onClick={() =>
                              updateDesignWithHistory((d) => ({ ...d, solidColor: swatch }))
                            }
                            aria-label={`Solid color ${swatch}`}
                            className={`h-8 w-8 rounded-lg border-2 ${
                              design.solidColor === swatch ? 'border-blue-500 scale-110' : 'border-slate-300 dark:border-slate-700'
                            }`}
                            style={{ backgroundColor: swatch }}
                          />
                        ))}
                      </div>
                      <label className="flex items-center justify-between text-xs font-medium">
                        <span>Custom Solid Color</span>
                        <input
                          type="color"
                          value={design.solidColor}
                          onChange={(e) =>
                            updateDesignWithHistory((d) => ({ ...d, solidColor: e.target.value }))
                          }
                          className="h-9 w-16 rounded cursor-pointer"
                        />
                      </label>
                    </div>
                  )}

                  {design.bgMode === 'gradient' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-3">
                        <label className="text-xs block">
                          <span className="text-slate-500">Start</span>
                          <input
                            type="color"
                            value={design.gradientStart}
                            onChange={(e) =>
                              updateDesignWithHistory((d) => ({
                                ...d,
                                gradientStart: e.target.value,
                              }))
                            }
                            className="mt-1 h-9 w-full rounded cursor-pointer"
                          />
                        </label>
                        <label className="text-xs block">
                          <span className="text-slate-500">Middle</span>
                          <input
                            type="color"
                            value={design.gradientMid}
                            onChange={(e) =>
                              updateDesignWithHistory((d) => ({ ...d, gradientMid: e.target.value }))
                            }
                            className="mt-1 h-9 w-full rounded cursor-pointer"
                          />
                        </label>
                        <label className="text-xs block">
                          <span className="text-slate-500">End</span>
                          <input
                            type="color"
                            value={design.gradientEnd}
                            onChange={(e) =>
                              updateDesignWithHistory((d) => ({ ...d, gradientEnd: e.target.value }))
                            }
                            className="mt-1 h-9 w-full rounded cursor-pointer"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <span className="text-xs text-slate-500">Style</span>
                          <div className="mt-1 grid grid-cols-2 gap-1.5">
                            {(['linear', 'radial'] as const).map((gt) => (
                              <button
                                key={gt}
                                type="button"
                                onClick={() =>
                                  updateDesignWithHistory((d) => ({ ...d, gradientType: gt }))
                                }
                                className={`rounded-lg border py-1.5 text-xs font-semibold capitalize ${
                                  design.gradientType === gt
                                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                                    : 'border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {gt}
                              </button>
                            ))}
                          </div>
                        </div>
                        <label className="text-xs block">
                          <span className="text-slate-500">Angle ({design.gradientAngle}°)</span>
                          <input
                            type="range"
                            min={0}
                            max={360}
                            value={design.gradientAngle}
                            onChange={(e) =>
                              setDesign((d) => ({ ...d, gradientAngle: Number(e.target.value) }))
                            }
                            className="mt-2 w-full accent-blue-600"
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {design.bgMode === 'photo' && (
                    <div className="space-y-3">
                      <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-4 text-center cursor-pointer hover:border-blue-500 transition">
                        <ImagePlus className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                        <span className="mt-1.5 text-xs font-semibold">
                          Upload Personal Photograph (PNG, JPG, WebP)
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoUpload}
                          className="sr-only"
                        />
                      </label>
                      {photoError && (
                        <div className="rounded-lg bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                          {photoError}
                        </div>
                      )}
                      {design.photoDataUrl && (
                        <div className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                          <div className="grid grid-cols-2 gap-2">
                            {(['cover', 'contain'] as const).map((cm) => (
                              <button
                                key={cm}
                                type="button"
                                onClick={() =>
                                  updateDesignWithHistory((d) => ({ ...d, photoCropMode: cm }))
                                }
                                className={`rounded-lg border py-1.5 text-xs font-semibold capitalize ${
                                  design.photoCropMode === cm
                                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                                    : 'border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {cm === 'cover' ? 'Fill Frame (Crop)' : 'Fit Full Image'}
                              </button>
                            ))}
                          </div>
                          <label className="block text-xs">
                            <span className="text-slate-500">
                              Zoom ({Math.round(design.photoScale * 100)}%)
                            </span>
                            <input
                              type="range"
                              min={0.5}
                              max={2.4}
                              step={0.05}
                              value={design.photoScale}
                              onChange={(e) =>
                                setDesign((d) => ({ ...d, photoScale: Number(e.target.value) }))
                              }
                              className="w-full accent-blue-600"
                            />
                          </label>
                          <div className="grid grid-cols-2 gap-3">
                            <label className="block text-xs">
                              <span className="text-slate-500">Pan X</span>
                              <input
                                type="range"
                                min={-0.5}
                                max={0.5}
                                step={0.02}
                                value={design.photoOffsetX}
                                onChange={(e) =>
                                  setDesign((d) => ({ ...d, photoOffsetX: Number(e.target.value) }))
                                }
                                className="w-full accent-blue-600"
                              />
                            </label>
                            <label className="block text-xs">
                              <span className="text-slate-500">Pan Y</span>
                              <input
                                type="range"
                                min={-0.5}
                                max={0.5}
                                step={0.02}
                                value={design.photoOffsetY}
                                onChange={(e) =>
                                  setDesign((d) => ({ ...d, photoOffsetY: Number(e.target.value) }))
                                }
                                className="w-full accent-blue-600"
                              />
                            </label>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {design.bgMode === 'artwork' && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between text-xs">
                      <span>
                        Using gallery artwork background:{' '}
                        <strong className="text-blue-600 dark:text-blue-400">
                          {WALLPAPER_CATALOG.find((w) => w.id === design.artworkId)?.title ??
                            'Studio Artwork'}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('explore')}
                        className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Change Artwork
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* PANEL 2: TEXT, NAMES, QUOTES, SHAPES & STICKERS */}
              {editorPanel === 'layers' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => addTextLayer('custom')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 px-2 text-xs font-semibold hover:border-blue-500"
                    >
                      <Type className="h-3.5 w-3.5 text-blue-500" /> + Text
                    </button>
                    <button
                      type="button"
                      onClick={() => addTextLayer('name')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 px-2 text-xs font-semibold hover:border-blue-500"
                    >
                      <Type className="h-3.5 w-3.5 text-amber-500" /> + Name
                    </button>
                    <button
                      type="button"
                      onClick={() => addTextLayer('quote')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 px-2 text-xs font-semibold hover:border-blue-500"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-emerald-500" /> + Quote
                    </button>
                  </div>

                  {/* Quick Shapes & Stickers */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <Shapes className="h-3.5 w-3.5" /> Decorative Shapes
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {SHAPE_OPTIONS.map((sh) => (
                        <button
                          key={sh.id}
                          type="button"
                          onClick={() => addShapeLayer(sh.id)}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:border-blue-500"
                        >
                          + {sh.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <Smile className="h-3.5 w-3.5" /> Stickers & Emblems
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {STICKER_OPTIONS.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => addStickerLayer(st.id)}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:border-blue-500"
                        >
                          + {st.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Layer Selector Pills */}
                  {design.layers.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Active Layers ({design.layers.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {design.layers.map((layer, index) => (
                          <button
                            key={layer.id}
                            type="button"
                            onClick={() => setSelectedLayerId(layer.id)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium truncate max-w-[160px] ${
                              selectedLayerId === layer.id
                                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {index + 1}.{' '}
                            {layer.kind === 'text'
                              ? layer.text || 'Text'
                              : layer.kind === 'shape'
                              ? layer.shapeKind
                              : layer.kind === 'sticker'
                              ? layer.stickerKind
                              : 'Image'}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Active Layer Controls */}
                  {selectedLayer && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3.5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Edit {selectedLayer.kind}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveLayerOrder('up')}
                            title="Bring forward"
                            className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 hover:bg-white dark:hover:bg-slate-900"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveLayerOrder('down')}
                            title="Send backward"
                            className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 hover:bg-white dark:hover:bg-slate-900"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={deleteSelectedLayer}
                            title="Delete layer"
                            className="rounded-lg border border-rose-200 dark:border-rose-900 p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {selectedLayer.kind === 'text' && (
                        <>
                          <textarea
                            rows={2}
                            value={selectedLayer.text}
                            onChange={(e) => updateSelectedLayer({ text: e.target.value })}
                            placeholder="Enter custom text, name, or quote..."
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                          />
                          <div className="grid grid-cols-2 gap-2.5">
                            <label className="text-xs block">
                              <span className="text-slate-500">Font Style</span>
                              <select
                                value={selectedLayer.fontFamily}
                                onChange={(e) =>
                                  updateSelectedLayer({ fontFamily: e.target.value })
                                }
                                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
                              >
                                {FONT_OPTIONS.map((f) => (
                                  <option key={f.label} value={f.value}>
                                    {f.label}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="text-xs block">
                              <span className="text-slate-500">Text Color</span>
                              <input
                                type="color"
                                value={selectedLayer.color}
                                onChange={(e) => updateSelectedLayer({ color: e.target.value })}
                                className="mt-1 h-8 w-full rounded cursor-pointer"
                              />
                            </label>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <label className="text-xs block">
                              <span className="text-slate-500">
                                Size ({selectedLayer.fontSize}px)
                              </span>
                              <input
                                type="range"
                                min={18}
                                max={180}
                                value={selectedLayer.fontSize}
                                onChange={(e) =>
                                  updateSelectedLayer({ fontSize: Number(e.target.value) })
                                }
                                className="w-full accent-blue-600"
                              />
                            </label>
                            <div className="flex items-end gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  updateSelectedLayer({ shadow: !selectedLayer.shadow })
                                }
                                className={`flex-1 rounded-lg border py-1.5 text-xs font-semibold ${
                                  selectedLayer.shadow
                                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                                    : 'border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                Shadow
                              </button>
                              <button
                                type="button"
                                onClick={() => updateSelectedLayer({ x: 0.5 })}
                                className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 py-1.5 text-xs font-semibold"
                              >
                                Center X
                              </button>
                            </div>
                          </div>
                        </>
                      )}

                      {(selectedLayer.kind === 'shape' || selectedLayer.kind === 'sticker') && (
                        <div className="grid grid-cols-2 gap-3">
                          <label className="text-xs block">
                            <span className="text-slate-500">Primary Color</span>
                            <input
                              type="color"
                              value={
                                selectedLayer.color.startsWith('#')
                                  ? selectedLayer.color
                                  : '#3b82f6'
                              }
                              onChange={(e) => updateSelectedLayer({ color: e.target.value })}
                              className="mt-1 h-8 w-full rounded cursor-pointer"
                            />
                          </label>
                          <label className="text-xs block">
                            <span className="text-slate-500">Size ({selectedLayer.size}px)</span>
                            <input
                              type="range"
                              min={40}
                              max={760}
                              value={selectedLayer.size}
                              onChange={(e) =>
                                updateSelectedLayer({ size: Number(e.target.value) })
                              }
                              className="mt-2 w-full accent-blue-600"
                            />
                          </label>
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-2">
                        <label className="text-[11px] block">
                          <span className="text-slate-500">Pos X</span>
                          <input
                            type="range"
                            min={0.05}
                            max={0.95}
                            step={0.01}
                            value={selectedLayer.x}
                            onChange={(e) => updateSelectedLayer({ x: Number(e.target.value) })}
                            className="w-full accent-blue-600"
                          />
                        </label>
                        <label className="text-[11px] block">
                          <span className="text-slate-500">Pos Y</span>
                          <input
                            type="range"
                            min={0.05}
                            max={0.95}
                            step={0.01}
                            value={selectedLayer.y}
                            onChange={(e) => updateSelectedLayer({ y: Number(e.target.value) })}
                            className="w-full accent-blue-600"
                          />
                        </label>
                        <label className="text-[11px] block">
                          <span className="text-slate-500">
                            Rotate ({selectedLayer.rotation}°)
                          </span>
                          <input
                            type="range"
                            min={-180}
                            max={180}
                            value={selectedLayer.rotation}
                            onChange={(e) =>
                              updateSelectedLayer({ rotation: Number(e.target.value) })
                            }
                            className="w-full accent-blue-600"
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* PANEL 3: FILTERS, BRIGHTNESS, CONTRAST, BLUR, OVERLAYS & BORDERS */}
              {editorPanel === 'effects' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Image & Color Filter
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'none', label: 'Original' },
                          { id: 'vivid', label: 'Vivid' },
                          { id: 'mono', label: 'B & W' },
                          { id: 'sepia', label: 'Sepia' },
                          { id: 'warm', label: 'Warm' },
                          { id: 'cool', label: 'Cool' },
                        ] as { id: PhotoFilterId; label: string }[]
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => updateDesignWithHistory((d) => ({ ...d, photoFilter: f.id }))}
                          className={`rounded-xl border py-2 text-xs font-semibold ${
                            design.photoFilter === f.id
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-3">
                    <label className="text-xs block">
                      <span className="text-slate-500">Brightness ({design.photoBrightness}%)</span>
                      <input
                        type="range"
                        min={50}
                        max={160}
                        value={design.photoBrightness}
                        onChange={(e) =>
                          setDesign((d) => ({ ...d, photoBrightness: Number(e.target.value) }))
                        }
                        className="mt-1 w-full accent-blue-600"
                      />
                    </label>
                    <label className="text-xs block">
                      <span className="text-slate-500">Contrast ({design.photoContrast}%)</span>
                      <input
                        type="range"
                        min={50}
                        max={160}
                        value={design.photoContrast}
                        onChange={(e) =>
                          setDesign((d) => ({ ...d, photoContrast: Number(e.target.value) }))
                        }
                        className="mt-1 w-full accent-blue-600"
                      />
                    </label>
                    <label className="text-xs block">
                      <span className="text-slate-500">Background Blur ({design.photoBlur}px)</span>
                      <input
                        type="range"
                        min={0}
                        max={28}
                        value={design.photoBlur}
                        onChange={(e) =>
                          setDesign((d) => ({ ...d, photoBlur: Number(e.target.value) }))
                        }
                        className="mt-1 w-full accent-blue-600"
                      />
                    </label>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        Overlay & Texture
                      </span>
                      <span className="text-slate-500">{design.overlayOpacity}%</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'none', label: 'None' },
                          { id: 'vignette', label: 'Vignette' },
                          { id: 'grain', label: 'Grain' },
                          { id: 'glow', label: 'Soft Glow' },
                          { id: 'grid', label: 'Grid' },
                          { id: 'bokeh', label: 'Bokeh' },
                        ] as { id: OverlayTextureId; label: string }[]
                      ).map((ov) => (
                        <button
                          key={ov.id}
                          type="button"
                          onClick={() =>
                            updateDesignWithHistory((d) => ({
                              ...d,
                              overlayType: ov.id,
                              overlayOpacity: d.overlayOpacity === 0 ? 40 : d.overlayOpacity,
                            }))
                          }
                          className={`rounded-xl border py-2 text-xs font-semibold ${
                            design.overlayType === ov.id
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {ov.label}
                        </button>
                      ))}
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={design.overlayOpacity}
                      onChange={(e) =>
                        setDesign((d) => ({ ...d, overlayOpacity: Number(e.target.value) }))
                      }
                      aria-label="Overlay intensity"
                      className="w-full accent-blue-600"
                    />
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Decorative Frame Border
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {(
                        [
                          { id: 'none', label: 'None' },
                          { id: 'solid', label: 'Solid' },
                          { id: 'double', label: 'Double' },
                          { id: 'rounded', label: 'Rounded' },
                          { id: 'luxury-gold', label: 'Gold' },
                        ] as { id: BorderStyleId; label: string }[]
                      ).map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => updateDesignWithHistory((d) => ({ ...d, borderStyle: b.id }))}
                          className={`rounded-xl border py-1.5 text-xs font-semibold ${
                            design.borderStyle === b.id
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                    {design.borderStyle !== 'none' && (
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <label className="text-xs block">
                          <span className="text-slate-500">Border Color</span>
                          <input
                            type="color"
                            value={design.borderColor}
                            onChange={(e) =>
                              updateDesignWithHistory((d) => ({ ...d, borderColor: e.target.value }))
                            }
                            className="mt-1 h-8 w-full rounded cursor-pointer"
                          />
                        </label>
                        <label className="text-xs block">
                          <span className="text-slate-500">Thickness ({design.borderWidth}px)</span>
                          <input
                            type="range"
                            min={2}
                            max={36}
                            value={design.borderWidth}
                            onChange={(e) =>
                              setDesign((d) => ({ ...d, borderWidth: Number(e.target.value) }))
                            }
                            className="mt-2 w-full accent-blue-600"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* PANEL 4: READY-MADE DEVICE DIMENSIONS & CUSTOM SIZE */}
              {editorPanel === 'size' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Device Presets (Portrait & Landscape)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateDesignWithHistory((d) => ({
                          ...d,
                          presetId: 'custom',
                          width: d.height,
                          height: d.width,
                        }))
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold hover:border-blue-500"
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5 text-blue-500" /> Flip Portrait / Landscape
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {DIMENSION_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          updateDesignWithHistory((d) => ({
                            ...d,
                            presetId: preset.id,
                            width: preset.width,
                            height: preset.height,
                          }))
                        }
                        className={`text-left rounded-xl border p-2.5 transition ${
                          design.presetId === preset.id &&
                          design.width === preset.width &&
                          design.height === preset.height
                            ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700 hover:border-blue-500/50'
                        }`}
                      >
                        <div className="text-xs font-semibold">{preset.label}</div>
                        <div className="text-[11px] font-mono opacity-75">
                          {preset.width} × {preset.height}
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <label className="text-xs block">
                      <span className="text-slate-500">Custom Width (px)</span>
                      <input
                        type="number"
                        min={100}
                        max={4096}
                        value={design.width}
                        onChange={(e) => {
                          const val = Math.min(4096, Math.max(100, Number(e.target.value) || 1080));
                          updateDesignWithHistory((d) => ({ ...d, presetId: 'custom', width: val }));
                        }}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono"
                      />
                    </label>
                    <label className="text-xs block">
                      <span className="text-slate-500">Custom Height (px)</span>
                      <input
                        type="number"
                        min={100}
                        max={4096}
                        value={design.height}
                        onChange={(e) => {
                          const val = Math.min(4096, Math.max(100, Number(e.target.value) || 1920));
                          updateDesignWithHistory((d) => ({ ...d, presetId: 'custom', height: val }));
                        }}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-mono"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: MY CREATIONS ==================== */}
      {activeTab === 'creations' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Saved Wallpaper Creations
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {user
                  ? 'Saved in browser storage and synced across your signed-in devices.'
                  : 'Saved locally in your browser. Sign in optionally to sync templates across devices.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('create')}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              + New Wallpaper Design
            </button>
          </div>

          {wallpaperCreations.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                You haven&apos;t saved any custom wallpapers yet. Design one from scratch or a
                template, then click Save Design.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('create')}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Open Wallpaper Creator
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {wallpaperCreations.map((creation) => (
                <div
                  key={creation.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col"
                >
                  <div className="aspect-[4/3] bg-slate-950 flex items-center justify-center overflow-hidden">
                    {creation.previewDataUrl ? (
                      <img
                        src={creation.previewDataUrl}
                        alt={creation.title}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div
                        className="h-full w-full flex items-center justify-center text-xs text-slate-300 font-semibold"
                        style={{
                          background: `linear-gradient(135deg, ${creation.design.gradientStart}, ${creation.design.gradientEnd})`,
                        }}
                      >
                        {creation.title}
                      </div>
                    )}
                  </div>
                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {creation.title}
                        </div>
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">
                          {creation.width}×{creation.height}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {creation.category} · Updated{' '}
                        {new Date(creation.updatedAt).toLocaleDateString()}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenSavedCreation(creation)}
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        <Wand2 className="h-3.5 w-3.5" /> Edit Design
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportSavedCreation(creation, 'png')}
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:border-blue-500"
                      >
                        <Download className="h-3.5 w-3.5" /> PNG
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await saveWallpaperCreation({
                            ...creation,
                            id: `wp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                            title: `${creation.title} Copy`.slice(0, 80),
                            updatedAt: Date.now(),
                          });
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:border-blue-500"
                      >
                        <CopyPlus className="h-3.5 w-3.5" /> Duplicate
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteWallpaperCreation(creation.id)}
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-200 dark:border-rose-900 px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== GALLERY LIGHTBOX PREVIEW MODAL ==================== */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewItem.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4"
        >
          <div className="w-full max-w-3xl rounded-3xl border border-slate-700 bg-slate-900 text-slate-100 overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <div>
                <div className="text-base font-bold">{previewItem.title}</div>
                <div className="text-xs text-slate-400">
                  {previewItem.category} · {previewItem.orientation}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label="Close preview"
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="bg-slate-950 p-4 flex items-center justify-center max-h-[55vh]">
              {previewItem.sourceType === 'asset' && previewItem.assetSrc ? (
                <img
                  src={previewItem.assetSrc}
                  alt={previewItem.title}
                  className="max-h-[48vh] w-auto rounded-xl object-contain"
                />
              ) : (
                <canvas
                  ref={modalCanvasRef}
                  className="max-h-[48vh] w-auto rounded-xl object-contain"
                />
              )}
            </div>

            <div className="p-4 sm:p-5 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="text-xs flex items-center gap-2">
                <span className="text-slate-400 shrink-0">Export Size:</span>
                <select
                  value={previewResId}
                  onChange={(e) => setPreviewResId(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-white"
                >
                  {DIMENSION_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} ({p.width}×{p.height})
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={downloadingGallery}
                  onClick={() => handleDownloadGalleryModal('png')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" /> PNG
                </button>
                <button
                  type="button"
                  disabled={downloadingGallery}
                  onClick={() => handleDownloadGalleryModal('jpeg')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold hover:border-blue-500 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" /> JPG
                </button>
                <button
                  type="button"
                  onClick={() => openGalleryItemInCreator(previewItem)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/50 bg-blue-950/60 px-3.5 py-2 text-xs font-semibold text-blue-300 hover:bg-blue-600 hover:text-white"
                >
                  <Eye className="h-3.5 w-3.5" /> Customize in Studio
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
