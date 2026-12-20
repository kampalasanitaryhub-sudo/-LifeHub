import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Box,
  Check,
  CopyPlus,
  Download,
  Film,
  FolderHeart,
  ImagePlus,
  Layers,
  Maximize2,
  Monitor,
  Palette,
  Pause,
  Play,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Shapes,
  Sliders,
  Smartphone,
  Smile,
  Sparkles,
  Star,
  Trash2,
  Type,
  Undo2,
  Wand2,
  X,
} from 'lucide-react';
import {
  DIMENSION_PRESETS,
  WALLPAPER_CATEGORIES,
  WALLPAPER_CATALOG,
  WALLPAPER_TEMPLATES,
  isTrue4KResolution,
  type BorderStyleId,
  type CollageLayoutId,
  type CoupleLayoutId,
  type Depth3DStyleId,
  type GalleryWallpaperItem,
  type ImageLayer,
  type LiveAnimationEffectId,
  type OverlayTextureId,
  type PatternStyleId,
  type PhotoFilterId,
  type ShapeKind,
  type ShapeLayer,
  type StickerKind,
  type StickerLayer,
  type TextLayer,
  type WallpaperDesign,
  type WallpaperLayer,
  type WallpaperStudioToolId,
} from '../../../tools/wallpaperCatalog';
import {
  AESTHETIC_PRESETS,
  GRADIENT_PRESETS,
  ISLAMIC_PHRASE_SUGGESTIONS,
  QUOTE_STARTERS,
  cloneWallpaperDesign,
  getStarterDesignForWallpaperTool,
} from '../../../tools/wallpaperStarters';
import {
  detectVideoExportSupport,
  exportDesignToBlob,
  exportGalleryItemToBlob,
  exportLiveGifBlob,
  exportLiveVideoBlob,
  renderDesignToCanvas,
  renderProceduralArtwork,
} from '../../../utils/wallpaperRenderer';
import {
  consumePendingWallpaperLaunch,
  type SavedWallpaperCreation,
} from '../../../utils/wallpaperStorage';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useNotifications } from '../../../context/NotificationContext';
import { safeParseApiJson } from '../../../utils/safeApiJson';

type StudioEditorTab = 'feature' | 'size' | 'background' | 'effects' | 'layers' | 'library';
type MockupFrameMode = 'none' | 'phone' | 'desktop';
type ExportResolutionTarget = 'native' | 'fhd' | '4k-landscape' | '4k-portrait';

const FONT_OPTIONS = [
  { label: 'Jakarta Sans', value: '"Plus Jakarta Sans", sans-serif' },
  { label: 'Playfair Serif', value: '"Playfair Display", Georgia, serif' },
  { label: 'Amiri Arabic/Serif', value: '"Amiri", Georgia, serif' },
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

const PATTERN_OPTIONS: { id: PatternStyleId; label: string }[] = [
  { id: 'waves', label: 'Fluid Waves' },
  { id: 'bauhaus', label: 'Bauhaus Geometry' },
  { id: 'voronoi-shards', label: 'Crystal Shards' },
  { id: 'hex-grid', label: 'Hex Matrix' },
  { id: 'topography', label: 'Topography' },
  { id: 'islamic-star', label: 'Islamic Star' },
  { id: 'arabesque', label: 'Arabesque Arch' },
  { id: 'sakura-petals', label: 'Sakura Petals' },
  { id: 'minimal-lines', label: 'Minimal Lines' },
];

const DEPTH_3D_STYLES: { id: Depth3DStyleId; label: string }[] = [
  { id: 'floating-spheres', label: 'Lit 3D Spheres' },
  { id: 'extruded-blocks', label: 'Extruded Cubes' },
  { id: 'glass-prisms', label: 'Glass Prisms' },
  { id: 'perspective-grid', label: 'Perspective Grid' },
  { id: 'layered-rings', label: 'Tunnel Rings' },
];

const LIVE_ANIM_EFFECTS: { id: LiveAnimationEffectId; label: string }[] = [
  { id: 'aurora-wave', label: 'Aurora Waves' },
  { id: 'drift-blobs', label: 'Drifting Orbs' },
  { id: 'floating-particles', label: 'Floating Particles' },
  { id: 'starfield', label: 'Twinkling Starfield' },
  { id: 'gradient-shift', label: 'Color Aura Shift' },
  { id: 'text-float', label: 'Floating Typography' },
];

const COUPLE_LAYOUTS: { id: CoupleLayoutId; label: string }[] = [
  { id: 'polaroid-pair', label: 'Polaroid Pair' },
  { id: 'split-vertical', label: 'Split Vertical' },
  { id: 'split-horizontal', label: 'Split Horizontal' },
  { id: 'diagonal', label: 'Diagonal Split' },
  { id: 'heart-frame', label: 'Twin Hearts' },
];

const COLLAGE_LAYOUTS: { id: CollageLayoutId; label: string; slotHint: number }[] = [
  { id: '2x2', label: '2 × 2 Grid', slotHint: 4 },
  { id: '3x2', label: '3 × 2 Grid', slotHint: 6 },
  { id: '3x3', label: '3 × 3 Grid', slotHint: 9 },
  { id: '1+2', label: '1 Hero + 2', slotHint: 3 },
  { id: '2+1', label: '2 Top + 1 Wide', slotHint: 3 },
  { id: 'masonry-3', label: '3-Column Grid', slotHint: 6 },
];

const AI_STYLES = [
  'Minimalist Navy & Blue',
  'Abstract Fluid Wave',
  '3D Volumetric Glass',
  'Islamic Geometric Gold',
  'Alpine Nature Dawn',
  'Pastel Editorial Aura',
  'Cyberpunk Silicon Grid',
];

function getFeatureTabLabel(toolId: WallpaperStudioToolId): string {
  switch (toolId) {
    case 'ai-wallpaper-generator':
      return 'AI Generator';
    case '4k-hd-wallpaper-creator':
      return '4K & HD';
    case 'phone-wallpaper-maker':
      return 'Phone Lock';
    case 'desktop-wallpaper-maker':
      return 'Desktop Fit';
    case 'live-wallpaper-creator':
      return 'Live Motion';
    case '3d-wallpaper-maker':
      return '3D Depth';
    case 'gradient-wallpaper-maker':
      return 'Gradients';
    case 'abstract-wallpaper-generator':
      return 'Abstract Art';
    case 'nature-wallpaper-creator':
      return 'Nature';
    case 'islamic-wallpaper-creator':
      return 'Islamic Studio';
    case 'aesthetic-wallpaper-maker':
      return 'Aesthetics';
    case 'couple-wallpaper-maker':
      return 'Couple Photos';
    case 'quote-wallpaper-maker':
      return 'Quote Studio';
    case 'wallpaper-collage-maker':
      return 'Collage Grid';
    default:
      return 'Templates';
  }
}

function getInitialTab(toolId: WallpaperStudioToolId): StudioEditorTab {
  return toolId === 'free-wallpapers' ? 'library' : 'feature';
}

function getInitialMockup(toolId: WallpaperStudioToolId): MockupFrameMode {
  if (toolId === 'phone-wallpaper-maker') return 'phone';
  if (toolId === 'desktop-wallpaper-maker') return 'desktop';
  return 'none';
}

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

function readFileAsDataUrl(file: File): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (PNG, JPG, WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        resolve({ dataUrl, width: img.naturalWidth || 1080, height: img.naturalHeight || 1080 });
      };
      img.onerror = () => reject(new Error('Could not decode selected image.'));
      img.src = dataUrl;
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

const StockPreviewCard: React.FC<{
  item: GalleryWallpaperItem;
  onPreview: (item: GalleryWallpaperItem) => void;
  onLoadIntoEditor: (item: GalleryWallpaperItem) => void;
}> = ({ item, onPreview, onLoadIntoEditor }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    if (item.sourceType === 'asset' && item.assetSrc && !imgError) return;
    const c = canvasRef.current;
    if (!c) return;
    const w = item.orientation === 'portrait' ? 280 : 440;
    const h = item.orientation === 'portrait' ? 480 : 260;
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (ctx) renderProceduralArtwork(ctx, w, h, item);
  }, [imgError, item]);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
      <div
        role="button"
        tabIndex={0}
        onClick={() => onPreview(item)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onPreview(item);
          }
        }}
        className="relative aspect-[16/10] bg-slate-950 overflow-hidden cursor-pointer group"
      >
        {item.sourceType === 'asset' && item.assetSrc && !imgError ? (
          <img
            src={item.assetSrc}
            alt={item.title}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            onError={() => setImgError(true)}
          />
        ) : (
          <canvas ref={canvasRef} className="h-full w-full object-cover" aria-label={item.title} />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
        <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2 text-[11px] text-slate-200">
          <span className="font-semibold truncate">{item.category}</span>
          <span className="font-mono tabular-nums opacity-80">
            {item.defaultWidth}×{item.defaultHeight}
          </span>
        </div>
      </div>
      <div className="p-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
            {item.title}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onLoadIntoEditor(item)}
          className="rounded-lg bg-blue-600/10 text-blue-700 dark:text-blue-300 hover:bg-blue-600 hover:text-white px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap shrink-0"
        >
          Customize
        </button>
      </div>
    </div>
  );
};

interface UnifiedWallpaperStudioProps {
  toolId: WallpaperStudioToolId;
}

export const UnifiedWallpaperStudio: React.FC<UnifiedWallpaperStudioProps> = ({ toolId }) => {
  const { user, wallpaperCreations, saveWallpaperCreation, deleteWallpaperCreation } =
    useWorkspace();
  const { notify } = useNotifications();

  const [activeTab, setActiveTab] = useState<StudioEditorTab>(() => getInitialTab(toolId));
  const [mockupMode, setMockupMode] = useState<MockupFrameMode>(() => getInitialMockup(toolId));

  // Core editable design + Undo/Redo stacks
  const [editingCreationId, setEditingCreationId] = useState<string | null>(null);
  const [design, setDesign] = useState<WallpaperDesign>(() =>
    getStarterDesignForWallpaperTool(toolId)
  );
  const [historyPast, setHistoryPast] = useState<WallpaperDesign[]>([]);
  const [historyFuture, setHistoryFuture] = useState<WallpaperDesign[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    () => getStarterDesignForWallpaperTool(toolId).layers[0]?.id ?? null
  );

  // Live animation preview playback
  const [isPlayingAnim, setIsPlayingAnim] = useState<boolean>(
    () => toolId === 'live-wallpaper-creator'
  );
  const animPhaseRef = useRef<number>(0);

  // Export & Save status
  const [exportFormat, setExportFormat] = useState<'png' | 'jpeg' | 'webp'>('png');
  const [exportTarget, setExportTarget] = useState<ExportResolutionTarget>('native');
  const [exportBusy, setExportBusy] = useState(false);
  const [gifBusyPct, setGifBusyPct] = useState<number | null>(null);
  const [videoBusyPct, setVideoBusyPct] = useState<number | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);
  const [showAndroidGuide, setShowAndroidGuide] = useState(false);

  // AI Generator state (honest server-side check)
  const [aiStatus, setAiStatus] = useState<{
    checked: boolean;
    configured: boolean;
    reason?: string;
  }>({ checked: false, configured: false });
  const [aiPrompt, setAiPrompt] = useState(
    'Minimalist deep navy and cobalt glass ribbons with soft ambient lighting'
  );
  const [aiStyle, setAiStyle] = useState<string>(AI_STYLES[0]);
  const [aiPrimaryColor, setAiPrimaryColor] = useState('#020617');
  const [aiAccentColor, setAiAccentColor] = useState('#38bdf8');
  const [aiAspect, setAiAspect] = useState<'9:16' | '16:9' | '1:1' | '3:4' | '4:3'>('9:16');
  const [aiResTier, setAiResTier] = useState<'1K' | '2K' | '4K'>('1K');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Library & Stock Gallery state
  const [librarySubView, setLibrarySubView] = useState<'saved' | 'gallery'>('saved');
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryCategory, setLibraryCategory] = useState<string>('All');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [previewSavedItem, setPreviewSavedItem] = useState<SavedWallpaperCreation | null>(null);
  const [previewStockItem, setPreviewStockItem] = useState<GalleryWallpaperItem | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const modalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingLayerRef = useRef<{
    layerId: string;
    snapshotPushed: boolean;
    beforeDrag: WallpaperDesign;
  } | null>(null);

  const videoSupport = useMemo(() => detectVideoExportSupport(), []);

  const pendingWallpaperLaunchRef = useRef<string | null>(null);

  // Reset or capture pending creation when switching toolId
  useEffect(() => {
    const pendingId = consumePendingWallpaperLaunch();
    if (pendingId) {
      pendingWallpaperLaunchRef.current = pendingId;
    }

    const targetPendingId = pendingWallpaperLaunchRef.current;
    if (targetPendingId) {
      const matched = wallpaperCreations.find((c) => c.id === targetPendingId);
      if (matched) {
        pendingWallpaperLaunchRef.current = null;
        const cloned = cloneWallpaperDesign(matched.design);
        setEditingCreationId(matched.id);
        setDesign(cloned);
        setSelectedLayerId(cloned.layers[0]?.id ?? null);
        setHistoryPast([]);
        setHistoryFuture([]);
        setActiveTab(getInitialTab(toolId));
        setMockupMode(getInitialMockup(toolId));
        return;
      }
    }

    const starter = getStarterDesignForWallpaperTool(toolId);
    setEditingCreationId(null);
    setDesign(starter);
    setSelectedLayerId(starter.layers[0]?.id ?? null);
    setHistoryPast([]);
    setHistoryFuture([]);
    setActiveTab(getInitialTab(toolId));
    setMockupMode(getInitialMockup(toolId));
    setIsPlayingAnim(toolId === 'live-wallpaper-creator');
    setExportTarget(toolId === '4k-hd-wallpaper-creator' ? '4k-landscape' : 'native');
  }, [toolId]); // eslint-disable-line react-hooks/exhaustive-deps

  // If wallpaperCreations finishes loading asynchronously from IndexedDB, still open pending wallpaper
  useEffect(() => {
    const targetPendingId = pendingWallpaperLaunchRef.current;
    if (!targetPendingId) return;
    const matched = wallpaperCreations.find((c) => c.id === targetPendingId);
    if (!matched) return;
    pendingWallpaperLaunchRef.current = null;
    const cloned = cloneWallpaperDesign(matched.design);
    setEditingCreationId(matched.id);
    setDesign(cloned);
    setSelectedLayerId(cloned.layers[0]?.id ?? null);
    setHistoryPast([]);
    setHistoryFuture([]);
    setActiveTab(getInitialTab(toolId));
    setMockupMode(getInitialMockup(toolId));
  }, [toolId, wallpaperCreations]);

  // Check real server-side Gemini image status for AI Generator
  useEffect(() => {
    if (toolId !== 'ai-wallpaper-generator') return;
    let active = true;
    fetch('/api/wallpaper/status')
      .then((res) => safeParseApiJson<{ geminiConfigured?: boolean; configured?: boolean; reason?: string }>(res))
      .then((parsed) => {
        if (!active) return;
        if (!parsed.ok) {
          setAiStatus({
            checked: true,
            configured: false,
            reason: parsed.errorMessage,
          });
          return;
        }
        const data = parsed.data;
        setAiStatus({
          checked: true,
          configured: Boolean(data?.geminiConfigured ?? data?.configured),
          reason: typeof data?.reason === 'string' ? data.reason : undefined,
        });
      })
      .catch(() => {
        if (!active) return;
        setAiStatus({
          checked: true,
          configured: false,
          reason: 'Could not reach server wallpaper API status endpoint.',
        });
      });
    return () => {
      active = false;
    };
  }, [toolId]);

  const applyDesignChange = useCallback(
    (updater: (prev: WallpaperDesign) => WallpaperDesign, recordHistory = true) => {
      setDesign((prev) => {
        const next = updater(prev);
        if (recordHistory) {
          setHistoryPast((past) => [...past.slice(-29), cloneWallpaperDesign(prev)]);
          setHistoryFuture([]);
        }
        return next;
      });
    },
    []
  );

  const handleUndo = () => {
    if (historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((past) => past.slice(0, -1));
    setHistoryFuture((future) => [cloneWallpaperDesign(design), ...future.slice(0, 29)]);
    setDesign(previous);
    if (selectedLayerId && !previous.layers.some((l) => l.id === selectedLayerId)) {
      setSelectedLayerId(previous.layers[0]?.id ?? null);
    }
  };

  const handleRedo = () => {
    if (historyFuture.length === 0) return;
    const next = historyFuture[0];
    setHistoryFuture((future) => future.slice(1));
    setHistoryPast((past) => [...past.slice(-29), cloneWallpaperDesign(design)]);
    setDesign(next);
  };

  const handleReset = () => {
    const starter = getStarterDesignForWallpaperTool(toolId);
    applyDesignChange(() => starter, true);
    setSelectedLayerId(starter.layers[0]?.id ?? null);
    notify({ title: 'Design Reset', message: 'Restored starter layout for this studio.', type: 'info' });
  };

  // Compute preview dimensions keeping max display side crisp without overloading UI thread
  const previewDims = useMemo(() => {
    const maxPreview = 720;
    const ratio = design.width / Math.max(1, design.height);
    if (ratio >= 1) {
      return { w: maxPreview, h: Math.max(180, Math.round(maxPreview / ratio)) };
    }
    return { w: Math.max(180, Math.round(maxPreview * ratio)), h: maxPreview };
  }, [design.height, design.width]);

  // Render design onto interactive preview canvas (animated when live motion active)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let rafId = 0;
    let cancelled = false;

    if (design.animation?.enabled && isPlayingAnim) {
      let lastTime = performance.now();
      const tick = async (now: number) => {
        if (cancelled) return;
        const dt = (now - lastTime) / 1000;
        lastTime = now;
        const dur = Math.max(1.5, design.animation?.durationSec || 4);
        const speed = design.animation?.speed || 1;
        animPhaseRef.current = (animPhaseRef.current + (dt * speed) / dur) % 1;
        await renderDesignToCanvas(
          canvas,
          design,
          previewDims.w,
          previewDims.h,
          animPhaseRef.current
        );
        if (!cancelled) {
          rafId = window.requestAnimationFrame(tick);
        }
      };
      rafId = window.requestAnimationFrame(tick);
    } else {
      void renderDesignToCanvas(canvas, design, previewDims.w, previewDims.h, 0);
    }

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [design, isPlayingAnim, previewDims.h, previewDims.w]);

  // Render stock preview modal canvas when previewing procedural stock artwork
  useEffect(() => {
    if (!previewStockItem || !modalCanvasRef.current) return;
    const w = previewStockItem.orientation === 'portrait' ? 450 : 720;
    const h = previewStockItem.orientation === 'portrait' ? 840 : 420;
    modalCanvasRef.current.width = w;
    modalCanvasRef.current.height = h;
    const ctx = modalCanvasRef.current.getContext('2d');
    if (ctx) renderProceduralArtwork(ctx, w, h, previewStockItem);
  }, [previewStockItem]);

  // Compute exact final export dimensions (so 4K badge is 100% honest)
  const resolvedExportDims = useMemo(() => {
    if (exportTarget === '4k-landscape') return { width: 3840, height: 2160 };
    if (exportTarget === '4k-portrait') return { width: 2160, height: 3840 };
    if (exportTarget === 'fhd') {
      const ratio = design.width / Math.max(1, design.height);
      return ratio >= 1
        ? { width: 1920, height: Math.max(640, Math.round(1920 / ratio)) }
        : { width: Math.max(640, Math.round(1920 * ratio)), height: 1920 };
    }
    return { width: design.width, height: design.height };
  }, [design.height, design.width, exportTarget]);

  const exportIsTrue4K = isTrue4KResolution(resolvedExportDims.width, resolvedExportDims.height);
  const canvasIsTrue4K = isTrue4KResolution(design.width, design.height);

  // Save project to Workspace (IndexedDB + Firestore metadata)
  const handleSaveProject = async (overrideFavorite?: boolean) => {
    setSaveBusy(true);
    try {
      const targetDesign: WallpaperDesign = {
        ...cloneWallpaperDesign(design),
        sourceToolId: toolId,
        isFavorite:
          typeof overrideFavorite === 'boolean' ? overrideFavorite : Boolean(design.isFavorite),
      };
      if (typeof overrideFavorite === 'boolean') {
        setDesign(targetDesign);
      }

      const { thumbnailDataUrl } = await exportDesignToBlob(targetDesign, 'jpeg', 0.25);
      const id =
        editingCreationId ||
        `wp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      const hasCustomPhoto = Boolean(
        targetDesign.photoDataUrl ||
          targetDesign.coupleConfig?.photoA ||
          targetDesign.coupleConfig?.photoB ||
          (targetDesign.collageConfig?.photos.length ?? 0) > 0 ||
          targetDesign.layers.some((l) => l.kind === 'image')
      );

      const saved = await saveWallpaperCreation({
        id,
        title: targetDesign.title || 'Untitled Wallpaper',
        category: targetDesign.category || 'Abstract',
        width: targetDesign.width,
        height: targetDesign.height,
        design: targetDesign,
        previewDataUrl: thumbnailDataUrl,
        updatedAt: Date.now(),
        hasCustomPhoto,
      });
      setEditingCreationId(saved.id);
      notify({
        title: 'Wallpaper Saved',
        message: `"${saved.title}" saved to your Wallpaper Library${user ? ' and synced.' : ' locally.'}`,
        type: 'success',
      });
    } catch (err) {
      notify({
        title: 'Save Failed',
        message: err instanceof Error ? err.message : 'Unable to save wallpaper project.',
        type: 'error',
      });
    } finally {
      setSaveBusy(false);
    }
  };

  // Export static PNG / JPG / WebP at resolved dimensions
  const handleExportStatic = async () => {
    setExportBusy(true);
    try {
      const exportDesignPayload: WallpaperDesign = {
        ...cloneWallpaperDesign(design),
        width: resolvedExportDims.width,
        height: resolvedExportDims.height,
      };
      const { blob, width, height } = await exportDesignToBlob(
        exportDesignPayload,
        exportFormat,
        1
      );
      const ext = exportFormat === 'jpeg' ? 'jpg' : exportFormat;
      triggerBlobDownload(blob, `${slugify(design.title)}-${width}x${height}.${ext}`);
      notify({
        title: 'Download Ready',
        message: `Exported ${width} × ${height} ${ext.toUpperCase()} wallpaper.`,
        type: 'success',
      });
    } catch (err) {
      notify({
        title: 'Export Error',
        message: err instanceof Error ? err.message : 'Wallpaper export failed.',
        type: 'error',
      });
    } finally {
      setExportBusy(false);
    }
  };

  // Export animated GIF
  const handleExportGif = async () => {
    setGifBusyPct(1);
    try {
      const res = await exportLiveGifBlob(design, (pct) => setGifBusyPct(pct));
      triggerBlobDownload(res.blob, `${slugify(design.title)}-live-${res.width}x${res.height}.gif`);
      notify({
        title: 'Animated GIF Exported',
        message: `Rendered ${res.frameCount} animated frames (${res.width}×${res.height} GIF).`,
        type: 'success',
      });
    } catch (err) {
      notify({
        title: 'GIF Export Failed',
        message: err instanceof Error ? err.message : 'Failed to encode animated GIF.',
        type: 'error',
      });
    } finally {
      setGifBusyPct(null);
    }
  };

  // Export real MP4 / WebM video via MediaRecorder
  const handleExportVideo = async () => {
    setVideoBusyPct(1);
    try {
      const res = await exportLiveVideoBlob(design, (pct) => setVideoBusyPct(pct));
      triggerBlobDownload(
        res.blob,
        `${slugify(design.title)}-live-${res.width}x${res.height}.${res.extension}`
      );
      notify({
        title: `Live Video (${res.extension.toUpperCase()}) Exported`,
        message: `Captured ${res.width}×${res.height} animated loop video.`,
        type: 'success',
      });
    } catch (err) {
      notify({
        title: 'Video Export Unavailable',
        message: err instanceof Error ? err.message : 'Could not record video loop.',
        type: 'error',
      });
    } finally {
      setVideoBusyPct(null);
    }
  };

  // Canvas pointer dragging to move layers visually
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (design.layers.length === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);

    let closest = design.layers[design.layers.length - 1];
    let bestDist = Infinity;
    for (let i = design.layers.length - 1; i >= 0; i--) {
      const layer = design.layers[i];
      const dist = Math.hypot(layer.x - nx, layer.y - ny);
      if (dist < bestDist) {
        bestDist = dist;
        closest = layer;
      }
    }
    if (!closest || bestDist > 0.25) return;

    setSelectedLayerId(closest.id);
    canvas.setPointerCapture(e.pointerId);
    draggingLayerRef.current = {
      layerId: closest.id,
      snapshotPushed: false,
      beforeDrag: cloneWallpaperDesign(design),
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = draggingLayerRef.current;
    const canvas = canvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const ny = Math.max(0.05, Math.min(0.95, (e.clientY - rect.top) / Math.max(1, rect.height)));

    if (!drag.snapshotPushed) {
      drag.snapshotPushed = true;
      setHistoryPast((past) => [...past.slice(-29), drag.beforeDrag]);
      setHistoryFuture([]);
    }
    setDesign((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === drag.layerId ? { ...l, x: nx, y: ny } : l)),
    }));
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingLayerRef.current && canvasRef.current?.hasPointerCapture(e.pointerId)) {
      canvasRef.current.releasePointerCapture(e.pointerId);
    }
    draggingLayerRef.current = null;
  };

  // Layer creation & manipulation helpers
  const selectedLayer = useMemo(
    () => design.layers.find((l) => l.id === selectedLayerId) ?? null,
    [design.layers, selectedLayerId]
  );

  const addTextLayer = (initialText = 'NEW CAPTION', font = FONT_OPTIONS[0].value) => {
    const id = `txt_${Date.now().toString(36)}`;
    const layer: TextLayer = {
      id,
      kind: 'text',
      subtype: 'custom',
      text: initialText,
      x: 0.5,
      y: 0.5,
      fontFamily: font,
      fontSize: 64,
      fontWeight: '700',
      color: '#ffffff',
      shadow: true,
      align: 'center',
      opacity: 1,
      rotation: 0,
    };
    applyDesignChange((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelectedLayerId(id);
  };

  const addShapeLayer = (shapeKind: ShapeKind) => {
    const id = `shp_${Date.now().toString(36)}`;
    const layer: ShapeLayer = {
      id,
      kind: 'shape',
      shapeKind,
      x: 0.5,
      y: 0.5,
      color: '#38bdf8',
      strokeColor: '#ffffff',
      size: 260,
      strokeWidth: 4,
      filled: shapeKind !== 'ring' && shapeKind !== 'line',
      opacity: 0.85,
      rotation: 0,
    };
    applyDesignChange((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelectedLayerId(id);
  };

  const addStickerLayer = (stickerKind: StickerKind) => {
    const id = `stk_${Date.now().toString(36)}`;
    const layer: StickerLayer = {
      id,
      kind: 'sticker',
      stickerKind,
      x: 0.5,
      y: 0.35,
      color: '#fbbf24',
      accentColor: '#ffffff',
      size: 130,
      opacity: 0.95,
      rotation: 0,
    };
    applyDesignChange((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
    setSelectedLayerId(id);
  };

  const handleUploadImageLayer = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { dataUrl, width, height } = await readFileAsDataUrl(file);
      const id = `img_${Date.now().toString(36)}`;
      const layer: ImageLayer = {
        id,
        kind: 'image',
        src: dataUrl,
        x: 0.5,
        y: 0.5,
        size: 420,
        aspectRatio: Math.max(0.25, width / Math.max(1, height)),
        borderRadius: 24,
        strokeColor: '#ffffff',
        strokeWidth: 4,
        opacity: 1,
        rotation: 0,
      };
      applyDesignChange((prev) => ({ ...prev, layers: [...prev.layers, layer] }));
      setSelectedLayerId(id);
      setActiveTab('layers');
    } catch (err) {
      notify({
        title: 'Photo Upload Failed',
        message: err instanceof Error ? err.message : 'Unable to add photo layer.',
        type: 'error',
      });
    }
  };

  const handleUploadBackgroundPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const { dataUrl } = await readFileAsDataUrl(file);
      applyDesignChange((prev) => ({
        ...prev,
        bgMode: 'photo',
        photoDataUrl: dataUrl,
        photoScale: 1,
        photoOffsetX: 0,
        photoOffsetY: 0,
      }));
    } catch (err) {
      notify({
        title: 'Photo Upload Failed',
        message: err instanceof Error ? err.message : 'Unable to load background photo.',
        type: 'error',
      });
    }
  };

  const updateSelectedLayer = (updater: (l: WallpaperLayer) => WallpaperLayer) => {
    if (!selectedLayerId) return;
    applyDesignChange((prev) => ({
      ...prev,
      layers: prev.layers.map((l) => (l.id === selectedLayerId ? updater(l) : l)),
    }));
  };

  const moveSelectedLayerOrder = (dir: -1 | 1) => {
    if (!selectedLayerId) return;
    applyDesignChange((prev) => {
      const idx = prev.layers.findIndex((l) => l.id === selectedLayerId);
      const targetIdx = idx + dir;
      if (idx < 0 || targetIdx < 0 || targetIdx >= prev.layers.length) return prev;
      const next = [...prev.layers];
      const [item] = next.splice(idx, 1);
      next.splice(targetIdx, 0, item);
      return { ...prev, layers: next };
    });
  };

  const duplicateSelectedLayer = () => {
    if (!selectedLayer) return;
    const copyId = `dup_${Date.now().toString(36)}`;
    const cloned = {
      ...selectedLayer,
      id: copyId,
      x: Math.min(0.92, selectedLayer.x + 0.05),
      y: Math.min(0.92, selectedLayer.y + 0.05),
    };
    applyDesignChange((prev) => ({ ...prev, layers: [...prev.layers, cloned] }));
    setSelectedLayerId(copyId);
  };

  const deleteSelectedLayer = () => {
    if (!selectedLayerId) return;
    applyDesignChange((prev) => ({
      ...prev,
      layers: prev.layers.filter((l) => l.id !== selectedLayerId),
    }));
    setSelectedLayerId(null);
  };

  // AI Generator handler (real server route + honest manual transfer fallback)
  const handleRunAiGenerate = async () => {
    setAiError(null);
    setAiBusy(true);
    try {
      const res = await fetch('/api/wallpaper/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: aiPrompt.trim(),
          style: aiStyle,
          primaryColor: aiPrimaryColor,
          secondaryColor: aiAccentColor,
          aspectRatio: aiAspect,
          resolutionTier: aiResTier.toLowerCase(),
        }),
      });
      const parsed = await safeParseApiJson<{
        available?: boolean;
        reason?: string;
        error?: string;
        imageDataUrl?: string;
        model?: string;
        aspectRatio?: string;
        imageSize?: string;
        note?: string;
      }>(res, 'The server returned an unexpected response while generating the wallpaper.');
      if (!parsed.ok) {
        setAiError(parsed.errorMessage);
        return;
      }
      const payload = parsed.data;
      if (!payload?.available) {
        setAiStatus({
          checked: true,
          configured: false,
          reason:
            payload?.reason ||
            'AI image generation is not configured on this server (missing GEMINI_API_KEY).',
        });
        setAiError(
          payload?.reason ||
            'No Gemini image API key is configured. Use "Apply to Manual Designer" below to build a custom wallpaper directly.'
        );
        return;
      }

      if (!res.ok || !payload?.imageDataUrl) {
        setAiError(
          typeof payload?.error === 'string' && payload.error.trim()
            ? payload.error
            : 'The server AI model could not return an image right now. Use "Apply to Manual Designer" below to craft it locally.'
        );
        return;
      }

      const nextW =
        aiAspect === '16:9'
          ? 1920
          : aiAspect === '4:3'
          ? 1600
          : aiAspect === '1:1'
          ? 1080
          : aiAspect === '3:4'
          ? 1200
          : 1080;
      const nextH =
        aiAspect === '16:9'
          ? 1080
          : aiAspect === '4:3'
          ? 1200
          : aiAspect === '1:1'
          ? 1080
          : aiAspect === '3:4'
          ? 1600
          : 2400;

      applyDesignChange((prev) => ({
        ...prev,
        title: aiPrompt.slice(0, 48) || 'AI Wallpaper',
        width: nextW,
        height: nextH,
        bgMode: 'photo',
        photoDataUrl: payload.imageDataUrl,
        photoScale: 1,
        photoOffsetX: 0,
        photoOffsetY: 0,
      }));
      notify({
        title: 'AI Wallpaper Generated',
        message: 'Generated via server Gemini Image API and loaded into your editor.',
        type: 'success',
      });
    } catch {
      setAiError(
        'Could not reach AI image generation endpoint. You can apply your prompt style to the local manual designer below.'
      );
    } finally {
      setAiBusy(false);
    }
  };

  const applyAiConceptToManualDesigner = () => {
    const dimMap: Record<typeof aiAspect, { w: number; h: number; presetId: string }> = {
      '9:16': { w: 1080, h: 2400, presetId: 'android-portrait' },
      '16:9': { w: 1920, h: 1080, presetId: 'desktop-fhd' },
      '1:1': { w: 1080, h: 1080, presetId: 'square-hd' },
      '3:4': { w: 1640, h: 2360, presetId: 'tablet-portrait' },
      '4:3': { w: 2360, h: 1640, presetId: 'tablet-landscape' },
    };
    const dims = dimMap[aiAspect];
    const is4kReq = aiResTier === '4K';
    const finalW = is4kReq ? (dims.w >= dims.h ? 3840 : 2160) : dims.w;
    const finalH = is4kReq ? (dims.w >= dims.h ? 2160 : 3840) : dims.h;

    applyDesignChange((prev) => {
      const next: WallpaperDesign = {
        ...prev,
        title: aiPrompt.trim().slice(0, 48) || `${aiStyle} Wallpaper`,
        width: finalW,
        height: finalH,
        presetId: is4kReq ? (finalW > finalH ? 'desktop-4k' : 'portrait-4k') : dims.presetId,
        gradientStart: aiPrimaryColor,
        gradientMid: '#1e3a8a',
        gradientEnd: aiAccentColor,
      };
      if (aiStyle.includes('3D')) {
        next.bgMode = 'gradient';
        next.depth3d = {
          enabled: true,
          style: 'floating-spheres',
          perspective: 72,
          shadowDepth: 64,
          lightAngle: 315,
          glowIntensity: 70,
          accentColor: aiAccentColor,
        };
      } else if (aiStyle.includes('Islamic')) {
        next.bgMode = 'pattern';
        next.patternConfig = {
          style: 'islamic-star',
          primary: aiPrimaryColor,
          secondary: '#064e3b',
          accent: aiAccentColor,
          density: 5,
          seed: 18,
        };
      } else if (aiStyle.includes('Nature')) {
        next.bgMode = 'artwork';
        next.artworkId = 'alpine-dawn';
      } else if (aiStyle.includes('Abstract') || aiStyle.includes('Cyberpunk')) {
        next.bgMode = 'pattern';
        next.patternConfig = {
          style: aiStyle.includes('Cyberpunk') ? 'hex-grid' : 'waves',
          primary: aiPrimaryColor,
          secondary: '#1e3a8a',
          accent: aiAccentColor,
          density: 6,
          seed: 42,
        };
      } else {
        next.bgMode = 'gradient';
        next.gradientStops = 3;
      }
      return next;
    });
    notify({
      title: 'Concept Applied Manually',
      message: `Configured ${finalW}×${finalH} canvas with your selected palette and style.`,
      type: 'success',
    });
  };

  // Filtered Library items
  const filteredSavedCreations = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    return wallpaperCreations.filter((item) => {
      if (favoritesOnly && !item.design?.isFavorite) return false;
      if (libraryCategory !== 'All' && item.category !== libraryCategory) return false;
      if (!q) return true;
      return `${item.title} ${item.category} ${item.width}x${item.height}`.toLowerCase().includes(q);
    });
  }, [favoritesOnly, libraryCategory, librarySearch, wallpaperCreations]);

  const filteredStockItems = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    return WALLPAPER_CATALOG.filter((item) => {
      if (libraryCategory !== 'All' && item.category !== libraryCategory) return false;
      if (!q) return true;
      return `${item.title} ${item.category} ${item.tags.join(' ')}`.toLowerCase().includes(q);
    });
  }, [libraryCategory, librarySearch]);

  const loadSavedCreationIntoEditor = (creation: SavedWallpaperCreation) => {
    const cloned = cloneWallpaperDesign(creation.design);
    setEditingCreationId(creation.id);
    setDesign(cloned);
    setSelectedLayerId(cloned.layers[0]?.id ?? null);
    setHistoryPast([]);
    setHistoryFuture([]);
    notify({ title: 'Loaded Project', message: `Editing "${creation.title}"`, type: 'info' });
  };

  const toggleSavedFavorite = async (creation: SavedWallpaperCreation) => {
    const nextFav = !creation.design?.isFavorite;
    const nextDesign = { ...cloneWallpaperDesign(creation.design), isFavorite: nextFav };
    await saveWallpaperCreation({
      ...creation,
      design: nextDesign,
      updatedAt: Date.now(),
    });
  };

  const loadStockItemIntoEditor = (item: GalleryWallpaperItem) => {
    applyDesignChange(() => ({
      ...cloneWallpaperDesign(design),
      title: item.title,
      category: item.category,
      width: item.defaultWidth,
      height: item.defaultHeight,
      presetId: item.orientation === 'portrait' ? 'android-portrait' : 'desktop-fhd',
      bgMode: 'artwork',
      artworkId: item.id,
      gradientStart: item.palette[0],
      gradientMid: item.palette[1],
      gradientEnd: item.palette[2],
    }));
    notify({ title: 'Backdrop Loaded', message: `Loaded "${item.title}" onto canvas.`, type: 'success' });
  };

  return (
    <div className="space-y-5">
      {/* Top Action Toolbar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
          <input
            type="text"
            value={design.title}
            onChange={(e) =>
              setDesign((prev) => ({ ...prev, title: e.target.value.slice(0, 72) }))
            }
            aria-label="Wallpaper title"
            placeholder="Wallpaper title..."
            className="min-w-[180px] max-w-xs flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <select
            value={design.category}
            onChange={(e) =>
              setDesign((prev) => ({
                ...prev,
                category: e.target.value as WallpaperDesign['category'],
              }))
            }
            aria-label="Wallpaper category"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            {WALLPAPER_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyPast.length === 0}
            aria-label="Undo"
            title="Undo"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 disabled:opacity-40 whitespace-nowrap"
          >
            <Undo2 className="h-3.5 w-3.5" /> Undo
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={historyFuture.length === 0}
            aria-label="Redo"
            title="Redo"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 disabled:opacity-40 whitespace-nowrap"
          >
            <Redo2 className="h-3.5 w-3.5" /> Redo
          </button>
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset design"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-rose-500 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </button>
          <button
            type="button"
            onClick={() => void handleSaveProject(!design.isFavorite)}
            disabled={saveBusy}
            aria-label="Toggle favourite wallpaper"
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-semibold transition whitespace-nowrap ${
              design.isFavorite
                ? 'border-amber-500 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-amber-500'
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${design.isFavorite ? 'fill-current' : ''}`} />
            {design.isFavorite ? 'Favourited' : 'Favourite'}
          </button>
          <button
            type="button"
            onClick={() => void handleSaveProject()}
            disabled={saveBusy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 border border-slate-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            {saveBusy ? 'Saving...' : 'Save Project'}
          </button>
        </div>
      </div>

      {/* Main Split Workspace: Controls (Left) + Canvas Stage & Export (Right) */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Controls Column */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden min-w-0">
          {/* Navigation Tabs */}
          <div className="flex overflow-x-auto border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-1.5 gap-1">
            {(
              [
                { id: 'feature', label: getFeatureTabLabel(toolId), icon: Sparkles },
                { id: 'size', label: 'Size', icon: Maximize2 },
                { id: 'background', label: 'Background', icon: Palette },
                { id: 'effects', label: 'Effects', icon: Sliders },
                { id: 'layers', label: `Layers (${design.layers.length})`, icon: Layers },
                { id: 'library', label: 'Library', icon: FolderHeart },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-4 sm:p-5 space-y-5 max-h-[780px] overflow-y-auto">
            {/* TAB 1: TOOL-SPECIFIC FEATURE PANEL */}
            {activeTab === 'feature' && (
              <div className="space-y-5">
                {toolId === 'ai-wallpaper-generator' && (
                  <div className="space-y-4">
                    <div
                      className={`rounded-xl border p-3.5 text-xs space-y-1 ${
                        aiStatus.configured
                          ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                          : 'border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'
                      }`}
                    >
                      <div className="font-bold flex items-center gap-1.5">
                        {aiStatus.configured ? (
                          <Check className="h-4 w-4 shrink-0" />
                        ) : (
                          <AlertCircle className="h-4 w-4 shrink-0" />
                        )}
                        <span>
                          {aiStatus.configured
                            ? 'Server-side Gemini Image API Active'
                            : 'Gemini Image API Not Configured on Server'}
                        </span>
                      </div>
                      <p className="leading-relaxed">
                        {aiStatus.configured
                          ? 'Prompts are sent securely through /api/wallpaper/generate using your server-side GEMINI_API_KEY.'
                          : aiStatus.reason ||
                            'No GEMINI_API_KEY secret is configured on this server. LifeHub never fabricates fake AI images—apply your concept directly to our real manual canvas designer below, or add GEMINI_API_KEY in server secrets.'}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Describe Your Wallpaper
                      </label>
                      <textarea
                        rows={3}
                        value={aiPrompt}
                        onChange={(e) => setAiPrompt(e.target.value)}
                        placeholder="E.g. Deep midnight blue aurora ribbons above tranquil alpine ridges..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block space-y-1 text-xs">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Visual Style
                        </span>
                        <select
                          value={aiStyle}
                          onChange={(e) => setAiStyle(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-semibold"
                        >
                          {AI_STYLES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block space-y-1 text-xs">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Aspect & Orientation
                        </span>
                        <select
                          value={aiAspect}
                          onChange={(e) =>
                            setAiAspect(e.target.value as '9:16' | '16:9' | '1:1' | '3:4' | '4:3')
                          }
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-semibold"
                        >
                          <option value="9:16">9:16 Portrait (Phone)</option>
                          <option value="16:9">16:9 Landscape (Desktop)</option>
                          <option value="1:1">1:1 Square</option>
                          <option value="3:4">3:4 Tablet Portrait</option>
                          <option value="4:3">4:3 Tablet Wide</option>
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-3 gap-3 items-center">
                      <label className="block text-xs space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Base Color
                        </span>
                        <input
                          type="color"
                          value={aiPrimaryColor}
                          onChange={(e) => setAiPrimaryColor(e.target.value)}
                          className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                        />
                      </label>
                      <label className="block text-xs space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Accent Color
                        </span>
                        <input
                          type="color"
                          value={aiAccentColor}
                          onChange={(e) => setAiAccentColor(e.target.value)}
                          className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                        />
                      </label>
                      <label className="block text-xs space-y-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          Target Tier
                        </span>
                        <select
                          value={aiResTier}
                          onChange={(e) => setAiResTier(e.target.value as '1K' | '2K' | '4K')}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-semibold"
                        >
                          <option value="1K">Standard HD</option>
                          <option value="2K">2K QHD</option>
                          <option value="4K">True 4K UHD</option>
                        </select>
                      </label>
                    </div>

                    {aiError && (
                      <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-200">
                        {aiError}
                      </div>
                    )}

                    <div className="grid gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => void handleRunAiGenerate()}
                        disabled={aiBusy || !aiPrompt.trim()}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        <Wand2 className="h-3.5 w-3.5" />
                        {aiBusy
                          ? 'Generating...'
                          : design.bgMode === 'photo' && design.photoDataUrl
                          ? 'Regenerate AI Image'
                          : 'Generate with Server AI'}
                      </button>
                      <button
                        type="button"
                        onClick={applyAiConceptToManualDesigner}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500"
                      >
                        <Sparkles className="h-3.5 w-3.5 text-blue-500" />
                        Apply to Manual Designer
                      </button>
                    </div>
                  </div>
                )}

                {toolId === 'live-wallpaper-creator' && (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 p-3.5 text-xs text-blue-800 dark:text-blue-200 space-y-1.5">
                      <div className="font-bold flex items-center gap-1.5">
                        <Film className="h-4 w-4 shrink-0" />
                        <span>Real Animated GIF & Video Export</span>
                      </div>
                      <p>
                        Static PNG/JPG files do not animate. Export a real looping{' '}
                        <strong>Animated GIF</strong> or{' '}
                        <strong>{videoSupport.extension?.toUpperCase() || 'Video'}</strong> file
                        from the stage panel on the right.
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowAndroidGuide((v) => !v)}
                        className="font-semibold underline hover:text-blue-600 dark:hover:text-blue-300"
                      >
                        {showAndroidGuide
                          ? 'Hide Android Live Wallpaper Setup Guide'
                          : 'How to set an exported video as Android live wallpaper'}
                      </button>
                      {showAndroidGuide && (
                        <ol className="list-decimal pl-4 space-y-1 pt-1 text-[11px]">
                          <li>
                            Export as{' '}
                            {videoSupport.extension?.toUpperCase() || 'Video'} (recommended) or
                            Animated GIF and save it to your phone’s Downloads or Gallery.
                          </li>
                          <li>
                            On Samsung Galaxy / Pixel / Android: open Gallery, tap the 3-dot menu on
                            your video, and select <strong>Set as wallpaper</strong> (Lock screen or
                            Home screen).
                          </li>
                          <li>
                            If your launcher does not directly support video files, open it with a
                            standard system video-wallpaper picker using the saved file.
                          </li>
                        </ol>
                      )}
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Motion Effect
                      </span>
                      <label className="inline-flex items-center gap-2 text-xs font-semibold">
                        <input
                          type="checkbox"
                          checked={Boolean(design.animation?.enabled)}
                          onChange={(e) =>
                            applyDesignChange((prev) => ({
                              ...prev,
                              animation: {
                                enabled: e.target.checked,
                                effect: prev.animation?.effect ?? 'aurora-wave',
                                speed: prev.animation?.speed ?? 1,
                                durationSec: prev.animation?.durationSec ?? 4,
                                fps: prev.animation?.fps ?? 15,
                                particleColor: prev.animation?.particleColor ?? '#38bdf8',
                              },
                            }))
                          }
                        />
                        Enabled
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {LIVE_ANIM_EFFECTS.map((ef) => (
                        <button
                          key={ef.id}
                          type="button"
                          onClick={() =>
                            applyDesignChange((prev) => ({
                              ...prev,
                              animation: {
                                enabled: true,
                                effect: ef.id,
                                speed: prev.animation?.speed ?? 1,
                                durationSec: prev.animation?.durationSec ?? 4,
                                fps: prev.animation?.fps ?? 15,
                                particleColor: prev.animation?.particleColor ?? '#38bdf8',
                              },
                            }))
                          }
                          className={`rounded-xl border px-3 py-2 text-xs font-semibold text-left transition ${
                            design.animation?.effect === ef.id
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {ef.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-xs space-y-1">
                        <span className="font-semibold flex justify-between">
                          <span>Loop Duration</span>
                          <span className="font-mono tabular-nums">
                            {design.animation?.durationSec ?? 4}s
                          </span>
                        </span>
                        <input
                          type="range"
                          min={2}
                          max={8}
                          step={1}
                          value={design.animation?.durationSec ?? 4}
                          onChange={(e) =>
                            applyDesignChange((prev) => ({
                              ...prev,
                              animation: {
                                enabled: true,
                                effect: prev.animation?.effect ?? 'aurora-wave',
                                speed: prev.animation?.speed ?? 1,
                                durationSec: Number(e.target.value),
                                fps: prev.animation?.fps ?? 15,
                                particleColor: prev.animation?.particleColor ?? '#38bdf8',
                              },
                            }))
                          }
                          className="w-full"
                        />
                      </label>

                      <label className="block text-xs space-y-1">
                        <span className="font-semibold flex justify-between">
                          <span>Motion Speed</span>
                          <span className="font-mono tabular-nums">
                            {(design.animation?.speed ?? 1).toFixed(1)}x
                          </span>
                        </span>
                        <input
                          type="range"
                          min={0.5}
                          max={2.4}
                          step={0.1}
                          value={design.animation?.speed ?? 1}
                          onChange={(e) =>
                            applyDesignChange((prev) => ({
                              ...prev,
                              animation: {
                                enabled: true,
                                effect: prev.animation?.effect ?? 'aurora-wave',
                                speed: Number(e.target.value),
                                durationSec: prev.animation?.durationSec ?? 4,
                                fps: prev.animation?.fps ?? 15,
                                particleColor: prev.animation?.particleColor ?? '#38bdf8',
                              },
                            }))
                          }
                          className="w-full"
                        />
                      </label>
                    </div>

                    <label className="flex items-center justify-between text-xs font-semibold">
                      <span>Particle & Wave Tint</span>
                      <input
                        type="color"
                        value={design.animation?.particleColor ?? '#38bdf8'}
                        onChange={(e) =>
                          applyDesignChange((prev) => ({
                            ...prev,
                            animation: {
                              enabled: true,
                              effect: prev.animation?.effect ?? 'aurora-wave',
                              speed: prev.animation?.speed ?? 1,
                              durationSec: prev.animation?.durationSec ?? 4,
                              fps: prev.animation?.fps ?? 15,
                              particleColor: e.target.value,
                            },
                          }))
                        }
                        className="h-8 w-16 rounded border border-slate-200 dark:border-slate-700"
                      />
                    </label>
                  </div>
                )}

                {toolId === '3d-wallpaper-maker' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                        <Box className="h-4 w-4 text-blue-500" /> 3D Geometry & Lighting
                      </span>
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        <input
                          type="checkbox"
                          checked={Boolean(design.depth3d?.enabled)}
                          onChange={(e) =>
                            applyDesignChange((prev) => ({
                              ...prev,
                              depth3d: {
                                enabled: e.target.checked,
                                style: prev.depth3d?.style ?? 'floating-spheres',
                                perspective: prev.depth3d?.perspective ?? 70,
                                shadowDepth: prev.depth3d?.shadowDepth ?? 65,
                                lightAngle: prev.depth3d?.lightAngle ?? 315,
                                glowIntensity: prev.depth3d?.glowIntensity ?? 68,
                                accentColor: prev.depth3d?.accentColor ?? '#38bdf8',
                              },
                            }))
                          }
                        />
                        Enabled
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {DEPTH_3D_STYLES.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() =>
                            applyDesignChange((prev) => ({
                              ...prev,
                              depth3d: {
                                enabled: true,
                                style: st.id,
                                perspective: prev.depth3d?.perspective ?? 70,
                                shadowDepth: prev.depth3d?.shadowDepth ?? 65,
                                lightAngle: prev.depth3d?.lightAngle ?? 315,
                                glowIntensity: prev.depth3d?.glowIntensity ?? 68,
                                accentColor: prev.depth3d?.accentColor ?? '#38bdf8',
                              },
                            }))
                          }
                          className={`rounded-xl border px-3 py-2 text-xs font-semibold text-left ${
                            design.depth3d?.style === st.id
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      {(
                        [
                          { key: 'perspective', label: 'Perspective Depth', min: 15, max: 100 },
                          { key: 'shadowDepth', label: 'Shadow Depth', min: 0, max: 100 },
                          { key: 'lightAngle', label: 'Light Angle (°)', min: 0, max: 360 },
                          { key: 'glowIntensity', label: 'Highlight Glow', min: 0, max: 100 },
                        ] as const
                      ).map((ctrl) => (
                        <label key={ctrl.key} className="block text-xs space-y-1">
                          <span className="font-semibold flex justify-between">
                            <span>{ctrl.label}</span>
                            <span className="font-mono tabular-nums">
                              {design.depth3d?.[ctrl.key] ?? 65}
                            </span>
                          </span>
                          <input
                            type="range"
                            min={ctrl.min}
                            max={ctrl.max}
                            value={design.depth3d?.[ctrl.key] ?? 65}
                            onChange={(e) =>
                              applyDesignChange((prev) => ({
                                ...prev,
                                depth3d: {
                                  enabled: true,
                                  style: prev.depth3d?.style ?? 'floating-spheres',
                                  perspective: prev.depth3d?.perspective ?? 70,
                                  shadowDepth: prev.depth3d?.shadowDepth ?? 65,
                                  lightAngle: prev.depth3d?.lightAngle ?? 315,
                                  glowIntensity: prev.depth3d?.glowIntensity ?? 68,
                                  accentColor: prev.depth3d?.accentColor ?? '#38bdf8',
                                  [ctrl.key]: Number(e.target.value),
                                },
                              }))
                            }
                            className="w-full"
                          />
                        </label>
                      ))}
                    </div>

                    <label className="flex items-center justify-between text-xs font-semibold">
                      <span>3D Surface Accent</span>
                      <input
                        type="color"
                        value={design.depth3d?.accentColor ?? '#38bdf8'}
                        onChange={(e) =>
                          applyDesignChange((prev) => ({
                            ...prev,
                            depth3d: {
                              enabled: true,
                              style: prev.depth3d?.style ?? 'floating-spheres',
                              perspective: prev.depth3d?.perspective ?? 70,
                              shadowDepth: prev.depth3d?.shadowDepth ?? 65,
                              lightAngle: prev.depth3d?.lightAngle ?? 315,
                              glowIntensity: prev.depth3d?.glowIntensity ?? 68,
                              accentColor: e.target.value,
                            },
                          }))
                        }
                        className="h-8 w-16 rounded border border-slate-200 dark:border-slate-700"
                      />
                    </label>
                  </div>
                )}

                {toolId === 'gradient-wallpaper-maker' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-2">
                      {(['linear', 'radial'] as const).map((gt) => (
                        <button
                          key={gt}
                          type="button"
                          onClick={() =>
                            applyDesignChange((prev) => ({
                              ...prev,
                              bgMode: 'gradient',
                              gradientType: gt,
                            }))
                          }
                          className={`rounded-xl border px-3 py-2 text-xs font-semibold capitalize ${
                            design.gradientType === gt
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {gt} Gradient
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold">Color Stops</span>
                      <div className="flex gap-1">
                        {([2, 3, 4] as const).map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() =>
                              applyDesignChange((prev) => ({
                                ...prev,
                                bgMode: 'gradient',
                                gradientStops: cnt,
                              }))
                            }
                            className={`rounded-lg border px-2.5 py-1 font-mono font-semibold ${
                              (design.gradientStops ?? 3) === cnt
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {cnt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <label className="block text-[11px] font-semibold space-y-1">
                        <span>Start</span>
                        <input
                          type="color"
                          value={design.gradientStart}
                          onChange={(e) =>
                            applyDesignChange((prev) => ({
                              ...prev,
                              bgMode: 'gradient',
                              gradientStart: e.target.value,
                            }))
                          }
                          className="h-9 w-full rounded border border-slate-200 dark:border-slate-700"
                        />
                      </label>
                      {(design.gradientStops ?? 3) >= 3 && (
                        <label className="block text-[11px] font-semibold space-y-1">
                          <span>Mid 1</span>
                          <input
                            type="color"
                            value={design.gradientMid}
                            onChange={(e) =>
                              applyDesignChange((prev) => ({
                                ...prev,
                                bgMode: 'gradient',
                                gradientMid: e.target.value,
                              }))
                            }
                            className="h-9 w-full rounded border border-slate-200 dark:border-slate-700"
                          />
                        </label>
                      )}
                      {(design.gradientStops ?? 3) === 4 && (
                        <label className="block text-[11px] font-semibold space-y-1">
                          <span>Mid 2</span>
                          <input
                            type="color"
                            value={design.gradientMid2 || design.gradientMid}
                            onChange={(e) =>
                              applyDesignChange((prev) => ({
                                ...prev,
                                bgMode: 'gradient',
                                gradientMid2: e.target.value,
                              }))
                            }
                            className="h-9 w-full rounded border border-slate-200 dark:border-slate-700"
                          />
                        </label>
                      )}
                      <label className="block text-[11px] font-semibold space-y-1">
                        <span>End</span>
                        <input
                          type="color"
                          value={design.gradientEnd}
                          onChange={(e) =>
                            applyDesignChange((prev) => ({
                              ...prev,
                              bgMode: 'gradient',
                              gradientEnd: e.target.value,
                            }))
                          }
                          className="h-9 w-full rounded border border-slate-200 dark:border-slate-700"
                        />
                      </label>
                    </div>

                    {design.gradientType === 'linear' && (
                      <label className="block text-xs space-y-1">
                        <span className="font-semibold flex justify-between">
                          <span>Angle</span>
                          <span className="font-mono tabular-nums">{design.gradientAngle}°</span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={360}
                          value={design.gradientAngle}
                          onChange={(e) =>
                            applyDesignChange((prev) => ({
                              ...prev,
                              bgMode: 'gradient',
                              gradientAngle: Number(e.target.value),
                            }))
                          }
                          className="w-full"
                        />
                      </label>
                    )}

                    <div className="space-y-2">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Curated Gradient Palettes
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {GRADIENT_PRESETS.map((gp) => (
                          <button
                            key={gp.name}
                            type="button"
                            onClick={() =>
                              applyDesignChange((prev) => ({
                                ...prev,
                                bgMode: 'gradient',
                                gradientStart: gp.start,
                                gradientMid: gp.mid,
                                gradientMid2: gp.mid2,
                                gradientEnd: gp.end,
                                gradientAngle: gp.angle,
                                gradientType: gp.type,
                                gradientStops: gp.mid2 ? 4 : 3,
                              }))
                            }
                            className="rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-left hover:border-blue-500 space-y-1.5"
                          >
                            <div
                              className="h-5 rounded-md w-full"
                              style={{
                                background: `linear-gradient(120deg, ${gp.start}, ${gp.mid}, ${gp.end})`,
                              }}
                            />
                            <div className="text-[11px] font-semibold truncate">{gp.name}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {(toolId === 'abstract-wallpaper-generator' ||
                  toolId === 'islamic-wallpaper-creator') && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          {toolId === 'islamic-wallpaper-creator'
                            ? 'Islamic Geometric Pattern'
                            : 'Abstract Procedural Pattern'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            applyDesignChange((prev) => ({
                              ...prev,
                              bgMode: 'pattern',
                              patternConfig: {
                                style:
                                  prev.patternConfig?.style ??
                                  (toolId === 'islamic-wallpaper-creator'
                                    ? 'islamic-star'
                                    : 'waves'),
                                primary: prev.patternConfig?.primary ?? '#020617',
                                secondary: prev.patternConfig?.secondary ?? '#1e3a8a',
                                accent: prev.patternConfig?.accent ?? '#38bdf8',
                                density: prev.patternConfig?.density ?? 5,
                                seed: Math.floor(Math.random() * 9000) + 1,
                              },
                            }))
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:border-blue-500"
                        >
                          <RefreshCw className="h-3 w-3" /> Randomize Seed
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {PATTERN_OPTIONS.map((pat) => (
                          <button
                            key={pat.id}
                            type="button"
                            onClick={() =>
                              applyDesignChange((prev) => ({
                                ...prev,
                                bgMode: 'pattern',
                                patternConfig: {
                                  style: pat.id,
                                  primary: prev.patternConfig?.primary ?? '#020617',
                                  secondary: prev.patternConfig?.secondary ?? '#1e3a8a',
                                  accent: prev.patternConfig?.accent ?? '#38bdf8',
                                  density: prev.patternConfig?.density ?? 5,
                                  seed: prev.patternConfig?.seed ?? 42,
                                },
                              }))
                            }
                            className={`rounded-xl border px-3 py-2 text-xs font-semibold text-left ${
                              design.patternConfig?.style === pat.id && design.bgMode === 'pattern'
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {pat.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { key: 'primary', label: 'Primary' },
                          { key: 'secondary', label: 'Secondary' },
                          { key: 'accent', label: 'Line Accent' },
                        ] as const
                      ).map((c) => (
                        <label key={c.key} className="block text-[11px] font-semibold space-y-1">
                          <span>{c.label}</span>
                          <input
                            type="color"
                            value={design.patternConfig?.[c.key] ?? '#38bdf8'}
                            onChange={(e) =>
                              applyDesignChange((prev) => ({
                                ...prev,
                                bgMode: 'pattern',
                                patternConfig: {
                                  style: prev.patternConfig?.style ?? 'waves',
                                  primary: prev.patternConfig?.primary ?? '#020617',
                                  secondary: prev.patternConfig?.secondary ?? '#1e3a8a',
                                  accent: prev.patternConfig?.accent ?? '#38bdf8',
                                  density: prev.patternConfig?.density ?? 5,
                                  seed: prev.patternConfig?.seed ?? 42,
                                  [c.key]: e.target.value,
                                },
                              }))
                            }
                            className="h-9 w-full rounded border border-slate-200 dark:border-slate-700"
                          />
                        </label>
                      ))}
                    </div>

                    <label className="block text-xs space-y-1">
                      <span className="font-semibold flex justify-between">
                        <span>Geometry Density</span>
                        <span className="font-mono tabular-nums">
                          {design.patternConfig?.density ?? 5}
                        </span>
                      </span>
                      <input
                        type="range"
                        min={1}
                        max={10}
                        value={design.patternConfig?.density ?? 5}
                        onChange={(e) =>
                          applyDesignChange((prev) => ({
                            ...prev,
                            bgMode: 'pattern',
                            patternConfig: {
                              style: prev.patternConfig?.style ?? 'waves',
                              primary: prev.patternConfig?.primary ?? '#020617',
                              secondary: prev.patternConfig?.secondary ?? '#1e3a8a',
                              accent: prev.patternConfig?.accent ?? '#38bdf8',
                              density: Number(e.target.value),
                              seed: prev.patternConfig?.seed ?? 42,
                            },
                          }))
                        }
                        className="w-full"
                      />
                    </label>

                    {toolId === 'islamic-wallpaper-creator' && (
                      <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-3">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          Arabic Calligraphy & Custom Phrase
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {ISLAMIC_PHRASE_SUGGESTIONS.map((item) => (
                            <button
                              key={item.label}
                              type="button"
                              onClick={() => {
                                if (!item.arabic) {
                                  addTextLayer('Custom Blessing', '"Amiri", Georgia, serif');
                                  return;
                                }
                                applyDesignChange((prev) => {
                                  const nextLayers = [...prev.layers];
                                  const arIdx = nextLayers.findIndex((l) => l.id === 'l_isl_ar');
                                  const enIdx = nextLayers.findIndex((l) => l.id === 'l_isl_en');
                                  if (arIdx >= 0 && nextLayers[arIdx].kind === 'text') {
                                    nextLayers[arIdx] = {
                                      ...nextLayers[arIdx],
                                      text: item.arabic,
                                    } as TextLayer;
                                  } else {
                                    nextLayers.push({
                                      id: `ar_${Date.now().toString(36)}`,
                                      kind: 'text',
                                      subtype: 'custom',
                                      text: item.arabic,
                                      x: 0.5,
                                      y: 0.5,
                                      fontFamily: '"Amiri", Georgia, serif',
                                      fontSize: 92,
                                      fontWeight: '700',
                                      color: '#fef3c7',
                                      shadow: true,
                                      align: 'center',
                                      opacity: 1,
                                      rotation: 0,
                                    });
                                  }
                                  if (enIdx >= 0 && nextLayers[enIdx].kind === 'text') {
                                    nextLayers[enIdx] = {
                                      ...nextLayers[enIdx],
                                      text: item.english,
                                    } as TextLayer;
                                  }
                                  return { ...prev, layers: nextLayers };
                                });
                              }}
                              className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold hover:border-blue-500"
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => addStickerLayer('crescent')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:border-blue-500"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add Crescent Emblem
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {toolId === 'nature-wallpaper-creator' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Scenic Nature Backdrops
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {WALLPAPER_CATALOG.filter(
                          (item) =>
                            item.category === 'Nature' ||
                            item.category === 'Flowers' ||
                            item.category === 'Space'
                        ).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => loadStockItemIntoEditor(item)}
                            className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                              design.artworkId === item.id && design.bgMode === 'artwork'
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 hover:border-blue-500'
                            }`}
                          >
                            <div className="truncate">{item.title}</div>
                            <div className="text-[10px] opacity-75">{item.category}</div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-blue-400 dark:border-blue-700 bg-blue-50/60 dark:bg-blue-950/30 px-4 py-3 text-xs font-semibold text-blue-700 dark:text-blue-300 cursor-pointer hover:bg-blue-100/70">
                      <ImagePlus className="h-4 w-4" />
                      <span>Upload Your Own Nature Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleUploadBackgroundPhoto(e)}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}

                {toolId === 'aesthetic-wallpaper-maker' && (
                  <div className="space-y-3">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Curated Aesthetic Styles
                    </span>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {AESTHETIC_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyDesignChange((prev) => preset.apply(prev))}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-left hover:border-blue-500 space-y-1"
                        >
                          <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {preset.label}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {preset.description}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {toolId === 'couple-wallpaper-maker' && (
                  <div className="space-y-4">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Upload Couple Photos (Processed Privately Locally)
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-blue-400 dark:border-blue-700 bg-blue-50/50 dark:bg-blue-950/30 p-3 text-xs font-semibold text-blue-700 dark:text-blue-300 cursor-pointer text-center">
                        <ImagePlus className="h-4 w-4" />
                        <span>
                          {design.coupleConfig?.photoA ? 'Replace Photo A' : 'Upload Photo A'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (!f) return;
                            const { dataUrl } = await readFileAsDataUrl(f);
                            applyDesignChange((prev) => ({
                              ...prev,
                              coupleConfig: {
                                layout: prev.coupleConfig?.layout ?? 'polaroid-pair',
                                gap: prev.coupleConfig?.gap ?? 24,
                                radius: prev.coupleConfig?.radius ?? 28,
                                frameColor: prev.coupleConfig?.frameColor ?? '#fff1f2',
                                photoB: prev.coupleConfig?.photoB,
                                photoA: dataUrl,
                              },
                            }));
                          }}
                          className="hidden"
                        />
                      </label>

                      <label className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-blue-400 dark:border-blue-700 bg-blue-50/50 dark:bg-blue-950/30 p-3 text-xs font-semibold text-blue-700 dark:text-blue-300 cursor-pointer text-center">
                        <ImagePlus className="h-4 w-4" />
                        <span>
                          {design.coupleConfig?.photoB ? 'Replace Photo B' : 'Upload Photo B'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (!f) return;
                            const { dataUrl } = await readFileAsDataUrl(f);
                            applyDesignChange((prev) => ({
                              ...prev,
                              coupleConfig: {
                                layout: prev.coupleConfig?.layout ?? 'polaroid-pair',
                                gap: prev.coupleConfig?.gap ?? 24,
                                radius: prev.coupleConfig?.radius ?? 28,
                                frameColor: prev.coupleConfig?.frameColor ?? '#fff1f2',
                                photoA: prev.coupleConfig?.photoA,
                                photoB: dataUrl,
                              },
                            }));
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Couple Layout
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {COUPLE_LAYOUTS.map((cl) => (
                          <button
                            key={cl.id}
                            type="button"
                            onClick={() =>
                              applyDesignChange((prev) => ({
                                ...prev,
                                coupleConfig: {
                                  layout: cl.id,
                                  gap: prev.coupleConfig?.gap ?? 24,
                                  radius: prev.coupleConfig?.radius ?? 28,
                                  frameColor: prev.coupleConfig?.frameColor ?? '#fff1f2',
                                  photoA: prev.coupleConfig?.photoA,
                                  photoB: prev.coupleConfig?.photoB,
                                },
                              }))
                            }
                            className={`rounded-xl border px-3 py-2 text-xs font-semibold text-left ${
                              design.coupleConfig?.layout === cl.id
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                            }`}
                          >
                            {cl.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-xs space-y-1">
                        <span className="font-semibold">Frame Gap</span>
                        <input
                          type="range"
                          min={0}
                          max={48}
                          value={design.coupleConfig?.gap ?? 24}
                          onChange={(e) =>
                            applyDesignChange((prev) => ({
                              ...prev,
                              coupleConfig: {
                                layout: prev.coupleConfig?.layout ?? 'polaroid-pair',
                                gap: Number(e.target.value),
                                radius: prev.coupleConfig?.radius ?? 28,
                                frameColor: prev.coupleConfig?.frameColor ?? '#fff1f2',
                                photoA: prev.coupleConfig?.photoA,
                                photoB: prev.coupleConfig?.photoB,
                              },
                            }))
                          }
                          className="w-full"
                        />
                      </label>
                      <label className="block text-xs space-y-1">
                        <span className="font-semibold">Corner Radius</span>
                        <input
                          type="range"
                          min={0}
                          max={64}
                          value={design.coupleConfig?.radius ?? 28}
                          onChange={(e) =>
                            applyDesignChange((prev) => ({
                              ...prev,
                              coupleConfig: {
                                layout: prev.coupleConfig?.layout ?? 'polaroid-pair',
                                gap: prev.coupleConfig?.gap ?? 24,
                                radius: Number(e.target.value),
                                frameColor: prev.coupleConfig?.frameColor ?? '#fff1f2',
                                photoA: prev.coupleConfig?.photoA,
                                photoB: prev.coupleConfig?.photoB,
                              },
                            }))
                          }
                          className="w-full"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {toolId === 'quote-wallpaper-maker' && (
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Main Quote Text
                      </label>
                      <textarea
                        rows={3}
                        value={
                          (design.layers.find((l) => l.kind === 'text') as TextLayer | undefined)
                            ?.text ?? ''
                        }
                        onChange={(e) => {
                          const txt = e.target.value;
                          applyDesignChange((prev) => {
                            const idx = prev.layers.findIndex((l) => l.kind === 'text');
                            if (idx < 0) return prev;
                            const nextLayers = [...prev.layers];
                            nextLayers[idx] = { ...nextLayers[idx], text: txt } as TextLayer;
                            return { ...prev, layers: nextLayers };
                          });
                        }}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Author / Subtitle
                      </label>
                      <input
                        type="text"
                        value={
                          (
                            design.layers.filter((l) => l.kind === 'text')[1] as
                              | TextLayer
                              | undefined
                          )?.text ?? ''
                        }
                        onChange={(e) => {
                          const author = e.target.value;
                          applyDesignChange((prev) => {
                            const textIndices = prev.layers
                              .map((l, i) => (l.kind === 'text' ? i : -1))
                              .filter((i) => i >= 0);
                            if (textIndices.length < 2) return prev;
                            const nextLayers = [...prev.layers];
                            const idx = textIndices[1];
                            nextLayers[idx] = { ...nextLayers[idx], text: author } as TextLayer;
                            return { ...prev, layers: nextLayers };
                          });
                        }}
                        placeholder="— Author"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Quick Inspirational Starters
                      </span>
                      <div className="grid gap-1.5">
                        {QUOTE_STARTERS.map((qs, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() =>
                              applyDesignChange((prev) => {
                                const nextLayers = [...prev.layers];
                                const t0 = nextLayers.findIndex((l) => l.kind === 'text');
                                if (t0 >= 0) {
                                  nextLayers[t0] = {
                                    ...nextLayers[t0],
                                    text: `“${qs.quote}”`,
                                  } as TextLayer;
                                }
                                const textIndices = nextLayers
                                  .map((l, i) => (l.kind === 'text' ? i : -1))
                                  .filter((i) => i >= 0);
                                if (textIndices.length > 1) {
                                  nextLayers[textIndices[1]] = {
                                    ...nextLayers[textIndices[1]],
                                    text: `— ${qs.author.toUpperCase()}`,
                                  } as TextLayer;
                                }
                                return { ...prev, layers: nextLayers };
                              })
                            }
                            className="rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-left text-xs hover:border-blue-500"
                          >
                            {qs.quote}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {toolId === 'wallpaper-collage-maker' && (
                  <div className="space-y-4">
                    <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-blue-400 dark:border-blue-700 bg-blue-50/60 dark:bg-blue-950/30 px-4 py-3 text-xs font-semibold text-blue-700 dark:text-blue-300 cursor-pointer hover:bg-blue-100/70">
                      <ImagePlus className="h-4 w-4" />
                      <span>
                        Upload Collage Photos ({design.collageConfig?.photos.length ?? 0} loaded)
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={async (e) => {
                          const files = Array.from(e.target.files || []);
                          e.target.value = '';
                          if (files.length === 0) return;
                          const loaded: string[] = [];
                          for (const f of files.slice(0, 9)) {
                            try {
                              const { dataUrl } = await readFileAsDataUrl(f);
                              loaded.push(dataUrl);
                            } catch {
                              // skip invalid file
                            }
                          }
                          if (loaded.length > 0) {
                            applyDesignChange((prev) => ({
                              ...prev,
                              collageConfig: {
                                layout: prev.collageConfig?.layout ?? '2x2',
                                gap: prev.collageConfig?.gap ?? 22,
                                radius: prev.collageConfig?.radius ?? 26,
                                frameColor: prev.collageConfig?.frameColor ?? '#1e293b',
                                photos: [...(prev.collageConfig?.photos ?? []), ...loaded].slice(
                                  0,
                                  9
                                ),
                              },
                            }));
                          }
                        }}
                        className="hidden"
                      />
                    </label>

                    <div className="space-y-1.5">
                      <span className="text-xs font-semibold">Grid Layout</span>
                      <div className="grid grid-cols-2 gap-2">
                        {COLLAGE_LAYOUTS.map((cl) => (
                          <button
                            key={cl.id}
                            type="button"
                            onClick={() =>
                              applyDesignChange((prev) => ({
                                ...prev,
                                collageConfig: {
                                  layout: cl.id,
                                  photos: prev.collageConfig?.photos ?? [],
                                  gap: prev.collageConfig?.gap ?? 22,
                                  radius: prev.collageConfig?.radius ?? 26,
                                  frameColor: prev.collageConfig?.frameColor ?? '#1e293b',
                                },
                              }))
                            }
                            className={`rounded-xl border px-3 py-2 text-xs font-semibold text-left ${
                              design.collageConfig?.layout === cl.id
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                            }`}
                          >
                            <div>{cl.label}</div>
                            <div className="text-[10px] opacity-75">{cl.slotHint} photo slots</div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 items-center">
                      <label className="block text-xs space-y-1">
                        <span className="font-semibold">Gap</span>
                        <input
                          type="range"
                          min={0}
                          max={48}
                          value={design.collageConfig?.gap ?? 22}
                          onChange={(e) =>
                            applyDesignChange((prev) => ({
                              ...prev,
                              collageConfig: {
                                layout: prev.collageConfig?.layout ?? '2x2',
                                photos: prev.collageConfig?.photos ?? [],
                                gap: Number(e.target.value),
                                radius: prev.collageConfig?.radius ?? 26,
                                frameColor: prev.collageConfig?.frameColor ?? '#1e293b',
                              },
                            }))
                          }
                          className="w-full"
                        />
                      </label>
                      <label className="block text-xs space-y-1">
                        <span className="font-semibold">Radius</span>
                        <input
                          type="range"
                          min={0}
                          max={48}
                          value={design.collageConfig?.radius ?? 26}
                          onChange={(e) =>
                            applyDesignChange((prev) => ({
                              ...prev,
                              collageConfig: {
                                layout: prev.collageConfig?.layout ?? '2x2',
                                photos: prev.collageConfig?.photos ?? [],
                                gap: prev.collageConfig?.gap ?? 22,
                                radius: Number(e.target.value),
                                frameColor: prev.collageConfig?.frameColor ?? '#1e293b',
                              },
                            }))
                          }
                          className="w-full"
                        />
                      </label>
                      <label className="block text-xs space-y-1">
                        <span className="font-semibold">Frame</span>
                        <input
                          type="color"
                          value={design.collageConfig?.frameColor ?? '#1e293b'}
                          onChange={(e) =>
                            applyDesignChange((prev) => ({
                              ...prev,
                              collageConfig: {
                                layout: prev.collageConfig?.layout ?? '2x2',
                                photos: prev.collageConfig?.photos ?? [],
                                gap: prev.collageConfig?.gap ?? 22,
                                radius: prev.collageConfig?.radius ?? 26,
                                frameColor: e.target.value,
                              },
                            }))
                          }
                          className="h-8 w-full rounded border border-slate-200 dark:border-slate-700"
                        />
                      </label>
                    </div>

                    {(design.collageConfig?.photos.length ?? 0) > 0 && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span>Uploaded Photos</span>
                          <button
                            type="button"
                            onClick={() =>
                              applyDesignChange((prev) => ({
                                ...prev,
                                collageConfig: {
                                  layout: prev.collageConfig?.layout ?? '2x2',
                                  photos: [],
                                  gap: prev.collageConfig?.gap ?? 22,
                                  radius: prev.collageConfig?.radius ?? 26,
                                  frameColor: prev.collageConfig?.frameColor ?? '#1e293b',
                                },
                              }))
                            }
                            className="text-rose-600 hover:underline"
                          >
                            Clear All
                          </button>
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          {design.collageConfig?.photos.map((src, idx) => (
                            <div
                              key={idx}
                              className="relative aspect-square rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700"
                            >
                              <img src={src} alt={`Slot ${idx + 1}`} className="h-full w-full object-cover" />
                              <button
                                type="button"
                                aria-label={`Remove collage photo ${idx + 1}`}
                                onClick={() =>
                                  applyDesignChange((prev) => ({
                                    ...prev,
                                    collageConfig: {
                                      layout: prev.collageConfig?.layout ?? '2x2',
                                      photos: (prev.collageConfig?.photos ?? []).filter(
                                        (_, i) => i !== idx
                                      ),
                                      gap: prev.collageConfig?.gap ?? 22,
                                      radius: prev.collageConfig?.radius ?? 26,
                                      frameColor: prev.collageConfig?.frameColor ?? '#1e293b',
                                    },
                                  }))
                                }
                                className="absolute top-1 right-1 rounded-full bg-slate-950/80 p-1 text-white"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {(toolId === '4k-hd-wallpaper-creator' ||
                  toolId === 'phone-wallpaper-maker' ||
                  toolId === 'desktop-wallpaper-maker') && (
                  <div className="space-y-4">
                    <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {toolId === '4k-hd-wallpaper-creator'
                        ? 'Select a true 4K (3840×2160 or 2160×3840) or HD resolution below, then customize backgrounds, textures, and text.'
                        : toolId === 'phone-wallpaper-maker'
                        ? 'Choose an iPhone or Android screen size and inspect lock-screen clearance with the Phone Mockup preview.'
                        : 'Select Full HD, QHD, Laptop Retina, or Ultrawide 21:9 aspect ratios and preview in the Desktop Monitor frame.'}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {DIMENSION_PRESETS.filter((p) =>
                        toolId === 'phone-wallpaper-maker'
                          ? p.device === 'Android' || p.device === 'iPhone'
                          : toolId === 'desktop-wallpaper-maker'
                          ? p.device === 'Desktop' ||
                            p.device === 'Laptop' ||
                            p.device === 'Ultrawide' ||
                            p.id === 'desktop-4k'
                          : p.device === '4K' || p.device === 'Desktop' || p.device === 'Android'
                      ).map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            applyDesignChange((prev) => ({
                              ...prev,
                              presetId: preset.id,
                              width: preset.width,
                              height: preset.height,
                            }));
                            if (preset.id === 'desktop-4k') setExportTarget('4k-landscape');
                            else if (preset.id === 'portrait-4k') setExportTarget('4k-portrait');
                            else setExportTarget('native');
                          }}
                          className={`rounded-xl border p-2.5 text-left text-xs transition ${
                            design.width === preset.width && design.height === preset.height
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                          }`}
                        >
                          <div className="font-bold truncate">{preset.label}</div>
                          <div className="text-[11px] font-mono tabular-nums opacity-80">
                            {preset.width} × {preset.height}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {toolId === 'free-wallpapers' && (
                  <div className="space-y-3">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Quick Starter Templates
                    </span>
                    <div className="grid gap-2">
                      {WALLPAPER_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => applyDesignChange(() => cloneWallpaperDesign(tpl.design))}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-left hover:border-blue-500 flex items-center gap-3"
                        >
                          <div
                            className="h-9 w-9 rounded-lg shrink-0"
                            style={{
                              background: `linear-gradient(135deg, ${tpl.previewColors[0]}, ${tpl.previewColors[1]}, ${tpl.previewColors[2]})`,
                            }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{tpl.name}</div>
                            <div className="text-[11px] text-slate-500 truncate">{tpl.subtitle}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: SIZE & DIMENSIONS */}
            {activeTab === 'size' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Canvas Dimensions</span>
                  <button
                    type="button"
                    onClick={() =>
                      applyDesignChange((prev) => ({
                        ...prev,
                        width: prev.height,
                        height: prev.width,
                        presetId: 'custom',
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold hover:border-blue-500"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" /> Swap Portrait / Landscape
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-xs space-y-1">
                    <span className="font-semibold">Width (px)</span>
                    <input
                      type="number"
                      min={200}
                      max={4096}
                      value={design.width}
                      onChange={(e) =>
                        applyDesignChange((prev) => ({
                          ...prev,
                          width: Math.min(4096, Math.max(200, Number(e.target.value) || 1080)),
                          presetId: 'custom',
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-xs"
                    />
                  </label>
                  <label className="block text-xs space-y-1">
                    <span className="font-semibold">Height (px)</span>
                    <input
                      type="number"
                      min={200}
                      max={4096}
                      value={design.height}
                      onChange={(e) =>
                        applyDesignChange((prev) => ({
                          ...prev,
                          height: Math.min(4096, Math.max(200, Number(e.target.value) || 1920)),
                          presetId: 'custom',
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-xs"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {DIMENSION_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        applyDesignChange((prev) => ({
                          ...prev,
                          presetId: preset.id,
                          width: preset.width,
                          height: preset.height,
                        }))
                      }
                      className={`rounded-xl border p-2.5 text-left text-xs transition ${
                        design.width === preset.width && design.height === preset.height
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                      }`}
                    >
                      <div className="font-bold truncate">{preset.label}</div>
                      <div className="text-[11px] font-mono tabular-nums opacity-80">
                        {preset.width} × {preset.height}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: BACKGROUND */}
            {activeTab === 'background' && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'gradient', label: 'Gradient' },
                      { id: 'solid', label: 'Solid Color' },
                      { id: 'pattern', label: 'Pattern' },
                      { id: 'artwork', label: 'Artwork' },
                      { id: 'photo', label: 'Photo' },
                      { id: 'transparent', label: 'Transparent' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() =>
                        applyDesignChange((prev) => ({
                          ...prev,
                          bgMode: mode.id,
                        }))
                      }
                      className={`rounded-xl border px-2.5 py-2 text-xs font-semibold ${
                        design.bgMode === mode.id
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                {design.bgMode === 'solid' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {SOLID_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          aria-label={`Solid color ${hex}`}
                          onClick={() =>
                            applyDesignChange((prev) => ({ ...prev, solidColor: hex }))
                          }
                          className={`h-8 w-8 rounded-lg border ${
                            design.solidColor === hex
                              ? 'ring-2 ring-blue-500 border-white'
                              : 'border-slate-300 dark:border-slate-700'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <label className="flex items-center justify-between text-xs font-semibold">
                      <span>Custom Color</span>
                      <input
                        type="color"
                        value={design.solidColor}
                        onChange={(e) =>
                          applyDesignChange((prev) => ({ ...prev, solidColor: e.target.value }))
                        }
                        className="h-8 w-16 rounded border border-slate-200 dark:border-slate-700"
                      />
                    </label>
                  </div>
                )}

                {design.bgMode === 'gradient' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2">
                      <label className="block text-[11px] font-semibold space-y-1">
                        <span>Start</span>
                        <input
                          type="color"
                          value={design.gradientStart}
                          onChange={(e) =>
                            applyDesignChange((prev) => ({ ...prev, gradientStart: e.target.value }))
                          }
                          className="h-8 w-full rounded"
                        />
                      </label>
                      <label className="block text-[11px] font-semibold space-y-1">
                        <span>Middle</span>
                        <input
                          type="color"
                          value={design.gradientMid}
                          onChange={(e) =>
                            applyDesignChange((prev) => ({ ...prev, gradientMid: e.target.value }))
                          }
                          className="h-8 w-full rounded"
                        />
                      </label>
                      <label className="block text-[11px] font-semibold space-y-1">
                        <span>End</span>
                        <input
                          type="color"
                          value={design.gradientEnd}
                          onChange={(e) =>
                            applyDesignChange((prev) => ({ ...prev, gradientEnd: e.target.value }))
                          }
                          className="h-8 w-full rounded"
                        />
                      </label>
                    </div>
                    <label className="block text-xs space-y-1">
                      <span className="font-semibold flex justify-between">
                        <span>Angle</span>
                        <span className="font-mono">{design.gradientAngle}°</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        value={design.gradientAngle}
                        onChange={(e) =>
                          applyDesignChange((prev) => ({
                            ...prev,
                            gradientAngle: Number(e.target.value),
                          }))
                        }
                        className="w-full"
                      />
                    </label>
                  </div>
                )}

                {design.bgMode === 'transparent' && (
                  <p className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs text-slate-600 dark:text-slate-300">
                    Transparent background active. Export as <strong>PNG</strong> or{' '}
                    <strong>WebP</strong> to preserve alpha transparency. (JPG exports use a solid
                    fallback.)
                  </p>
                )}

                <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-blue-400 dark:border-blue-700 bg-blue-50/50 dark:bg-blue-950/30 px-4 py-3 text-xs font-semibold text-blue-700 dark:text-blue-300 cursor-pointer">
                  <ImagePlus className="h-4 w-4" />
                  <span>Upload Personal Background Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleUploadBackgroundPhoto(e)}
                    className="hidden"
                  />
                </label>

                {design.bgMode === 'photo' && design.photoDataUrl && (
                  <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">Crop Fit</span>
                      <div className="flex gap-1">
                        {(['cover', 'contain'] as const).map((cm) => (
                          <button
                            key={cm}
                            type="button"
                            onClick={() =>
                              applyDesignChange((prev) => ({ ...prev, photoCropMode: cm }))
                            }
                            className={`rounded-lg border px-2.5 py-1 capitalize font-semibold ${
                              design.photoCropMode === cm
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {cm}
                          </button>
                        ))}
                      </div>
                    </div>
                    <label className="block text-xs space-y-1">
                      <span className="font-semibold">Photo Zoom ({design.photoScale.toFixed(2)}x)</span>
                      <input
                        type="range"
                        min={0.5}
                        max={2.4}
                        step={0.05}
                        value={design.photoScale}
                        onChange={(e) =>
                          applyDesignChange((prev) => ({
                            ...prev,
                            photoScale: Number(e.target.value),
                          }))
                        }
                        className="w-full"
                      />
                    </label>
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: EFFECTS & COLOR ADJUSTMENTS */}
            {activeTab === 'effects' && (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs space-y-1">
                    <span className="font-semibold flex justify-between">
                      <span>Brightness</span>
                      <span className="font-mono">{design.photoBrightness}%</span>
                    </span>
                    <input
                      type="range"
                      min={50}
                      max={160}
                      value={design.photoBrightness}
                      onChange={(e) =>
                        applyDesignChange((prev) => ({
                          ...prev,
                          photoBrightness: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </label>
                  <label className="block text-xs space-y-1">
                    <span className="font-semibold flex justify-between">
                      <span>Contrast</span>
                      <span className="font-mono">{design.photoContrast}%</span>
                    </span>
                    <input
                      type="range"
                      min={50}
                      max={160}
                      value={design.photoContrast}
                      onChange={(e) =>
                        applyDesignChange((prev) => ({
                          ...prev,
                          photoContrast: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </label>
                  <label className="block text-xs space-y-1">
                    <span className="font-semibold flex justify-between">
                      <span>Saturation</span>
                      <span className="font-mono">{design.photoSaturation ?? 100}%</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={200}
                      value={design.photoSaturation ?? 100}
                      onChange={(e) =>
                        applyDesignChange((prev) => ({
                          ...prev,
                          photoSaturation: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </label>
                  <label className="block text-xs space-y-1">
                    <span className="font-semibold flex justify-between">
                      <span>Background Blur</span>
                      <span className="font-mono">{design.photoBlur}px</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={30}
                      value={design.photoBlur}
                      onChange={(e) =>
                        applyDesignChange((prev) => ({
                          ...prev,
                          photoBlur: Number(e.target.value),
                        }))
                      }
                      className="w-full"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-semibold">Color Filter</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(['none', 'vivid', 'mono', 'sepia', 'warm', 'cool'] as PhotoFilterId[]).map(
                      (pf) => (
                        <button
                          key={pf}
                          type="button"
                          onClick={() =>
                            applyDesignChange((prev) => ({ ...prev, photoFilter: pf }))
                          }
                          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold capitalize ${
                            design.photoFilter === pf
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : 'border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          {pf}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                  <span className="text-xs font-semibold">Texture Overlay</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      ['none', 'vignette', 'glow', 'grid', 'grain', 'bokeh'] as OverlayTextureId[]
                    ).map((ov) => (
                      <button
                        key={ov}
                        type="button"
                        onClick={() =>
                          applyDesignChange((prev) => ({
                            ...prev,
                            overlayType: ov,
                            overlayOpacity: prev.overlayOpacity || 35,
                          }))
                        }
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold capitalize ${
                          design.overlayType === ov
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {ov}
                      </button>
                    ))}
                  </div>
                  {design.overlayType !== 'none' && (
                    <label className="block text-xs space-y-1">
                      <span className="font-semibold">
                        Overlay Opacity ({design.overlayOpacity}%)
                      </span>
                      <input
                        type="range"
                        min={5}
                        max={100}
                        value={design.overlayOpacity}
                        onChange={(e) =>
                          applyDesignChange((prev) => ({
                            ...prev,
                            overlayOpacity: Number(e.target.value),
                          }))
                        }
                        className="w-full"
                      />
                    </label>
                  )}
                </div>

                <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                  <span className="text-xs font-semibold">Frame & Border</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      ['none', 'solid', 'rounded', 'double', 'luxury-gold'] as BorderStyleId[]
                    ).map((bs) => (
                      <button
                        key={bs}
                        type="button"
                        onClick={() =>
                          applyDesignChange((prev) => ({ ...prev, borderStyle: bs }))
                        }
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold capitalize ${
                          design.borderStyle === bs
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {bs}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: ELEMENTS & LAYERS */}
            {activeTab === 'layers' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => addTextLayer()}
                    className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Type className="h-3.5 w-3.5" /> + Text
                  </button>
                  <label className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold cursor-pointer hover:border-blue-500">
                    <ImagePlus className="h-3.5 w-3.5 text-blue-500" /> + Photo Overlay
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleUploadImageLayer(e)}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <Shapes className="h-3 w-3" /> Add Shape
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {SHAPE_OPTIONS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => addShapeLayer(s.id)}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1 text-xs font-semibold hover:border-blue-500"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <Smile className="h-3 w-3" /> Add Sticker
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {STICKER_OPTIONS.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => addStickerLayer(st.id)}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1 text-xs font-semibold hover:border-blue-500"
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Layer List */}
                <div className="space-y-1.5 border-t border-slate-200 dark:border-slate-800 pt-3">
                  <span className="text-xs font-bold">
                    Layers ({design.layers.length}) — Drag elements directly on canvas
                  </span>
                  {design.layers.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No foreground layers yet. Add text, shapes, stickers, or photo overlays above.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {design.layers.map((layer) => {
                        const isSel = layer.id === selectedLayerId;
                        const label =
                          layer.kind === 'text'
                            ? layer.text.slice(0, 28) || 'Text'
                            : layer.kind === 'shape'
                            ? `Shape: ${layer.shapeKind}`
                            : layer.kind === 'sticker'
                            ? `Sticker: ${layer.stickerKind}`
                            : 'Photo Overlay';
                        return (
                          <button
                            key={layer.id}
                            type="button"
                            onClick={() => setSelectedLayerId(layer.id)}
                            className={`w-full rounded-xl border px-3 py-2 text-left text-xs font-semibold flex items-center justify-between ${
                              isSel
                                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
                            }`}
                          >
                            <span className="truncate">{label}</span>
                            <span className="font-mono text-[10px] opacity-70 uppercase">
                              {layer.kind}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Selected Layer Inspector */}
                {selectedLayer && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">Edit Selected Layer</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Bring layer forward"
                          onClick={() => moveSelectedLayerOrder(1)}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 hover:border-blue-500"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label="Send layer backward"
                          onClick={() => moveSelectedLayerOrder(-1)}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 hover:border-blue-500"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label="Duplicate layer"
                          onClick={duplicateSelectedLayer}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 hover:border-blue-500"
                        >
                          <CopyPlus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label="Delete layer"
                          onClick={deleteSelectedLayer}
                          className="rounded-lg border border-rose-200 dark:border-rose-900 p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    {selectedLayer.kind === 'text' && (
                      <div className="space-y-2.5">
                        <input
                          type="text"
                          value={selectedLayer.text}
                          onChange={(e) =>
                            updateSelectedLayer((l) =>
                              l.kind === 'text' ? { ...l, text: e.target.value } : l
                            )
                          }
                          aria-label="Layer text"
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <select
                            value={selectedLayer.fontFamily}
                            onChange={(e) =>
                              updateSelectedLayer((l) =>
                                l.kind === 'text' ? { ...l, fontFamily: e.target.value } : l
                              )
                            }
                            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
                          >
                            {FONT_OPTIONS.map((fo) => (
                              <option key={fo.value} value={fo.value}>
                                {fo.label}
                              </option>
                            ))}
                          </select>
                          <input
                            type="color"
                            value={selectedLayer.color}
                            onChange={(e) =>
                              updateSelectedLayer((l) =>
                                l.kind === 'text' ? { ...l, color: e.target.value } : l
                              )
                            }
                            className="h-8 w-full rounded border border-slate-200 dark:border-slate-700"
                          />
                        </div>
                        <label className="block text-xs space-y-1">
                          <span className="font-semibold">Font Size ({selectedLayer.fontSize}px)</span>
                          <input
                            type="range"
                            min={18}
                            max={180}
                            value={selectedLayer.fontSize}
                            onChange={(e) =>
                              updateSelectedLayer((l) =>
                                l.kind === 'text' ? { ...l, fontSize: Number(e.target.value) } : l
                              )
                            }
                            className="w-full"
                          />
                        </label>
                      </div>
                    )}

                    {(selectedLayer.kind === 'shape' ||
                      selectedLayer.kind === 'sticker' ||
                      selectedLayer.kind === 'image') && (
                      <div className="grid grid-cols-2 gap-2">
                        <label className="block text-xs space-y-1">
                          <span className="font-semibold">Size ({selectedLayer.size})</span>
                          <input
                            type="range"
                            min={40}
                            max={820}
                            value={selectedLayer.size}
                            onChange={(e) =>
                              updateSelectedLayer((l) =>
                                'size' in l ? { ...l, size: Number(e.target.value) } : l
                              )
                            }
                            className="w-full"
                          />
                        </label>
                        {'color' in selectedLayer && (
                          <label className="block text-xs space-y-1">
                            <span className="font-semibold">Color</span>
                            <input
                              type="color"
                              value={selectedLayer.color}
                              onChange={(e) =>
                                updateSelectedLayer((l) =>
                                  'color' in l ? { ...l, color: e.target.value } : l
                                )
                              }
                              className="h-8 w-full rounded border border-slate-200 dark:border-slate-700"
                            />
                          </label>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <label className="block text-xs space-y-1">
                        <span className="font-semibold">
                          Rotate ({selectedLayer.rotation}°)
                        </span>
                        <input
                          type="range"
                          min={-180}
                          max={180}
                          value={selectedLayer.rotation}
                          onChange={(e) =>
                            updateSelectedLayer((l) => ({
                              ...l,
                              rotation: Number(e.target.value),
                            }))
                          }
                          className="w-full"
                        />
                      </label>
                      <label className="block text-xs space-y-1">
                        <span className="font-semibold">
                          Opacity ({Math.round(selectedLayer.opacity * 100)}%)
                        </span>
                        <input
                          type="range"
                          min={0.1}
                          max={1}
                          step={0.05}
                          value={selectedLayer.opacity}
                          onChange={(e) =>
                            updateSelectedLayer((l) => ({
                              ...l,
                              opacity: Number(e.target.value),
                            }))
                          }
                          className="w-full"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 6: SAVED LIBRARY & STOCK GALLERY */}
            {activeTab === 'library' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-950 p-1">
                  <button
                    type="button"
                    onClick={() => setLibrarySubView('saved')}
                    className={`rounded-lg py-1.5 text-xs font-semibold ${
                      librarySubView === 'saved'
                        ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Saved Library ({wallpaperCreations.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setLibrarySubView('gallery')}
                    className={`rounded-lg py-1.5 text-xs font-semibold ${
                      librarySubView === 'gallery'
                        ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Stock Gallery ({WALLPAPER_CATALOG.length})
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <div className="relative flex-1 min-w-[140px]">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={librarySearch}
                      onChange={(e) => setLibrarySearch(e.target.value)}
                      placeholder="Search wallpapers..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-1.5 text-xs"
                    />
                  </div>
                  <select
                    value={libraryCategory}
                    onChange={(e) => setLibraryCategory(e.target.value)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="All">All Categories</option>
                    {WALLPAPER_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                {librarySubView === 'saved' ? (
                  <div className="space-y-3">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={favoritesOnly}
                        onChange={(e) => setFavoritesOnly(e.target.checked)}
                      />
                      Favourites Only
                    </label>

                    {filteredSavedCreations.length === 0 ? (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-500">
                        No saved wallpapers match this filter yet. Click{' '}
                        <strong>Save Project</strong> above to save your current design.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {filteredSavedCreations.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5 flex items-center gap-3"
                          >
                            {item.previewDataUrl ? (
                              <img
                                src={item.previewDataUrl}
                                alt={item.title}
                                className="h-14 w-11 rounded-lg object-cover bg-slate-900 shrink-0"
                              />
                            ) : (
                              <div className="h-14 w-11 rounded-lg bg-slate-800 shrink-0" />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold truncate">{item.title}</div>
                              <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                                {item.category} · {item.width}×{item.height}
                              </div>
                              <div className="flex flex-wrap gap-1.5 pt-1.5">
                                <button
                                  type="button"
                                  onClick={() => loadSavedCreationIntoEditor(item)}
                                  className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPreviewSavedItem(item)}
                                  className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:underline"
                                >
                                  Preview
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const { blob } = await exportDesignToBlob(
                                      item.design,
                                      'png',
                                      1
                                    );
                                    triggerBlobDownload(blob, `${slugify(item.title)}.png`);
                                  }}
                                  className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:underline"
                                >
                                  PNG
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void toggleSavedFavorite(item)}
                                  aria-label={`Favourite ${item.title}`}
                                  className={`text-[11px] font-semibold ${
                                    item.design?.isFavorite ? 'text-amber-500' : 'text-slate-400'
                                  }`}
                                >
                                  {item.design?.isFavorite ? '★' : '☆'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void deleteWallpaperCreation(item.id)}
                                  aria-label={`Delete ${item.title}`}
                                  className="text-[11px] font-semibold text-rose-500 hover:underline"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {filteredStockItems.map((item) => (
                      <StockPreviewCard
                        key={item.id}
                        item={item}
                        onPreview={setPreviewStockItem}
                        onLoadIntoEditor={loadStockItemIntoEditor}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Interactive Canvas Preview & Multi-Format Export Stage */}
        <div className="lg:col-span-7 space-y-4 min-w-0">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            {/* Stage Header */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                  {design.width} × {design.height} px
                </span>
                {' · '}
                <span>
                  {design.width === design.height
                    ? 'Square'
                    : design.height > design.width
                    ? 'Portrait'
                    : 'Landscape'}
                </span>
                {canvasIsTrue4K && (
                  <>
                    {' · '}
                    <span className="font-semibold text-blue-600 dark:text-blue-400">True 4K</span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {design.animation?.enabled && (
                  <button
                    type="button"
                    onClick={() => setIsPlayingAnim((p) => !p)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold hover:border-blue-500"
                  >
                    {isPlayingAnim ? (
                      <>
                        <Pause className="h-3.5 w-3.5" /> Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" /> Play
                      </>
                    )}
                  </button>
                )}

                {(
                  [
                    { id: 'none', label: 'Canvas', icon: Maximize2 },
                    { id: 'phone', label: 'Phone', icon: Smartphone },
                    { id: 'desktop', label: 'Desktop', icon: Monitor },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMockupMode(m.id)}
                      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
                        mockupMode === m.id
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Canvas Stage with Optional Phone / Desktop Mockup */}
            <div className="rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 sm:p-6 flex items-center justify-center min-h-[340px]">
              {mockupMode === 'phone' ? (
                <div className="rounded-[2.2rem] border-[7px] border-slate-800 bg-slate-900 p-2 shadow-2xl max-w-[270px] w-full">
                  <div className="relative overflow-hidden rounded-[1.6rem] bg-slate-950">
                    <div className="pointer-events-none absolute top-2.5 inset-x-0 z-10 flex flex-col items-center text-white drop-shadow">
                      <div className="h-3.5 w-16 rounded-full bg-slate-950/90 mb-2" />
                      <div className="font-display text-3xl font-bold tracking-tight tabular-nums">
                        09:41
                      </div>
                      <div className="text-[10px] opacity-80">Friday, October 24</div>
                    </div>
                    <canvas
                      ref={canvasRef}
                      onPointerDown={handleCanvasPointerDown}
                      onPointerMove={handleCanvasPointerMove}
                      onPointerUp={handleCanvasPointerUp}
                      className="w-full h-auto block cursor-grab active:cursor-grabbing"
                    />
                  </div>
                </div>
              ) : mockupMode === 'desktop' ? (
                <div className="w-full max-w-xl flex flex-col items-center">
                  <div className="w-full rounded-2xl border-[8px] border-slate-800 bg-slate-950 overflow-hidden shadow-2xl relative">
                    <canvas
                      ref={canvasRef}
                      onPointerDown={handleCanvasPointerDown}
                      onPointerMove={handleCanvasPointerMove}
                      onPointerUp={handleCanvasPointerUp}
                      className="w-full h-auto block cursor-grab active:cursor-grabbing"
                    />
                    <div className="pointer-events-none absolute bottom-0 inset-x-0 h-5 bg-slate-950/75 backdrop-blur-sm border-t border-white/10 flex items-center justify-center gap-2">
                      <span className="h-2 w-2 rounded-sm bg-blue-400" />
                      <span className="h-2 w-2 rounded-sm bg-slate-300/70" />
                      <span className="h-2 w-2 rounded-sm bg-slate-300/70" />
                    </div>
                  </div>
                  <div className="h-6 w-12 bg-slate-700" />
                  <div className="h-2 w-32 rounded-full bg-slate-800" />
                </div>
              ) : (
                <div
                  className={`relative rounded-xl overflow-hidden shadow-xl ${
                    design.bgMode === 'transparent'
                      ? 'bg-[radial-gradient(#475569_1px,transparent_1px)] [background-size:14px_14px] bg-slate-900'
                      : ''
                  }`}
                >
                  <canvas
                    ref={canvasRef}
                    onPointerDown={handleCanvasPointerDown}
                    onPointerMove={handleCanvasPointerMove}
                    onPointerUp={handleCanvasPointerUp}
                    className="max-h-[500px] max-w-full w-auto h-auto block cursor-grab active:cursor-grabbing"
                  />
                </div>
              )}
            </div>

            {/* Export Controls Bar */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/80 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-100">
                  Export Wallpaper
                </span>
                <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  Output: {resolvedExportDims.width} × {resolvedExportDims.height} px
                  {exportIsTrue4K ? ' · True 4K UHD' : ''}
                </span>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <select
                  value={exportFormat}
                  onChange={(e) => setExportFormat(e.target.value as 'png' | 'jpeg' | 'webp')}
                  aria-label="Export image format"
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
                >
                  <option value="png">PNG (Lossless / Transparent)</option>
                  <option value="jpeg">JPG (Compact Photo)</option>
                  <option value="webp">WebP (Modern / Transparent)</option>
                </select>

                <select
                  value={exportTarget}
                  onChange={(e) => setExportTarget(e.target.value as ExportResolutionTarget)}
                  aria-label="Export resolution"
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
                >
                  <option value="native">
                    Canvas Native ({design.width}×{design.height})
                  </option>
                  <option value="fhd">Full HD (1920px+)</option>
                  <option value="4k-landscape">True 4K UHD (3840×2160)</option>
                  <option value="4k-portrait">True 4K Portrait (2160×3840)</option>
                </select>

                <button
                  type="button"
                  onClick={() => void handleExportStatic()}
                  disabled={exportBusy}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  {exportBusy
                    ? 'Exporting...'
                    : `Download ${exportFormat === 'jpeg' ? 'JPG' : exportFormat.toUpperCase()}`}
                </button>
              </div>

              {(toolId === 'live-wallpaper-creator' || design.animation?.enabled) && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => void handleExportGif()}
                    disabled={gifBusyPct !== null}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500 bg-blue-600/10 px-3.5 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-600 hover:text-white transition"
                  >
                    <Film className="h-3.5 w-3.5" />
                    {gifBusyPct !== null ? `Encoding GIF (${gifBusyPct}%)...` : 'Export Animated GIF'}
                  </button>

                  {videoSupport.supported && videoSupport.extension ? (
                    <button
                      type="button"
                      onClick={() => void handleExportVideo()}
                      disabled={videoBusyPct !== null}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-600/10 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white transition"
                    >
                      <Film className="h-3.5 w-3.5" />
                      {videoBusyPct !== null
                        ? `Recording Video (${videoBusyPct}%)...`
                        : `Export ${videoSupport.extension.toUpperCase()} Video`}
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-500">
                      MediaRecorder video encoding unsupported in this browser; Animated GIF export is active.
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Saved Creation Preview Lightbox */}
      {previewSavedItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="rounded-2xl border border-slate-700 bg-slate-900 max-w-lg w-full p-5 space-y-4 text-slate-100">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base truncate">{previewSavedItem.title}</h3>
              <button
                type="button"
                onClick={() => setPreviewSavedItem(null)}
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {previewSavedItem.previewDataUrl && (
              <img
                src={previewSavedItem.previewDataUrl}
                alt={previewSavedItem.title}
                className="max-h-[420px] mx-auto rounded-xl object-contain"
              />
            )}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  loadSavedCreationIntoEditor(previewSavedItem);
                  setPreviewSavedItem(null);
                }}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Open & Edit in Studio
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stock Gallery Preview Lightbox */}
      {previewStockItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="rounded-2xl border border-slate-700 bg-slate-900 max-w-xl w-full p-5 space-y-4 text-slate-100">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-base">{previewStockItem.title}</h3>
                <p className="text-xs text-slate-400">
                  {previewStockItem.category} · {previewStockItem.defaultWidth}×
                  {previewStockItem.defaultHeight}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewStockItem(null)}
                aria-label="Close stock preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {previewStockItem.sourceType === 'asset' && previewStockItem.assetSrc ? (
              <img
                src={previewStockItem.assetSrc}
                alt={previewStockItem.title}
                className="max-h-[420px] mx-auto rounded-xl object-contain"
              />
            ) : (
              <canvas ref={modalCanvasRef} className="max-h-[420px] mx-auto rounded-xl" />
            )}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={async () => {
                  const blob = await exportGalleryItemToBlob(
                    previewStockItem,
                    previewStockItem.defaultWidth,
                    previewStockItem.defaultHeight,
                    'png'
                  );
                  triggerBlobDownload(blob, `${slugify(previewStockItem.title)}.png`);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" /> Download PNG
              </button>
              <button
                type="button"
                onClick={() => {
                  loadStockItemIntoEditor(previewStockItem);
                  setPreviewStockItem(null);
                }}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Customize on Canvas
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
