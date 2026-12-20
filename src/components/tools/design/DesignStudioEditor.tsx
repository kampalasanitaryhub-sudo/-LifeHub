import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileDown,
  FolderOpen,
  Grid,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Plus,
  Printer,
  Redo2,
  RotateCcw,
  Save,
  Shapes,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CanvasBackground,
  CanvasBackgroundMode,
  DesignElement,
  DesignGuideMode,
  DesignPage,
  DesignTemplateCategory,
  GraphicDesignStudioToolId,
  ShapeKind,
  StickerId,
} from '../../../types/graphicDesign';
import { DESIGN_TEMPLATE_CATEGORIES } from '../../../types/graphicDesign';
import {
  CANVAS_SIZE_PRESETS,
  cloneDesignPages,
  collectQuickFields,
  createPlaceholderImageElement,
  DESIGN_TEMPLATES,
  getDefaultTemplateForTool,
  getTemplateById,
} from '../../../tools/designTemplates';
import { DESIGN_BACKDROPS } from '../../../tools/designBackdrops';
import {
  DESIGN_FONT_OPTIONS,
  exportDesignPagesToPdfBytes,
  exportDesignPageToBlob,
  exportDesignPageToSvg,
  exportPagesToZipBlob,
  renderCompactThumbnailDataUrl,
  renderDesignPageToCanvas,
  STICKER_CATALOG,
} from '../../../utils/graphicDesignRenderer';
import { consumePendingDesignLaunch } from '../../../utils/graphicDesignStorage';
import { useWorkspace } from '../../../context/WorkspaceContext';

type InspectorTab = 'quick' | 'templates' | 'elements' | 'background' | 'style';

interface DragSession {
  mode: 'move' | 'resize' | 'rotate';
  elementId: string;
  startClientX: number;
  startClientY: number;
  origX: number;
  origY: number;
  origW: number;
  origH: number;
  origRot: number;
  centerClientX: number;
  centerClientY: number;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function slugify(val: string): string {
  return (
    val
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'lifehub-design'
  );
}

export const DesignStudioEditor: React.FC<{ toolId: GraphicDesignStudioToolId }> = ({ toolId }) => {
  const { graphicDesigns, saveGraphicDesign, savedColorPalettes } = useWorkspace();

  const defaultTemplate = useMemo(() => getDefaultTemplateForTool(toolId), [toolId]);

  const [projectId, setProjectId] = useState<string>(() => `gd_${toolId}_${Date.now()}`);
  const [projectTitle, setProjectTitle] = useState<string>(defaultTemplate.name);
  const [projectCategory, setProjectCategory] = useState<DesignTemplateCategory>(
    defaultTemplate.category
  );
  const [pages, setPages] = useState<DesignPage[]>(() => cloneDesignPages(defaultTemplate.pages));
  const [activePageIdx, setActivePageIdx] = useState<number>(0);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(
    () => defaultTemplate.pages[0]?.elements[0]?.id ?? null
  );

  const [historyPast, setHistoryPast] = useState<DesignPage[][]>([]);
  const [historyFuture, setHistoryFuture] = useState<DesignPage[][]>([]);

  const [activeTab, setActiveTab] = useState<InspectorTab>('quick');
  const [templateFilterCat, setTemplateFilterCat] = useState<'all' | DesignTemplateCategory>('all');
  const [templateSearch, setTemplateSearch] = useState('');

  const [showGuides, setShowGuides] = useState<boolean>(true);
  const [zoomMode, setZoomMode] = useState<'fit' | 0.5 | 0.75 | 1>('fit');
  const [bannerPreviewDevice, setBannerPreviewDevice] = useState<'full' | 'desktop' | 'mobile'>('full');
  const [exportFormat, setExportFormat] = useState<'png' | 'jpeg' | 'pdf' | 'svg'>(
    toolId === 'logo-maker' ? 'svg' : 'png'
  );
  const [exportBusy, setExportBusy] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveDone, setSaveDone] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [snapGuide, setSnapGuide] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });

  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragSessionRef = useRef<DragSession | null>(null);
  const [stageScale, setStageScale] = useState<number>(0.2);
  const pagesRef = useRef<DesignPage[]>(pages);
  pagesRef.current = pages;

  // Reset / load pending launch when toolId changes
  useEffect(() => {
    const pending = consumePendingDesignLaunch(toolId);
    if (pending?.projectId) {
      const saved = graphicDesigns.find((d) => d.id === pending.projectId);
      if (saved && saved.pages.length > 0) {
        setProjectId(saved.id);
        setProjectTitle(saved.title);
        setProjectCategory(saved.category);
        setPages(cloneDesignPages(saved.pages));
        setActivePageIdx(0);
        setSelectedElementId(saved.pages[0]?.elements[0]?.id ?? null);
        setHistoryPast([]);
        setHistoryFuture([]);
        return;
      }
    }

    if (pending?.templateId) {
      const tpl = getTemplateById(pending.templateId);
      if (tpl) {
        setProjectId(`gd_${toolId}_${Date.now()}`);
        setProjectTitle(tpl.name);
        setProjectCategory(tpl.category);
        setPages(cloneDesignPages(tpl.pages));
        setActivePageIdx(0);
        setSelectedElementId(tpl.pages[0]?.elements[0]?.id ?? null);
        setHistoryPast([]);
        setHistoryFuture([]);
        return;
      }
    }

    const def = getDefaultTemplateForTool(toolId);
    setProjectId(`gd_${toolId}_${Date.now()}`);
    setProjectTitle(def.name);
    setProjectCategory(def.category);
    setPages(cloneDesignPages(def.pages));
    setActivePageIdx(0);
    setSelectedElementId(def.pages[0]?.elements[0]?.id ?? null);
    setHistoryPast([]);
    setHistoryFuture([]);
    setExportFormat(toolId === 'logo-maker' ? 'svg' : 'png');
    setBannerPreviewDevice('full');
  }, [toolId, graphicDesigns]);

  const activePage = pages[activePageIdx] || pages[0];
  const selectedElement = useMemo(
    () => activePage?.elements.find((el) => el.id === selectedElementId) ?? null,
    [activePage, selectedElementId]
  );

  // Switch automatically to Style inspector if user clicks a canvas item while on Elements tab
  const pushHistoryAndSetPages = useCallback((updater: (prev: DesignPage[]) => DesignPage[]) => {
    setPages((prev) => {
      const next = updater(prev);
      setHistoryPast((past) => [...past.slice(-24), cloneDesignPages(prev)]);
      setHistoryFuture([]);
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setHistoryFuture((fut) => [cloneDesignPages(pagesRef.current), ...fut.slice(0, 24)]);
      setPages(cloneDesignPages(previous));
      return past.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistoryFuture((fut) => {
      if (fut.length === 0) return fut;
      const [next, ...rest] = fut;
      setHistoryPast((past) => [...past.slice(-24), cloneDesignPages(pagesRef.current)]);
      setPages(cloneDesignPages(next));
      return rest;
    });
  }, []);

  const handleResetTemplate = () => {
    const def = getDefaultTemplateForTool(toolId);
    pushHistoryAndSetPages(() => cloneDesignPages(def.pages));
    setProjectTitle(def.name);
    setActivePageIdx(0);
    setSelectedElementId(def.pages[0]?.elements[0]?.id ?? null);
    setStatusNote('Reset canvas to starter template.');
  };

  // Compute responsive display scale inside stage wrapper
  useEffect(() => {
    if (!activePage) return;
    const computeScale = () => {
      if (zoomMode !== 'fit') {
        setStageScale(zoomMode);
        return;
      }
      const container = stageContainerRef.current;
      const viewportLimit = typeof window !== 'undefined' ? Math.max(200, window.innerWidth - 48) : 560;
      const containerLimit = container ? Math.max(200, container.clientWidth - 36) : viewportLimit;
      const maxW = Math.min(containerLimit, viewportLimit);
      const maxH = typeof window !== 'undefined' && window.innerWidth < 640 ? 400 : 540;
      const fitScale = Math.min(maxW / activePage.width, maxH / activePage.height, 1);
      setStageScale(Math.max(0.11, fitScale));
    };
    computeScale();
    window.addEventListener('resize', computeScale);
    const containerEl = stageContainerRef.current;
    const observer =
      typeof ResizeObserver !== 'undefined' && containerEl
        ? new ResizeObserver(() => computeScale())
        : null;
    if (observer && containerEl) observer.observe(containerEl);
    return () => {
      window.removeEventListener('resize', computeScale);
      observer?.disconnect();
    };
  }, [activePage, zoomMode]);

  // Render live canvas preview
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activePage) return;
    let cancelled = false;
    (async () => {
      await renderDesignPageToCanvas(canvas, activePage, {
        scale: 1,
        includeGuides: showGuides,
      });
      if (cancelled) return;
    })();
    return () => {
      cancelled = true;
    };
  }, [activePage, showGuides]);

  // Update helpers without polluting undo on every keystroke unless structural
  const updateActivePage = useCallback(
    (updater: (page: DesignPage) => DesignPage, recordHistory = true) => {
      const apply = (prev: DesignPage[]) =>
        prev.map((pg, idx) => (idx === activePageIdx ? updater(pg) : pg));
      if (recordHistory) pushHistoryAndSetPages(apply);
      else setPages(apply);
    },
    [activePageIdx, pushHistoryAndSetPages]
  );

  const updateElement = useCallback(
    (elementId: string, patch: Partial<DesignElement>, recordHistory = false) => {
      updateActivePage(
        (pg) => ({
          ...pg,
          elements: pg.elements.map((el) =>
            el.id === elementId ? ({ ...el, ...patch } as DesignElement) : el
          ),
        }),
        recordHistory
      );
    },
    [updateActivePage]
  );

  const updateBackground = (patch: Partial<CanvasBackground>) => {
    updateActivePage(
      (pg) => ({ ...pg, background: { ...pg.background, ...patch } }),
      true
    );
  };

  // Drag / Resize / Rotate interactive canvas pointer handlers
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || !activePage) return;
      const dx = (e.clientX - session.startClientX) / stageScale;
      const dy = (e.clientY - session.startClientY) / stageScale;

      if (session.mode === 'move') {
        let nextX = Math.round(session.origX + dx);
        let nextY = Math.round(session.origY + dy);
        const centerElX = nextX + session.origW / 2;
        const centerElY = nextY + session.origH / 2;
        const snapThreshold = 14;
        const snappedX = Math.abs(centerElX - activePage.width / 2) < snapThreshold;
        const snappedY = Math.abs(centerElY - activePage.height / 2) < snapThreshold;
        if (snappedX) nextX = Math.round(activePage.width / 2 - session.origW / 2);
        if (snappedY) nextY = Math.round(activePage.height / 2 - session.origH / 2);
        setSnapGuide({ x: snappedX, y: snappedY });
        updateElement(session.elementId, { x: nextX, y: nextY }, false);
      } else if (session.mode === 'resize') {
        const nextW = Math.max(36, Math.round(session.origW + dx));
        const nextH = Math.max(24, Math.round(session.origH + dy));
        updateElement(session.elementId, { width: nextW, height: nextH }, false);
      } else if (session.mode === 'rotate') {
        const angleRad = Math.atan2(
          e.clientY - session.centerClientY,
          e.clientX - session.centerClientX
        );
        const deg = Math.round(((angleRad * 180) / Math.PI + 90 + 360) % 360);
        updateElement(session.elementId, { rotation: deg }, false);
      }
    };

    const onPointerUp = () => {
      if (dragSessionRef.current) {
        dragSessionRef.current = null;
        setSnapGuide({ x: false, y: false });
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [activePage, stageScale, updateElement]);

  const startDrag = (
    e: React.PointerEvent,
    el: DesignElement,
    mode: 'move' | 'resize' | 'rotate'
  ) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedElementId(el.id);

    // Record undo snapshot before gesture
    setHistoryPast((past) => [...past.slice(-24), cloneDesignPages(pagesRef.current)]);
    setHistoryFuture([]);

    const canvasRect = canvasRef.current?.getBoundingClientRect();
    const centerClientX = canvasRect
      ? canvasRect.left + (el.x + el.width / 2) * stageScale
      : e.clientX;
    const centerClientY = canvasRect
      ? canvasRect.top + (el.y + el.height / 2) * stageScale
      : e.clientY;

    dragSessionRef.current = {
      mode,
      elementId: el.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.width,
      origH: el.height,
      origRot: el.rotation || 0,
      centerClientX,
      centerClientY,
    };
  };

  // Element addition helpers
  const addTextElement = (variant: 'heading' | 'body' | 'badge') => {
    if (!activePage) return;
    const w = activePage.width;
    const h = activePage.height;
    const isDarkBg =
      activePage.background.mode === 'solid' &&
      ['#FFFFFF', '#FAF7F2', '#F8FAFC', '#FCFBF7', '#ECFDF5', '#FFF7ED'].includes(
        activePage.background.solidColor.toUpperCase()
      );
    const defaultCol = variant === 'badge' ? '#FFFFFF' : isDarkBg ? '#0F172A' : '#FFFFFF';
    const newEl: DesignElement = {
      id: `txt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      type: 'text',
      name: variant === 'heading' ? 'Heading' : variant === 'badge' ? 'Pill Badge' : 'Body Text',
      text: variant === 'heading' ? 'YOUR HEADLINE' : variant === 'badge' ? 'LIMITED OFFER' : 'Add your custom details here',
      x: Math.round(w * 0.15),
      y: Math.round(h * 0.42),
      width: Math.round(w * 0.7),
      height: variant === 'heading' ? 120 : 80,
      rotation: 0,
      opacity: 1,
      fontFamily: variant === 'heading' ? '"Plus Jakarta Sans", sans-serif' : '"DM Sans", sans-serif',
      fontSize: variant === 'heading' ? Math.round(w * 0.065) : Math.round(w * 0.032),
      fontWeight: variant === 'heading' ? 800 : 600,
      fontStyle: 'normal',
      color: defaultCol,
      align: 'center',
      lineHeight: 1.2,
      letterSpacing: 0,
      backgroundColor: variant === 'badge' ? '#2563EB' : undefined,
      backgroundPadding: variant === 'badge' ? 16 : undefined,
      borderRadius: variant === 'badge' ? 28 : undefined,
      visible: true,
    };
    updateActivePage((pg) => ({ ...pg, elements: [...pg.elements, newEl] }), true);
    setSelectedElementId(newEl.id);
    setActiveTab('style');
  };

  const addShapeElement = (shapeKind: ShapeKind) => {
    if (!activePage) return;
    const w = activePage.width;
    const h = activePage.height;
    const size = Math.round(Math.min(w, h) * 0.25);
    const isLine = shapeKind === 'line';
    const isFrame = shapeKind === 'frame' || shapeKind === 'double-frame';
    const newEl: DesignElement = {
      id: `shp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      type: 'shape',
      name: shapeKind.replace('-', ' '),
      shapeKind,
      x: isFrame ? Math.round(w * 0.06) : Math.round((w - size) / 2),
      y: isFrame ? Math.round(h * 0.06) : Math.round((h - size) / 2),
      width: isFrame ? Math.round(w * 0.88) : isLine ? Math.round(w * 0.45) : size,
      height: isFrame ? Math.round(h * 0.88) : isLine ? 8 : shapeKind === 'pill' ? Math.round(size * 0.36) : size,
      rotation: 0,
      opacity: 1,
      fill: isFrame ? 'transparent' : '#3B82F6',
      strokeColor: isFrame ? '#F59E0B' : 'transparent',
      strokeWidth: isFrame ? 5 : 0,
      borderRadius: 24,
      visible: true,
    };
    updateActivePage((pg) => ({ ...pg, elements: [...pg.elements, newEl] }), true);
    setSelectedElementId(newEl.id);
    setActiveTab('style');
  };

  const addStickerElement = (stickerId: StickerId, label: string) => {
    if (!activePage) return;
    const w = activePage.width;
    const h = activePage.height;
    const size = Math.round(Math.min(w, h) * 0.22);
    const newEl: DesignElement = {
      id: `stk_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      type: 'sticker',
      name: label,
      stickerId,
      x: Math.round((w - size) / 2),
      y: Math.round((h - size) / 2),
      width: size,
      height: size,
      rotation: 0,
      opacity: 1,
      color: '#3B82F6',
      secondaryColor: '#F59E0B',
      visible: true,
    };
    updateActivePage((pg) => ({ ...pg, elements: [...pg.elements, newEl] }), true);
    setSelectedElementId(newEl.id);
    setActiveTab('style');
  };

  const handleUploadImageElement = (file: File) => {
    if (!activePage || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (!dataUrl) return;
      const el = createPlaceholderImageElement(dataUrl, activePage.width, activePage.height);
      el.name = file.name.slice(0, 32);
      updateActivePage((pg) => ({ ...pg, elements: [...pg.elements, el] }), true);
      setSelectedElementId(el.id);
      setActiveTab('style');
      setStatusNote(`Added image "${file.name}" — drag or resize on canvas.`);
    };
    reader.readAsDataURL(file);
  };

  const handleUploadBackgroundPhoto = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (dataUrl) {
        updateBackground({ mode: 'image', imageSrc: dataUrl, scrimOpacity: 40 });
      }
    };
    reader.readAsDataURL(file);
  };

  const moveLayer = (elementId: string, dir: 'up' | 'down') => {
    updateActivePage((pg) => {
      const idx = pg.elements.findIndex((e) => e.id === elementId);
      if (idx === -1) return pg;
      const targetIdx = dir === 'up' ? idx + 1 : idx - 1;
      if (targetIdx < 0 || targetIdx >= pg.elements.length) return pg;
      const copy = [...pg.elements];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return { ...pg, elements: copy };
    }, true);
  };

  const duplicateSelected = () => {
    if (!selectedElement || !activePage) return;
    const clone: DesignElement = {
      ...selectedElement,
      id: `el_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: `${selectedElement.name} Copy`,
      x: selectedElement.x + 28,
      y: selectedElement.y + 28,
    };
    updateActivePage((pg) => ({ ...pg, elements: [...pg.elements, clone] }), true);
    setSelectedElementId(clone.id);
  };

  const deleteElementById = (elementId: string) => {
    updateActivePage(
      (pg) => ({ ...pg, elements: pg.elements.filter((e) => e.id !== elementId) }),
      true
    );
    if (selectedElementId === elementId) setSelectedElementId(null);
  };

  // Multi-page management (Business Card Front/Back, Greeting Card Inside, Instagram Carousel slides)
  const addSlidePage = () => {
    if (!activePage) return;
    const newPage: DesignPage = {
      id: `pg_${Date.now()}`,
      label: `Slide ${pages.length + 1}`,
      width: activePage.width,
      height: activePage.height,
      background: { ...activePage.background },
      elements: activePage.elements.map((el, i) => ({
        ...el,
        id: `el_${Date.now()}_${i}`,
      })),
      guideMode: activePage.guideMode,
    };
    pushHistoryAndSetPages((prev) => [...prev, newPage]);
    setActivePageIdx(pages.length);
  };

  const deleteActivePage = () => {
    if (pages.length <= 1) return;
    pushHistoryAndSetPages((prev) => prev.filter((_, idx) => idx !== activePageIdx));
    setActivePageIdx((idx) => Math.max(0, idx - 1));
  };

  const handleSaveProject = async () => {
    if (!activePage) return;
    setSaveBusy(true);
    try {
      const thumb = await renderCompactThumbnailDataUrl(activePage);
      const saved = await saveGraphicDesign({
        id: projectId,
        toolId,
        title: projectTitle.trim() || defaultTemplate.name,
        category: projectCategory,
        pages,
        updatedAt: Date.now(),
        previewDataUrl: thumb,
      });
      setProjectId(saved.id);
      setSaveDone(true);
      window.setTimeout(() => setSaveDone(false), 2200);
      setStatusNote(`Saved "${saved.title}" to My Designs.`);
    } finally {
      setSaveBusy(false);
    }
  };

  const handleExport = async (overrideFormat?: 'png' | 'jpeg' | 'pdf' | 'svg' | 'zip') => {
    if (!activePage) return;
    const fmt = overrideFormat || exportFormat;
    const baseName = slugify(projectTitle);
    setExportBusy(true);
    setStatusNote(null);

    try {
      if (fmt === 'svg') {
        const svgStr = exportDesignPageToSvg(activePage);
        triggerBlobDownload(
          new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' }),
          `${baseName}.svg`
        );
        setStatusNote('Downloaded vector SVG.');
      } else if (fmt === 'png' || fmt === 'jpeg') {
        const blob = await exportDesignPageToBlob(activePage, fmt, 0.94, 1);
        triggerBlobDownload(blob, `${baseName}.${fmt === 'jpeg' ? 'jpg' : 'png'}`);
        setStatusNote(`Downloaded ${fmt.toUpperCase()} (${activePage.width}×${activePage.height}).`);
      } else if (fmt === 'pdf') {
        const pdfBytes = await exportDesignPagesToPdfBytes(pages);
        triggerBlobDownload(
          new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' }),
          `${baseName}.pdf`
        );
        setStatusNote(
          pages.length > 1
            ? `Downloaded ${pages.length}-page print-ready PDF.`
            : 'Downloaded print-ready PDF.'
        );
      } else if (fmt === 'zip') {
        const zipBlob = await exportPagesToZipBlob(pages, baseName, 'png');
        triggerBlobDownload(zipBlob, `${baseName}-slides.zip`);
        setStatusNote(`Downloaded ${pages.length} slides as ZIP.`);
      }
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExportBusy(false);
    }
  };

  const handlePrintSheet = async () => {
    if (!activePage) return;
    const blob = await exportDesignPageToBlob(activePage, 'png', 0.96, 1);
    const dataUrl = await new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || ''));
      r.readAsDataURL(blob);
    });
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(
        `<!doctype html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;"><img src="${dataUrl}" style="max-width:100%;max-height:100vh;object-fit:contain;" onload="window.print()" /></body></html>`
      );
      doc.close();
      window.setTimeout(() => {
        iframe.remove();
      }, 4000);
    }
  };

  const quickFields = useMemo(() => collectQuickFields(pages), [pages]);

  const filteredTemplates = useMemo(() => {
    const q = templateSearch.trim().toLowerCase();
    const list =
      templateFilterCat === 'all'
        ? DESIGN_TEMPLATES.filter((t) => t.toolId === toolId)
        : DESIGN_TEMPLATES.filter((t) => t.category === templateFilterCat);
    if (!q) return list;
    return list.filter((t) =>
      `${t.name} ${t.category} ${t.description} ${t.tags.join(' ')}`.toLowerCase().includes(q)
    );
  }, [templateFilterCat, templateSearch, toolId]);

  const sizePresets = CANVAS_SIZE_PRESETS[toolId] || [];

  const applyPaletteColorToSelected = (hex: string) => {
    if (!selectedElement) {
      updateBackground({ mode: 'solid', solidColor: hex });
      return;
    }
    if (selectedElement.type === 'text') updateElement(selectedElement.id, { color: hex }, true);
    else if (selectedElement.type === 'shape') updateElement(selectedElement.id, { fill: hex }, true);
    else if (selectedElement.type === 'sticker') updateElement(selectedElement.id, { color: hex }, true);
  };

  return (
    <div className="space-y-4">
      {/* Top Studio Action Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
          <input
            type="text"
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            aria-label="Project title"
            placeholder="Design project title"
            className="min-w-0 w-full sm:w-auto sm:min-w-[180px] flex-1 max-w-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleUndo}
              disabled={historyPast.length === 0}
              title="Undo"
              className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={historyFuture.length === 0}
              title="Redo"
              className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <Redo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleResetTemplate}
              title="Reset to template"
              className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saveBusy}
            onClick={handleSaveProject}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-blue-500 transition"
          >
            {saveDone ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Save className="h-3.5 w-3.5" />}
            <span>{saveDone ? 'Saved' : 'Save Project'}</span>
          </button>

          <select
            value={exportFormat}
            onChange={(e) => setExportFormat(e.target.value as 'png' | 'jpeg' | 'pdf' | 'svg')}
            aria-label="Export file format"
            className="max-w-full min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
          >
            <option value="png">PNG (High-Res / Transparent)</option>
            <option value="jpeg">JPG (Compressed Photo)</option>
            <option value="pdf">PDF ({pages.length > 1 ? `${pages.length} Pages` : 'Print Ready'})</option>
            <option value="svg">SVG (Scalable Vector)</option>
          </select>

          <button
            type="button"
            disabled={exportBusy}
            onClick={() => handleExport()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exportBusy ? 'Exporting...' : `Download ${exportFormat.toUpperCase()}`}</span>
          </button>

          {pages.length > 1 && (
            <button
              type="button"
              disabled={exportBusy}
              onClick={() => handleExport('zip')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-600/40 bg-blue-50 dark:bg-blue-950/40 px-3 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950/70"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span>ZIP ({pages.length} Slides)</span>
            </button>
          )}

          {(toolId === 'greeting-card-maker' ||
            toolId === 'certificate-maker' ||
            toolId === 'card-maker' ||
            toolId === 'business-card-designer') && (
            <button
              type="button"
              onClick={handlePrintSheet}
              title="Print design"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Print</span>
            </button>
          )}
        </div>
      </div>

      {statusNote && (
        <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-2 text-xs font-medium text-blue-700 dark:text-blue-300 flex items-center justify-between">
          <span>{statusNote}</span>
          <button type="button" onClick={() => setStatusNote(null)} className="underline text-[11px]">
            Dismiss
          </button>
        </div>
      )}

      {/* Main Two-Column Studio Workspace */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left Control Panel */}
        <div className="lg:col-span-5 min-w-0 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {/* Inspector Tabs */}
            <div className="grid grid-cols-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70">
              {(
                [
                  { id: 'quick', label: 'Details', icon: Sparkles },
                  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
                  { id: 'elements', label: 'Add', icon: Shapes },
                  { id: 'background', label: 'Canvas', icon: ImageIcon },
                  { id: 'style', label: 'Style', icon: Layers },
                ] as const
              ).map((tab) => {
                const TabIcon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 border-b-2 border-blue-600'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    <TabIcon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="p-4 sm:p-5 space-y-4 max-h-[680px] overflow-y-auto">
              {/* TAB 1: QUICK DETAILS FORM */}
              {activeTab === 'quick' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Quick Content Editor
                    </h3>
                    <span className="text-[11px] text-slate-400">Synced live to canvas</span>
                  </div>

                  {quickFields.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Click any text element on the canvas or switch to the Add / Style tabs to edit.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {quickFields.map((field) => (
                        <label key={`${field.pageIdx}_${field.elementId}`} className="block space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              {field.label}
                            </span>
                            {pages.length > 1 && (
                              <span className="text-[10px] font-mono text-blue-500">
                                {field.pageLabel}
                              </span>
                            )}
                          </div>
                          {field.value.length > 42 || field.value.includes('\n') ? (
                            <textarea
                              rows={field.value.includes('\n') ? 3 : 2}
                              value={field.value}
                              onFocus={() => {
                                setActivePageIdx(field.pageIdx);
                                setSelectedElementId(field.elementId);
                              }}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPages((prev) =>
                                  prev.map((pg, idx) =>
                                    idx === field.pageIdx
                                      ? {
                                          ...pg,
                                          elements: pg.elements.map((el) =>
                                            el.id === field.elementId && el.type === 'text'
                                              ? { ...el, text: val }
                                              : el
                                          ),
                                        }
                                      : pg
                                  )
                                );
                              }}
                              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                            />
                          ) : (
                            <input
                              type="text"
                              value={field.value}
                              onFocus={() => {
                                setActivePageIdx(field.pageIdx);
                                setSelectedElementId(field.elementId);
                              }}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPages((prev) =>
                                  prev.map((pg, idx) =>
                                    idx === field.pageIdx
                                      ? {
                                          ...pg,
                                          elements: pg.elements.map((el) =>
                                            el.id === field.elementId && el.type === 'text'
                                              ? { ...el, text: val }
                                              : el
                                          ),
                                        }
                                      : pg
                                  )
                                );
                              }}
                              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                            />
                          )}
                        </label>
                      ))}
                    </div>
                  )}

                  {/* Quick Photo Upload Button */}
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500">
                      <Upload className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      <span>Upload Photo / Logo Layer</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadImageElement(f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  {/* Quick Apply Saved Color Palette Swatches */}
                  {savedColorPalettes.length > 0 && (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                      <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Apply Saved Palette Color (to selected item or background)
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {savedColorPalettes[0].colors.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => applyPaletteColorToSelected(hex)}
                            title={`Apply ${hex}`}
                            className="h-7 w-7 rounded-lg border border-slate-300 dark:border-slate-700 shadow-sm"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: EDITABLE TEMPLATES BROWSER */}
              {activeTab === 'templates' && (
                <div className="space-y-3">
                  <input
                    type="text"
                    value={templateSearch}
                    onChange={(e) => setTemplateSearch(e.target.value)}
                    placeholder="Search templates..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTemplateFilterCat('all')}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border ${
                        templateFilterCat === 'all'
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      This Tool
                    </button>
                    {DESIGN_TEMPLATE_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setTemplateFilterCat(cat)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border ${
                          templateFilterCat === cat
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2.5">
                    {filteredTemplates.map((tpl) => {
                      const bg = tpl.pages[0]?.background;
                      const previewBg =
                        bg?.mode === 'gradient'
                          ? `linear-gradient(${bg.gradientAngle}deg, ${bg.gradientStart}, ${bg.gradientEnd})`
                          : bg?.mode === 'transparent'
                          ? '#E2E8F0'
                          : bg?.solidColor || '#0F172A';
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => {
                            pushHistoryAndSetPages(() => cloneDesignPages(tpl.pages));
                            setProjectTitle(tpl.name);
                            setProjectCategory(tpl.category);
                            setActivePageIdx(0);
                            setSelectedElementId(tpl.pages[0]?.elements[0]?.id ?? null);
                            setStatusNote(`Loaded editable template "${tpl.name}".`);
                          }}
                          className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 p-3 flex items-center gap-3 transition bg-slate-50/50 dark:bg-slate-950/50"
                        >
                          <div
                            className="h-12 w-12 rounded-lg border border-slate-300 dark:border-slate-700 shrink-0"
                            style={{ background: previewBg }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                              {tpl.name}
                            </div>
                            <div className="text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                              {tpl.category} · {tpl.pages.length} {tpl.pages.length > 1 ? 'pages' : 'page'}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                              {tpl.description}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                    {filteredTemplates.length === 0 && (
                      <p className="text-xs text-slate-500 py-4 text-center">
                        No templates match that filter. Try “This Tool” or another category.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: ADD ELEMENTS (TEXT, PHOTOS, SHAPES, STICKERS) */}
              {activeTab === 'elements' && (
                <div className="space-y-5">
                  <div className="space-y-2">
                    <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Add Text
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => addTextElement('heading')}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 p-2.5 text-xs font-bold hover:border-blue-500 flex flex-col items-center gap-1"
                      >
                        <Type className="h-4 w-4 text-blue-500" />
                        <span>Heading</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => addTextElement('body')}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 p-2.5 text-xs font-semibold hover:border-blue-500 flex flex-col items-center gap-1"
                      >
                        <Type className="h-4 w-4 text-slate-400" />
                        <span>Body</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => addTextElement('badge')}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 p-2.5 text-xs font-semibold hover:border-blue-500 flex flex-col items-center gap-1"
                      >
                        <Sparkles className="h-4 w-4 text-amber-500" />
                        <span>Badge Pill</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Custom Image / Logo Upload
                    </span>
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 p-3 text-xs font-semibold hover:border-blue-500">
                      <Upload className="h-4 w-4 text-blue-500" />
                      <span>Upload PNG, JPG or WebP</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadImageElement(f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>

                  <div className="space-y-2">
                    <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Vector Shapes & Frames
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'rect', label: 'Rectangle' },
                          { id: 'rounded-rect', label: 'Rounded Card' },
                          { id: 'circle', label: 'Circle' },
                          { id: 'pill', label: 'Pill Banner' },
                          { id: 'line', label: 'Divider Line' },
                          { id: 'star', label: 'Star' },
                          { id: 'heart', label: 'Heart' },
                          { id: 'triangle', label: 'Triangle' },
                          { id: 'frame', label: 'Border Frame' },
                          { id: 'double-frame', label: 'Double Frame' },
                        ] as const
                      ).map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => addShapeElement(s.id)}
                          className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-left hover:border-blue-500 flex items-center gap-2"
                        >
                          <Plus className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                          <span>{s.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Decorative Stickers & Symbols
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {STICKER_CATALOG.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => addStickerElement(item.id, item.label)}
                          className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-left hover:border-blue-500 flex items-center justify-between gap-1"
                        >
                          <span className="truncate">{item.label}</span>
                          <span className="text-[10px] text-slate-400">{item.category}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: BACKGROUND & DIMENSIONS */}
              {activeTab === 'background' && activePage && (
                <div className="space-y-5">
                  <div className="space-y-2">
                    <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Background Mode
                    </span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'solid', label: 'Solid' },
                          { id: 'gradient', label: 'Gradient' },
                          { id: 'image', label: 'Photo' },
                          { id: 'transparent', label: 'Clear PNG' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            updateBackground({ mode: m.id as CanvasBackgroundMode })
                          }
                          className={`rounded-xl border py-2 text-[11px] font-semibold ${
                            activePage.background.mode === m.id
                              ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {activePage.background.mode === 'solid' && (
                    <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 p-3 text-xs font-semibold">
                      <span>Solid Color</span>
                      <input
                        type="color"
                        value={activePage.background.solidColor || '#0F172A'}
                        onChange={(e) => updateBackground({ solidColor: e.target.value })}
                        className="h-8 w-16 rounded cursor-pointer"
                      />
                    </label>
                  )}

                  {activePage.background.mode === 'gradient' && (
                    <div className="space-y-3 rounded-xl border border-slate-200 dark:border-slate-700 p-3">
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <label className="space-y-1">
                          <span className="font-medium">Start Color</span>
                          <input
                            type="color"
                            value={activePage.background.gradientStart}
                            onChange={(e) => updateBackground({ gradientStart: e.target.value })}
                            className="h-8 w-full rounded cursor-pointer"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="font-medium">End Color</span>
                          <input
                            type="color"
                            value={activePage.background.gradientEnd}
                            onChange={(e) => updateBackground({ gradientEnd: e.target.value })}
                            className="h-8 w-full rounded cursor-pointer"
                          />
                        </label>
                      </div>
                      <label className="block text-xs">
                        <div className="flex justify-between">
                          <span>Angle</span>
                          <span className="font-mono">{activePage.background.gradientAngle}°</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={360}
                          value={activePage.background.gradientAngle}
                          onChange={(e) =>
                            updateBackground({ gradientAngle: Number(e.target.value) })
                          }
                          className="w-full accent-blue-600"
                        />
                      </label>
                    </div>
                  )}

                  {activePage.background.mode === 'image' && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-1.5">
                        {DESIGN_BACKDROPS.filter((b) => b.src).map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => updateBackground({ mode: 'image', imageSrc: b.src })}
                            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium ${
                              activePage.background.imageSrc === b.src
                                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-300'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {b.label}
                          </button>
                        ))}
                      </div>
                      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 py-2 text-xs font-semibold hover:border-blue-500">
                        <Upload className="h-3.5 w-3.5 text-blue-500" />
                        <span>Upload Custom Backdrop Photo</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleUploadBackgroundPhoto(f);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <label className="block text-xs">
                        <div className="flex justify-between">
                          <span>Contrast Scrim Overlay</span>
                          <span className="font-mono">{activePage.background.scrimOpacity ?? 45}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={85}
                          value={activePage.background.scrimOpacity ?? 45}
                          onChange={(e) =>
                            updateBackground({ scrimOpacity: Number(e.target.value) })
                          }
                          className="w-full accent-blue-600"
                        />
                      </label>
                    </div>
                  )}

                  {/* Canvas Size Presets */}
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Dimensions & Format ({activePage.width} × {activePage.height} px)
                    </span>
                    <div className="space-y-1.5">
                      {sizePresets.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            updateActivePage(
                              (pg) => ({ ...pg, width: preset.width, height: preset.height }),
                              true
                            )
                          }
                          className={`w-full rounded-xl border px-3 py-2 text-left text-xs font-semibold flex items-center justify-between ${
                            activePage.width === preset.width && activePage.height === preset.height
                              ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <span>{preset.label}</span>
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <label className="text-xs">
                        <span className="text-slate-500">Custom Width</span>
                        <input
                          type="number"
                          min={200}
                          max={4000}
                          value={activePage.width}
                          onChange={(e) =>
                            updateActivePage(
                              (pg) => ({
                                ...pg,
                                width: Math.min(4000, Math.max(200, Number(e.target.value) || 1000)),
                              }),
                              false
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono"
                        />
                      </label>
                      <label className="text-xs">
                        <span className="text-slate-500">Custom Height</span>
                        <input
                          type="number"
                          min={200}
                          max={4000}
                          value={activePage.height}
                          onChange={(e) =>
                            updateActivePage(
                              (pg) => ({
                                ...pg,
                                height: Math.min(4000, Math.max(200, Number(e.target.value) || 1000)),
                              }),
                              false
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Safe Area / Print Margin Guides */}
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <label className="flex items-center justify-between text-xs font-semibold">
                      <span>Safe-Zone / Trim Overlay (not exported)</span>
                      <select
                        value={activePage.guideMode || 'none'}
                        onChange={(e) =>
                          updateActivePage(
                            (pg) => ({ ...pg, guideMode: e.target.value as DesignGuideMode }),
                            false
                          )
                        }
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-xs"
                      >
                        <option value="none">None</option>
                        <option value="youtube-safe">YouTube Safe Zone (1546×423)</option>
                        <option value="print-bleed">Print Safe Margin</option>
                        <option value="folded-card">Folded Card Guide</option>
                        <option value="certificate-margin">Certificate Margin</option>
                      </select>
                    </label>
                  </div>
                </div>
              )}

              {/* TAB 5: ELEMENT STYLING & LAYERS STACK */}
              {activeTab === 'style' && activePage && (
                <div className="space-y-4">
                  {selectedElement ? (
                    <div className="space-y-3 rounded-xl border border-blue-500/30 bg-blue-500/5 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                          Selected: {selectedElement.name}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={duplicateSelected}
                            title="Duplicate"
                            className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteElementById(selectedElement.id)}
                            title="Delete"
                            className="rounded-lg border border-rose-500/30 p-1.5 text-rose-500 hover:bg-rose-500/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Text Specific Controls */}
                      {selectedElement.type === 'text' && (
                        <div className="space-y-3">
                          <textarea
                            rows={2}
                            value={selectedElement.text}
                            onChange={(e) =>
                              updateElement(selectedElement.id, { text: e.target.value })
                            }
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={selectedElement.fontFamily}
                              onChange={(e) =>
                                updateElement(
                                  selectedElement.id,
                                  { fontFamily: e.target.value },
                                  true
                                )
                              }
                              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs"
                            >
                              {DESIGN_FONT_OPTIONS.map((f) => (
                                <option key={f.label} value={f.value}>
                                  {f.label}
                                </option>
                              ))}
                            </select>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="color"
                                value={selectedElement.color}
                                onChange={(e) =>
                                  updateElement(selectedElement.id, { color: e.target.value })
                                }
                                title="Text Color"
                                className="h-8 w-10 rounded cursor-pointer"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateElement(selectedElement.id, { align: 'left' }, true)
                                }
                                className={`flex-1 rounded-lg border py-1.5 flex justify-center ${
                                  selectedElement.align === 'left'
                                    ? 'border-blue-600 bg-blue-500/15'
                                    : 'border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                <AlignLeft className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateElement(selectedElement.id, { align: 'center' }, true)
                                }
                                className={`flex-1 rounded-lg border py-1.5 flex justify-center ${
                                  selectedElement.align === 'center'
                                    ? 'border-blue-600 bg-blue-500/15'
                                    : 'border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                <AlignCenter className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateElement(selectedElement.id, { align: 'right' }, true)
                                }
                                className={`flex-1 rounded-lg border py-1.5 flex justify-center ${
                                  selectedElement.align === 'right'
                                    ? 'border-blue-600 bg-blue-500/15'
                                    : 'border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                <AlignRight className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3 text-xs">
                            <label>
                              <div className="flex justify-between">
                                <span>Font Size</span>
                                <span className="font-mono">{selectedElement.fontSize}px</span>
                              </div>
                              <input
                                type="range"
                                min={14}
                                max={180}
                                value={selectedElement.fontSize}
                                onChange={(e) =>
                                  updateElement(selectedElement.id, {
                                    fontSize: Number(e.target.value),
                                  })
                                }
                                className="w-full accent-blue-600"
                              />
                            </label>
                            <label>
                              <div className="flex justify-between">
                                <span>Outline Stroke</span>
                                <span className="font-mono">{selectedElement.strokeWidth || 0}px</span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={16}
                                value={selectedElement.strokeWidth || 0}
                                onChange={(e) =>
                                  updateElement(selectedElement.id, {
                                    strokeWidth: Number(e.target.value),
                                    strokeColor: selectedElement.strokeColor || '#020617',
                                  })
                                }
                                className="w-full accent-blue-600"
                              />
                            </label>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <label className="flex items-center gap-1.5">
                              <span>Outline Color</span>
                              <input
                                type="color"
                                value={selectedElement.strokeColor || '#020617'}
                                onChange={(e) =>
                                  updateElement(selectedElement.id, { strokeColor: e.target.value })
                                }
                                className="h-6 w-8 rounded cursor-pointer"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                updateElement(
                                  selectedElement.id,
                                  { fontWeight: selectedElement.fontWeight >= 700 ? 500 : 800 },
                                  true
                                )
                              }
                              className={`rounded-lg border px-2.5 py-1 font-bold ${
                                selectedElement.fontWeight >= 700
                                  ? 'border-blue-600 bg-blue-500/15'
                                  : 'border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              Bold
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateElement(
                                  selectedElement.id,
                                  {
                                    fontStyle:
                                      selectedElement.fontStyle === 'italic' ? 'normal' : 'italic',
                                  },
                                  true
                                )
                              }
                              className={`rounded-lg border px-2.5 py-1 italic ${
                                selectedElement.fontStyle === 'italic'
                                  ? 'border-blue-600 bg-blue-500/15'
                                  : 'border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              Italic
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateElement(
                                  selectedElement.id,
                                  { shadowBlur: selectedElement.shadowBlur ? 0 : 16 },
                                  true
                                )
                              }
                              className={`rounded-lg border px-2.5 py-1 ${
                                selectedElement.shadowBlur
                                  ? 'border-blue-600 bg-blue-500/15'
                                  : 'border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              Drop Shadow
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Shape Controls */}
                      {selectedElement.type === 'shape' && (
                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <label className="space-y-1">
                            <span>Fill Color</span>
                            <input
                              type="color"
                              value={
                                selectedElement.fill === 'transparent'
                                  ? '#3B82F6'
                                  : selectedElement.fill
                              }
                              onChange={(e) =>
                                updateElement(selectedElement.id, { fill: e.target.value })
                              }
                              className="h-8 w-full rounded cursor-pointer"
                            />
                          </label>
                          <label className="space-y-1">
                            <span>Border Color</span>
                            <input
                              type="color"
                              value={
                                selectedElement.strokeColor === 'transparent'
                                  ? '#FFFFFF'
                                  : selectedElement.strokeColor
                              }
                              onChange={(e) =>
                                updateElement(selectedElement.id, {
                                  strokeColor: e.target.value,
                                  strokeWidth: Math.max(2, selectedElement.strokeWidth || 4),
                                })
                              }
                              className="h-8 w-full rounded cursor-pointer"
                            />
                          </label>
                        </div>
                      )}

                      {/* Sticker Controls */}
                      {selectedElement.type === 'sticker' && (
                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <label className="space-y-1">
                            <span>Primary Color</span>
                            <input
                              type="color"
                              value={selectedElement.color}
                              onChange={(e) =>
                                updateElement(selectedElement.id, { color: e.target.value })
                              }
                              className="h-8 w-full rounded cursor-pointer"
                            />
                          </label>
                          <label className="space-y-1">
                            <span>Secondary Color</span>
                            <input
                              type="color"
                              value={selectedElement.secondaryColor}
                              onChange={(e) =>
                                updateElement(selectedElement.id, {
                                  secondaryColor: e.target.value,
                                })
                              }
                              className="h-8 w-full rounded cursor-pointer"
                            />
                          </label>
                        </div>
                      )}

                      {/* Shared Transform Controls */}
                      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                        <label>
                          <div className="flex justify-between">
                            <span>Rotation</span>
                            <span className="font-mono">{selectedElement.rotation || 0}°</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={360}
                            value={selectedElement.rotation || 0}
                            onChange={(e) =>
                              updateElement(selectedElement.id, { rotation: Number(e.target.value) })
                            }
                            className="w-full accent-blue-600"
                          />
                        </label>
                        <label>
                          <div className="flex justify-between">
                            <span>Opacity</span>
                            <span className="font-mono">
                              {Math.round((selectedElement.opacity ?? 1) * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={10}
                            max={100}
                            value={Math.round((selectedElement.opacity ?? 1) * 100)}
                            onChange={(e) =>
                              updateElement(selectedElement.id, {
                                opacity: Number(e.target.value) / 100,
                              })
                            }
                            className="w-full accent-blue-600"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() =>
                            updateElement(
                              selectedElement.id,
                              { x: Math.round((activePage.width - selectedElement.width) / 2) },
                              true
                            )
                          }
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 font-semibold hover:border-blue-500"
                        >
                          Center Horizontal
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateElement(
                              selectedElement.id,
                              { y: Math.round((activePage.height - selectedElement.height) / 2) },
                              true
                            )
                          }
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 font-semibold hover:border-blue-500"
                        >
                          Center Vertical
                        </button>
                        <button
                          type="button"
                          onClick={() => moveLayer(selectedElement.id, 'up')}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 font-semibold hover:border-blue-500 inline-flex items-center gap-1"
                        >
                          <ArrowUp className="h-3 w-3" /> Forward
                        </button>
                        <button
                          type="button"
                          onClick={() => moveLayer(selectedElement.id, 'down')}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 font-semibold hover:border-blue-500 inline-flex items-center gap-1"
                        >
                          <ArrowDown className="h-3 w-3" /> Backward
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs text-slate-500">
                      Click any element on the canvas or in the Layers list below to edit its style, size, rotation, and colors.
                    </div>
                  )}

                  {/* Layers Stack */}
                  <div className="space-y-1.5">
                    <span className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Layers ({activePage.elements.length})
                    </span>
                    <div className="space-y-1.5">
                      {[...activePage.elements].reverse().map((el) => (
                        <div
                          key={el.id}
                          onClick={() => setSelectedElementId(el.id)}
                          className={`cursor-pointer rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs transition ${
                            selectedElementId === el.id
                              ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-200'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <div className="min-w-0 flex-1 truncate font-semibold">
                            {el.name}
                            {el.type === 'text' ? `: ${el.text.slice(0, 22)}` : ''}
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateElement(el.id, { visible: el.visible === false }, true);
                            }}
                            title={el.visible === false ? 'Show layer' : 'Hide layer'}
                            className="text-slate-400 hover:text-slate-200"
                          >
                            {el.visible === false ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Interactive Canvas Stage */}
        <div className="lg:col-span-7 min-w-0 space-y-3">
          {/* Page / Side Switcher & Zoom Toolbar */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {pages.map((pg, idx) => (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => {
                    setActivePageIdx(idx);
                    setSelectedElementId(pg.elements[0]?.id ?? null);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    activePageIdx === idx
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {pg.label}
                </button>
              ))}
              {(toolId === 'instagram-post-designer' ||
                toolId === 'social-media-post-designer' ||
                toolId === 'business-card-designer' ||
                toolId === 'greeting-card-maker') && (
                <button
                  type="button"
                  onClick={addSlidePage}
                  className="rounded-lg border border-dashed border-blue-500/60 px-2.5 py-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 inline-flex items-center gap-1"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Page
                </button>
              )}
              {pages.length > 1 && (
                <button
                  type="button"
                  onClick={deleteActivePage}
                  title="Remove active page"
                  className="rounded-lg border border-rose-500/30 px-2 py-1.5 text-xs text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {toolId === 'youtube-banner-maker' && (
                <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 text-[11px] font-semibold">
                  {(['full', 'desktop', 'mobile'] as const).map((dev) => (
                    <button
                      key={dev}
                      type="button"
                      onClick={() => setBannerPreviewDevice(dev)}
                      className={`px-2 py-1 rounded-md capitalize ${
                        bannerPreviewDevice === dev
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {dev}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowGuides((s) => !s)}
                title="Toggle guides"
                className={`rounded-lg border px-2 py-1 text-[11px] font-semibold inline-flex items-center gap-1 ${
                  showGuides
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
              >
                <Grid className="h-3 w-3" /> Guides
              </button>

              <button
                type="button"
                onClick={() => setZoomMode(zoomMode === 'fit' ? 0.5 : 'fit')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1"
              >
                {zoomMode === 'fit' ? <ZoomIn className="h-3 w-3" /> : <ZoomOut className="h-3 w-3" />}
                <span>{Math.round(stageScale * 100)}%</span>
              </button>
            </div>
          </div>

          {/* Canvas Viewport with Direct Interactive Drag, Resize & Rotate Handles */}
          <div
            ref={stageContainerRef}
            onClick={() => setSelectedElementId(null)}
            className="w-full max-w-full min-w-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 p-4 sm:p-6 flex items-center justify-center min-h-[420px] overflow-auto select-none"
          >
            {activePage && (
              <div
                className="relative shadow-2xl rounded-sm overflow-visible"
                style={{
                  width: activePage.width * stageScale,
                  height: activePage.height * stageScale,
                  backgroundImage:
                    activePage.background.mode === 'transparent'
                      ? 'linear-gradient(45deg, #cbd5e1 25%, transparent 25%), linear-gradient(-45deg, #cbd5e1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #cbd5e1 75%), linear-gradient(-45deg, transparent 75%, #cbd5e1 75%)'
                      : undefined,
                  backgroundSize: activePage.background.mode === 'transparent' ? '20px 20px' : undefined,
                  backgroundPosition:
                    activePage.background.mode === 'transparent'
                      ? '0 0, 0 10px, 10px -10px, -10px 0px'
                      : undefined,
                }}
              >
                <canvas
                  ref={canvasRef}
                  style={{
                    width: activePage.width * stageScale,
                    height: activePage.height * stageScale,
                    clipPath:
                      toolId === 'youtube-banner-maker' && bannerPreviewDevice === 'mobile'
                        ? 'inset(35.3% 19.8% 35.3% 19.8%)'
                        : toolId === 'youtube-banner-maker' && bannerPreviewDevice === 'desktop'
                        ? 'inset(35.3% 0% 35.3% 0%)'
                        : undefined,
                  }}
                  className="block rounded-sm"
                />

                {/* Center Snap Crosshairs */}
                {snapGuide.x && (
                  <div className="pointer-events-none absolute top-0 bottom-0 left-1/2 w-px bg-sky-400 z-20" />
                )}
                {snapGuide.y && (
                  <div className="pointer-events-none absolute left-0 right-0 top-1/2 h-px bg-sky-400 z-20" />
                )}

                {/* Interactive Hitboxes for Every Visible Element */}
                {activePage.elements
                  .filter((el) => el.visible !== false)
                  .map((el) => {
                    const isSel = selectedElementId === el.id;
                    return (
                      <div
                        key={el.id}
                        onPointerDown={(e) => startDrag(e, el, 'move')}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedElementId(el.id);
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          setSelectedElementId(el.id);
                          setActiveTab('style');
                        }}
                        style={{
                          left: el.x * stageScale,
                          top: el.y * stageScale,
                          width: Math.max(16, el.width * stageScale),
                          height: Math.max(16, el.height * stageScale),
                          transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                          touchAction: 'none',
                        }}
                        className={`absolute cursor-move transition-shadow ${
                          isSel
                            ? 'ring-2 ring-blue-500 shadow-[0_0_0_1px_rgba(255,255,255,0.6)] z-10'
                            : 'hover:ring-1 hover:ring-blue-400/70'
                        }`}
                      >
                        {isSel && (
                          <>
                            {/* Rotate handle */}
                            <button
                              type="button"
                              aria-label="Rotate element"
                              onPointerDown={(e) => startDrag(e, el, 'rotate')}
                              className="absolute -top-6 left-1/2 -translate-x-1/2 h-4 w-4 rounded-full bg-blue-600 border-2 border-white shadow cursor-grab"
                              style={{ touchAction: 'none' }}
                            />
                            {/* Bottom-right resize handle */}
                            <button
                              type="button"
                              aria-label="Resize element"
                              onPointerDown={(e) => startDrag(e, el, 'resize')}
                              className="absolute -bottom-2 -right-2 h-4 w-4 rounded-sm bg-white border-2 border-blue-600 shadow cursor-nwse-resize"
                              style={{ touchAction: 'none' }}
                            />
                          </>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>

          {/* Saved Projects Quick Load Strip */}
          {graphicDesigns.filter((d) => d.toolId === toolId).length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                <FolderOpen className="h-3.5 w-3.5 text-blue-500" />
                <span>Saved {toolId.replace(/-/g, ' ')} projects</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {graphicDesigns
                  .filter((d) => d.toolId === toolId)
                  .slice(0, 6)
                  .map((saved) => (
                    <button
                      key={saved.id}
                      type="button"
                      onClick={() => {
                        setProjectId(saved.id);
                        setProjectTitle(saved.title);
                        setProjectCategory(saved.category);
                        setPages(cloneDesignPages(saved.pages));
                        setActivePageIdx(0);
                        setSelectedElementId(saved.pages[0]?.elements[0]?.id ?? null);
                        setStatusNote(`Opened "${saved.title}".`);
                      }}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:border-blue-500"
                    >
                      {saved.title}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
