import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CopyPlus,
  Download,
  FileDown,
  FileText,
  Gauge,
  RotateCcw,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  assembleCompressedPdfFromJpegs,
  buildDocxBlobFromExtractedPdf,
  buildOutputFilename,
  buildPdfFromDocBlocks,
  compressPdfLossless,
  containsNonWinAnsiCharacters,
  formatDocumentSize,
  imagesToPdfBytes,
  inspectAndExtractWordSource,
  inspectPdfSecurity,
  mergePdfBuffers,
  organizeOrRotatePdfBytes,
  parsePageRanges,
  parseRangeGroups,
  PDF_COMPRESSION_PRESETS,
  splitPdfByIndices,
  splitPdfIntoMultiple,
  validateDocumentFile,
  type PdfCompressionLevel,
  type StructuredDocBlock,
} from '../../utils/pdfProcessing';
import { consumePendingWorkspaceDocId } from '../../utils/pdfDocumentStorage';
import {
  downloadBlobFile,
  downloadUint8Array,
  extractPdfPagesText,
  pdfjsLib,
  PdfComparisonBadge,
  PdfDropzone,
  PdfFeedbackBanners,
  PdfFileSummaryBar,
  PdfProgressBar,
  recordToFile,
  renderDocBlocksToPdfJpegs,
  renderPdfFirstPageThumb,
  renderPdfPageThumbnails,
} from './pdf/PdfSharedUi';
import { PdfExtendedTools, type PdfExtendedToolId } from './pdf/PdfExtendedTools';

const DocumentScannerTool = lazy(() =>
  import('./pdf/DocumentScannerTool').then((m) => ({ default: m.DocumentScannerTool }))
);

export type PdfToolId =
  | 'pdf-merger'
  | 'pdf-splitter'
  | 'pdf-compressor'
  | 'pdf-to-word'
  | 'word-to-pdf'
  | 'pdf-to-images'
  | 'images-to-pdf'
  | 'pdf-organizer'
  | 'document-scanner'
  | PdfExtendedToolId;

const EXTENDED_PDF_IDS = new Set<string>([
  'pdf-extractor',
  'pdf-rotator',
  'pdf-watermark',
  'pdf-page-numbers',
  'pdf-protector',
  'pdf-unlocker',
  'pdf-signer',
  'pdf-viewer',
]);

interface UploadedPdfItem {
  id: string;
  file: File;
  pageCount: number;
}

interface OrganizedPage {
  index: number;
  rotation: number;
  thumbUrl: string;
}

interface ImageQueueItem {
  id: string;
  file: File;
  url: string;
  rotation: number;
}

export const PdfTools: React.FC<{ toolId: PdfToolId }> = ({ toolId }) => {
  if (toolId === 'document-scanner') {
    return (
      <Suspense
        fallback={
          <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#081426] p-10 text-center text-sm text-slate-600 dark:text-[#AFC4E8]">
            Loading Document Scanner &amp; OCR…
          </div>
        }
      >
        <DocumentScannerTool />
      </Suspense>
    );
  }

  if (EXTENDED_PDF_IDS.has(toolId)) {
    return <PdfExtendedTools toolId={toolId as PdfExtendedToolId} />;
  }

  return <PdfCoreTools toolId={toolId} />;
};

const PdfCoreTools: React.FC<{ toolId: PdfToolId }> = ({ toolId }) => {
  const { documentRecords, saveDocumentEntry, documentPrefs } = useWorkspace();

  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Merger state
  const [mergeList, setMergeList] = useState<UploadedPdfItem[]>([]);

  // Single PDF state
  const [singlePdf, setSinglePdf] = useState<File | null>(null);
  const [singleBuffer, setSingleBuffer] = useState<ArrayBuffer | null>(null);
  const [singlePageCount, setSinglePageCount] = useState(0);

  // Splitter state
  const [splitMode, setSplitMode] = useState<'single-range' | 'all-individual' | 'multi-range'>(
    'single-range'
  );
  const [rangeInput, setRangeInput] = useState('1');

  // Compressor state
  const [compressLevel, setCompressLevel] = useState<PdfCompressionLevel>(
    documentPrefs.defaultCompression || 'balanced'
  );
  const [compressStats, setCompressStats] = useState<{
    originalBytes: number;
    outputBytes: number;
  } | null>(null);

  // PDF to Word state
  const [includePageImagesInDocx, setIncludePageImagesInDocx] = useState(true);
  const [docxPreviewStats, setDocxPreviewStats] = useState<{
    words: number;
    pages: number;
    scannedPages: number;
  } | null>(null);

  // Word to PDF state
  const [wordFile, setWordFile] = useState<File | null>(null);
  const [wordBlocks, setWordBlocks] = useState<StructuredDocBlock[]>([]);
  const [wordFormat, setWordFormat] = useState<'docx' | 'txt' | 'rtf' | null>(null);
  const [wordPageSize, setWordPageSize] = useState<'a4' | 'letter'>(
    documentPrefs.defaultPageSize || 'a4'
  );
  const [wordUsesUnicodeFallback, setWordUsesUnicodeFallback] = useState(false);

  // PDF to Images state
  const [renderedImages, setRenderedImages] = useState<Array<{ page: number; dataUrl: string }>>([]);
  const [imageFormat, setImageFormat] = useState<'png' | 'jpeg'>(
    documentPrefs.defaultImageFormat || 'png'
  );
  const [imageScale, setImageScale] = useState<number>(1.75);
  const [imagePageRange, setImagePageRange] = useState('');

  // Images to PDF state
  const [imgFiles, setImgFiles] = useState<ImageQueueItem[]>([]);
  const [imgPageSize, setImgPageSize] = useState<'a4' | 'letter' | 'fit'>(
    documentPrefs.defaultPageSize || 'a4'
  );
  const [imgOrientation, setImgOrientation] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [imgMarginPt, setImgMarginPt] = useState<number>(28);

  // Organizer state
  const [orgPages, setOrgPages] = useState<OrganizedPage[]>([]);

  const resetSinglePdf = () => {
    setSinglePdf(null);
    setSingleBuffer(null);
    setSinglePageCount(0);
    setRangeInput('1');
    setRenderedImages([]);
    setOrgPages([]);
    setCompressStats(null);
    setDocxPreviewStats(null);
    setStatusMsg(null);
    setErrorMsg(null);
    setProgress(0);
  };

  const logOutputRecord = async (params: {
    blob: Blob;
    filename: string;
    sourceKind: 'pdf' | 'docx';
    origBytes: number;
    outputBytes: number;
    pageCount: number;
    note: string;
    thumbBuffer?: ArrayBuffer;
  }) => {
    const thumb = params.thumbBuffer
      ? await renderPdfFirstPageThumb(params.thumbBuffer)
      : undefined;
    await saveDocumentEntry(
      {
        title: params.filename.replace(/\.[^.]+$/, ''),
        originalName: params.filename,
        mimeType: params.blob.type || 'application/pdf',
        sourceKind: params.sourceKind,
        toolId,
        status: 'completed',
        favorite: false,
        origSizeBytes: params.origBytes,
        outputSizeBytes: params.outputBytes,
        pageCount: params.pageCount,
        summaryNote: params.note,
        previewThumbUrl: thumb,
      },
      params.blob
    );
  };

  const handleLoadSinglePdf = async (file: File) => {
    const err = validateDocumentFile(file, ['pdf']);
    if (err) {
      setErrorMsg(err);
      return;
    }

    setBusy(true);
    setProgress(15);
    setErrorMsg(null);
    setStatusMsg(null);
    setRenderedImages([]);
    setOrgPages([]);
    setCompressStats(null);
    setDocxPreviewStats(null);

    try {
      const bytes = await file.arrayBuffer();
      const sec = await inspectPdfSecurity(bytes);
      if (sec.encrypted) {
        setErrorMsg(
          'This PDF is password-protected. Unlock it in the PDF Unlocker tool with your authorized password first.'
        );
        setBusy(false);
        return;
      }

      const libDoc = await PDFDocument.load(bytes);
      const count = libDoc.getPageCount();
      setSinglePdf(file);
      setSingleBuffer(bytes);
      setSinglePageCount(count);
      setRangeInput(`1-${Math.min(count, 2)}`);
      setImagePageRange('');

      if (toolId === 'pdf-organizer') {
        const thumbs = await renderPdfPageThumbnails(bytes, 80, 0.42, (p) =>
          setProgress(20 + Math.round(p * 0.75))
        );
        setOrgPages(
          thumbs.map((t) => ({
            index: t.index,
            rotation: 0,
            thumbUrl: t.thumbUrl,
          }))
        );
      }
      setProgress(100);
    } catch (e) {
      setErrorMsg(
        e instanceof Error
          ? e.message
          : 'Could not open this PDF. Ensure it is a valid, uncorrupted PDF.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleMergeFiles = async (files: File[]) => {
    setErrorMsg(null);
    setStatusMsg(null);
    const additions: UploadedPdfItem[] = [];
    const errors: string[] = [];

    for (const file of files) {
      const err = validateDocumentFile(file, ['pdf']);
      if (err) {
        errors.push(err);
        continue;
      }
      try {
        const bytes = await file.arrayBuffer();
        const sec = await inspectPdfSecurity(bytes);
        if (sec.encrypted) {
          errors.push(`"${file.name}" is encrypted. Unlock it first.`);
          continue;
        }
        const doc = await PDFDocument.load(bytes);
        additions.push({
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          file,
          pageCount: doc.getPageCount(),
        });
      } catch {
        errors.push(`Could not read "${file.name}".`);
      }
    }
    if (additions.length > 0) setMergeList((prev) => [...prev, ...additions]);
    if (errors.length > 0) setErrorMsg(errors.join(' '));
  };

  const handleAddImagesForPdf = (files: File[]) => {
    setErrorMsg(null);
    const next: ImageQueueItem[] = [];
    for (const f of files) {
      const err = validateDocumentFile(f, ['image']);
      if (err) {
        setErrorMsg(err);
        continue;
      }
      next.push({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        file: f,
        url: URL.createObjectURL(f),
        rotation: 0,
      });
    }
    if (next.length > 0) setImgFiles((prev) => [...prev, ...next]);
  };

  const handleWordFileUpload = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const err = validateDocumentFile(f, ['docx', 'doc', 'txt']);
    if (err) {
      setErrorMsg(err);
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    setWordFile(null);
    setWordBlocks([]);
    setWordFormat(null);

    try {
      const extracted = await inspectAndExtractWordSource(f);
      setWordFile(f);
      setWordBlocks(extracted.blocks);
      setWordFormat(extracted.sourceFormat);
      setWordUsesUnicodeFallback(containsNonWinAnsiCharacters(extracted.plainText));
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unable to parse Word document.';
      setErrorMsg(msg);
      await saveDocumentEntry({
        title: f.name,
        originalName: f.name,
        mimeType: f.type || 'application/msword',
        sourceKind: 'doc',
        toolId,
        status: 'error',
        favorite: false,
        origSizeBytes: f.size,
        outputSizeBytes: 0,
        pageCount: 0,
        summaryNote: msg,
      });
    } finally {
      setBusy(false);
    }
  };

  // Handle "Open in Tool" workspace handoff
  useEffect(() => {
    setErrorMsg(null);
    setStatusMsg(null);
    setCompressStats(null);
    setDocxPreviewStats(null);
    setProgress(0);

    const pendingId = consumePendingWorkspaceDocId();
    if (!pendingId) return;
    const match = documentRecords.find((d) => d.id === pendingId);
    if (!match) return;

    recordToFile(match).then((f) => {
      if (!f) return;
      if (toolId === 'pdf-merger' && match.sourceKind === 'pdf') {
        handleMergeFiles([f]);
      } else if (toolId === 'word-to-pdf' && ['docx', 'doc', 'txt'].includes(match.sourceKind)) {
        handleWordFileUpload([f]);
      } else if (toolId === 'images-to-pdf' && match.sourceKind === 'image') {
        handleAddImagesForPdf([f]);
      } else if (
        ['pdf-splitter', 'pdf-compressor', 'pdf-to-word', 'pdf-to-images', 'pdf-organizer'].includes(
          toolId
        ) &&
        match.sourceKind === 'pdf'
      ) {
        handleLoadSinglePdf(f);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toolId]);

  // 1. Run Merger
  const runMerge = async () => {
    if (mergeList.length < 2) {
      setErrorMsg('Add at least two PDF files to merge.');
      return;
    }
    setBusy(true);
    setProgress(10);
    setErrorMsg(null);
    try {
      const buffers = await Promise.all(mergeList.map((m) => m.file.arrayBuffer()));
      const totalOrigBytes = mergeList.reduce((acc, m) => acc + m.file.size, 0);
      const res = await mergePdfBuffers(buffers, (p) => setProgress(p));
      const outName = buildOutputFilename(mergeList[0].file.name, 'merged', 'pdf');
      downloadUint8Array(res.bytes, outName);
      await logOutputRecord({
        blob: new Blob([new Uint8Array(res.bytes)], { type: 'application/pdf' }),
        filename: outName,
        sourceKind: 'pdf',
        origBytes: totalOrigBytes,
        outputBytes: res.bytes.byteLength,
        pageCount: res.pageCount,
        note: `Merged ${mergeList.length} files (${res.pageCount} pages)`,
        thumbBuffer: res.bytes.buffer.slice(0) as ArrayBuffer,
      });
      setStatusMsg(
        `Merged ${mergeList.length} PDFs (${res.pageCount} pages · ${formatDocumentSize(
          res.bytes.byteLength
        )}).`
      );
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to merge PDFs.');
    } finally {
      setBusy(false);
    }
  };

  // 2. Run Splitter
  const runSplit = async () => {
    if (!singlePdf || !singleBuffer) return;
    setBusy(true);
    setProgress(15);
    setErrorMsg(null);
    try {
      if (splitMode === 'single-range') {
        const indices = parsePageRanges(rangeInput, singlePageCount);
        if (indices.length === 0) {
          throw new Error(`Enter valid page numbers between 1 and ${singlePageCount} (e.g. 1-3, 5).`);
        }
        const outBytes = await splitPdfByIndices(singleBuffer, indices);
        setProgress(100);
        const outName = buildOutputFilename(singlePdf.name, 'split-pages', 'pdf');
        downloadUint8Array(outBytes, outName);
        await logOutputRecord({
          blob: new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }),
          filename: outName,
          sourceKind: 'pdf',
          origBytes: singlePdf.size,
          outputBytes: outBytes.byteLength,
          pageCount: indices.length,
          note: `Split pages ${rangeInput}`,
          thumbBuffer: outBytes.buffer.slice(0) as ArrayBuffer,
        });
        setStatusMsg(`Extracted ${indices.length} page(s) into "${outName}".`);
      } else {
        const groups =
          splitMode === 'all-individual'
            ? Array.from({ length: singlePageCount }, (_, i) => [i])
            : parseRangeGroups(rangeInput, singlePageCount);
        if (groups.length === 0) {
          throw new Error('Specify valid comma-separated page ranges (e.g. 1-2, 3-5).');
        }
        const parts = await splitPdfIntoMultiple(singleBuffer, groups, (p) =>
          setProgress(Math.round(p * 0.85))
        );
        const zip = new JSZip();
        for (const part of parts) {
          zip.file(buildOutputFilename(singlePdf.name, part.label, 'pdf'), part.bytes);
        }
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        setProgress(100);
        const zipName = buildOutputFilename(singlePdf.name, 'split-bundle', 'zip');
        downloadBlobFile(zipBlob, zipName);
        setStatusMsg(`Split PDF into ${parts.length} separate PDF files packaged in "${zipName}".`);
      }
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to split PDF.');
    } finally {
      setBusy(false);
    }
  };

  // 3. Run Compressor
  const runCompress = async () => {
    if (!singlePdf || !singleBuffer) return;
    setBusy(true);
    setProgress(10);
    setErrorMsg(null);
    setCompressStats(null);
    try {
      let resultBytes: Uint8Array;
      let outPages = singlePageCount;

      if (compressLevel === 'lossless') {
        const res = await compressPdfLossless(singleBuffer);
        resultBytes = res.bytes;
        outPages = res.pageCount;
        setProgress(90);
      } else {
        const preset = PDF_COMPRESSION_PRESETS[compressLevel];
        const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(singleBuffer.slice(0)) })
          .promise;
        const renderedPages: Array<{ jpegBytes: Uint8Array; widthPt: number; heightPt: number }> =
          [];

        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const baseVp = page.getViewport({ scale: 1 });
          const renderVp = page.getViewport({ scale: preset.scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(renderVp.width));
          canvas.height = Math.max(1, Math.round(renderVp.height));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            await page.render({ canvasContext: ctx, viewport: renderVp, canvas }).promise;
            const blob = await new Promise<Blob | null>((res) =>
              canvas.toBlob(res, 'image/jpeg', preset.jpegQuality)
            );
            if (blob) {
              renderedPages.push({
                jpegBytes: new Uint8Array(await blob.arrayBuffer()),
                widthPt: baseVp.width,
                heightPt: baseVp.height,
              });
            }
          }
          setProgress(10 + Math.round((i / pdf.numPages) * 75));
        }

        const candidateBytes = await assembleCompressedPdfFromJpegs(renderedPages);
        const losslessFallback = await compressPdfLossless(singleBuffer);
        resultBytes =
          candidateBytes.byteLength <= losslessFallback.bytes.byteLength
            ? candidateBytes
            : losslessFallback.bytes;
      }

      setProgress(100);
      const outName = buildOutputFilename(singlePdf.name, 'compressed', 'pdf');
      downloadUint8Array(resultBytes, outName);
      setCompressStats({
        originalBytes: singlePdf.size,
        outputBytes: resultBytes.byteLength,
      });

      const pctSaved =
        singlePdf.size > 0
          ? Math.round(((singlePdf.size - resultBytes.byteLength) / singlePdf.size) * 100)
          : 0;

      await logOutputRecord({
        blob: new Blob([new Uint8Array(resultBytes)], { type: 'application/pdf' }),
        filename: outName,
        sourceKind: 'pdf',
        origBytes: singlePdf.size,
        outputBytes: resultBytes.byteLength,
        pageCount: outPages,
        note:
          pctSaved > 0
            ? `Compressed (${compressLevel}): ${pctSaved}% smaller`
            : `Already compact PDF (${compressLevel})`,
        thumbBuffer: resultBytes.buffer.slice(0) as ArrayBuffer,
      });

      setStatusMsg(
        pctSaved > 0
          ? `Compressed "${outName}" — reduced by ${pctSaved}% (${formatDocumentSize(
              singlePdf.size
            )} → ${formatDocumentSize(resultBytes.byteLength)}).`
          : `Saved "${outName}" (${formatDocumentSize(
              resultBytes.byteLength
            )}). This PDF was already tightly optimized.`
      );
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Compression failed.');
    } finally {
      setBusy(false);
    }
  };

  // 4. Run PDF to Word (.docx)
  const runPdfToWord = async () => {
    if (!singlePdf || !singleBuffer) return;
    setBusy(true);
    setProgress(10);
    setErrorMsg(null);
    setDocxPreviewStats(null);
    try {
      const extracted = await extractPdfPagesText(singleBuffer, {
        renderFallbackImages: includePageImagesInDocx,
        onProgress: (p) => setProgress(10 + Math.round(p * 0.7)),
      });

      const scannedCount = extracted.filter((p) => p.lines.length === 0).length;
      const docxRes = await buildDocxBlobFromExtractedPdf(extracted, {
        title: singlePdf.name,
        includePageImages: includePageImagesInDocx,
      });
      setProgress(100);

      const outName = buildOutputFilename(singlePdf.name, 'editable', 'docx');
      downloadBlobFile(docxRes.blob, outName);

      setDocxPreviewStats({
        words: docxRes.extractedWordCount,
        pages: extracted.length,
        scannedPages: scannedCount,
      });

      await logOutputRecord({
        blob: docxRes.blob,
        filename: outName,
        sourceKind: 'docx',
        origBytes: singlePdf.size,
        outputBytes: docxRes.blob.size,
        pageCount: extracted.length,
        note: `Converted to DOCX (${docxRes.extractedWordCount} words extracted)`,
      });

      setStatusMsg(
        scannedCount > 0 && docxRes.extractedWordCount === 0
          ? `Downloaded "${outName}". Note: ${scannedCount} page(s) had no selectable text layer (scanned PDF); page snapshots were embedded${
              includePageImagesInDocx ? '' : ' if enabled'
            }. Full scanned-image OCR requires an external OCR engine.`
          : `Converted "${singlePdf.name}" (${docxRes.extractedWordCount} words across ${extracted.length} pages) into "${outName}".`
      );
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to convert PDF to Word.');
    } finally {
      setBusy(false);
    }
  };

  // 5. Run Word to PDF
  const runWordToPdf = async () => {
    if (!wordFile || wordBlocks.length === 0) {
      setErrorMsg('Upload a readable .docx or .txt document with text content first.');
      return;
    }
    setBusy(true);
    setProgress(15);
    setErrorMsg(null);
    try {
      let pdfBytes: Uint8Array;
      let totalOutPages: number;

      if (wordUsesUnicodeFallback) {
        const jpegs = await renderDocBlocksToPdfJpegs(wordBlocks, wordPageSize, (p) =>
          setProgress(15 + Math.round(p * 0.7))
        );
        pdfBytes = await assembleCompressedPdfFromJpegs(jpegs);
        totalOutPages = jpegs.length;
      } else {
        const built = await buildPdfFromDocBlocks(wordBlocks, { pageSize: wordPageSize });
        pdfBytes = built.bytes;
        totalOutPages = built.pageCount;
      }

      setProgress(100);
      const outName = buildOutputFilename(wordFile.name, 'converted', 'pdf');
      downloadUint8Array(pdfBytes, outName);

      await logOutputRecord({
        blob: new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' }),
        filename: outName,
        sourceKind: 'pdf',
        origBytes: wordFile.size,
        outputBytes: pdfBytes.byteLength,
        pageCount: totalOutPages,
        note: `Converted ${wordFormat?.toUpperCase() || 'Word'} to PDF (${totalOutPages} pg)`,
        thumbBuffer: pdfBytes.buffer.slice(0) as ArrayBuffer,
      });

      setStatusMsg(
        `Converted "${wordFile.name}" into "${outName}" (${totalOutPages} pages · ${formatDocumentSize(
          pdfBytes.byteLength
        )}).`
      );
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to convert Word file to PDF.');
    } finally {
      setBusy(false);
    }
  };

  // 6. Run PDF to Images
  const runPdfToImages = async () => {
    if (!singlePdf || !singleBuffer) return;
    setBusy(true);
    setProgress(10);
    setErrorMsg(null);
    setRenderedImages([]);
    try {
      const targetPages = imagePageRange.trim()
        ? parsePageRanges(imagePageRange, singlePageCount).map((idx) => idx + 1)
        : Array.from({ length: singlePageCount }, (_, i) => i + 1);

      if (targetPages.length === 0) {
        throw new Error(`Enter valid page numbers between 1 and ${singlePageCount}.`);
      }

      const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(singleBuffer.slice(0)) }).promise;
      const results: Array<{ page: number; dataUrl: string }> = [];
      const mime = imageFormat === 'png' ? 'image/png' : 'image/jpeg';

      for (let idx = 0; idx < targetPages.length; idx++) {
        const pageNum = targetPages[idx];
        const page = await pdf.getPage(pageNum);
        const viewport = page.getViewport({ scale: imageScale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(viewport.width));
        canvas.height = Math.max(1, Math.round(viewport.height));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          if (imageFormat === 'jpeg') {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          results.push({ page: pageNum, dataUrl: canvas.toDataURL(mime, 0.92) });
        }
        setProgress(10 + Math.round(((idx + 1) / targetPages.length) * 90));
      }

      setRenderedImages(results);
      setStatusMsg(`Rendered ${results.length} page(s) to ${imageFormat.toUpperCase()}.`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to render PDF pages.');
    } finally {
      setBusy(false);
    }
  };

  const downloadAllImagesZip = async () => {
    if (renderedImages.length === 0 || !singlePdf) return;
    const zip = new JSZip();
    for (const item of renderedImages) {
      const base64 = item.dataUrl.split(',')[1];
      zip.file(`page-${item.page}.${imageFormat}`, base64, { base64: true });
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    downloadBlobFile(blob, buildOutputFilename(singlePdf.name, 'pages', 'zip'));
  };

  // 7. Run Images to PDF
  const runImagesToPdf = async () => {
    if (imgFiles.length === 0) {
      setErrorMsg('Add at least one image first.');
      return;
    }
    setBusy(true);
    setProgress(15);
    setErrorMsg(null);
    try {
      const inputs: Array<{ bytes: Uint8Array; mimeType: string; rotation: number }> = [];
      for (let i = 0; i < imgFiles.length; i++) {
        const item = imgFiles[i];
        const rawBytes = await item.file.arrayBuffer();
        if (item.file.type === 'image/png' || item.file.type === 'image/jpeg') {
          inputs.push({
            bytes: new Uint8Array(rawBytes),
            mimeType: item.file.type,
            rotation: item.rotation,
          });
        } else {
          const img = new Image();
          img.src = item.url;
          await new Promise<void>((res) => {
            img.onload = () => res();
          });
          const c = document.createElement('canvas');
          c.width = img.naturalWidth;
          c.height = img.naturalHeight;
          c.getContext('2d')?.drawImage(img, 0, 0);
          const pngBlob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'));
          if (pngBlob) {
            inputs.push({
              bytes: new Uint8Array(await pngBlob.arrayBuffer()),
              mimeType: 'image/png',
              rotation: item.rotation,
            });
          }
        }
        setProgress(15 + Math.round(((i + 1) / imgFiles.length) * 65));
      }

      const res = await imagesToPdfBytes(inputs, {
        pageSize: imgPageSize,
        orientation: imgOrientation,
        marginPt: imgMarginPt,
      });
      setProgress(100);

      const totalOrig = imgFiles.reduce((s, it) => s + it.file.size, 0);
      const outName = buildOutputFilename(imgFiles[0].file.name, 'combined', 'pdf');
      downloadUint8Array(res.bytes, outName);
      await logOutputRecord({
        blob: new Blob([new Uint8Array(res.bytes)], { type: 'application/pdf' }),
        filename: outName,
        sourceKind: 'pdf',
        origBytes: totalOrig,
        outputBytes: res.bytes.byteLength,
        pageCount: res.pageCount,
        note: `Combined ${res.pageCount} image(s) (${imgPageSize.toUpperCase()})`,
        thumbBuffer: res.bytes.buffer.slice(0) as ArrayBuffer,
      });
      setStatusMsg(`Created "${outName}" (${res.pageCount} page(s) · ${formatDocumentSize(res.bytes.byteLength)}).`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to build PDF from images.');
    } finally {
      setBusy(false);
    }
  };

  // 8. Run Save Organized PDF
  const runSaveOrganizedPdf = async () => {
    if (!singlePdf || !singleBuffer || orgPages.length === 0) return;
    setBusy(true);
    setProgress(25);
    setErrorMsg(null);
    try {
      const res = await organizeOrRotatePdfBytes(
        singleBuffer,
        orgPages.map((p) => ({ index: p.index, rotation: p.rotation }))
      );
      setProgress(100);
      const outName = buildOutputFilename(singlePdf.name, 'organized', 'pdf');
      downloadUint8Array(res.bytes, outName);
      await logOutputRecord({
        blob: new Blob([new Uint8Array(res.bytes)], { type: 'application/pdf' }),
        filename: outName,
        sourceKind: 'pdf',
        origBytes: singlePdf.size,
        outputBytes: res.bytes.byteLength,
        pageCount: res.pageCount,
        note: `Organized PDF (${res.pageCount} pages)`,
        thumbBuffer: res.bytes.buffer.slice(0) as ArrayBuffer,
      });
      setStatusMsg(`Saved "${outName}" (${res.pageCount} page(s)).`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to export organized PDF.');
    } finally {
      setBusy(false);
    }
  };

  const totalMergePages = useMemo(
    () => mergeList.reduce((acc, m) => acc + m.pageCount, 0),
    [mergeList]
  );

  return (
    <div className="space-y-6">
      {/* 1. PDF Merger */}
      {toolId === 'pdf-merger' && (
        <div className="space-y-4">
          <PdfDropzone
            title="Drop or select 2 or more PDF files to merge"
            subtitle="Reorder files before combining · Processed locally in browser"
            accept="application/pdf,.pdf"
            multiple
            allowedKinds={['pdf']}
            disabled={busy}
            onFilesSelected={handleMergeFiles}
          />

          {mergeList.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
              {mergeList.map((item, idx) => (
                <div key={item.id} className="flex items-center justify-between px-4 py-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {idx + 1}. {item.file.name}
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {item.pageCount} page(s) · {formatDocumentSize(item.file.size)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        setMergeList((prev) => {
                          const copy = [...prev];
                          [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                          return copy;
                        })
                      }
                      className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                      aria-label="Move up"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === mergeList.length - 1}
                      onClick={() =>
                        setMergeList((prev) => {
                          const copy = [...prev];
                          [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                          return copy;
                        })
                      }
                      className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                      aria-label="Move down"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setMergeList((prev) => prev.filter((x) => x.id !== item.id))}
                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                      aria-label="Remove file"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {busy && <PdfProgressBar progress={progress} label="Merging PDF documents…" />}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy || mergeList.length < 2}
              onClick={runMerge}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              {busy
                ? 'Merging…'
                : `Merge ${mergeList.length} PDFs (${totalMergePages} pages)`}
            </button>
            {mergeList.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMergeList([]);
                  setStatusMsg(null);
                  setErrorMsg(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-3 text-sm font-semibold"
              >
                <RotateCcw className="h-4 w-4" /> Reset
              </button>
            )}
          </div>
        </div>
      )}

      {/* Single-PDF Input for Tools 2, 3, 4, 6, 8 */}
      {(toolId === 'pdf-splitter' ||
        toolId === 'pdf-compressor' ||
        toolId === 'pdf-to-word' ||
        toolId === 'pdf-to-images' ||
        toolId === 'pdf-organizer') && (
        <div className="space-y-5">
          <PdfDropzone
            title={
              singlePdf
                ? `Loaded: ${singlePdf.name} (${singlePageCount} pages)`
                : 'Drop a PDF file here or pick from your device'
            }
            accept="application/pdf,.pdf"
            allowedKinds={['pdf']}
            disabled={busy}
            onFilesSelected={(files) => {
              if (files[0]) handleLoadSinglePdf(files[0]);
            }}
          />

          {singlePdf && (
            <PdfFileSummaryBar
              fileName={singlePdf.name}
              fileSizeBytes={singlePdf.size}
              pageCount={singlePageCount}
              onReset={resetSinglePdf}
            />
          )}

          {busy && <PdfProgressBar progress={progress} />}

          {/* 2. PDF Splitter */}
          {singlePdf && toolId === 'pdf-splitter' && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="grid gap-2 sm:grid-cols-3 text-xs">
                {(
                  [
                    {
                      id: 'single-range',
                      title: 'Extract One PDF',
                      desc: 'e.g. 1-3, 5 into one output PDF',
                    },
                    {
                      id: 'multi-range',
                      title: 'Split Multiple Ranges (ZIP)',
                      desc: 'Each comma range becomes its own PDF',
                    },
                    {
                      id: 'all-individual',
                      title: 'Every Page Separate (ZIP)',
                      desc: `Split all ${singlePageCount} pages individually`,
                    },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setSplitMode(mode.id)}
                    className={`rounded-xl border p-3 text-left transition ${
                      splitMode === mode.id
                        ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/50'
                        : 'border-slate-200 dark:border-slate-800 hover:border-blue-400'
                    }`}
                  >
                    <div className="font-bold text-slate-900 dark:text-slate-100">{mode.title}</div>
                    <div className="mt-0.5 text-slate-500 dark:text-slate-400">{mode.desc}</div>
                  </button>
                ))}
              </div>

              {splitMode !== 'all-individual' && (
                <label className="block">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Page ranges (total pages: {singlePageCount})
                  </span>
                  <input
                    type="text"
                    value={rangeInput}
                    onChange={(e) => setRangeInput(e.target.value)}
                    placeholder="e.g. 1-3, 5, 7-9"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                  />
                </label>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={runSplit}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                {busy ? 'Splitting…' : 'Split & Download'}
              </button>
            </div>
          )}

          {/* 3. PDF Compressor */}
          {singlePdf && toolId === 'pdf-compressor' && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                {(Object.keys(PDF_COMPRESSION_PRESETS) as PdfCompressionLevel[]).map((lvl) => {
                  const info = PDF_COMPRESSION_PRESETS[lvl];
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setCompressLevel(lvl)}
                      className={`rounded-xl border p-3.5 text-left transition ${
                        compressLevel === lvl
                          ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/50'
                          : 'border-slate-200 dark:border-slate-800 hover:border-blue-400'
                      }`}
                    >
                      <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <Gauge className="h-3.5 w-3.5 text-blue-500" />
                        {info.label}
                      </div>
                      <p className="mt-1 text-slate-500 dark:text-slate-400 leading-relaxed">
                        {info.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              {compressStats && (
                <PdfComparisonBadge
                  originalBytes={compressStats.originalBytes}
                  outputBytes={compressStats.outputBytes}
                  outputLabel="Compressed"
                />
              )}

              <button
                type="button"
                disabled={busy}
                onClick={runCompress}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <FileDown className="h-4 w-4" />
                {busy ? 'Compressing PDF…' : 'Compress & Download PDF'}
              </button>
            </div>
          )}

          {/* 4. PDF to Word */}
          {singlePdf && toolId === 'pdf-to-word' && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Extracts text layers, headings, bullet points, and paragraphs from your PDF into an editable Microsoft Word (<code className="font-mono">.docx</code>) file cleanly in-browser.
              </div>

              <label className="flex items-center gap-2.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={includePageImagesInDocx}
                  onChange={(e) => setIncludePageImagesInDocx(e.target.checked)}
                  className="h-4 w-4 accent-blue-600"
                />
                <span>
                  Embed page snapshot images for scanned pages without selectable text
                </span>
              </label>

              {docxPreviewStats && (
                <div className="grid gap-3 sm:grid-cols-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs">
                  <div>
                    <span className="text-slate-500 block">Pages Processed</span>
                    <strong className="text-sm font-mono">{docxPreviewStats.pages}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Extracted Words</span>
                    <strong className="text-sm font-mono">{docxPreviewStats.words}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Scanned / Image-Only Pages</span>
                    <strong className="text-sm font-mono">{docxPreviewStats.scannedPages}</strong>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={runPdfToWord}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <FileText className="h-4 w-4" />
                {busy ? 'Converting to DOCX…' : 'Convert & Download .DOCX'}
              </button>
            </div>
          )}

          {/* 6. PDF to Images */}
          {singlePdf && toolId === 'pdf-to-images' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-3 text-xs">
                  <div>
                    <span className="font-semibold block mb-1.5">Image Format</span>
                    <div className="flex gap-2">
                      {(['png', 'jpeg'] as const).map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => setImageFormat(fmt)}
                          className={`rounded-lg px-3.5 py-2 font-semibold border ${
                            imageFormat === fmt
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {fmt.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="font-semibold block mb-1.5">Resolution Quality</span>
                    <div className="flex gap-2">
                      {[
                        { label: 'Standard', scale: 1.25 },
                        { label: 'High (HD)', scale: 1.75 },
                        { label: 'Ultra (Print)', scale: 2.5 },
                      ].map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => setImageScale(opt.scale)}
                          className={`rounded-lg px-2.5 py-2 font-semibold border ${
                            imageScale === opt.scale
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="block">
                    <span className="font-semibold block mb-1.5">
                      Pages (blank = all {singlePageCount})
                    </span>
                    <input
                      type="text"
                      value={imagePageRange}
                      onChange={(e) => setImagePageRange(e.target.value)}
                      placeholder={`e.g. 1-${Math.min(3, singlePageCount)}`}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={runPdfToImages}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  {busy ? 'Rendering…' : `Convert to ${imageFormat.toUpperCase()} Images`}
                </button>
              </div>

              {renderedImages.length > 0 && (
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={downloadAllImagesZip}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    <Download className="h-4 w-4" />
                    Download All as ZIP ({renderedImages.length} files)
                  </button>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {renderedImages.map((img) => (
                      <div
                        key={img.page}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2"
                      >
                        <img
                          src={img.dataUrl}
                          alt={`Page ${img.page}`}
                          className="w-full rounded border border-slate-100 dark:border-slate-800"
                        />
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono text-slate-500">Page {img.page}</span>
                          <a
                            href={img.dataUrl}
                            download={`page-${img.page}.${imageFormat}`}
                            className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            Download
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 8. PDF Page Organizer */}
          {singlePdf && toolId === 'pdf-organizer' && orgPages.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Reorder, rotate 90°, duplicate, or remove pages ({orgPages.length} pages in output)
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={runSaveOrganizedPdf}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  Export Organized PDF
                </button>
              </div>
              <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 md:grid-cols-4">
                {orgPages.map((pg, idx) => (
                  <div
                    key={`${pg.index}_${idx}`}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-col justify-between gap-2"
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
                      <span className="font-mono text-slate-500">#{pg.index + 1}</span>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            setOrgPages((prev) =>
                              prev.map((p, i) =>
                                i === idx ? { ...p, rotation: (p.rotation + 90) % 360 } : p
                              )
                            )
                          }
                          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Rotate 90°"
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            setOrgPages((prev) => {
                              const copy = [...prev];
                              [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                              return copy;
                            })
                          }
                          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                          title="Move earlier"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setOrgPages((prev) => {
                              const copy = [...prev];
                              copy.splice(idx + 1, 0, { ...pg });
                              return copy;
                            })
                          }
                          className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Duplicate page"
                        >
                          <CopyPlus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={orgPages.length <= 1}
                          onClick={() => setOrgPages((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1.5 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 disabled:opacity-30"
                          title="Delete page"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. Word to PDF Converter */}
      {toolId === 'word-to-pdf' && (
        <div className="space-y-5">
          <PdfDropzone
            title={
              wordFile
                ? `Loaded: ${wordFile.name} (${wordBlocks.length} blocks)`
                : 'Upload a Word (.docx) or Plain Text (.txt) file'
            }
            subtitle="100% browser-local conversion for .docx and .txt (legacy binary .doc requires LibreOffice / server conversion)"
            accept=".docx,.doc,.txt,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            allowedKinds={['docx', 'doc', 'txt']}
            disabled={busy}
            onFilesSelected={handleWordFileUpload}
          />

          {wordFile && wordBlocks.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs">
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    Document Preview ({wordBlocks.length} content blocks)
                  </span>
                  {wordUsesUnicodeFallback && (
                    <span className="ml-2 rounded-md bg-blue-500/15 px-2 py-0.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                      Unicode Multi-Script Canvas Mode Active
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold">Page Size:</span>
                  {(['a4', 'letter'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setWordPageSize(sz)}
                      className={`rounded-lg border px-3 py-1.5 font-semibold uppercase ${
                        wordPageSize === sz
                          ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white text-slate-900 p-5 space-y-2.5">
                {wordBlocks.slice(0, 40).map((b, i) => (
                  <div
                    key={i}
                    className={
                      b.kind === 'h1'
                        ? 'text-lg font-bold'
                        : b.kind === 'h2'
                        ? 'text-sm font-bold pt-1'
                        : b.kind === 'bullet'
                        ? 'text-xs pl-4'
                        : 'text-xs leading-relaxed text-slate-700'
                    }
                  >
                    {b.kind === 'bullet' ? `• ${b.text}` : b.text}
                  </div>
                ))}
                {wordBlocks.length > 40 && (
                  <div className="text-xs italic text-slate-400">
                    …and {wordBlocks.length - 40} more block(s) will be included in the PDF.
                  </div>
                )}
              </div>

              {busy && <PdfProgressBar progress={progress} label="Generating PDF…" />}

              <button
                type="button"
                disabled={busy}
                onClick={runWordToPdf}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                {busy ? 'Generating PDF…' : 'Convert & Download PDF'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* 7. Images to PDF */}
      {toolId === 'images-to-pdf' && (
        <div className="space-y-4">
          <PdfDropzone
            title="Add PNG, JPEG, or WebP images to build a PDF"
            subtitle="Arrange image order, pick A4/Letter/Fit, portrait or landscape orientation, and margins"
            accept="image/*"
            multiple
            allowedKinds={['image']}
            disabled={busy}
            onFilesSelected={handleAddImagesForPdf}
          />

          {imgFiles.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
              <div className="grid gap-4 sm:grid-cols-3 text-xs">
                <div>
                  <span className="font-semibold block mb-1.5">Page Size</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(['a4', 'letter', 'fit'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setImgPageSize(sz)}
                        className={`rounded-lg border px-3 py-1.5 font-semibold uppercase ${
                          imgPageSize === sz
                            ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {sz === 'fit' ? 'Fit Image' : sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="font-semibold block mb-1.5">Orientation</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(['auto', 'portrait', 'landscape'] as const).map((ori) => (
                      <button
                        key={ori}
                        type="button"
                        disabled={imgPageSize === 'fit'}
                        onClick={() => setImgOrientation(ori)}
                        className={`rounded-lg border px-3 py-1.5 font-semibold capitalize disabled:opacity-40 ${
                          imgOrientation === ori
                            ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {ori}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="font-semibold block mb-1.5">Margin</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'None', pt: 0 },
                      { label: 'Small', pt: 16 },
                      { label: 'Standard', pt: 28 },
                    ].map((m) => (
                      <button
                        key={m.label}
                        type="button"
                        disabled={imgPageSize === 'fit'}
                        onClick={() => setImgMarginPt(m.pt)}
                        className={`rounded-lg border px-3 py-1.5 font-semibold disabled:opacity-40 ${
                          imgMarginPt === m.pt
                            ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 md:grid-cols-4">
                {imgFiles.map((item, idx) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5 space-y-2"
                  >
                    <div className="h-28 overflow-hidden rounded bg-slate-200 dark:bg-slate-900 flex items-center justify-center">
                      <img
                        src={item.url}
                        alt={item.file.name}
                        style={{ transform: `rotate(${item.rotation}deg)` }}
                        className="max-h-full max-w-full object-contain transition-transform"
                      />
                    </div>
                    <div className="text-[11px] font-medium truncate">
                      {idx + 1}. {item.file.name}
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            setImgFiles((prev) => {
                              const copy = [...prev];
                              [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                              return copy;
                            })
                          }
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30"
                          title="Move earlier"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === imgFiles.length - 1}
                          onClick={() =>
                            setImgFiles((prev) => {
                              const copy = [...prev];
                              [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                              return copy;
                            })
                          }
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30"
                          title="Move later"
                        >
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setImgFiles((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, rotation: (x.rotation + 90) % 360 } : x
                              )
                            )
                          }
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800"
                          title="Rotate 90°"
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          URL.revokeObjectURL(item.url);
                          setImgFiles((prev) => prev.filter((x) => x.id !== item.id));
                        }}
                        className="text-rose-600 p-1"
                        title="Remove image"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {busy && <PdfProgressBar progress={progress} label="Building PDF from images…" />}

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={runImagesToPdf}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  {busy ? 'Creating PDF…' : `Create PDF (${imgFiles.length} images)`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    imgFiles.forEach((it) => URL.revokeObjectURL(it.url));
                    setImgFiles([]);
                    setStatusMsg(null);
                    setErrorMsg(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-3 text-sm font-semibold"
                >
                  <RotateCcw className="h-4 w-4" /> Reset
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <PdfFeedbackBanners statusMsg={statusMsg} errorMsg={errorMsg} />
    </div>
  );
};
