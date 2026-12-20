import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  Copy,
  Crop,
  Download,
  FileDown,
  FileImage,
  FileText,
  FolderOpen,
  ImagePlus,
  Languages,
  Loader2,
  Pencil,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Save,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import {
  cloneCorners,
  detectDocumentCorners,
  EXACT_FULL_CORNERS,
  exportPageAsImageBlob,
  FULL_FRAME_CORNERS,
  generatePdfFromScannedPages,
  normalizeSourceBlob,
  OCR_LANGUAGES,
  renderProcessedScanPage,
  runLocalOcrOnPages,
  validateScanImageFile,
  type OcrExtractionOutput,
  type PdfOrientationOption,
  type PdfPageSizeOption,
  type QuadCorners,
  type ScanFilterMode,
} from '../../../utils/documentScannerEngine';
import {
  deleteSavedScanDocument,
  listSavedScanDocuments,
  loadSavedScanDocument,
  renameSavedScanDocument,
  saveScanDocumentLocally,
  type ReopenedScanPage,
  type SavedScanDocumentRecord,
} from '../../../utils/documentScannerStorage';
import { downloadBlobFile } from './PdfSharedUi';

type ScannerTab = 'workspace' | 'ocr' | 'pdf' | 'my-scans';

interface ScannedPageItem {
  id: string;
  originalBlob: Blob;
  originalUrl: string;
  processedBlob: Blob;
  processedUrl: string;
  corners: QuadCorners;
  rotation: number;
  filter: ScanFilterMode;
  width: number;
  height: number;
  thumbDataUrl: string;
  edgeDetected: boolean;
}

const FILTER_LABELS: Array<{ id: ScanFilterMode; label: string }> = [
  { id: 'original', label: 'Original' },
  { id: 'enhance', label: 'Enhance' },
  { id: 'grayscale', label: 'Grayscale' },
  { id: 'bw', label: 'B&W Scan' },
];

function sanitizeDownloadBaseName(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'scanned-document'
  );
}

export const DocumentScannerTool: React.FC = () => {
  const { saveDocumentEntry } = useWorkspace();

  const [activeTab, setActiveTab] = useState<ScannerTab>('workspace');
  const [documentName, setDocumentName] = useState<string>(() => {
    const d = new Date();
    return `Scan ${d.toISOString().slice(0, 10)}`;
  });
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [activeDocCreatedAt, setActiveDocCreatedAt] = useState<number | undefined>(undefined);

  // Pages state
  const [pages, setPages] = useState<ScannedPageItem[]>([]);
  const [activePageId, setActivePageId] = useState<string | null>(null);

  // Camera state (permission requested ONLY when user clicks Scan New Document)
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Crop & Perspective state
  const [cropMode, setCropMode] = useState(false);
  const [draftCorners, setDraftCorners] = useState<QuadCorners>(() => cloneCorners(FULL_FRAME_CORNERS));
  const [draggingCornerIdx, setDraggingCornerIdx] = useState<number | null>(null);

  // Processing / Feedback state
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // OCR state
  const [ocrLanguage, setOcrLanguage] = useState<string>('eng');
  const [ocrScope, setOcrScope] = useState<'current' | 'all'>('all');
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrStatusLabel, setOcrStatusLabel] = useState<string>('');
  const [ocrText, setOcrText] = useState<string>('');
  const [ocrResultMeta, setOcrResultMeta] = useState<OcrExtractionOutput | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // PDF Export state
  const [pdfPageSize, setPdfPageSize] = useState<PdfPageSizeOption>('a4');
  const [pdfOrientation, setPdfOrientation] = useState<PdfOrientationOption>('auto');
  const [pdfMarginPt, setPdfMarginPt] = useState<number>(20);
  const [pdfQuality, setPdfQuality] = useState<'high' | 'balanced'>('high');
  const [includeOcrAppendix, setIncludeOcrAppendix] = useState<boolean>(false);

  // My Scans (local IndexedDB) state
  const [savedScans, setSavedScans] = useState<SavedScanDocumentRecord[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(true);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const cropStageRef = useRef<HTMLDivElement | null>(null);
  const pagesRef = useRef<ScannedPageItem[]>([]);
  pagesRef.current = pages;

  const activePage = useMemo(() => {
    if (pages.length === 0) return null;
    return pages.find((p) => p.id === activePageId) || pages[0];
  }, [activePageId, pages]);

  const refreshSavedScans = useCallback(async () => {
    setLoadingSaved(true);
    try {
      const list = await listSavedScanDocuments();
      setSavedScans(list);
    } finally {
      setLoadingSaved(false);
    }
  }, []);

  useEffect(() => {
    void refreshSavedScans();
  }, [refreshSavedScans]);

  // Revoke all active object URLs on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      pagesRef.current.forEach((p) => {
        URL.revokeObjectURL(p.originalUrl);
        URL.revokeObjectURL(p.processedUrl);
      });
    };
  }, []);

  // Sync draft corners whenever active page changes
  useEffect(() => {
    if (activePage) {
      setDraftCorners(cloneCorners(activePage.corners));
    }
  }, [activePage?.id]);

  // Stop camera stream cleanly
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraStarting(false);
  }, []);

  const startCamera = useCallback(
    async (requestedFacing: 'environment' | 'user' = facingMode) => {
      stopCamera();
      setCameraOpen(true);
      setCameraStarting(true);
      setCameraError(null);
      setErrorMessage(null);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setCameraStarting(false);
        setCameraError(
          'Live camera access requires a secure browser context (HTTPS) with MediaDevices support. Use "Upload Document" or "Device Camera Snap" instead.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: requestedFacing },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
      } catch (err) {
        const errName = err instanceof Error ? err.name : '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setCameraError(
            'Camera permission was denied. Allow camera access in your browser site settings, or upload existing document photos below.'
          );
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setCameraError(
            'No camera hardware was detected on this device. Use "Upload Document" to select images from your device.'
          );
        } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
          setCameraError(
            'Your camera appears to be in use by another app. Close the other app or upload an image file instead.'
          );
        } else {
          setCameraError(
            'Unable to start the live camera preview in this browser. Try switching camera or upload document photos below.'
          );
        }
        stopCamera();
      } finally {
        setCameraStarting(false);
      }
    },
    [facingMode, stopCamera]
  );

  const handleCloseCamera = () => {
    stopCamera();
    setCameraOpen(false);
  };

  const handleSwitchCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (cameraOpen) {
      void startCamera(next);
    }
  };

  const ingestImageBlobs = useCallback(
    async (items: Array<{ blob: Blob; label: string }>, autoEnhance = true) => {
      if (items.length === 0) return;
      setErrorMessage(null);
      setStatusMessage(null);
      setBusyMessage(`Processing ${items.length} scanned page${items.length > 1 ? 's' : ''}…`);
      setProgressPercent(10);

      const added: ScannedPageItem[] = [];
      let autoDetectedCount = 0;

      try {
        for (let i = 0; i < items.length; i++) {
          setProgressPercent(Math.round(12 + (i / items.length) * 80));
          const normalized = await normalizeSourceBlob(items[i].blob);
          const edgeRes = await detectDocumentCorners(normalized.blob);
          if (edgeRes.detected) autoDetectedCount++;

          const initialCorners = edgeRes.detected
            ? edgeRes.corners
            : cloneCorners(EXACT_FULL_CORNERS);
          const filter: ScanFilterMode = autoEnhance ? 'enhance' : 'original';
          const rendered = await renderProcessedScanPage({
            sourceBlob: normalized.blob,
            corners: initialCorners,
            rotation: 0,
            filter,
          });

          const pageId = `pg_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`;
          added.push({
            id: pageId,
            originalBlob: normalized.blob,
            originalUrl: URL.createObjectURL(normalized.blob),
            processedBlob: rendered.blob,
            processedUrl: URL.createObjectURL(rendered.blob),
            corners: initialCorners,
            rotation: 0,
            filter,
            width: rendered.width,
            height: rendered.height,
            thumbDataUrl: rendered.thumbDataUrl,
            edgeDetected: edgeRes.detected,
          });
        }

        setPages((prev) => [...prev, ...added]);
        setActivePageId(added[added.length - 1].id);
        setCropMode(false);
        setActiveTab('workspace');
        setProgressPercent(100);

        if (autoDetectedCount > 0) {
          setStatusMessage(
            `Added ${added.length} page${added.length > 1 ? 's' : ''} with automatic document-edge crop applied (${autoDetectedCount} detected). Use Crop & Perspective anytime to fine-tune.`
          );
        } else {
          setStatusMessage(
            `Added ${added.length} page${added.length > 1 ? 's' : ''}. Use Crop & Perspective to adjust corners manually if needed.`
          );
        }
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to process the selected image.'
        );
      } finally {
        setBusyMessage(null);
        setProgressPercent(0);
      }
    },
    []
  );

  const handleCaptureCameraFrame = async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      setCameraError('Camera stream is still warming up. Wait a moment and try capturing again.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCameraError('Canvas capture is unavailable in this browser.');
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const frameBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.94)
    );
    if (!frameBlob) {
      setCameraError('Failed to capture camera frame. Please try again.');
      return;
    }

    await ingestImageBlobs([{ blob: frameBlob, label: 'Camera capture' }], true);
  };

  const handleUploadFiles = async (fileList: FileList | File[] | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    const valid: Array<{ blob: Blob; label: string }> = [];
    const errors: string[] = [];

    for (const file of files) {
      const err = validateScanImageFile(file);
      if (err) {
        errors.push(err);
      } else {
        valid.push({ blob: file, label: file.name });
      }
    }

    if (errors.length > 0 && valid.length === 0) {
      setErrorMessage(errors[0]);
      return;
    }

    await ingestImageBlobs(valid, true);
    if (errors.length > 0) {
      setErrorMessage(errors.join(' '));
    }
  };

  const reprocessPage = useCallback(
    async (
      pageId: string,
      updates: Partial<Pick<ScannedPageItem, 'corners' | 'rotation' | 'filter'>>
    ) => {
      const target = pagesRef.current.find((p) => p.id === pageId);
      if (!target) return;

      const nextCorners = updates.corners ? cloneCorners(updates.corners) : target.corners;
      const nextRotation = updates.rotation !== undefined ? updates.rotation : target.rotation;
      const nextFilter = updates.filter !== undefined ? updates.filter : target.filter;

      setBusyMessage('Updating scanned page…');
      setErrorMessage(null);

      try {
        const rendered = await renderProcessedScanPage({
          sourceBlob: target.originalBlob,
          corners: nextCorners,
          rotation: nextRotation,
          filter: nextFilter,
        });

        const nextProcessedUrl = URL.createObjectURL(rendered.blob);

        setPages((prev) =>
          prev.map((p) => {
            if (p.id !== pageId) return p;
            URL.revokeObjectURL(p.processedUrl);
            return {
              ...p,
              processedBlob: rendered.blob,
              processedUrl: nextProcessedUrl,
              corners: nextCorners,
              rotation: nextRotation,
              filter: nextFilter,
              width: rendered.width,
              height: rendered.height,
              thumbDataUrl: rendered.thumbDataUrl,
            };
          })
        );
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Could not update page image.'
        );
      } finally {
        setBusyMessage(null);
      }
    },
    []
  );

  // Interactive 4-corner pointer drag handler (works on both desktop mouse & Android touch)
  useEffect(() => {
    if (draggingCornerIdx === null) return;

    const handlePointerMove = (e: PointerEvent) => {
      const stage = cropStageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

      setDraftCorners((prev) => {
        const next = cloneCorners(prev);
        next[draggingCornerIdx] = { x: nx, y: ny };
        return next;
      });
    };

    const handlePointerUp = () => {
      setDraggingCornerIdx(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [draggingCornerIdx]);

  const handleAutoDetectOnActivePage = async () => {
    if (!activePage) return;
    setBusyMessage('Detecting document edges…');
    setErrorMessage(null);
    try {
      const res = await detectDocumentCorners(activePage.originalBlob);
      setDraftCorners(res.corners);
      setCropMode(true);
      if (res.detected) {
        setStatusMessage(
          'Document corners detected. Drag any corner handle to fine-tune, then click Apply Crop & Perspective.'
        );
      } else {
        setStatusMessage(
          'Clear outer borders were not strongly separated from the background. Drag the 4 corner handles manually to crop.'
        );
      }
    } catch {
      setErrorMessage('Edge detection could not run on this page. Use manual corner handles.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleApplyCrop = async () => {
    if (!activePage) return;
    await reprocessPage(activePage.id, { corners: draftCorners });
    setCropMode(false);
    setStatusMessage('Crop and perspective correction applied.');
  };

  const handleResetCrop = async () => {
    if (!activePage) return;
    const full = cloneCorners(EXACT_FULL_CORNERS);
    setDraftCorners(full);
    await reprocessPage(activePage.id, { corners: full });
    setCropMode(false);
    setStatusMessage('Restored full uncropped page frame.');
  };

  const handleMovePage = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= pages.length) return;
    setPages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
  };

  const handleDeletePage = (pageId: string) => {
    const target = pages.find((p) => p.id === pageId);
    if (target) {
      URL.revokeObjectURL(target.originalUrl);
      URL.revokeObjectURL(target.processedUrl);
    }
    const remaining = pages.filter((p) => p.id !== pageId);
    setPages(remaining);
    if (activePageId === pageId) {
      setActivePageId(remaining[0]?.id || null);
      setCropMode(false);
    }
    setStatusMessage('Page removed from document.');
  };

  const handleDownloadPageImage = async (page: ScannedPageItem, format: 'jpeg' | 'png') => {
    const idx = pages.findIndex((p) => p.id === page.id) + 1;
    setBusyMessage(`Exporting page ${idx} as ${format.toUpperCase()}…`);
    setErrorMessage(null);
    try {
      const exported = await exportPageAsImageBlob(page.processedBlob, format);
      const base = sanitizeDownloadBaseName(documentName);
      downloadBlobFile(exported.blob, `${base}-page-${idx}.${exported.extension}`);
      setStatusMessage(`Downloaded page ${idx} as ${exported.extension.toUpperCase()}.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to export page image.'
      );
    } finally {
      setBusyMessage(null);
    }
  };

  const handleRunOcr = async () => {
    if (pages.length === 0) {
      setErrorMessage('Scan or upload at least one document page before extracting text.');
      return;
    }

    const targetPages =
      ocrScope === 'current' && activePage
        ? [
            {
              pageNumber: pages.findIndex((p) => p.id === activePage.id) + 1,
              blob: activePage.processedBlob,
            },
          ]
        : pages.map((p, idx) => ({ pageNumber: idx + 1, blob: p.processedBlob }));

    setActiveTab('ocr');
    setOcrRunning(true);
    setOcrProgress(4);
    setOcrStatusLabel('Starting local OCR engine…');
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const output = await runLocalOcrOnPages({
        pages: targetPages,
        language: ocrLanguage,
        onProgress: ({ percent, statusLabel }) => {
          setOcrProgress(percent);
          setOcrStatusLabel(statusLabel);
        },
      });
      setOcrText(output.fullText);
      setOcrResultMeta(output);
      setStatusMessage(
        `Extracted ${output.wordCount.toLocaleString()} words across ${output.sections.length} page${output.sections.length > 1 ? 's' : ''}.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'OCR could not recognise readable text from this page.'
      );
    } finally {
      setOcrRunning(false);
    }
  };

  const handleCopyText = async (text: string, labelId: string) => {
    if (!text.trim()) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(labelId);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === labelId ? null : curr));
      }, 2000);
    } catch {
      setErrorMessage('Clipboard access was blocked by the browser. Select the text manually to copy.');
    }
  };

  const handleDownloadOcrTxt = () => {
    if (!ocrText.trim()) return;
    const base = sanitizeDownloadBaseName(documentName);
    downloadBlobFile(new Blob([ocrText], { type: 'text/plain;charset=utf-8' }), `${base}-ocr.txt`);
  };

  const handleCreatePdf = async () => {
    if (pages.length === 0) {
      setErrorMessage('Scan or upload at least one page before generating a PDF.');
      return;
    }

    setBusyMessage('Building multi-page PDF locally…');
    setProgressPercent(10);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await generatePdfFromScannedPages({
        pages: pages.map((p) => ({
          blob: p.processedBlob,
          width: p.width,
          height: p.height,
        })),
        pageSize: pdfPageSize,
        orientation: pdfOrientation,
        marginPt: pdfMarginPt,
        quality: pdfQuality,
        includeOcrAppendix: includeOcrAppendix && Boolean(ocrText.trim()),
        ocrText,
        documentTitle: documentName,
        onProgress: (pct) => setProgressPercent(pct),
      });

      const base = sanitizeDownloadBaseName(documentName);
      const outFilename = `${base}.pdf`;
      downloadBlobFile(res.blob, outFilename);

      // Record in local Document History without uploading private scans to cloud
      await saveDocumentEntry(
        {
          title: documentName.trim() || 'Scanned Document',
          originalName: outFilename,
          mimeType: 'application/pdf',
          sourceKind: 'pdf',
          toolId: 'document-scanner',
          status: 'completed',
          favorite: false,
          origSizeBytes: pages.reduce((acc, p) => acc + p.originalBlob.size, 0),
          outputSizeBytes: res.blob.size,
          pageCount: res.pageCount,
          summaryNote: `${pages.length} scanned page${pages.length > 1 ? 's' : ''} exported via Document Scanner`,
          previewThumbUrl: pages[0]?.thumbDataUrl,
        },
        res.blob
      );

      setStatusMessage(
        `Generated and downloaded "${outFilename}" (${res.pageCount} page${res.pageCount > 1 ? 's' : ''}).`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to generate PDF from these pages.'
      );
    } finally {
      setBusyMessage(null);
      setProgressPercent(0);
    }
  };

  const handleSaveCurrentScanLocally = async () => {
    if (pages.length === 0) {
      setErrorMessage('Scan or upload at least one page before saving to My Scans.');
      return;
    }

    setBusyMessage('Saving scan locally to your device…');
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const payloadPages: ReopenedScanPage[] = pages.map((p) => ({
        id: p.id,
        originalBlob: p.originalBlob,
        processedBlob: p.processedBlob,
        corners: p.corners,
        rotation: p.rotation,
        filter: p.filter,
        width: p.width,
        height: p.height,
        thumbDataUrl: p.thumbDataUrl,
      }));

      const saved = await saveScanDocumentLocally({
        id: activeDocId || undefined,
        name: documentName,
        ocrText,
        ocrLanguage,
        pages: payloadPages,
        existingCreatedAt: activeDocCreatedAt,
      });

      setActiveDocId(saved.id);
      setActiveDocCreatedAt(saved.createdAt);
      await refreshSavedScans();
      setStatusMessage(`Saved "${saved.name}" locally in browser IndexedDB storage.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not save this scan locally.'
      );
    } finally {
      setBusyMessage(null);
    }
  };

  const handleReopenSavedScan = async (docId: string) => {
    setBusyMessage('Reopening saved scan…');
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const loaded = await loadSavedScanDocument(docId);
      if (!loaded || loaded.pages.length === 0) {
        setErrorMessage('Could not restore page images for this saved scan.');
        return;
      }

      pagesRef.current.forEach((p) => {
        URL.revokeObjectURL(p.originalUrl);
        URL.revokeObjectURL(p.processedUrl);
      });

      const restored: ScannedPageItem[] = loaded.pages.map((p) => ({
        id: p.id,
        originalBlob: p.originalBlob,
        originalUrl: URL.createObjectURL(p.originalBlob),
        processedBlob: p.processedBlob,
        processedUrl: URL.createObjectURL(p.processedBlob),
        corners: p.corners,
        rotation: p.rotation,
        filter: p.filter,
        width: p.width,
        height: p.height,
        thumbDataUrl: p.thumbDataUrl,
        edgeDetected: true,
      }));

      setPages(restored);
      setActivePageId(restored[0].id);
      setDocumentName(loaded.record.name);
      setActiveDocId(loaded.record.id);
      setActiveDocCreatedAt(loaded.record.createdAt);
      setOcrText(loaded.record.ocrText || '');
      setOcrLanguage(loaded.record.ocrLanguage || 'eng');
      setOcrResultMeta(null);
      setCropMode(false);
      setActiveTab('workspace');
      setStatusMessage(`Reopened "${loaded.record.name}" (${restored.length} pages).`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to reopen saved scan.'
      );
    } finally {
      setBusyMessage(null);
    }
  };

  const handleExportSavedScanPdf = async (docId: string) => {
    setBusyMessage('Exporting saved scan to PDF…');
    setErrorMessage(null);
    try {
      const loaded = await loadSavedScanDocument(docId);
      if (!loaded || loaded.pages.length === 0) {
        setErrorMessage('Saved scan data could not be loaded.');
        return;
      }
      const res = await generatePdfFromScannedPages({
        pages: loaded.pages.map((p) => ({
          blob: p.processedBlob,
          width: p.width,
          height: p.height,
        })),
        pageSize: pdfPageSize,
        orientation: pdfOrientation,
        marginPt: pdfMarginPt,
        quality: pdfQuality,
        documentTitle: loaded.record.name,
      });
      downloadBlobFile(res.blob, `${sanitizeDownloadBaseName(loaded.record.name)}.pdf`);
      setStatusMessage(`Exported "${loaded.record.name}.pdf".`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to export PDF.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleCommitRename = async (docId: string) => {
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      setRenamingId(null);
      return;
    }
    try {
      const updated = await renameSavedScanDocument(docId, trimmed);
      if (updated && activeDocId === docId) {
        setDocumentName(updated.name);
      }
      await refreshSavedScans();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not rename document.');
    } finally {
      setRenamingId(null);
    }
  };

  const handleConfirmDeleteSaved = async (docId: string) => {
    try {
      await deleteSavedScanDocument(docId);
      if (activeDocId === docId) {
        setActiveDocId(null);
        setActiveDocCreatedAt(undefined);
      }
      await refreshSavedScans();
      setStatusMessage('Saved scan deleted from this device.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to delete saved scan.');
    } finally {
      setConfirmDeleteId(null);
    }
  };

  const ocrWordCount = useMemo(() => {
    return ocrText
      .split(/\s+/)
      .map((w) => w.trim())
      .filter(Boolean).length;
  }, [ocrText]);

  const cropPolygonPoints = useMemo(
    () => draftCorners.map((pt) => `${(pt.x * 100).toFixed(2)},${(pt.y * 100).toFixed(2)}`).join(' '),
    [draftCorners]
  );

  const cropMaskPath = useMemo(() => {
    const [tl, tr, br, bl] = draftCorners.map((pt) => ({
      x: (pt.x * 100).toFixed(2),
      y: (pt.y * 100).toFixed(2),
    }));
    return `M0,0 H100 V100 H0 Z M${tl.x},${tl.y} L${bl.x},${bl.y} L${br.x},${br.y} L${tr.x},${tr.y} Z`;
  }, [draftCorners]);

  return (
    <div className="space-y-6">
      {/* Hidden device file & Android camera capture inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleUploadFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void handleUploadFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Top Action Dashboard Bar */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#081426] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void startCamera(facingMode)}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:brightness-110 transition whitespace-nowrap"
            >
              <Camera className="h-4 w-4 shrink-0" />
              <span>Scan New Document</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#102442] px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-white hover:border-[#2878FF] transition whitespace-nowrap"
            >
              <Upload className="h-4 w-4 text-[#2878FF] dark:text-[#66A3FF] shrink-0" />
              <span>Upload Document</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('ocr')}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition whitespace-nowrap ${
                activeTab === 'ocr'
                  ? 'border-[#7654E8] bg-[#7654E8]/15 text-[#7654E8] dark:text-[#A78FFF]'
                  : 'border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#081426] text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]'
              }`}
            >
              <FileText className="h-4 w-4 shrink-0" />
              <span>Extract Text</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('pdf')}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition whitespace-nowrap ${
                activeTab === 'pdf'
                  ? 'border-[#2878FF] bg-[#2878FF]/15 text-[#2878FF] dark:text-[#66A3FF]'
                  : 'border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#081426] text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]'
              }`}
            >
              <FileDown className="h-4 w-4 shrink-0" />
              <span>Create PDF</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('my-scans')}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition whitespace-nowrap tabular-nums ${
                activeTab === 'my-scans'
                  ? 'border-[#2878FF] bg-[#2878FF]/15 text-[#2878FF] dark:text-[#66A3FF]'
                  : 'border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#081426] text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]'
              }`}
            >
              <FolderOpen className="h-4 w-4 shrink-0" />
              <span>My Scans ({savedScans.length})</span>
            </button>
          </div>

          {pages.length > 0 && activeTab !== 'workspace' && (
            <button
              type="button"
              onClick={() => setActiveTab('workspace')}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF] whitespace-nowrap"
            >
              <ScanLine className="h-4 w-4 text-[#2878FF]" />
              <span className="tabular-nums">Back to Page Studio ({pages.length})</span>
            </button>
          )}
        </div>

        {/* Active document title + quick local save */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-200/80 dark:border-[#2878FF]/15">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
            <label className="flex items-center gap-2 flex-1 min-w-[220px] max-w-md">
              <span className="text-xs font-semibold text-slate-500 dark:text-[#AFC4E8] shrink-0">
                Document Name
              </span>
              <input
                type="text"
                maxLength={120}
                value={documentName}
                onChange={(e) => setDocumentName(e.target.value)}
                placeholder="Enter document name"
                className="w-full rounded-lg border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-sm font-medium text-slate-900 dark:text-white focus:border-[#2878FF] focus:outline-none"
              />
            </label>
            <div className="text-xs text-slate-500 dark:text-[#AFC4E8] tabular-nums">
              <span>{pages.length} {pages.length === 1 ? 'page' : 'pages'}</span>
              {activeDocId && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>Saved on this device</span>
                </>
              )}
            </div>
          </div>

          {pages.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSaveCurrentScanLocally()}
                disabled={Boolean(busyMessage)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442] px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-white hover:border-[#2878FF] disabled:opacity-50 whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5 text-[#2878FF]" />
                <span>{activeDocId ? 'Update Saved Scan' : 'Save to My Scans'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCreatePdf()}
                disabled={Boolean(busyMessage)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#2878FF] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Quick Export PDF</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Honest privacy notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/20 bg-slate-50/90 dark:bg-[#102442]/70 px-4 py-3 text-xs text-slate-600 dark:text-[#AFC4E8]">
        <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          All camera capture, cropping, perspective correction, PDF generation, and &ldquo;My Scans&rdquo;
          storage run locally inside your browser without uploading your documents to LifeHub servers.
          OCR runs locally via Tesseract.js in your browser (downloading a language pack from jsDelivr on first use and caching it in your browser).
        </p>
      </div>

      {/* Live Progress / Status / Error Banners */}
      {busyMessage && (
        <div className="rounded-xl border border-[#2878FF]/30 bg-blue-50/70 dark:bg-[#102442] p-4 space-y-2">
          <div className="flex items-center justify-between gap-3 text-xs font-semibold text-blue-800 dark:text-[#E2EBFA]">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-[#2878FF]" />
              {busyMessage}
            </span>
            {progressPercent > 0 && <span className="font-mono tabular-nums">{progressPercent}%</span>}
          </div>
          {progressPercent > 0 && (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-blue-200 dark:bg-[#081426]">
              <div
                className="h-full bg-gradient-to-r from-[#2878FF] to-[#7654E8] transition-all duration-200"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          )}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs sm:text-sm text-rose-800 dark:text-rose-200"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-600 dark:text-rose-300 hover:opacity-80 shrink-0"
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/35 px-4 py-3 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{statusMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-emerald-700 dark:text-emerald-300 hover:opacity-80 shrink-0"
            aria-label="Dismiss message"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Live Camera Capture Panel (Opened only on user click) */}
      {cameraOpen && (
        <section className="rounded-2xl border border-[#2878FF]/40 bg-[#081426] p-4 sm:p-5 text-white space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold">Camera Document Capture</h2>
              <p className="text-xs text-[#AFC4E8]">
                Hold your document flat under bright light, then tap Capture Page for one or multiple pages.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSwitchCamera}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#2878FF]/35 bg-[#102442] px-3 py-2 text-xs font-semibold text-white hover:border-[#2878FF]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{facingMode === 'environment' ? 'Rear Camera' : 'Front Camera'}</span>
              </button>
              <button
                type="button"
                onClick={handleCloseCamera}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-700 bg-[#102442] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500"
              >
                <X className="h-3.5 w-3.5" />
                <span>Close</span>
              </button>
            </div>
          </div>

          {cameraError ? (
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/40 p-4 space-y-3 text-xs sm:text-sm text-amber-100">
              <div className="flex items-start gap-2.5">
                <CameraOff className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{cameraError}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => nativeCameraInputRef.current?.click()}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#2878FF] px-4 py-2 text-xs font-semibold text-white"
                >
                  <Camera className="h-4 w-4" />
                  <span>Open Phone Camera Snap</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#2878FF]/40 bg-[#102442] px-4 py-2 text-xs font-semibold text-white"
                >
                  <Upload className="h-4 w-4" />
                  <span>Upload Image Files</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative overflow-hidden rounded-xl border border-[#2878FF]/30 bg-black flex items-center justify-center min-h-[260px] max-h-[58vh]">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className="w-full max-h-[58vh] object-contain"
                />
                {cameraStarting && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#081426]/85 text-xs text-[#AFC4E8]">
                    <Loader2 className="h-6 w-6 animate-spin text-[#2878FF]" />
                    <span>Requesting camera access…</span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[#AFC4E8] tabular-nums">
                  Captured in session: {pages.length} {pages.length === 1 ? 'page' : 'pages'}
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => nativeCameraInputRef.current?.click()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#2878FF]/35 bg-[#102442] px-3.5 py-2 text-xs font-semibold text-[#AFC4E8] hover:text-white"
                  >
                    <ImagePlus className="h-4 w-4" />
                    <span>Native Camera Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCaptureCameraFrame()}
                    disabled={!cameraActive || Boolean(busyMessage)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-5 py-2.5 text-sm font-semibold text-white shadow-md disabled:opacity-50"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Capture Page</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 1: WORKSPACE (MULTI-PAGE SCANNER STUDIO) */}
      {activeTab === 'workspace' && (
        <div className="space-y-6">
          {pages.length === 0 ? (
            <section
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void handleUploadFiles(e.dataTransfer.files);
              }}
              className="rounded-2xl border border-dashed border-slate-300 dark:border-[#2878FF]/35 bg-white dark:bg-[#081426] p-6 sm:p-10 text-center space-y-6"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2878FF]/15 to-[#7654E8]/20 text-[#2878FF] dark:text-[#66A3FF]">
                <ScanLine className="h-7 w-7" />
              </div>

              <div className="max-w-xl mx-auto space-y-2">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                  Scan or Upload Your First Document
                </h2>
                <p className="text-sm text-slate-600 dark:text-[#AFC4E8] leading-relaxed">
                  Capture multi-page receipts, notes, contracts, or printed handouts directly with your camera or drop image files here. Auto-crop, enhance, extract editable text, and export clean PDFs locally.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => void startCamera('environment')}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-110 transition"
                >
                  <Camera className="h-4 w-4" />
                  <span>Open Camera Scanner</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#102442] px-5 py-2.5 text-sm font-semibold text-slate-800 dark:text-white hover:border-[#2878FF] transition"
                >
                  <Upload className="h-4 w-4 text-[#2878FF]" />
                  <span>Choose Images (JPG / PNG)</span>
                </button>
                <button
                  type="button"
                  onClick={() => nativeCameraInputRef.current?.click()}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#081426] px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF] transition sm:hidden"
                >
                  <ImagePlus className="h-4 w-4 text-[#7654E8]" />
                  <span>Phone Camera Photo</span>
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-3 text-left max-w-3xl mx-auto pt-4 border-t border-slate-200/80 dark:border-[#2878FF]/15">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[#2878FF] dark:text-[#66A3FF]">01. Capture or Upload</div>
                  <p className="text-xs text-slate-600 dark:text-[#AFC4E8] leading-relaxed">
                    Snap multiple pages on Android or desktop camera, or upload photos from your gallery.
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[#7654E8] dark:text-[#A78FFF]">02. Crop &amp; Enhance</div>
                  <p className="text-xs text-slate-600 dark:text-[#AFC4E8] leading-relaxed">
                    Auto-detect corners or drag handles manually, rotate upright, and apply B&amp;W or Enhance filters.
                  </p>
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">03. OCR &amp; Export</div>
                  <p className="text-xs text-slate-600 dark:text-[#AFC4E8] leading-relaxed">
                    Extract copyable multi-language text, save locally to My Scans, or export JPG, PNG, or PDF.
                  </p>
                </div>
              </div>
            </section>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12 items-start">
              {/* Left / Main Stage: Active Page Preview & Crop Editor */}
              <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#081426] p-4 sm:p-5 space-y-4">
                {activePage && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-[#2878FF]/15">
                      <div className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8] tabular-nums">
                        <strong className="font-semibold text-slate-900 dark:text-white">
                          Page {pages.findIndex((p) => p.id === activePage.id) + 1} of {pages.length}
                        </strong>
                        <span aria-hidden="true"> · </span>
                        <span>{activePage.width} × {activePage.height} px</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void reprocessPage(activePage.id, { rotation: activePage.rotation - 90 })}
                          disabled={Boolean(busyMessage)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF]"
                          title="Rotate 90° left"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Left</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void reprocessPage(activePage.id, { rotation: activePage.rotation + 90 })}
                          disabled={Boolean(busyMessage)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF]"
                          title="Rotate 90° right"
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                          <span>Right</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDraftCorners(cloneCorners(activePage.corners));
                            setCropMode((prev) => !prev);
                          }}
                          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                            cropMode
                              ? 'border-[#2878FF] bg-[#2878FF] text-white'
                              : 'border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#102442] text-slate-800 dark:text-white hover:border-[#2878FF]'
                          }`}
                        >
                          <Crop className="h-3.5 w-3.5" />
                          <span>{cropMode ? 'Editing Crop' : 'Crop & Perspective'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Interactive Image / 4-Corner Perspective Stage */}
                    <div className="rounded-xl bg-slate-100 dark:bg-[#050C17] p-3 sm:p-4 flex items-center justify-center min-h-[300px] max-h-[65vh] overflow-hidden">
                      {cropMode ? (
                        <div
                          ref={cropStageRef}
                          className="relative inline-block select-none touch-none max-w-full"
                        >
                          <img
                            src={activePage.originalUrl}
                            alt="Original document page for corner cropping"
                            draggable={false}
                            className="block max-h-[56vh] w-auto max-w-full rounded-lg pointer-events-none"
                          />
                          <svg
                            viewBox="0 0 100 100"
                            preserveAspectRatio="none"
                            className="absolute inset-0 h-full w-full pointer-events-none rounded-lg"
                          >
                            <path
                              d={cropMaskPath}
                              fill="rgba(8, 20, 38, 0.55)"
                              fillRule="evenodd"
                            />
                            <polygon
                              points={cropPolygonPoints}
                              fill="none"
                              stroke="#2878FF"
                              strokeWidth="0.7"
                            />
                          </svg>
                          {draftCorners.map((pt, idx) => (
                            <button
                              key={idx}
                              type="button"
                              aria-label={`Drag corner ${idx + 1}`}
                              onPointerDown={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setDraggingCornerIdx(idx);
                              }}
                              style={{
                                left: `${pt.x * 100}%`,
                                top: `${pt.y * 100}%`,
                              }}
                              className="absolute -translate-x-1/2 -translate-y-1/2 h-9 w-9 rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing touch-none focus:outline-none"
                            >
                              <span className="h-4.5 w-4.5 rounded-full bg-[#2878FF] border-2 border-white shadow-md" />
                            </button>
                          ))}
                        </div>
                      ) : (
                        <img
                          src={activePage.processedUrl}
                          alt={`Scanned page ${pages.findIndex((p) => p.id === activePage.id) + 1}`}
                          className="max-h-[58vh] w-auto max-w-full rounded-lg shadow-sm object-contain"
                        />
                      )}
                    </div>

                    {/* Crop toolbar when editing corners */}
                    {cropMode && (
                      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#2878FF]/30 bg-blue-50/70 dark:bg-[#102442] p-3">
                        <span className="text-xs text-slate-700 dark:text-[#E2EBFA]">
                          Drag the 4 corner handles to frame the document edges.
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleAutoDetectOnActivePage()}
                            disabled={Boolean(busyMessage)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2878FF]/35 bg-white dark:bg-[#081426] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-white hover:border-[#2878FF]"
                          >
                            <Wand2 className="h-3.5 w-3.5 text-[#7654E8]" />
                            <span>Auto-Detect Edges</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleResetCrop()}
                            disabled={Boolean(busyMessage)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#081426] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8]"
                          >
                            <span>Full Frame</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleApplyCrop()}
                            disabled={Boolean(busyMessage)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#2878FF] px-3.5 py-1.5 text-xs font-semibold text-white hover:brightness-110"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Apply Crop &amp; Perspective</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Filter presets & Page Export bar */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-slate-500 dark:text-[#AFC4E8] mr-1">
                          Filter:
                        </span>
                        {FILTER_LABELS.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => void reprocessPage(activePage.id, { filter: f.id })}
                            disabled={Boolean(busyMessage)}
                            className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                              activePage.filter === f.id
                                ? 'bg-[#2878FF] text-white'
                                : 'bg-slate-100 dark:bg-[#102442] text-slate-700 dark:text-[#AFC4E8] hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleDownloadPageImage(activePage, 'jpeg')}
                          disabled={Boolean(busyMessage)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#102442] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-white hover:border-[#2878FF]"
                        >
                          <FileImage className="h-3.5 w-3.5 text-[#2878FF]" />
                          <span>Save JPG</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownloadPageImage(activePage, 'png')}
                          disabled={Boolean(busyMessage)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#102442] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-white hover:border-[#2878FF]"
                        >
                          <FileImage className="h-3.5 w-3.5 text-[#7654E8]" />
                          <span>Save PNG</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Right Column: Multi-Page Queue & Quick Actions */}
              <aside className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#081426] p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white tabular-nums">
                    Scanned Pages ({pages.length})
                  </h3>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void startCamera(facingMode)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF]"
                      title="Capture another page"
                    >
                      <Camera className="h-3.5 w-3.5 text-[#2878FF]" />
                      <span>+ Cam</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF]"
                      title="Upload more images"
                    >
                      <Upload className="h-3.5 w-3.5 text-[#7654E8]" />
                      <span>+ Add</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5 max-h-[52vh] overflow-y-auto pr-1">
                  {pages.map((page, index) => {
                    const isSelected = activePage?.id === page.id;
                    return (
                      <div
                        key={page.id}
                        className={`flex items-center gap-3 rounded-xl border p-2.5 transition ${
                          isSelected
                            ? 'border-[#2878FF] bg-blue-50/70 dark:bg-[#102442]'
                            : 'border-slate-200 dark:border-[#2878FF]/20 bg-slate-50/60 dark:bg-[#0D1E38]/60 hover:border-[#2878FF]/50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActivePageId(page.id);
                            setCropMode(false);
                          }}
                          className="flex items-center gap-3 flex-1 min-w-0 text-left"
                        >
                          <img
                            src={page.thumbDataUrl || page.processedUrl}
                            alt={`Page ${index + 1} thumbnail`}
                            className="h-14 w-11 rounded-md object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-white"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                              Page {index + 1}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-[#AFC4E8] truncate tabular-nums">
                              {page.width}×{page.height} · {FILTER_LABELS.find((f) => f.id === page.filter)?.label}
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleMovePage(index, -1)}
                            disabled={index === 0}
                            aria-label={`Move page ${index + 1} earlier`}
                            className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-[#AFC4E8] hover:bg-slate-200/70 dark:hover:bg-[#172C49] disabled:opacity-30"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMovePage(index, 1)}
                            disabled={index === pages.length - 1}
                            aria-label={`Move page ${index + 1} later`}
                            className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-[#AFC4E8] hover:bg-slate-200/70 dark:hover:bg-[#172C49] disabled:opacity-30"
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePage(page.id)}
                            aria-label={`Delete page ${index + 1}`}
                            className="h-8 w-8 rounded-lg flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-100/70 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-slate-200/80 dark:border-[#2878FF]/15 grid gap-2">
                  <button
                    type="button"
                    onClick={() => void handleRunOcr()}
                    disabled={ocrRunning || Boolean(busyMessage)}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#7654E8] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>Extract Text from {pages.length === 1 ? 'Page' : 'All Pages'} (OCR)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('pdf')}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#2878FF]/40 bg-blue-50/70 dark:bg-[#102442] px-4 py-2 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:border-[#2878FF]"
                  >
                    <FileDown className="h-4 w-4" />
                    <span>Configure &amp; Export PDF</span>
                  </button>
                </div>
              </aside>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: OCR TEXT EXTRACTION */}
      {activeTab === 'ocr' && (
        <section className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#081426] p-4 sm:p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-[#2878FF]/15">
            <div className="space-y-1">
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                OCR Text Extraction
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8]">
                Extract editable text from scanned pages in multiple languages locally in your browser.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-white">
                <Languages className="h-4 w-4 text-[#7654E8]" />
                <select
                  value={ocrLanguage}
                  onChange={(e) => setOcrLanguage(e.target.value)}
                  aria-label="OCR Document Language"
                  className="bg-transparent focus:outline-none text-slate-900 dark:text-white"
                >
                  {OCR_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code} className="bg-white dark:bg-[#081426]">
                      {lang.label}
                    </option>
                  ))}
                </select>
              </label>

              {pages.length > 1 && (
                <select
                  value={ocrScope}
                  onChange={(e) => setOcrScope(e.target.value as 'current' | 'all')}
                  aria-label="OCR Page Scope"
                  className="min-h-[40px] rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white"
                >
                  <option value="all">All {pages.length} Pages</option>
                  <option value="current">
                    Current Page ({pages.findIndex((p) => p.id === activePage?.id) + 1})
                  </option>
                </select>
              )}

              <button
                type="button"
                onClick={() => void handleRunOcr()}
                disabled={ocrRunning || pages.length === 0}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#7654E8] to-[#2878FF] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
              >
                {ocrRunning ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileText className="h-4 w-4" />
                )}
                <span>{ocrRunning ? 'Extracting…' : 'Run OCR Now'}</span>
              </button>
            </div>
          </div>

          {ocrRunning && (
            <div className="rounded-xl border border-[#7654E8]/30 bg-violet-50/60 dark:bg-[#102442] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-white">
                <span>{ocrStatusLabel || 'Reading document text…'}</span>
                <span className="font-mono tabular-nums">{ocrProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#081426]">
                <div
                  className="h-full bg-gradient-to-r from-[#7654E8] to-[#2878FF] transition-all duration-200"
                  style={{ width: `${ocrProgress}%` }}
                />
              </div>
            </div>
          )}

          {pages.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-[#2878FF]/25 p-8 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-[#AFC4E8]">
                No pages loaded yet. Scan with your camera or upload an image first to extract text.
              </p>
              <div className="flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void startCamera(facingMode)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#2878FF] px-4 py-2 text-xs font-semibold text-white"
                >
                  <Camera className="h-4 w-4" />
                  <span>Scan New Document</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#102442] px-4 py-2 text-xs font-semibold text-slate-800 dark:text-white"
                >
                  <Upload className="h-4 w-4" />
                  <span>Upload Image</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-5 lg:grid-cols-12 items-start">
              <div className="lg:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-slate-500 dark:text-[#AFC4E8] tabular-nums">
                    <span>{ocrWordCount} words</span>
                    <span aria-hidden="true"> · </span>
                    <span>{ocrText.length} characters</span>
                    {ocrResultMeta && ocrResultMeta.averageConfidence > 0 && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>OCR confidence {ocrResultMeta.averageConfidence}%</span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyText(ocrText, 'all')}
                      disabled={!ocrText.trim()}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#2878FF] px-3.5 py-1.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-40"
                    >
                      {copiedId === 'all' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedId === 'all' ? 'Copied All' : 'Copy All Text'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadOcrTxt}
                      disabled={!ocrText.trim()}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#102442] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-white disabled:opacity-40"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download .TXT</span>
                    </button>
                  </div>
                </div>

                <textarea
                  rows={14}
                  value={ocrText}
                  onChange={(e) => setOcrText(e.target.value)}
                  placeholder="Click 'Run OCR Now' to extract readable text from your scanned document. You can freely edit, select, or copy individual sections here."
                  className="w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] p-4 text-sm leading-relaxed text-slate-900 dark:text-white focus:border-[#2878FF] focus:outline-none"
                />
              </div>

              {/* Copyable Individual Sections */}
              <div className="lg:col-span-5 space-y-3">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Individual Extracted Sections
                </h3>
                {!ocrResultMeta || ocrResultMeta.sections.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-[#AFC4E8] leading-relaxed">
                    Once OCR finishes, each detected page and paragraph block appears here so you can copy individual sections with one tap.
                  </p>
                ) : (
                  <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                    {ocrResultMeta.sections.map((section) => (
                      <div
                        key={section.pageNumber}
                        className="rounded-xl border border-slate-200 dark:border-[#2878FF]/20 bg-slate-50 dark:bg-[#102442] p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-800 dark:text-white tabular-nums">
                            Page {section.pageNumber} · {section.confidence}% confidence
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyText(section.text, `page-${section.pageNumber}`)}
                            disabled={!section.text}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#081426] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-white hover:border-[#2878FF]"
                          >
                            {copiedId === `page-${section.pageNumber}` ? (
                              <Check className="h-3 w-3 text-emerald-500" />
                            ) : (
                              <Copy className="h-3 w-3 text-[#2878FF]" />
                            )}
                            <span>{copiedId === `page-${section.pageNumber}` ? 'Copied' : 'Copy Page'}</span>
                          </button>
                        </div>

                        {section.paragraphs.length === 0 ? (
                          <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
                            No text recognised on this page.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {section.paragraphs.map((para, pIdx) => {
                              const secKey = `p-${section.pageNumber}-${pIdx}`;
                              return (
                                <div
                                  key={secKey}
                                  className="rounded-lg border border-slate-200/80 dark:border-[#2878FF]/15 bg-white dark:bg-[#081426] p-2.5 flex items-start justify-between gap-2"
                                >
                                  <p className="text-xs text-slate-700 dark:text-[#E2EBFA] leading-relaxed select-text">
                                    {para}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => void handleCopyText(para, secKey)}
                                    title="Copy this section"
                                    className="h-7 w-7 rounded-md flex items-center justify-center text-slate-500 dark:text-[#AFC4E8] hover:text-[#2878FF] shrink-0"
                                  >
                                    {copiedId === secKey ? (
                                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                                    ) : (
                                      <Copy className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: PDF CREATOR */}
      {activeTab === 'pdf' && (
        <section className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#081426] p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-[#2878FF]/15">
            <div className="space-y-1">
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                Create Multi-Page PDF
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8]">
                Reorder pages, select standard paper sizes, and generate a clean downloadable PDF locally.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCreatePdf()}
              disabled={pages.length === 0 || Boolean(busyMessage)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-5 py-2.5 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
            >
              <FileDown className="h-4 w-4" />
              <span>Download PDF ({pages.length} {pages.length === 1 ? 'Page' : 'Pages'})</span>
            </button>
          </div>

          {pages.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-[#2878FF]/25 p-8 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-[#AFC4E8]">
                Add or scan document pages first, then configure your PDF layout here.
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#2878FF] px-4 py-2 text-xs font-semibold text-white"
              >
                <Upload className="h-4 w-4" />
                <span>Upload Images</span>
              </button>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5 space-y-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-[#E2EBFA]">
                    Page Size
                  </span>
                  <select
                    value={pdfPageSize}
                    onChange={(e) => setPdfPageSize(e.target.value as PdfPageSizeOption)}
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="a4">A4 (210 × 297 mm)</option>
                    <option value="letter">US Letter (8.5 × 11 in)</option>
                    <option value="legal">US Legal (8.5 × 14 in)</option>
                    <option value="fit">Fit to Scanned Page Size</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-[#E2EBFA]">
                    Orientation
                  </span>
                  <select
                    value={pdfOrientation}
                    onChange={(e) => setPdfOrientation(e.target.value as PdfOrientationOption)}
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="auto">Auto (Match Each Page)</option>
                    <option value="portrait">Portrait</option>
                    <option value="landscape">Landscape</option>
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-[#E2EBFA]">
                      Page Margin
                    </span>
                    <select
                      value={pdfMarginPt}
                      onChange={(e) => setPdfMarginPt(Number(e.target.value))}
                      className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-sm text-slate-900 dark:text-white"
                    >
                      <option value={0}>Borderless (0 pt)</option>
                      <option value={20}>Standard (20 pt)</option>
                      <option value={36}>Wide (36 pt)</option>
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-[#E2EBFA]">
                      PDF Image Quality
                    </span>
                    <select
                      value={pdfQuality}
                      onChange={(e) => setPdfQuality(e.target.value as 'high' | 'balanced')}
                      className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-sm text-slate-900 dark:text-white"
                    >
                      <option value="high">High Resolution</option>
                      <option value="balanced">Balanced File Size</option>
                    </select>
                  </label>
                </div>

                {ocrText.trim() && (
                  <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/20 bg-slate-50 dark:bg-[#102442] p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeOcrAppendix}
                      onChange={(e) => setIncludeOcrAppendix(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded accent-[#2878FF]"
                    />
                    <span className="text-xs text-slate-700 dark:text-[#E2EBFA] leading-relaxed">
                      Append extracted OCR text as a readable text page at the end of the PDF
                    </span>
                  </label>
                )}
              </div>

              <div className="lg:col-span-7 space-y-3">
                <div className="text-xs font-semibold text-slate-700 dark:text-[#E2EBFA]">
                  Page Export Order (Move Left/Right to Reorder)
                </div>
                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                  {pages.map((p, idx) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-slate-200 dark:border-[#2878FF]/20 bg-slate-50 dark:bg-[#102442] p-2.5 space-y-2"
                    >
                      <img
                        src={p.thumbDataUrl || p.processedUrl}
                        alt={`PDF page ${idx + 1}`}
                        className="w-full h-36 object-contain rounded-lg bg-white"
                      />
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-slate-800 dark:text-white tabular-nums">
                          Page {idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleMovePage(idx, -1)}
                            disabled={idx === 0}
                            aria-label={`Move PDF page ${idx + 1} earlier`}
                            className="h-7 w-7 rounded-md flex items-center justify-center text-slate-600 dark:text-[#AFC4E8] hover:bg-slate-200 dark:hover:bg-[#172C49] disabled:opacity-30"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMovePage(idx, 1)}
                            disabled={idx === pages.length - 1}
                            aria-label={`Move PDF page ${idx + 1} later`}
                            className="h-7 w-7 rounded-md flex items-center justify-center text-slate-600 dark:text-[#AFC4E8] hover:bg-slate-200 dark:hover:bg-[#172C49] disabled:opacity-30"
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 4: MY SCANS (LOCAL DOCUMENT ORGANISER) */}
      {activeTab === 'my-scans' && (
        <section className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#081426] p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-[#2878FF]/15">
            <div className="space-y-1">
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                My Scans (Saved on This Device)
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8]">
                Reopen saved multi-page scans to crop, extract text, rename, export PDF, or clean up device storage.
              </p>
            </div>
            {pages.length > 0 && (
              <button
                type="button"
                onClick={() => void handleSaveCurrentScanLocally()}
                disabled={Boolean(busyMessage)}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#2878FF] px-4 py-2 text-xs font-semibold text-white hover:brightness-110"
              >
                <Save className="h-4 w-4" />
                <span>Save Current Document</span>
              </button>
            )}
          </div>

          {loadingSaved ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-slate-500 dark:text-[#AFC4E8]">
              <Loader2 className="h-4 w-4 animate-spin text-[#2878FF]" />
              <span>Loading saved scans…</span>
            </div>
          ) : savedScans.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-[#2878FF]/25 p-8 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-[#AFC4E8]">
                No documents saved locally yet. Scan or upload pages and click &ldquo;Save to My Scans&rdquo; to keep them on this device.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('workspace')}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#2878FF] px-4 py-2 text-xs font-semibold text-white"
              >
                <ScanLine className="h-4 w-4" />
                <span>Go to Scanner Studio</span>
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {savedScans.map((doc) => (
                <div
                  key={doc.id}
                  className="rounded-xl border border-slate-200 dark:border-[#2878FF]/20 bg-slate-50/80 dark:bg-[#102442] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    {doc.previewThumbUrl ? (
                      <img
                        src={doc.previewThumbUrl}
                        alt={doc.name}
                        className="h-20 w-16 rounded-lg object-cover border border-slate-200 dark:border-slate-700 bg-white shrink-0"
                      />
                    ) : (
                      <div className="h-20 w-16 rounded-lg bg-slate-200 dark:bg-[#081426] flex items-center justify-center shrink-0">
                        <FileText className="h-6 w-6 text-slate-400" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-1">
                      {renamingId === doc.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={renameDraft}
                            onChange={(e) => setRenameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') void handleCommitRename(doc.id);
                              if (e.key === 'Escape') setRenamingId(null);
                            }}
                            autoFocus
                            className="w-full rounded-lg border border-[#2878FF] bg-white dark:bg-[#081426] px-2 py-1 text-xs font-semibold text-slate-900 dark:text-white"
                          />
                          <button
                            type="button"
                            onClick={() => void handleCommitRename(doc.id)}
                            aria-label="Save name"
                            className="h-7 w-7 rounded-lg bg-[#2878FF] text-white flex items-center justify-center shrink-0"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-1">
                          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                            {doc.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingId(doc.id);
                              setRenameDraft(doc.name);
                            }}
                            aria-label={`Rename ${doc.name}`}
                            className="h-7 w-7 rounded-md flex items-center justify-center text-slate-500 dark:text-[#AFC4E8] hover:text-[#2878FF] shrink-0"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}

                      <div className="text-xs text-slate-500 dark:text-[#AFC4E8] tabular-nums">
                        <span>{doc.pageCount} {doc.pageCount === 1 ? 'page' : 'pages'}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{new Date(doc.updatedAt).toLocaleDateString()}</span>
                      </div>
                      {doc.ocrText && (
                        <p className="text-[11px] text-slate-500 dark:text-[#AFC4E8] line-clamp-2">
                          {doc.ocrText}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-[#2878FF]/15">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleReopenSavedScan(doc.id)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#2878FF] px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                        <span>Reopen</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleExportSavedScanPdf(doc.id)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#081426] px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF]"
                      >
                        <FileDown className="h-3.5 w-3.5 text-[#2878FF]" />
                        <span>PDF</span>
                      </button>
                    </div>

                    {confirmDeleteId === doc.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleConfirmDeleteSaved(doc.id)}
                          className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-500 dark:text-[#AFC4E8]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(doc.id)}
                        aria-label={`Delete ${doc.name}`}
                        className="h-8 w-8 rounded-lg flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-100/70 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
