import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eraser,
  Eye,
  FileCheck2,
  Lock,
  PenTool,
  RotateCcw,
  RotateCw,
  Search,
  ShieldAlert,
  Stamp,
  Type,
  Unlock,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import {
  addPageNumbersToPdfBytes,
  buildOutputFilename,
  formatPageNumberLabel,
  inspectPdfSecurity,
  organizeOrRotatePdfBytes,
  parsePageRanges,
  protectPdfWithPassword,
  signPdfBytes,
  unlockPdfWithAuthorizedPassword,
  validateDocumentFile,
  watermarkPdfBytes,
  type PageNumberPosition,
  type PageNumberStyle,
  type PdfWatermarkOptions,
} from '../../../utils/pdfProcessing';
import { consumePendingWorkspaceDocId } from '../../../utils/pdfDocumentStorage';
import {
  downloadUint8Array,
  extractPdfPagesText,
  pdfjsLib,
  PdfDropzone,
  PdfFeedbackBanners,
  PdfFileSummaryBar,
  PdfProgressBar,
  recordToFile,
  renderPdfFirstPageThumb,
  renderPdfPageThumbnails,
} from './PdfSharedUi';

export type PdfExtendedToolId =
  | 'pdf-extractor'
  | 'pdf-rotator'
  | 'pdf-watermark'
  | 'pdf-page-numbers'
  | 'pdf-protector'
  | 'pdf-unlocker'
  | 'pdf-signer'
  | 'pdf-viewer';

interface PageThumbItem {
  index: number;
  thumbUrl: string;
  rotation: number;
  selected: boolean;
}

export const PdfExtendedTools: React.FC<{ toolId: PdfExtendedToolId }> = ({ toolId }) => {
  const { documentRecords, saveDocumentEntry } = useWorkspace();

  const [file, setFile] = useState<File | null>(null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Extractor & Rotator
  const [thumbs, setThumbs] = useState<PageThumbItem[]>([]);
  const [extractRangeInput, setExtractRangeInput] = useState('1');

  // Watermark
  const [wmMode, setWmMode] = useState<'text' | 'image'>('text');
  const [wmText, setWmText] = useState('CONFIDENTIAL');
  const [wmColor, setWmColor] = useState('#1e3a8a');
  const [wmFontSize, setWmFontSize] = useState(44);
  const [wmOpacity, setWmOpacity] = useState(0.28);
  const [wmRotation, setWmRotation] = useState(45);
  const [wmPosition, setWmPosition] = useState<PdfWatermarkOptions['position']>('center');
  const [wmPagesInput, setWmPagesInput] = useState('');
  const [wmImageBytes, setWmImageBytes] = useState<Uint8Array | null>(null);
  const [wmImageMime, setWmImageMime] = useState<string>('image/png');
  const [wmImageName, setWmImageName] = useState<string>('');
  const [wmImageWidthPct, setWmImageWidthPct] = useState(30);

  // Page Numbers
  const [pnPosition, setPnPosition] = useState<PageNumberPosition>('bottom-center');
  const [pnStyle, setPnStyle] = useState<PageNumberStyle>('page-of');
  const [pnStart, setPnStart] = useState(1);
  const [pnFontSize, setPnFontSize] = useState(11);
  const [pnColor, setPnColor] = useState('#1e293b');
  const [pnSkipFirst, setPnSkipFirst] = useState(false);

  // Protector / Unlocker
  const [securityInfo, setSecurityInfo] = useState<{ encrypted: boolean; algorithm?: string } | null>(
    null
  );
  const [userPassword, setUserPassword] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [encAlgo, setEncAlgo] = useState<'AES-256' | 'RC4'>('AES-256');
  const [allowPrinting, setAllowPrinting] = useState(true);
  const [allowCopying, setAllowCopying] = useState(false);
  const [allowModifying, setAllowModifying] = useState(false);
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlockAuthorized, setUnlockAuthorized] = useState(false);

  // Signer
  const [sigMode, setSigMode] = useState<'draw' | 'type' | 'upload'>('draw');
  const [sigTypedText, setSigTypedText] = useState('A. Sterling');
  const [sigPenColor, setSigPenColor] = useState('#0f172a');
  const [sigDataUrl, setSigDataUrl] = useState<string | null>(null);
  const [sigPageIdx, setSigPageIdx] = useState(0);
  const [sigAllPages, setSigAllPages] = useState(false);
  const [sigXPct, setSigXPct] = useState(72);
  const [sigYPct, setSigYPct] = useState(82);
  const [sigWidthPct, setSigWidthPct] = useState(26);
  const [sigLabel, setSigLabel] = useState('');
  const [sigIncludeDate, setSigIncludeDate] = useState(true);
  const [sigPagePreviewUrl, setSigPagePreviewUrl] = useState<string | null>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  // Viewer
  const [viewerPage, setViewerPage] = useState(1);
  const [viewerZoom, setViewerZoom] = useState(1.1);
  const [viewerSearchQuery, setViewerSearchQuery] = useState('');
  const [viewerPagesText, setViewerPagesText] = useState<
    Array<{ pageNumber: number; rawText: string }>
  >([]);
  const [showExtractedText, setShowExtractedText] = useState(false);
  const [copiedTextFlag, setCopiedTextFlag] = useState(false);
  const viewerCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const resetAll = () => {
    setFile(null);
    setBuffer(null);
    setPageCount(0);
    setThumbs([]);
    setSecurityInfo(null);
    setStatusMsg(null);
    setErrorMsg(null);
    setProgress(0);
    setViewerPagesText([]);
    setViewerPage(1);
    setSigPagePreviewUrl(null);
  };

  const logProcessedDoc = async (
    outBytes: Uint8Array,
    outName: string,
    origBytes: number,
    outPages: number,
    note: string
  ) => {
    const blob = new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' });
    const thumb = await renderPdfFirstPageThumb(outBytes.buffer.slice(0) as ArrayBuffer);
    await saveDocumentEntry(
      {
        title: outName.replace(/\.pdf$/i, ''),
        originalName: outName,
        mimeType: 'application/pdf',
        sourceKind: 'pdf',
        toolId,
        status: 'completed',
        favorite: false,
        origSizeBytes: origBytes,
        outputSizeBytes: outBytes.byteLength,
        pageCount: outPages,
        summaryNote: note,
        previewThumbUrl: thumb,
      },
      blob
    );
  };

  const loadPdfFile = async (selectedFile: File) => {
    const err = validateDocumentFile(selectedFile, ['pdf']);
    if (err) {
      setErrorMsg(err);
      return;
    }

    setBusy(true);
    setProgress(15);
    setErrorMsg(null);
    setStatusMsg(null);
    setThumbs([]);
    setViewerPagesText([]);
    setSigPagePreviewUrl(null);

    try {
      const buf = await selectedFile.arrayBuffer();
      const sec = await inspectPdfSecurity(buf);
      setSecurityInfo(sec);
      setFile(selectedFile);
      setBuffer(buf);

      if (sec.encrypted) {
        setPageCount(0);
        if (toolId === 'pdf-unlocker') {
          setStatusMsg(
            `Detected encrypted PDF (${sec.algorithm || 'Standard'}). Enter your authorized password to decrypt.`
          );
        } else {
          setErrorMsg(
            'This PDF is password-protected. Please unlock it first using the PDF Unlocker tool with its authorized password.'
          );
        }
        setBusy(false);
        return;
      }

      const libDoc = await PDFDocument.load(buf);
      const total = libDoc.getPageCount();
      setPageCount(total);
      setExtractRangeInput(`1-${Math.min(total, 2)}`);
      setSigPageIdx(0);

      if (toolId === 'pdf-extractor' || toolId === 'pdf-rotator') {
        const rendered = await renderPdfPageThumbnails(buf, 80, 0.36, (p) =>
          setProgress(20 + Math.round(p * 0.75))
        );
        setThumbs(
          rendered.map((r) => ({
            index: r.index,
            thumbUrl: r.thumbUrl,
            rotation: 0,
            selected: toolId === 'pdf-extractor' ? r.index === 0 : true,
          }))
        );
      } else if (toolId === 'pdf-viewer') {
        setViewerPage(1);
        const extracted = await extractPdfPagesText(buf, {
          onProgress: (p) => setProgress(20 + Math.round(p * 0.75)),
        });
        setViewerPagesText(
          extracted.map((e) => ({ pageNumber: e.pageNumber, rawText: e.rawText }))
        );
      } else if (toolId === 'pdf-signer') {
        const rendered = await renderPdfPageThumbnails(buf, Math.min(total, 40), 0.9, (p) =>
          setProgress(20 + Math.round(p * 0.75))
        );
        setThumbs(
          rendered.map((r) => ({
            index: r.index,
            thumbUrl: r.thumbUrl,
            rotation: 0,
            selected: false,
          }))
        );
        if (rendered[0]) setSigPagePreviewUrl(rendered[0].thumbUrl);
      }
      setProgress(100);
    } catch (e) {
      setErrorMsg(
        e instanceof Error
          ? e.message
          : 'Could not read this PDF file. Ensure it is a valid, uncorrupted PDF.'
      );
    } finally {
      setBusy(false);
    }
  };

  // Auto-load workspace document when opened via "Open in Tool"
  useEffect(() => {
    resetAll();
    const pendingId = consumePendingWorkspaceDocId();
    if (!pendingId) return;
    const match = documentRecords.find((d) => d.id === pendingId && d.sourceKind === 'pdf');
    if (match) {
      recordToFile(match).then((f) => {
        if (f) loadPdfFile(f);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toolId]);

  // Update Signer page preview when changing page index
  useEffect(() => {
    if (toolId === 'pdf-signer' && thumbs[sigPageIdx]) {
      setSigPagePreviewUrl(thumbs[sigPageIdx].thumbUrl);
    }
  }, [toolId, sigPageIdx, thumbs]);

  // Viewer canvas render
  useEffect(() => {
    if (toolId !== 'pdf-viewer' || !buffer || !viewerCanvasRef.current || securityInfo?.encrypted) {
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer.slice(0)) }).promise;
        const clamped = Math.max(1, Math.min(pdf.numPages, viewerPage));
        const page = await pdf.getPage(clamped);
        const vp = page.getViewport({ scale: viewerZoom });
        const canvas = viewerCanvasRef.current;
        if (!canvas || cancelled) return;
        canvas.width = Math.round(vp.width);
        canvas.height = Math.round(vp.height);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
        }
      } catch {
        // ignore abort
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [toolId, buffer, viewerPage, viewerZoom, securityInfo]);

  // 9. Extractor Handler
  const handleApplyRangeSelection = () => {
    const indices = new Set(parsePageRanges(extractRangeInput, pageCount));
    if (indices.size === 0) {
      setErrorMsg(`Enter valid page numbers between 1 and ${pageCount}.`);
      return;
    }
    setErrorMsg(null);
    setThumbs((prev) => prev.map((t) => ({ ...t, selected: indices.has(t.index) })));
  };

  const runExtractPages = async () => {
    if (!file || !buffer) return;
    const chosen = thumbs.filter((t) => t.selected).map((t) => ({ index: t.index, rotation: 0 }));
    if (chosen.length === 0) {
      setErrorMsg('Select at least one page to extract.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await organizeOrRotatePdfBytes(buffer, chosen);
      const outName = buildOutputFilename(file.name, 'extracted', 'pdf');
      downloadUint8Array(res.bytes, outName);
      await logProcessedDoc(
        res.bytes,
        outName,
        file.size,
        res.pageCount,
        `Extracted ${res.pageCount} page(s)`
      );
      setStatusMsg(`Extracted ${res.pageCount} page(s) into "${outName}".`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to extract pages.');
    } finally {
      setBusy(false);
    }
  };

  // 10. Rotator Handler
  const rotateAllPages = (deltaDeg: number) => {
    setThumbs((prev) =>
      prev.map((t) => ({ ...t, rotation: ((t.rotation + deltaDeg) % 360 + 360) % 360 }))
    );
  };

  const runSaveRotatedPdf = async () => {
    if (!file || !buffer || thumbs.length === 0) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await organizeOrRotatePdfBytes(
        buffer,
        thumbs.map((t) => ({ index: t.index, rotation: t.rotation }))
      );
      const outName = buildOutputFilename(file.name, 'rotated', 'pdf');
      downloadUint8Array(res.bytes, outName);
      await logProcessedDoc(
        res.bytes,
        outName,
        file.size,
        res.pageCount,
        `Rotated pages saved (${res.pageCount} pg)`
      );
      setStatusMsg(`Saved rotated PDF "${outName}" (${res.pageCount} pages).`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to save rotated PDF.');
    } finally {
      setBusy(false);
    }
  };

  // 11. Watermark Handler
  const handleWatermarkLogoUpload = async (files: FileList | null) => {
    const imgFile = files?.[0];
    if (!imgFile) return;
    if (imgFile.type === 'image/png' || imgFile.type === 'image/jpeg') {
      const bytes = new Uint8Array(await imgFile.arrayBuffer());
      setWmImageBytes(bytes);
      setWmImageMime(imgFile.type);
      setWmImageName(imgFile.name);
    } else {
      // Convert WebP/other image to PNG via Canvas
      const url = URL.createObjectURL(imgFile);
      const img = new Image();
      img.src = url;
      await new Promise<void>((res) => {
        img.onload = () => res();
      });
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext('2d')?.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'));
      if (blob) {
        setWmImageBytes(new Uint8Array(await blob.arrayBuffer()));
        setWmImageMime('image/png');
        setWmImageName(imgFile.name);
      }
    }
  };

  const runApplyWatermark = async () => {
    if (!file || !buffer) return;
    if (wmMode === 'image' && !wmImageBytes) {
      setErrorMsg('Upload a PNG or JPG logo image for the watermark.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const targetPages = wmPagesInput.trim()
        ? parsePageRanges(wmPagesInput, pageCount)
        : undefined;
      const res = await watermarkPdfBytes(buffer, {
        mode: wmMode,
        text: wmText,
        colorHex: wmColor,
        fontSize: wmFontSize,
        opacity: wmOpacity,
        rotationDeg: wmRotation,
        position: wmPosition,
        imageBytes: wmImageBytes || undefined,
        imageMime: wmImageMime,
        imageWidthPct: wmImageWidthPct,
        pageIndices: targetPages,
      });
      const outName = buildOutputFilename(file.name, 'watermarked', 'pdf');
      downloadUint8Array(res.bytes, outName);
      await logProcessedDoc(
        res.bytes,
        outName,
        file.size,
        res.pageCount,
        wmMode === 'text' ? `Watermark "${wmText}"` : `Logo watermark`
      );
      setStatusMsg(`Applied watermark and downloaded "${outName}".`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to apply watermark.');
    } finally {
      setBusy(false);
    }
  };

  // 12. Page Numbers Handler
  const runApplyPageNumbers = async () => {
    if (!file || !buffer) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await addPageNumbersToPdfBytes(buffer, {
        position: pnPosition,
        style: pnStyle,
        startNumber: Math.max(1, pnStart),
        fontSize: pnFontSize,
        colorHex: pnColor,
        skipFirstPage: pnSkipFirst,
      });
      const outName = buildOutputFilename(file.name, 'numbered', 'pdf');
      downloadUint8Array(res.bytes, outName);
      await logProcessedDoc(
        res.bytes,
        outName,
        file.size,
        res.pageCount,
        `Page numbers (${pnStyle}, ${pnPosition})`
      );
      setStatusMsg(`Added page numbers to "${outName}".`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to add page numbers.');
    } finally {
      setBusy(false);
    }
  };

  // 13. Protector Handler
  const runProtectPdf = async () => {
    if (!file || !buffer) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await protectPdfWithPassword(buffer, {
        userPassword,
        ownerPassword,
        algorithm: encAlgo,
        allowPrinting,
        allowCopying,
        allowModifying,
      });
      const outName = buildOutputFilename(file.name, 'protected', 'pdf');
      downloadUint8Array(res.bytes, outName);
      await logProcessedDoc(
        res.bytes,
        outName,
        file.size,
        res.pageCount,
        `Encrypted with ${encAlgo}`
      );
      setStatusMsg(`Protected "${outName}" with ${encAlgo} password encryption.`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to encrypt PDF.');
    } finally {
      setBusy(false);
    }
  };

  // 14. Unlocker Handler
  const runUnlockPdf = async () => {
    if (!file || !buffer) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await unlockPdfWithAuthorizedPassword(buffer, unlockPassword, unlockAuthorized);
      const outName = buildOutputFilename(file.name, 'unlocked', 'pdf');
      downloadUint8Array(res.bytes, outName);
      await logProcessedDoc(
        res.bytes,
        outName,
        file.size,
        res.pageCount,
        'Unlocked with authorized password'
      );
      setStatusMsg(`Unlocked "${outName}" cleanly (${res.pageCount} pages).`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Unable to unlock PDF.');
    } finally {
      setBusy(false);
    }
  };

  // 15. Signer Drawing & Typed helpers
  const startDrawSig = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    isDrawingRef.current = true;
    ctx.strokeStyle = sigPenColor;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo((e.clientX - rect.left) * scaleX, (e.clientY - rect.top) * scaleY);
  };

  const moveDrawSig = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineTo((e.clientX - rect.left) * scaleX, (e.clientY - rect.top) * scaleY);
    ctx.stroke();
  };

  const endDrawSig = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const canvas = drawCanvasRef.current;
    if (canvas) {
      setSigDataUrl(canvas.toDataURL('image/png'));
    }
  };

  const clearDrawSig = () => {
    const canvas = drawCanvasRef.current;
    if (canvas) {
      canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setSigDataUrl(null);
  };

  const generateTypedSignatureDataUrl = (text: string, color: string): string => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 180;
    const ctx = c.getContext('2d');
    if (!ctx) return '';
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = color;
    ctx.font = 'italic 600 68px "Georgia", "Times New Roman", cursive';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText(text.trim() || 'Signature', c.width / 2, c.height / 2);
    return c.toDataURL('image/png');
  };

  const activeSignatureUrl = useMemo(() => {
    if (sigMode === 'type') {
      return generateTypedSignatureDataUrl(sigTypedText, sigPenColor);
    }
    return sigDataUrl;
  }, [sigMode, sigTypedText, sigPenColor, sigDataUrl]);

  const handleUploadSigImage = async (files: FileList | null) => {
    const imgFile = files?.[0];
    if (!imgFile) return;
    const url = URL.createObjectURL(imgFile);
    const img = new Image();
    img.src = url;
    await new Promise<void>((res) => {
      img.onload = () => res();
    });
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    c.getContext('2d')?.drawImage(img, 0, 0);
    URL.revokeObjectURL(url);
    setSigDataUrl(c.toDataURL('image/png'));
  };

  const runApplySignature = async () => {
    if (!file || !buffer) return;
    if (!activeSignatureUrl) {
      setErrorMsg('Draw, type, or upload a signature first.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    try {
      const sigResp = await fetch(activeSignatureUrl);
      const sigBytes = new Uint8Array(await sigResp.arrayBuffer());
      const res = await signPdfBytes(buffer, {
        signaturePngBytes: sigBytes,
        pageIndex: sigPageIdx,
        allPages: sigAllPages,
        xPct: sigXPct,
        yPct: sigYPct,
        widthPct: sigWidthPct,
        signerLabel: sigLabel,
        includeDate: sigIncludeDate,
      });
      const outName = buildOutputFilename(file.name, 'signed', 'pdf');
      downloadUint8Array(res.bytes, outName);
      await logProcessedDoc(
        res.bytes,
        outName,
        file.size,
        res.pageCount,
        `Signed (${sigAllPages ? 'all pages' : `page ${sigPageIdx + 1}`})`
      );
      setStatusMsg(`Signed "${outName}" and downloaded.`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to embed signature into PDF.');
    } finally {
      setBusy(false);
    }
  };

  // Viewer search matches
  const searchMatches = useMemo(() => {
    const q = viewerSearchQuery.trim().toLowerCase();
    if (!q) return [];
    return viewerPagesText
      .map((pg) => {
        const idx = pg.rawText.toLowerCase().indexOf(q);
        if (idx === -1) return null;
        const start = Math.max(0, idx - 35);
        const end = Math.min(pg.rawText.length, idx + q.length + 55);
        return {
          pageNumber: pg.pageNumber,
          snippet: `${start > 0 ? '…' : ''}${pg.rawText.slice(start, end)}${
            end < pg.rawText.length ? '…' : ''
          }`,
        };
      })
      .filter((x): x is { pageNumber: number; snippet: string } => x !== null);
  }, [viewerPagesText, viewerSearchQuery]);

  const currentViewerPageText =
    viewerPagesText.find((p) => p.pageNumber === viewerPage)?.rawText || '';

  return (
    <div className="space-y-6">
      <PdfDropzone
        title={file ? `Loaded: ${file.name}` : 'Drop a PDF file here or pick from your device'}
        accept="application/pdf,.pdf"
        allowedKinds={['pdf']}
        disabled={busy}
        onFilesSelected={(files) => {
          if (files[0]) loadPdfFile(files[0]);
        }}
      />

      {file && (
        <PdfFileSummaryBar
          fileName={file.name}
          fileSizeBytes={file.size}
          pageCount={pageCount}
          encrypted={securityInfo?.encrypted}
          onReset={resetAll}
        />
      )}

      {busy && <PdfProgressBar progress={progress} />}

      {/* 9. PDF Page Extractor */}
      {toolId === 'pdf-extractor' && file && !securityInfo?.encrypted && thumbs.length > 0 && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setThumbs((p) => p.map((t) => ({ ...t, selected: true })))}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:border-blue-500"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={() => setThumbs((p) => p.map((t) => ({ ...t, selected: false })))}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:border-blue-500"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setThumbs((p) => p.map((t) => ({ ...t, selected: (t.index + 1) % 2 === 1 })))
                  }
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:border-blue-500"
                >
                  Odd Pages
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setThumbs((p) => p.map((t) => ({ ...t, selected: (t.index + 1) % 2 === 0 })))
                  }
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:border-blue-500"
                >
                  Even Pages
                </button>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={extractRangeInput}
                  onChange={(e) => setExtractRangeInput(e.target.value)}
                  placeholder="e.g. 1-3, 5"
                  className="w-40 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={handleApplyRangeSelection}
                  className="rounded-lg bg-slate-900 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-600"
                >
                  Apply Range
                </button>
              </div>
            </div>

            <div className="grid gap-3 grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
              {thumbs.map((pg) => (
                <button
                  key={pg.index}
                  type="button"
                  onClick={() =>
                    setThumbs((prev) =>
                      prev.map((t) =>
                        t.index === pg.index ? { ...t, selected: !t.selected } : t
                      )
                    )
                  }
                  className={`relative rounded-xl border p-2 text-left transition ${
                    pg.selected
                      ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/50 ring-2 ring-blue-600/30'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 hover:border-blue-400'
                  }`}
                >
                  <div className="aspect-[3/4] overflow-hidden rounded bg-white dark:bg-slate-900 flex items-center justify-center">
                    <img
                      src={pg.thumbUrl}
                      alt={`Page ${pg.index + 1}`}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-700 dark:text-slate-300">Page {pg.index + 1}</span>
                    <span
                      className={`h-4 w-4 rounded flex items-center justify-center ${
                        pg.selected
                          ? 'bg-blue-600 text-white'
                          : 'border border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {pg.selected && <Check className="h-3 w-3" />}
                    </span>
                  </div>
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={runExtractPages}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Extract {thumbs.filter((t) => t.selected).length} Selected Page(s)
            </button>
          </div>
        </div>
      )}

      {/* 10. PDF Rotator */}
      {toolId === 'pdf-rotator' && file && !securityInfo?.encrypted && thumbs.length > 0 && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 mr-1">
                Rotate Entire Document:
              </span>
              <button
                type="button"
                onClick={() => rotateAllPages(-90)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:border-blue-500"
              >
                <RotateCcw className="h-3.5 w-3.5" /> 90° Left
              </button>
              <button
                type="button"
                onClick={() => rotateAllPages(90)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:border-blue-500"
              >
                <RotateCw className="h-3.5 w-3.5" /> 90° Right
              </button>
              <button
                type="button"
                onClick={() => rotateAllPages(180)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:border-blue-500"
              >
                180°
              </button>
              <button
                type="button"
                onClick={() => setThumbs((p) => p.map((t) => ({ ...t, rotation: 0 })))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-500"
              >
                Reset Angles
              </button>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={runSaveRotatedPdf}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Save Rotated PDF
            </button>
          </div>

          <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 md:grid-cols-5">
            {thumbs.map((pg, idx) => (
              <div
                key={pg.index}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2.5"
              >
                <div className="aspect-[3/4] flex items-center justify-center overflow-hidden rounded bg-slate-100 dark:bg-slate-950">
                  <img
                    src={pg.thumbUrl}
                    alt={`Page ${pg.index + 1}`}
                    style={{ transform: `rotate(${pg.rotation}deg)` }}
                    className="max-h-full max-w-full object-contain transition-transform"
                  />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-slate-500">
                    Pg {pg.index + 1} ({pg.rotation}°)
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setThumbs((prev) =>
                          prev.map((t, i) =>
                            i === idx ? { ...t, rotation: (t.rotation + 270) % 360 } : t
                          )
                        )
                      }
                      title="Rotate 90° left"
                      className="rounded p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setThumbs((prev) =>
                          prev.map((t, i) =>
                            i === idx ? { ...t, rotation: (t.rotation + 90) % 360 } : t
                          )
                        )
                      }
                      title="Rotate 90° right"
                      className="rounded p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 11. PDF Watermark Maker */}
      {toolId === 'pdf-watermark' && file && !securityInfo?.encrypted && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap gap-2">
            {(['text', 'image'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setWmMode(m)}
                className={`rounded-xl border px-4 py-2 text-xs font-semibold ${
                  wmMode === m
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {m === 'text' ? 'Text Watermark' : 'Logo / Image Watermark'}
              </button>
            ))}
          </div>

          {wmMode === 'text' ? (
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block text-xs sm:col-span-2">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Watermark Text
                </span>
                <input
                  type="text"
                  value={wmText}
                  onChange={(e) => setWmText(e.target.value)}
                  placeholder="CONFIDENTIAL or DRAFT"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Text Color
                </span>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    type="color"
                    value={wmColor}
                    onChange={(e) => setWmColor(e.target.value)}
                    className="h-9 w-12 rounded border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer"
                  />
                  <span className="font-mono text-xs">{wmColor}</span>
                </div>
              </label>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700">
                <Upload className="h-3.5 w-3.5" />
                {wmImageName ? `Logo: ${wmImageName}` : 'Upload PNG / JPG Logo'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => handleWatermarkLogoUpload(e.target.files)}
                />
              </label>
              <label className="flex items-center gap-2 text-xs">
                <span>Logo Width: {wmImageWidthPct}%</span>
                <input
                  type="range"
                  min={10}
                  max={70}
                  value={wmImageWidthPct}
                  onChange={(e) => setWmImageWidthPct(Number(e.target.value))}
                />
              </label>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <label className="block">
              <span className="font-semibold">Position</span>
              <select
                value={wmPosition}
                onChange={(e) => setWmPosition(e.target.value as PdfWatermarkOptions['position'])}
                className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
              >
                <option value="center">Center</option>
                <option value="tiled">Tiled Diagonal Grid</option>
                <option value="top-left">Top Left</option>
                <option value="top-right">Top Right</option>
                <option value="bottom-left">Bottom Left</option>
                <option value="bottom-right">Bottom Right</option>
              </select>
            </label>

            {wmMode === 'text' && (
              <label className="block">
                <span className="font-semibold">Font Size: {wmFontSize}pt</span>
                <input
                  type="range"
                  min={14}
                  max={96}
                  value={wmFontSize}
                  onChange={(e) => setWmFontSize(Number(e.target.value))}
                  className="mt-3 w-full"
                />
              </label>
            )}

            <label className="block">
              <span className="font-semibold">Opacity: {Math.round(wmOpacity * 100)}%</span>
              <input
                type="range"
                min={10}
                max={100}
                value={Math.round(wmOpacity * 100)}
                onChange={(e) => setWmOpacity(Number(e.target.value) / 100)}
                className="mt-3 w-full"
              />
            </label>

            <label className="block">
              <span className="font-semibold">Rotation: {wmRotation}°</span>
              <input
                type="range"
                min={-90}
                max={90}
                value={wmRotation}
                onChange={(e) => setWmRotation(Number(e.target.value))}
                className="mt-3 w-full"
              />
            </label>
          </div>

          <label className="block text-xs max-w-sm">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Page Range (leave blank for all {pageCount} pages)
            </span>
            <input
              type="text"
              value={wmPagesInput}
              onChange={(e) => setWmPagesInput(e.target.value)}
              placeholder={`e.g. 1-${Math.min(2, pageCount)} or all`}
              className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono"
            />
          </label>

          <button
            type="button"
            disabled={busy}
            onClick={runApplyWatermark}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Stamp className="h-4 w-4" />
            Apply Watermark & Download PDF
          </button>
        </div>
      )}

      {/* 12. PDF Page Numbering */}
      {toolId === 'pdf-page-numbers' && file && !securityInfo?.encrypted && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            <label className="block">
              <span className="font-semibold">Position</span>
              <select
                value={pnPosition}
                onChange={(e) => setPnPosition(e.target.value as PageNumberPosition)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
              >
                <option value="bottom-center">Bottom Center</option>
                <option value="bottom-right">Bottom Right</option>
                <option value="bottom-left">Bottom Left</option>
                <option value="top-center">Top Center</option>
                <option value="top-right">Top Right</option>
                <option value="top-left">Top Left</option>
              </select>
            </label>

            <label className="block">
              <span className="font-semibold">Format Style</span>
              <select
                value={pnStyle}
                onChange={(e) => setPnStyle(e.target.value as PageNumberStyle)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
              >
                <option value="page-of">Page 1 of {pageCount}</option>
                <option value="plain">1, 2, 3</option>
                <option value="slash">1 / {pageCount}</option>
                <option value="roman">Roman (i, ii, iii)</option>
                <option value="padded">Zero-padded (01, 02)</option>
              </select>
            </label>

            <label className="block">
              <span className="font-semibold">Start Number</span>
              <input
                type="number"
                min={1}
                value={pnStart}
                onChange={(e) => setPnStart(Math.max(1, Number(e.target.value) || 1))}
                className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono"
              />
            </label>

            <label className="block">
              <span className="font-semibold">Font Size: {pnFontSize}pt</span>
              <input
                type="range"
                min={8}
                max={24}
                value={pnFontSize}
                onChange={(e) => setPnFontSize(Number(e.target.value))}
                className="mt-3 w-full"
              />
            </label>

            <label className="block">
              <span className="font-semibold">Label Color</span>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  type="color"
                  value={pnColor}
                  onChange={(e) => setPnColor(e.target.value)}
                  className="h-9 w-12 rounded border border-slate-300 dark:border-slate-700"
                />
                <span className="font-mono">{pnColor}</span>
              </div>
            </label>

            <label className="flex items-center gap-2.5 pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={pnSkipFirst}
                onChange={(e) => setPnSkipFirst(e.target.checked)}
                className="h-4 w-4 rounded accent-blue-600"
              />
              <span className="font-semibold">Skip cover / first page</span>
            </label>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
            Preview label:{' '}
            <strong className="font-mono text-blue-600 dark:text-blue-400">
              {formatPageNumberLabel(pnStart, pnStart + Math.max(0, pageCount - (pnSkipFirst ? 2 : 1)), pnStyle)}
            </strong>{' '}
            ({pnPosition.replace('-', ' ')})
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={runApplyPageNumbers}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Add Page Numbers & Download PDF
          </button>
        </div>
      )}

      {/* 13. PDF Password Protector */}
      {toolId === 'pdf-protector' && file && !securityInfo?.encrypted && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 text-xs">
            <label className="block">
              <span className="font-semibold">Document Open Password (Required)</span>
              <input
                type="password"
                value={userPassword}
                onChange={(e) => setUserPassword(e.target.value)}
                placeholder="Enter strong password"
                className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm"
              />
            </label>
            <label className="block">
              <span className="font-semibold">Owner / Permissions Password (Optional)</span>
              <input
                type="password"
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                placeholder="Defaults to separate owner key"
                className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 text-xs">
            <div>
              <span className="font-semibold block mb-2">Encryption Standard</span>
              <div className="flex gap-2">
                {(['AES-256', 'RC4'] as const).map((alg) => (
                  <button
                    key={alg}
                    type="button"
                    onClick={() => setEncAlgo(alg)}
                    className={`rounded-xl border px-3.5 py-2 font-semibold ${
                      encAlgo === alg
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {alg === 'AES-256' ? 'AES-256 (Recommended)' : 'RC4-128 (Legacy)'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="font-semibold block">Permissions</span>
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowPrinting}
                    onChange={(e) => setAllowPrinting(e.target.checked)}
                    className="h-4 w-4 accent-blue-600"
                  />
                  <span>Allow Printing</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowCopying}
                    onChange={(e) => setAllowCopying(e.target.checked)}
                    className="h-4 w-4 accent-blue-600"
                  />
                  <span>Allow Copying Text</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowModifying}
                    onChange={(e) => setAllowModifying(e.target.checked)}
                    className="h-4 w-4 accent-blue-600"
                  />
                  <span>Allow Editing</span>
                </label>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={busy || !userPassword.trim()}
            onClick={runProtectPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Lock className="h-4 w-4" />
            Encrypt & Download Protected PDF
          </button>
        </div>
      )}

      {/* 14. PDF Unlocker */}
      {toolId === 'pdf-unlocker' && file && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/40 p-4 text-xs text-amber-800 dark:text-amber-300">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Authorized decryption only: you must provide the genuine password for this document. Unknown passwords cannot be bypassed or cracked.
            </span>
          </div>

          {securityInfo && !securityInfo.encrypted ? (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 p-4 text-sm text-emerald-700 dark:text-emerald-300">
              This PDF is not password-protected ({pageCount} pages). No decryption is needed.
            </div>
          ) : (
            <>
              <label className="block text-xs max-w-md">
                <span className="font-semibold">
                  Authorized PDF Password ({securityInfo?.algorithm || 'Encrypted'})
                </span>
                <input
                  type="password"
                  value={unlockPassword}
                  onChange={(e) => setUnlockPassword(e.target.value)}
                  placeholder="Enter document password"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm"
                />
              </label>

              <label className="flex items-center gap-2.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={unlockAuthorized}
                  onChange={(e) => setUnlockAuthorized(e.target.checked)}
                  className="h-4 w-4 accent-blue-600"
                />
                <span>
                  I confirm I own or am legally authorized to remove password protection from this PDF.
                </span>
              </label>

              <button
                type="button"
                disabled={busy || !unlockPassword || !unlockAuthorized}
                onClick={runUnlockPdf}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Unlock className="h-4 w-4" />
                Verify Password & Download Unlocked PDF
              </button>
            </>
          )}
        </div>
      )}

      {/* 15. PDF Signer */}
      {toolId === 'pdf-signer' && file && !securityInfo?.encrypted && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <PenTool className="h-4 w-4 text-blue-500" />
              1. Create Your Signature
            </h3>

            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-950 p-1">
              {(
                [
                  { id: 'draw', label: 'Draw' },
                  { id: 'type', label: 'Type' },
                  { id: 'upload', label: 'Upload' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSigMode(m.id)}
                  className={`rounded-lg py-1.5 text-xs font-semibold ${
                    sigMode === m.id
                      ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {sigMode === 'draw' && (
              <div className="space-y-2">
                <canvas
                  ref={drawCanvasRef}
                  width={500}
                  height={160}
                  onPointerDown={startDrawSig}
                  onPointerMove={moveDrawSig}
                  onPointerUp={endDrawSig}
                  onPointerLeave={endDrawSig}
                  className="w-full h-36 rounded-xl border border-slate-300 dark:border-slate-700 bg-white touch-none cursor-crosshair"
                />
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span>Ink:</span>
                    {['#0f172a', '#1d4ed8', '#047857'].map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setSigPenColor(col)}
                        style={{ backgroundColor: col }}
                        className={`h-5 w-5 rounded-full border-2 ${
                          sigPenColor === col ? 'border-blue-400 scale-110' : 'border-white'
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={clearDrawSig}
                    className="inline-flex items-center gap-1 text-rose-500 font-semibold"
                  >
                    <Eraser className="h-3.5 w-3.5" /> Clear Pad
                  </button>
                </div>
              </div>
            )}

            {sigMode === 'type' && (
              <div className="space-y-3">
                <label className="block text-xs">
                  <span className="font-semibold">Typed Signature</span>
                  <input
                    type="text"
                    value={sigTypedText}
                    onChange={(e) => setSigTypedText(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </label>
                {activeSignatureUrl && (
                  <div className="rounded-xl border border-slate-200 bg-white p-3 flex items-center justify-center">
                    <img src={activeSignatureUrl} alt="Typed signature" className="max-h-16" />
                  </div>
                )}
              </div>
            )}

            {sigMode === 'upload' && (
              <div className="space-y-3">
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-5 text-xs">
                  <Upload className="h-5 w-5 text-blue-500 mb-1" />
                  <span>Upload signature PNG or JPG</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUploadSigImage(e.target.files)}
                  />
                </label>
                {sigDataUrl && (
                  <div className="rounded-xl border border-slate-200 bg-white p-2 flex items-center justify-center">
                    <img src={sigDataUrl} alt="Uploaded signature" className="max-h-16" />
                  </div>
                )}
              </div>
            )}

            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
              <div className="flex items-center justify-between gap-2">
                <label className="flex-1">
                  <span className="font-semibold block mb-1">Target Page</span>
                  <select
                    value={sigPageIdx}
                    onChange={(e) => setSigPageIdx(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5"
                  >
                    {Array.from({ length: pageCount }, (_, i) => (
                      <option key={i} value={i}>
                        Page {i + 1} of {pageCount}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2 pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sigAllPages}
                    onChange={(e) => setSigAllPages(e.target.checked)}
                    className="h-4 w-4 accent-blue-600"
                  />
                  <span>All pages</span>
                </label>
              </div>

              <label className="block">
                <span>Signature Width: {sigWidthPct}% of page</span>
                <input
                  type="range"
                  min={12}
                  max={55}
                  value={sigWidthPct}
                  onChange={(e) => setSigWidthPct(Number(e.target.value))}
                  className="mt-1 w-full"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span>Signer Name Stamp</span>
                  <input
                    type="text"
                    value={sigLabel}
                    onChange={(e) => setSigLabel(e.target.value)}
                    placeholder="Optional"
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5"
                  />
                </label>
                <label className="flex items-center gap-2 pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sigIncludeDate}
                    onChange={(e) => setSigIncludeDate(e.target.checked)}
                    className="h-4 w-4 accent-blue-600"
                  />
                  <span>Stamp today's date</span>
                </label>
              </div>

              <button
                type="button"
                disabled={busy || !activeSignatureUrl}
                onClick={runApplySignature}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <FileCheck2 className="h-4 w-4" />
                Sign & Download PDF
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900 dark:text-slate-100">
                2. Click on Page {sigPageIdx + 1} to Position Signature
              </span>
              <span className="font-mono text-slate-500">
                X: {Math.round(sigXPct)}% · Y: {Math.round(sigYPct)}%
              </span>
            </div>

            {sigPagePreviewUrl && (
              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const x = ((e.clientX - rect.left) / rect.width) * 100;
                  const y = ((e.clientY - rect.top) / rect.height) * 100;
                  setSigXPct(Math.max(8, Math.min(92, x)));
                  setSigYPct(Math.max(8, Math.min(92, y)));
                }}
                className="relative mx-auto max-w-md cursor-crosshair overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700 bg-white shadow"
              >
                <img
                  src={sigPagePreviewUrl}
                  alt={`PDF page ${sigPageIdx + 1}`}
                  className="w-full block select-none pointer-events-none"
                />
                {activeSignatureUrl && (
                  <div
                    style={{
                      left: `${sigXPct}%`,
                      top: `${sigYPct}%`,
                      width: `${sigWidthPct}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className="absolute pointer-events-none rounded border-2 border-dashed border-blue-500 bg-blue-500/10 p-1"
                  >
                    <img src={activeSignatureUrl} alt="Placed signature" className="w-full" />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 16. PDF Viewer & Reader */}
      {toolId === 'pdf-viewer' && file && !securityInfo?.encrypted && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={viewerPage <= 1}
                onClick={() => setViewerPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 disabled:opacity-35"
                aria-label="Previous page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="font-mono px-2">
                Page {viewerPage} / {pageCount}
              </span>
              <button
                type="button"
                disabled={viewerPage >= pageCount}
                onClick={() => setViewerPage((p) => Math.min(pageCount, p + 1))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 disabled:opacity-35"
                aria-label="Next page"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setViewerZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 p-2"
                aria-label="Zoom out"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="font-mono w-14 text-center">{Math.round(viewerZoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setViewerZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 p-2"
                aria-label="Zoom in"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={viewerSearchQuery}
                  onChange={(e) => setViewerSearchQuery(e.target.value)}
                  placeholder="Find text in PDF..."
                  className="w-44 sm:w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-2.5 py-1.5 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowExtractedText((s) => !s)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold ${
                  showExtractedText
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <Type className="h-3.5 w-3.5" />
                {showExtractedText ? 'Hide Text' : 'Extract Text'}
              </button>
            </div>
          </div>

          {/* Search Matches */}
          {viewerSearchQuery.trim() && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2 text-xs">
              <div className="font-semibold text-slate-700 dark:text-slate-300">
                {searchMatches.length} page match(es) for "{viewerSearchQuery}"
              </div>
              {searchMatches.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {searchMatches.map((m) => (
                    <button
                      key={m.pageNumber}
                      type="button"
                      onClick={() => setViewerPage(m.pageNumber)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-left hover:border-blue-500"
                    >
                      <span className="font-bold text-blue-600 dark:text-blue-400">
                        Pg {m.pageNumber}:
                      </span>{' '}
                      <span className="text-slate-600 dark:text-slate-300">{m.snippet}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Viewer Canvas + Optional Text Drawer */}
          <div className={`grid gap-4 ${showExtractedText ? 'lg:grid-cols-12' : ''}`}>
            <div
              className={`${
                showExtractedText ? 'lg:col-span-7' : ''
              } overflow-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-200/70 dark:bg-slate-950 p-4 flex justify-center`}
            >
              <canvas
                ref={viewerCanvasRef}
                className="rounded-lg shadow-xl bg-white max-w-full"
              />
            </div>

            {showExtractedText && (
              <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col gap-3 max-h-[75vh]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Eye className="h-3.5 w-3.5 text-blue-500" />
                    Page {viewerPage} Extracted Text
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(currentViewerPageText);
                      setCopiedTextFlag(true);
                      window.setTimeout(() => setCopiedTextFlag(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    {copiedTextFlag ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedTextFlag ? 'Copied' : 'Copy Text'}
                  </button>
                </div>
                <textarea
                  readOnly
                  value={
                    currentViewerPageText ||
                    'No selectable text layer detected on this page (it may be a scanned image).'
                  }
                  className="flex-1 min-h-[260px] w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs leading-relaxed font-mono"
                />
              </div>
            )}
          </div>
        </div>
      )}

      <PdfFeedbackBanners statusMsg={statusMsg} errorMsg={errorMsg} />
    </div>
  );
};
