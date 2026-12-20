import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import {
  Document as DocxDocument,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  TextRun,
} from 'docx';
import mammoth from 'mammoth';
import { encryptPDF, AlreadyEncryptedError } from '@pdfsmaller/pdf-encrypt';
import { decryptPDF, isEncrypted } from '@pdfsmaller/pdf-decrypt';

export type DocumentSourceKind = 'pdf' | 'docx' | 'doc' | 'txt' | 'image';

export const MAX_DOCUMENT_FILE_BYTES = 60 * 1024 * 1024; // 60 MB safe browser ceiling

export function formatDocumentSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function buildOutputFilename(
  originalName: string,
  suffix: string,
  extension: string
): string {
  const base = originalName
    .replace(/\.[^.]+$/, '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  const safeBase = base || 'document';
  const cleanExt = extension.replace(/^\./, '').toLowerCase();
  return `${safeBase}-${suffix}.${cleanExt}`;
}

export function detectDocumentSourceKind(fileName: string, mimeType = ''): DocumentSourceKind | null {
  const lower = fileName.toLowerCase();
  const mime = mimeType.toLowerCase();
  if (mime === 'application/pdf' || lower.endsWith('.pdf')) return 'pdf';
  if (
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    lower.endsWith('.docx')
  ) {
    return 'docx';
  }
  if (mime === 'application/msword' || lower.endsWith('.doc')) return 'doc';
  if (mime.startsWith('text/') || lower.endsWith('.txt')) return 'txt';
  if (
    mime.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif|bmp)$/i.test(lower)
  ) {
    return 'image';
  }
  return null;
}

export function validateDocumentFile(
  file: { name: string; size: number; type?: string },
  allowedKinds: DocumentSourceKind[] = ['pdf']
): string | null {
  if (file.size <= 0) {
    return `"${file.name}" is empty (0 bytes).`;
  }
  if (file.size > MAX_DOCUMENT_FILE_BYTES) {
    return `"${file.name}" (${formatDocumentSize(file.size)}) exceeds the ${formatDocumentSize(MAX_DOCUMENT_FILE_BYTES)} browser memory safety limit.`;
  }
  const kind = detectDocumentSourceKind(file.name, file.type || '');
  if (!kind || !allowedKinds.includes(kind)) {
    return `"${file.name}" is not a supported file type here. Accepted: ${allowedKinds.map((k) => k.toUpperCase()).join(', ')}.`;
  }
  return null;
}

export function inspectMagicSignature(bytes: Uint8Array): 'pdf' | 'zip-docx' | 'ole2-doc' | 'rtf' | 'other' {
  if (bytes.length >= 5) {
    // %PDF-
    if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
      return 'pdf';
    }
    // PK\x03\x04 (ZIP / DOCX OOXML container)
    if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
      return 'zip-docx';
    }
    // D0 CF 11 E0 (Legacy MS Word 97-2003 OLE2 binary .doc)
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
      return 'ole2-doc';
    }
    // {\rtf
    if (bytes[0] === 0x7b && bytes[1] === 0x5c && bytes[2] === 0x72 && bytes[3] === 0x74 && bytes[4] === 0x66) {
      return 'rtf';
    }
  }
  return 'other';
}

export function parsePageRanges(input: string, maxPages: number): number[] {
  const indices: number[] = [];
  const seen = new Set<number>();
  const parts = input
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-').map((s) => s.trim());
      const start = Math.max(1, parseInt(startStr, 10));
      const end = Math.min(maxPages, parseInt(endStr, 10));
      if (!Number.isNaN(start) && !Number.isNaN(end) && start <= end) {
        for (let p = start; p <= end; p++) {
          if (!seen.has(p - 1)) {
            seen.add(p - 1);
            indices.push(p - 1);
          }
        }
      }
    } else {
      const single = parseInt(part, 10);
      if (!Number.isNaN(single) && single >= 1 && single <= maxPages && !seen.has(single - 1)) {
        seen.add(single - 1);
        indices.push(single - 1);
      }
    }
  }
  return indices;
}

export function parseRangeGroups(input: string, maxPages: number): number[][] {
  const groups: number[][] = [];
  const parts = input
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const part of parts) {
    const group: number[] = [];
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-').map((s) => s.trim());
      const start = Math.max(1, parseInt(startStr, 10));
      const end = Math.min(maxPages, parseInt(endStr, 10));
      if (!Number.isNaN(start) && !Number.isNaN(end) && start <= end) {
        for (let p = start; p <= end; p++) group.push(p - 1);
      }
    } else {
      const single = parseInt(part, 10);
      if (!Number.isNaN(single) && single >= 1 && single <= maxPages) {
        group.push(single - 1);
      }
    }
    if (group.length > 0) groups.push(group);
  }
  return groups;
}

export function hexToRgb01(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 0.1, g: 0.2, b: 0.4 };
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}

export function toRomanNumeral(num: number): string {
  const n = Math.max(1, Math.min(3999, Math.floor(num)));
  const map: Array<[number, string]> = [
    [1000, 'm'],
    [900, 'cm'],
    [500, 'd'],
    [400, 'cd'],
    [100, 'c'],
    [90, 'xc'],
    [50, 'l'],
    [40, 'xl'],
    [10, 'x'],
    [9, 'ix'],
    [5, 'v'],
    [4, 'iv'],
    [1, 'i'],
  ];
  let rem = n;
  let out = '';
  for (const [val, sym] of map) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

// 1. PDF Merger
export async function mergePdfBuffers(
  buffers: ArrayBuffer[],
  onProgress?: (pct: number) => void
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (buffers.length < 2) {
    throw new Error('Select at least 2 valid PDF files to merge.');
  }
  const merged = await PDFDocument.create();
  for (let i = 0; i < buffers.length; i++) {
    const raw = new Uint8Array(buffers[i]);
    if (inspectMagicSignature(raw) !== 'pdf') {
      throw new Error(`File #${i + 1} does not have a valid %PDF header.`);
    }
    const enc = await isEncrypted(raw);
    if (enc.encrypted) {
      throw new Error(`File #${i + 1} is password-protected. Unlock it before merging.`);
    }
    const doc = await PDFDocument.load(raw);
    const copied = await merged.copyPages(doc, doc.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
    onProgress?.(Math.round(((i + 1) / buffers.length) * 90));
  }
  const out = await merged.save({ useObjectStreams: true });
  onProgress?.(100);
  return { bytes: new Uint8Array(out), pageCount: merged.getPageCount() };
}

// 2. PDF Splitter
export async function splitPdfByIndices(
  buffer: ArrayBuffer,
  indices: number[]
): Promise<Uint8Array> {
  if (indices.length === 0) {
    throw new Error('Select at least one valid page to extract.');
  }
  const src = await PDFDocument.load(buffer);
  const outDoc = await PDFDocument.create();
  const validIndices = indices.filter((idx) => idx >= 0 && idx < src.getPageCount());
  if (validIndices.length === 0) {
    throw new Error('Requested page numbers are outside the document bounds.');
  }
  const copied = await outDoc.copyPages(src, validIndices);
  copied.forEach((p) => outDoc.addPage(p));
  return new Uint8Array(await outDoc.save({ useObjectStreams: true }));
}

export async function splitPdfIntoMultiple(
  buffer: ArrayBuffer,
  groups: number[][],
  onProgress?: (pct: number) => void
): Promise<Array<{ label: string; bytes: Uint8Array; pageCount: number }>> {
  const src = await PDFDocument.load(buffer);
  const total = src.getPageCount();
  const results: Array<{ label: string; bytes: Uint8Array; pageCount: number }> = [];

  for (let i = 0; i < groups.length; i++) {
    const valid = groups[i].filter((idx) => idx >= 0 && idx < total);
    if (valid.length === 0) continue;
    const outDoc = await PDFDocument.create();
    const copied = await outDoc.copyPages(src, valid);
    copied.forEach((p) => outDoc.addPage(p));
    const bytes = new Uint8Array(await outDoc.save({ useObjectStreams: true }));
    const first = valid[0] + 1;
    const last = valid[valid.length - 1] + 1;
    const label = valid.length === 1 ? `page-${first}` : `pages-${first}-to-${last}`;
    results.push({ label, bytes, pageCount: valid.length });
    onProgress?.(Math.round(((i + 1) / groups.length) * 100));
  }
  if (results.length === 0) {
    throw new Error('No valid pages found in the specified split ranges.');
  }
  return results;
}

// 3. PDF Compressor
export type PdfCompressionLevel = 'lossless' | 'light' | 'balanced' | 'maximum';

export const PDF_COMPRESSION_PRESETS: Record<
  PdfCompressionLevel,
  { label: string; description: string; scale: number; jpegQuality: number }
> = {
  lossless: {
    label: 'Lossless Structure Optimization',
    description: 'Re-packs PDF object streams and strips redundant metadata without rasterizing text.',
    scale: 1,
    jpegQuality: 1,
  },
  light: {
    label: 'High Quality (Light)',
    description: '144 DPI JPEG page stream — preserves crisp typography & visuals.',
    scale: 1.5,
    jpegQuality: 0.85,
  },
  balanced: {
    label: 'Balanced (Recommended)',
    description: '115 DPI JPEG stream — strong size reduction with clean readability.',
    scale: 1.25,
    jpegQuality: 0.72,
  },
  maximum: {
    label: 'Maximum Compression',
    description: '85 DPI compact stream — smallest size for email & uploads.',
    scale: 0.95,
    jpegQuality: 0.52,
  },
};

export async function compressPdfLossless(buffer: ArrayBuffer): Promise<{
  bytes: Uint8Array;
  pageCount: number;
}> {
  const doc = await PDFDocument.load(buffer);
  // Copy pages cleanly to drop orphaned objects / stale incremental revisions
  const clean = await PDFDocument.create();
  const copied = await clean.copyPages(doc, doc.getPageIndices());
  copied.forEach((p) => clean.addPage(p));
  const out = await clean.save({ useObjectStreams: true, addDefaultPage: false });
  return { bytes: new Uint8Array(out), pageCount: clean.getPageCount() };
}

export async function assembleCompressedPdfFromJpegs(
  renderedPages: Array<{ jpegBytes: Uint8Array; widthPt: number; heightPt: number }>
): Promise<Uint8Array> {
  const outDoc = await PDFDocument.create();
  for (const pg of renderedPages) {
    const jpg = await outDoc.embedJpg(pg.jpegBytes);
    const page = outDoc.addPage([pg.widthPt, pg.heightPt]);
    page.drawImage(jpg, {
      x: 0,
      y: 0,
      width: pg.widthPt,
      height: pg.heightPt,
    });
  }
  return new Uint8Array(await outDoc.save({ useObjectStreams: true }));
}

// 4. PDF to Word (.docx)
export interface ExtractedPdfPageContent {
  pageNumber: number;
  lines: string[];
  pageImagePngBytes?: Uint8Array;
}

export async function buildDocxBlobFromExtractedPdf(
  pages: ExtractedPdfPageContent[],
  options: {
    title: string;
    includePageImages?: boolean;
  }
): Promise<{ blob: Blob; uint8: Uint8Array; extractedWordCount: number }> {
  const children: Paragraph[] = [
    new Paragraph({
      text: options.title.replace(/\.[^.]+$/, '') || 'Converted Document',
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 200 },
    }),
  ];

  let wordCount = 0;

  pages.forEach((pg, idx) => {
    if (idx > 0) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }

    if (pg.lines.length === 0 && !pg.pageImagePngBytes) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `[Page ${pg.pageNumber}: No extractable text layer found]`,
              italics: true,
              color: '64748B',
            }),
          ],
        })
      );
      return;
    }

    for (const rawLine of pg.lines) {
      const line = rawLine.trim();
      if (!line) continue;
      wordCount += line.split(/\s+/).filter(Boolean).length;

      const isBullet = /^([•\-–*]|\d+\.)\s+/.test(line);
      const isHeading =
        line.length >= 3 &&
        line.length <= 72 &&
        !line.endsWith('.') &&
        (line === line.toUpperCase() || /^[A-Z][A-Za-z0-9\s,&:-]{2,60}$/.test(line));

      if (isBullet) {
        children.push(
          new Paragraph({
            text: line.replace(/^([•\-–*])\s+/, ''),
            bullet: { level: 0 },
            spacing: { after: 90 },
          })
        );
      } else if (isHeading) {
        children.push(
          new Paragraph({
            text: line,
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 160, after: 100 },
          })
        );
      } else {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: line, size: 22 })],
            spacing: { after: 120 },
          })
        );
      }
    }

    if (options.includePageImages && pg.pageImagePngBytes && pg.pageImagePngBytes.length > 0) {
      children.push(
        new Paragraph({
          spacing: { before: 160, after: 120 },
          children: [
            new ImageRun({
              data: pg.pageImagePngBytes,
              transformation: { width: 520, height: 670 },
              type: 'png',
            }),
          ],
        })
      );
    }
  });

  const doc = new DocxDocument({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  const arrBuf = await Packer.toArrayBuffer(doc);
  const safeBytes = new Uint8Array(arrBuf);
  const blob = new Blob([safeBytes], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });

  return { blob, uint8: safeBytes, extractedWordCount: wordCount };
}

// 5. Word (.docx / .txt) to PDF
export interface StructuredDocBlock {
  kind: 'h1' | 'h2' | 'h3' | 'paragraph' | 'bullet';
  text: string;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&rsquo;|&lsquo;/gi, "'")
    .replace(/&rdquo;|&ldquo;/gi, '"')
    .replace(/&mdash;/gi, '--')
    .replace(/&ndash;/gi, '-');
}

export function sanitizeForWinAnsi(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, '--')
    .replace(/\u2013/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');
}

export function containsNonWinAnsiCharacters(text: string): boolean {
  // Detects Arabic, CJK, Cyrillic, Devanagari, Emoji, etc. outside Latin-1
  return /[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026]/.test(
    text
  );
}

export function parseHtmlToDocBlocks(html: string): StructuredDocBlock[] {
  const blocks: StructuredDocBlock[] = [];
  const tokenRegex = /<(h1|h2|h3|h4|p|li|tr)[^>]*>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(html)) !== null) {
    const tag = match[1].toLowerCase();
    const inner = decodeHtmlEntities(
      match[2]
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/t[dh]>/gi, '  |  ')
        .replace(/<[^>]+>/g, ' ')
    )
      .replace(/[ \t]+/g, ' ')
      .trim();

    if (!inner) continue;
    if (tag === 'h1') blocks.push({ kind: 'h1', text: inner });
    else if (tag === 'h2') blocks.push({ kind: 'h2', text: inner });
    else if (tag === 'h3' || tag === 'h4') blocks.push({ kind: 'h3', text: inner });
    else if (tag === 'li') blocks.push({ kind: 'bullet', text: inner });
    else blocks.push({ kind: 'paragraph', text: inner });
  }

  if (blocks.length === 0) {
    const stripped = decodeHtmlEntities(html.replace(/<[^>]+>/g, '\n'))
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    for (const line of stripped) {
      blocks.push({ kind: 'paragraph', text: line });
    }
  }
  return blocks;
}

export function parsePlainTextToDocBlocks(text: string): StructuredDocBlock[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: StructuredDocBlock[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('# ')) {
      blocks.push({ kind: 'h1', text: line.slice(2).trim() });
    } else if (line.startsWith('## ')) {
      blocks.push({ kind: 'h2', text: line.slice(3).trim() });
    } else if (/^[-*•]\s+/.test(line)) {
      blocks.push({ kind: 'bullet', text: line.replace(/^[-*•]\s+/, '').trim() });
    } else {
      blocks.push({ kind: 'paragraph', text: line });
    }
  }
  return blocks;
}

export async function inspectAndExtractWordSource(
  file: { name: string; type?: string; arrayBuffer: () => Promise<ArrayBuffer> }
): Promise<{
  sourceFormat: 'docx' | 'txt' | 'rtf';
  htmlPreview: string;
  plainText: string;
  blocks: StructuredDocBlock[];
}> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const sig = inspectMagicSignature(bytes);
  const lower = file.name.toLowerCase();

  if (sig === 'ole2-doc') {
    throw new Error(
      'This file uses the legacy binary Word 97-2003 (.doc) format, which requires server-side LibreOffice or CloudConvert to convert accurately. Save it as .docx (in Word, Google Docs, or LibreOffice) and upload the .docx file here for 100% private in-browser conversion.'
    );
  }

  if (sig === 'zip-docx' || lower.endsWith('.docx')) {
    const mammothInput =
      typeof window === 'undefined' && typeof Buffer !== 'undefined'
        ? ({ buffer: Buffer.from(buffer) } as unknown as { arrayBuffer: ArrayBuffer })
        : { arrayBuffer: buffer };
    const htmlRes = await mammoth.convertToHtml(mammothInput);
    const textRes = await mammoth.extractRawText(mammothInput);
    const blocks = parseHtmlToDocBlocks(htmlRes.value);
    return {
      sourceFormat: 'docx',
      htmlPreview: htmlRes.value,
      plainText: textRes.value,
      blocks,
    };
  }

  if (sig === 'rtf') {
    const raw = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    const cleaned = raw
      .replace(/\{\\[^}]*\}/g, ' ')
      .replace(/\\[a-z]+\d*\s?/gi, ' ')
      .replace(/[{}]/g, '')
      .replace(/\s+\n/g, '\n')
      .trim();
    const blocks = parsePlainTextToDocBlocks(cleaned);
    return {
      sourceFormat: 'rtf',
      htmlPreview: blocks.map((b) => `<p>${b.text}</p>`).join(''),
      plainText: cleaned,
      blocks,
    };
  }

  // Plain text / HTML-renamed .doc
  const decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  const isHtmlText = /<html|<body|<p\b|<div\b/i.test(decoded);
  const blocks = isHtmlText ? parseHtmlToDocBlocks(decoded) : parsePlainTextToDocBlocks(decoded);
  const htmlPreview = isHtmlText
    ? decoded
    : blocks.map((b) => `<p>${b.text.replace(/</g, '&lt;')}</p>`).join('');

  return {
    sourceFormat: 'txt',
    htmlPreview,
    plainText: blocks.map((b) => b.text).join('\n\n'),
    blocks,
  };
}

export async function buildPdfFromDocBlocks(
  blocks: StructuredDocBlock[],
  options: {
    pageSize: 'a4' | 'letter';
    marginPt?: number;
  }
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const [pw, ph] = options.pageSize === 'a4' ? [595.28, 841.89] : [612, 792];
  const margin = options.marginPt ?? 54;
  const maxWidth = pw - margin * 2;

  const doc = await PDFDocument.create();
  const regularFont = await doc.embedFont(StandardFonts.Helvetica);
  const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);

  let page = doc.addPage([pw, ph]);
  let y = ph - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin) {
      page = doc.addPage([pw, ph]);
      y = ph - margin;
    }
  };

  for (const block of blocks) {
    const cleanText = sanitizeForWinAnsi(block.text);
    const font =
      block.kind === 'h1' || block.kind === 'h2' || block.kind === 'h3'
        ? boldFont
        : regularFont;
    const fontSize =
      block.kind === 'h1'
        ? 20
        : block.kind === 'h2'
        ? 15
        : block.kind === 'h3'
        ? 12.5
        : 11;
    const lineHeight = fontSize * 1.42;
    const indent = block.kind === 'bullet' ? 16 : 0;
    const prefix = block.kind === 'bullet' ? '* ' : '';

    if (block.kind === 'h1' || block.kind === 'h2') {
      y -= 6;
    }

    const words = (prefix + cleanText).split(/\s+/).filter(Boolean);
    let line = '';
    const wrappedLines: string[] = [];

    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth - indent) {
        line = candidate;
      } else {
        if (line) wrappedLines.push(line);
        line = word;
      }
    }
    if (line) wrappedLines.push(line);

    for (let li = 0; li < wrappedLines.length; li++) {
      ensureSpace(lineHeight);
      page.drawText(wrappedLines[li], {
        x: margin + (li === 0 ? (block.kind === 'bullet' ? 4 : 0) : indent),
        y: y - fontSize,
        size: fontSize,
        font,
        color:
          block.kind === 'h1' || block.kind === 'h2'
            ? rgb(0.06, 0.14, 0.28)
            : rgb(0.12, 0.14, 0.18),
      });
      y -= lineHeight;
    }

    y -= block.kind === 'h1' ? 10 : block.kind === 'h2' ? 7 : 5;
  }

  return {
    bytes: new Uint8Array(await doc.save({ useObjectStreams: true })),
    pageCount: doc.getPageCount(),
  };
}

// 7. Images to PDF Converter
export interface ImageToPdfInput {
  bytes: Uint8Array;
  mimeType: string;
  rotation?: number; // 0, 90, 180, 270
}

export async function imagesToPdfBytes(
  items: ImageToPdfInput[],
  options: {
    pageSize: 'a4' | 'letter' | 'fit';
    orientation: 'auto' | 'portrait' | 'landscape';
    marginPt?: number;
  }
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (items.length === 0) {
    throw new Error('Add at least one image to convert to PDF.');
  }

  const doc = await PDFDocument.create();
  const margin = options.pageSize === 'fit' ? 0 : options.marginPt ?? 28;

  for (const item of items) {
    const isPng = item.mimeType === 'image/png';
    const embedded = isPng
      ? await doc.embedPng(item.bytes)
      : await doc.embedJpg(item.bytes);

    const dims = embedded.scale(1);
    const rot = ((item.rotation ?? 0) % 360 + 360) % 360;
    const rotated = rot === 90 || rot === 270;
    const effW = rotated ? dims.height : dims.width;
    const effH = rotated ? dims.width : dims.height;

    if (options.pageSize === 'fit') {
      const page = doc.addPage([effW, effH]);
      page.drawImage(embedded, {
        x: rot === 90 ? effW : rot === 180 ? effW : 0,
        y: rot === 180 ? effH : rot === 270 ? effH : 0,
        width: dims.width,
        height: dims.height,
        rotate: degrees(rot),
      });
    } else {
      const [baseShort, baseLong] =
        options.pageSize === 'a4' ? [595.28, 841.89] : [612, 792];
      const useLandscape =
        options.orientation === 'landscape' ||
        (options.orientation === 'auto' && effW > effH);
      const pw = useLandscape ? baseLong : baseShort;
      const ph = useLandscape ? baseShort : baseLong;
      const page = doc.addPage([pw, ph]);

      const maxW = Math.max(40, pw - margin * 2);
      const maxH = Math.max(40, ph - margin * 2);
      const scale = Math.min(maxW / effW, maxH / effH);
      const drawW = dims.width * scale;
      const drawH = dims.height * scale;
      const visualW = effW * scale;
      const visualH = effH * scale;
      const originX = (pw - visualW) / 2;
      const originY = (ph - visualH) / 2;

      page.drawImage(embedded, {
        x:
          rot === 90
            ? originX + visualW
            : rot === 180
            ? originX + visualW
            : originX,
        y:
          rot === 180
            ? originY + visualH
            : rot === 270
            ? originY + visualH
            : originY,
        width: drawW,
        height: drawH,
        rotate: degrees(rot),
      });
    }
  }

  return {
    bytes: new Uint8Array(await doc.save({ useObjectStreams: true })),
    pageCount: doc.getPageCount(),
  };
}

// 8, 9, 10. Organize / Extract / Rotate PDF Pages
export async function organizeOrRotatePdfBytes(
  buffer: ArrayBuffer,
  pages: Array<{ index: number; rotation: number }>
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (pages.length === 0) {
    throw new Error('Keep at least one page before saving the PDF.');
  }
  const src = await PDFDocument.load(buffer);
  const total = src.getPageCount();
  const outDoc = await PDFDocument.create();

  for (const item of pages) {
    if (item.index < 0 || item.index >= total) continue;
    const [copied] = await outDoc.copyPages(src, [item.index]);
    if (item.rotation !== 0) {
      const current = copied.getRotation().angle;
      copied.setRotation(degrees(((current + item.rotation) % 360 + 360) % 360));
    }
    outDoc.addPage(copied);
  }

  if (outDoc.getPageCount() === 0) {
    throw new Error('No valid pages remained to export.');
  }

  return {
    bytes: new Uint8Array(await outDoc.save({ useObjectStreams: true })),
    pageCount: outDoc.getPageCount(),
  };
}

// 11. PDF Watermark Maker
export interface PdfWatermarkOptions {
  mode: 'text' | 'image';
  text?: string;
  colorHex?: string;
  fontSize?: number;
  opacity: number; // 0.05..1
  rotationDeg: number;
  position:
    | 'center'
    | 'tiled'
    | 'top-left'
    | 'top-right'
    | 'bottom-left'
    | 'bottom-right';
  imageBytes?: Uint8Array;
  imageMime?: string;
  imageWidthPct?: number; // % of page width
  pageIndices?: number[]; // omit for all pages
}

export async function watermarkPdfBytes(
  buffer: ArrayBuffer,
  options: PdfWatermarkOptions
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const doc = await PDFDocument.load(buffer);
  const pages = doc.getPages();
  const targetIndices =
    options.pageIndices && options.pageIndices.length > 0
      ? new Set(options.pageIndices)
      : null;

  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const color = hexToRgb01(options.colorHex || '#1e3a8a');
  const alpha = Math.min(1, Math.max(0.05, options.opacity));
  const cleanText = sanitizeForWinAnsi((options.text || 'CONFIDENTIAL').trim() || 'CONFIDENTIAL');
  const fontSize = Math.min(120, Math.max(10, options.fontSize ?? 42));

  let embeddedImg: Awaited<ReturnType<PDFDocument['embedPng']>> | null = null;
  if (options.mode === 'image' && options.imageBytes) {
    embeddedImg =
      options.imageMime === 'image/png'
        ? await doc.embedPng(options.imageBytes)
        : await doc.embedJpg(options.imageBytes);
  }

  for (let i = 0; i < pages.length; i++) {
    if (targetIndices && !targetIndices.has(i)) continue;
    const page = pages[i];
    const { width, height } = page.getSize();

    const drawAt = (cx: number, cy: number) => {
      if (options.mode === 'image' && embeddedImg) {
        const wPct = Math.min(80, Math.max(8, options.imageWidthPct ?? 28));
        const targetW = (wPct / 100) * width;
        const dims = embeddedImg.scale(1);
        const targetH = (targetW / Math.max(1, dims.width)) * dims.height;
        page.drawImage(embeddedImg, {
          x: cx - targetW / 2,
          y: cy - targetH / 2,
          width: targetW,
          height: targetH,
          opacity: alpha,
          rotate: degrees(options.rotationDeg),
        });
      } else {
        const textW = font.widthOfTextAtSize(cleanText, fontSize);
        const textH = fontSize * 0.72;
        const rad = (options.rotationDeg * Math.PI) / 180;
        const offsetX = (textW / 2) * Math.cos(rad) - (textH / 2) * Math.sin(rad);
        const offsetY = (textW / 2) * Math.sin(rad) + (textH / 2) * Math.cos(rad);
        page.drawText(cleanText, {
          x: cx - offsetX,
          y: cy - offsetY,
          size: fontSize,
          font,
          color: rgb(color.r, color.g, color.b),
          opacity: alpha,
          rotate: degrees(options.rotationDeg),
        });
      }
    };

    if (options.position === 'tiled') {
      const cols = 3;
      const rows = 4;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = ((c + 0.5) / cols) * width;
          const cy = ((r + 0.5) / rows) * height;
          drawAt(cx, cy);
        }
      }
    } else if (options.position === 'top-left') {
      drawAt(width * 0.24, height * 0.86);
    } else if (options.position === 'top-right') {
      drawAt(width * 0.76, height * 0.86);
    } else if (options.position === 'bottom-left') {
      drawAt(width * 0.24, height * 0.14);
    } else if (options.position === 'bottom-right') {
      drawAt(width * 0.76, height * 0.14);
    } else {
      drawAt(width * 0.5, height * 0.5);
    }
  }

  return {
    bytes: new Uint8Array(await doc.save({ useObjectStreams: true })),
    pageCount: doc.getPageCount(),
  };
}

// 12. PDF Page Numbering
export type PageNumberPosition =
  | 'bottom-center'
  | 'bottom-left'
  | 'bottom-right'
  | 'top-center'
  | 'top-left'
  | 'top-right';

export type PageNumberStyle = 'plain' | 'page-of' | 'slash' | 'roman' | 'padded';

export function formatPageNumberLabel(
  displayNum: number,
  totalDisplayCount: number,
  style: PageNumberStyle
): string {
  switch (style) {
    case 'page-of':
      return `Page ${displayNum} of ${totalDisplayCount}`;
    case 'slash':
      return `${displayNum} / ${totalDisplayCount}`;
    case 'roman':
      return toRomanNumeral(displayNum);
    case 'padded':
      return String(displayNum).padStart(2, '0');
    case 'plain':
    default:
      return String(displayNum);
  }
}

export async function addPageNumbersToPdfBytes(
  buffer: ArrayBuffer,
  options: {
    position: PageNumberPosition;
    style: PageNumberStyle;
    startNumber: number;
    fontSize: number;
    colorHex: string;
    skipFirstPage: boolean;
  }
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const doc = await PDFDocument.load(buffer);
  const pages = doc.getPages();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const color = hexToRgb01(options.colorHex || '#1e293b');
  const fontSize = Math.min(36, Math.max(8, options.fontSize || 11));
  const totalPages = pages.length;
  const totalNumbered = Math.max(1, totalPages - (options.skipFirstPage ? 1 : 0));

  for (let i = 0; i < totalPages; i++) {
    if (options.skipFirstPage && i === 0) continue;
    const offset = options.skipFirstPage ? i - 1 : i;
    const displayNum = options.startNumber + offset;
    const totalLabel = options.startNumber + totalNumbered - 1;
    const label = formatPageNumberLabel(displayNum, totalLabel, options.style);

    const page = pages[i];
    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(label, fontSize);
    const marginX = 36;
    const marginY = 24;

    let x = (width - textWidth) / 2;
    if (options.position.endsWith('left')) x = marginX;
    else if (options.position.endsWith('right')) x = Math.max(marginX, width - marginX - textWidth);

    const y = options.position.startsWith('top')
      ? Math.max(marginY, height - marginY - fontSize)
      : marginY;

    page.drawText(label, {
      x,
      y,
      size: fontSize,
      font,
      color: rgb(color.r, color.g, color.b),
    });
  }

  return {
    bytes: new Uint8Array(await doc.save({ useObjectStreams: true })),
    pageCount: doc.getPageCount(),
  };
}

// 13. PDF Password Protector (Real AES-256 / RC4 encryption)
export async function protectPdfWithPassword(
  buffer: ArrayBuffer,
  options: {
    userPassword: string;
    ownerPassword?: string;
    algorithm: 'AES-256' | 'RC4';
    allowPrinting: boolean;
    allowCopying: boolean;
    allowModifying: boolean;
  }
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const pass = options.userPassword.trim();
  if (pass.length < 1) {
    throw new Error('Enter a password before protecting the PDF.');
  }

  const raw = new Uint8Array(buffer);
  const encInfo = await isEncrypted(raw);
  if (encInfo.encrypted) {
    throw new Error(
      'This PDF is already password-protected or encrypted. Unlock it with your authorized password first.'
    );
  }

  // Verify structure cleanly with pdf-lib and get page count
  const doc = await PDFDocument.load(raw);
  const pageCount = doc.getPageCount();
  const normalizedBytes = new Uint8Array(await doc.save());

  try {
    const encryptedBytes = await encryptPDF(normalizedBytes, pass, {
      ownerPassword: options.ownerPassword?.trim() || `${pass}_owner`,
      algorithm: options.algorithm,
      allowPrinting: options.allowPrinting,
      allowHighQualityPrint: options.allowPrinting,
      allowCopying: options.allowCopying,
      allowExtraction: options.allowCopying,
      allowModifying: options.allowModifying,
      allowAnnotating: options.allowModifying,
      allowFillingForms: true,
      allowAssembly: options.allowModifying,
    });
    return { bytes: new Uint8Array(encryptedBytes), pageCount };
  } catch (err) {
    if (err instanceof AlreadyEncryptedError) {
      throw new Error('This PDF is already encrypted.');
    }
    throw err instanceof Error
      ? err
      : new Error('Failed to encrypt PDF document.');
  }
}

// 14. PDF Unlocker (Strict authorization: requires real password, never bypasses)
export async function inspectPdfSecurity(buffer: ArrayBuffer): Promise<{
  encrypted: boolean;
  algorithm?: string;
}> {
  const raw = new Uint8Array(buffer);
  if (inspectMagicSignature(raw) !== 'pdf') {
    throw new Error('Invalid PDF file header (%PDF missing).');
  }
  const info = await isEncrypted(raw);
  return {
    encrypted: info.encrypted,
    algorithm: info.algorithm,
  };
}

export async function unlockPdfWithAuthorizedPassword(
  buffer: ArrayBuffer,
  password: string,
  authorizedConfirmed: boolean
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (!authorizedConfirmed) {
    throw new Error('Confirm that you are authorized to unlock this PDF document.');
  }
  if (!password) {
    throw new Error('Enter the authorized PDF password. Unknown passwords cannot be bypassed.');
  }

  const raw = new Uint8Array(buffer);
  const info = await isEncrypted(raw);
  if (!info.encrypted) {
    throw new Error('This PDF is not encrypted — no unlocking is needed.');
  }

  try {
    const decrypted = await decryptPDF(raw, password);
    const verifiedDoc = await PDFDocument.load(decrypted);
    return {
      bytes: new Uint8Array(decrypted),
      pageCount: verifiedDoc.getPageCount(),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/password|incorrect|invalid|auth/i.test(msg)) {
      throw new Error(
        'Incorrect password. Access denied — unauthorized or unknown passwords cannot be bypassed.'
      );
    }
    throw new Error(`Could not decrypt this PDF: ${msg}`);
  }
}

// 15. PDF Signer
export async function signPdfBytes(
  buffer: ArrayBuffer,
  options: {
    signaturePngBytes: Uint8Array;
    pageIndex: number;
    allPages?: boolean;
    xPct: number; // center X % (0..100)
    yPct: number; // center Y % (0..100 from top!)
    widthPct: number; // signature width as % of page width
    signerLabel?: string;
    includeDate?: boolean;
  }
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const doc = await PDFDocument.load(buffer);
  const pages = doc.getPages();
  const sigImg = await doc.embedPng(options.signaturePngBytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);

  const dims = sigImg.scale(1);
  const captionParts: string[] = [];
  if (options.signerLabel?.trim()) captionParts.push(sanitizeForWinAnsi(options.signerLabel.trim()));
  if (options.includeDate) captionParts.push(new Date().toISOString().slice(0, 10));
  const caption = captionParts.join(' · ');

  for (let i = 0; i < pages.length; i++) {
    if (!options.allPages && i !== options.pageIndex) continue;
    const page = pages[i];
    const { width, height } = page.getSize();
    const drawW = Math.min(width * 0.7, Math.max(48, (options.widthPct / 100) * width));
    const drawH = (drawW / Math.max(1, dims.width)) * dims.height;

    const cx = (Math.min(95, Math.max(5, options.xPct)) / 100) * width;
    const cyFromBottom = (1 - Math.min(95, Math.max(5, options.yPct)) / 100) * height;

    const drawX = Math.max(8, Math.min(width - drawW - 8, cx - drawW / 2));
    const drawY = Math.max(18, Math.min(height - drawH - 8, cyFromBottom - drawH / 2));

    page.drawImage(sigImg, {
      x: drawX,
      y: drawY,
      width: drawW,
      height: drawH,
    });

    if (caption) {
      page.drawText(caption, {
        x: drawX,
        y: Math.max(6, drawY - 12),
        size: 8.5,
        font,
        color: rgb(0.2, 0.25, 0.35),
      });
    }
  }

  return {
    bytes: new Uint8Array(await doc.save({ useObjectStreams: true })),
    pageCount: doc.getPageCount(),
  };
}
