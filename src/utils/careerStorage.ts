import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type {
  CareerRecordEnvelope,
  CareerRecordKind,
  ResumeDraft,
} from '../types/career';

export const CAREER_STORAGE_KEY = 'lifehub_career_items_v1';

const ALLOWED_TOOL_TYPES = new Set<CareerRecordKind>([
  'cv',
  'letter',
  'bio',
  'todo',
  'daily-plan',
  'goal',
  'meeting',
  'checklist',
  'project',
  'habit',
  'business-plan',
]);

export function getTodayLocalIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function sanitizeCareerId(raw: unknown, prefix = 'career'): string {
  const clean = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return clean || `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export function sanitizeCareerEnvelope(
  raw: Partial<CareerRecordEnvelope> & { id?: string }
): CareerRecordEnvelope {
  const now = Date.now();
  const toolType: CareerRecordKind = ALLOWED_TOOL_TYPES.has(raw.toolType as CareerRecordKind)
    ? (raw.toolType as CareerRecordKind)
    : 'todo';
  const title = String(raw.title || 'Untitled Item').trim().slice(0, 140) || 'Untitled Item';
  const status = String(raw.status || 'active').trim().slice(0, 40) || 'active';
  const rawDate = String(raw.dateKey || '').trim();
  const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : '';
  const progress = Math.min(100, Math.max(0, Math.round(Number(raw.progress ?? 0) || 0)));

  let payloadJson = typeof raw.payloadJson === 'string' ? raw.payloadJson : '{}';
  if (payloadJson.length < 2) payloadJson = '{}';
  if (payloadJson.length > 150000) {
    payloadJson = payloadJson.slice(0, 150000);
  }

  return {
    id: sanitizeCareerId(raw.id, toolType),
    toolType,
    title,
    status,
    dateKey,
    progress,
    payloadJson,
    createdAt: Number(raw.createdAt || now),
    updatedAt: Number(raw.updatedAt || now),
  };
}

export function buildFirestoreCareerItemPayload(item: CareerRecordEnvelope): {
  toolType: CareerRecordKind;
  title: string;
  status: string;
  dateKey: string;
  progress: number;
  payloadJson: string;
} {
  const clean = sanitizeCareerEnvelope(item);
  return {
    toolType: clean.toolType,
    title: clean.title,
    status: clean.status,
    dateKey: clean.dateKey,
    progress: clean.progress,
    payloadJson: clean.payloadJson,
  };
}

export function readLocalCareerItems(): CareerRecordEnvelope[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CAREER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((entry) => sanitizeCareerEnvelope(entry))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function writeLocalCareerItems(items: CareerRecordEnvelope[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const clean = items.map((entry) => sanitizeCareerEnvelope(entry));
    localStorage.setItem(CAREER_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function unpackCareerRecords<T>(
  envelopes: CareerRecordEnvelope[],
  toolType: CareerRecordKind,
  normalizer: (parsed: Partial<T>, env: CareerRecordEnvelope) => T | null
): T[] {
  const out: T[] = [];
  for (const env of envelopes) {
    if (env.toolType !== toolType) continue;
    try {
      const parsed = JSON.parse(env.payloadJson) as Partial<T>;
      if (!parsed || typeof parsed !== 'object') continue;
      const normalized = normalizer(parsed, env);
      if (normalized) out.push(normalized);
    } catch {
      // ignore corrupted entry
    }
  }
  return out;
}

export function packCareerEnvelope<T extends object>(params: {
  id: string;
  toolType: CareerRecordKind;
  title: string;
  status?: string;
  dateKey?: string;
  progress?: number;
  payload: T;
  createdAt?: number;
  updatedAt?: number;
}): CareerRecordEnvelope {
  const now = Date.now();
  return sanitizeCareerEnvelope({
    id: params.id,
    toolType: params.toolType,
    title: params.title,
    status: params.status || 'active',
    dateKey: params.dateKey || '',
    progress: params.progress ?? 0,
    payloadJson: JSON.stringify(params.payload),
    createdAt: params.createdAt ?? now,
    updatedAt: params.updatedAt ?? now,
  });
}

// ============================================================================
// EXPORTS: CLIPBOARD, TXT, CSV, PDF
// ============================================================================

export async function copyCareerText(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fallback below
    }
  }
  if (typeof document !== 'undefined') {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      document.body.removeChild(ta);
    }
  }
  return false;
}

export function downloadCareerText(
  text: string,
  filename: string,
  mimeType = 'text/plain;charset=utf-8'
): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCareerCsvString(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const rowLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...rowLines].join('\r\n');
}

export function downloadCareerCsv(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
  filename: string
): void {
  const csv = buildCareerCsvString(headers, rows);
  downloadCareerText(
    csv,
    filename.endsWith('.csv') ? filename : `${filename}.csv`,
    'text/csv;charset=utf-8'
  );
}

export function sanitizeWinAnsi(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/\u2026/g, '...')
    .replace(/\u2192/g, '->')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/[ \t]+/g, ' ');
}

function wrapPdfLines(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const clean = sanitizeWinAnsi(text).trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
        let chunk = '';
        for (const ch of word) {
          if (font.widthOfTextAtSize(chunk + ch, fontSize) > maxWidth) {
            if (chunk) lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function hexToPdfRgb(hex: string) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgb(Number.isNaN(r) ? 0.14 : r, Number.isNaN(g) ? 0.39 : g, Number.isNaN(b) ? 0.92 : b);
}

export async function generateCareerPdfBytes(
  title: string,
  bodyText: string,
  subtitle?: string
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(sanitizeWinAnsi(title || 'LifeHub Career Document'));
  pdfDoc.setCreator('LifeHub Career & Productivity Suite');

  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  const lineHeight = 16;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let cursorY = pageHeight - margin;

  const safeTitle = sanitizeWinAnsi(title.trim());
  if (safeTitle) {
    const titleLines = wrapPdfLines(safeTitle, bold, 15.5, maxWidth);
    for (const tl of titleLines) {
      page.drawText(tl, {
        x: margin,
        y: cursorY,
        size: 15.5,
        font: bold,
        color: rgb(0.06, 0.11, 0.24),
      });
      cursorY -= 20;
    }
  }

  if (subtitle) {
    const safeSub = sanitizeWinAnsi(subtitle.trim());
    if (safeSub) {
      const subLines = wrapPdfLines(safeSub, regular, 9.8, maxWidth);
      for (const sl of subLines) {
        page.drawText(sl, {
          x: margin,
          y: cursorY,
          size: 9.8,
          font: regular,
          color: rgb(0.36, 0.44, 0.55),
        });
        cursorY -= 14;
      }
    }
  }

  if (safeTitle || subtitle) {
    cursorY -= 2;
    page.drawLine({
      start: { x: margin, y: cursorY },
      end: { x: pageWidth - margin, y: cursorY },
      thickness: 0.9,
      color: rgb(0.15, 0.39, 0.92),
    });
    cursorY -= 20;
  }

  const ensureSpace = () => {
    if (cursorY < margin + 18) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      cursorY = pageHeight - margin;
    }
  };

  for (const raw of bodyText.split(/\r?\n/)) {
    const cleanLine = sanitizeWinAnsi(raw);
    if (!cleanLine.trim()) {
      cursorY -= lineHeight * 0.6;
      ensureSpace();
      continue;
    }

    const isHeading =
      /^[A-Z][A-Z0-9 &:\/\-]{3,}:?$/.test(cleanLine.trim()) ||
      cleanLine.trim().startsWith('===') ||
      cleanLine.trim().startsWith('---');

    if (cleanLine.trim().startsWith('===') || cleanLine.trim().startsWith('---')) {
      ensureSpace();
      page.drawLine({
        start: { x: margin, y: cursorY + 4 },
        end: { x: pageWidth - margin, y: cursorY + 4 },
        thickness: 0.6,
        color: rgb(0.84, 0.87, 0.92),
      });
      cursorY -= 10;
      continue;
    }

    const fontToUse = isHeading ? bold : regular;
    const sizeToUse = isHeading ? 10.5 : 10.2;
    const colorToUse = isHeading ? rgb(0.11, 0.24, 0.55) : rgb(0.12, 0.16, 0.23);

    const wrapped = wrapPdfLines(cleanLine, fontToUse, sizeToUse, maxWidth);
    for (const ln of wrapped) {
      ensureSpace();
      page.drawText(ln, {
        x: margin,
        y: cursorY,
        size: sizeToUse,
        font: fontToUse,
        color: colorToUse,
      });
      cursorY -= lineHeight;
    }
  }

  return pdfDoc.save();
}

export async function downloadCareerPdf(
  title: string,
  bodyText: string,
  filename: string,
  subtitle?: string
): Promise<void> {
  if (typeof document === 'undefined') return;
  const bytes = await generateCareerPdfBytes(title, bodyText, subtitle);
  const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1400);
}

// ============================================================================
// CV / RESUME VECTOR PDF GENERATOR (Supports All Templates, Fonts & Sections)
// ============================================================================

export async function generateCvPdfBytes(draft: ResumeDraft): Promise<{
  bytes: Uint8Array;
  pageCount: number;
}> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${sanitizeWinAnsi(draft.personal.fullName.trim() || 'Resume')} - CV`);
  pdfDoc.setCreator('LifeHub CV & Resume Builder');

  const fontPair =
    draft.fontFamily === 'serif'
      ? {
          regular: StandardFonts.TimesRoman,
          bold: StandardFonts.TimesRomanBold,
          italic: StandardFonts.TimesRomanItalic,
        }
      : draft.fontFamily === 'mono'
        ? {
            regular: StandardFonts.Courier,
            bold: StandardFonts.CourierBold,
            italic: StandardFonts.CourierOblique,
          }
        : {
            regular: StandardFonts.Helvetica,
            bold: StandardFonts.HelveticaBold,
            italic: StandardFonts.HelveticaOblique,
          };

  const fontRegular = await pdfDoc.embedFont(fontPair.regular);
  const fontBold = await pdfDoc.embedFont(fontPair.bold);
  const fontOblique = await pdfDoc.embedFont(fontPair.italic);

  const pageDims: [number, number] =
    draft.pageFormat === 'a4' ? [595.28, 841.89] : [612, 792];
  const [pageW, pageH] = pageDims;
  const marginX = draft.density === 'compact' ? 40 : 48;
  const bottomMargin = 44;
  const lineStep = draft.density === 'compact' ? 12.4 : 13.8;
  const contentW = pageW - marginX * 2;

  const accent = hexToPdfRgb(draft.accentHex);
  const inkDark = rgb(0.06, 0.09, 0.16);
  const inkBody = rgb(0.2, 0.25, 0.33);
  const inkMuted = rgb(0.39, 0.45, 0.55);
  const ruleColor = rgb(0.86, 0.89, 0.93);
  const white = rgb(1, 1, 1);

  const contactItems = [
    draft.personal.email.trim(),
    draft.personal.phone.trim(),
    draft.personal.location.trim(),
    draft.personal.website.trim(),
  ].filter(Boolean);

  const skillList = draft.skills
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const formatPeriod = (startDate: string, endDate: string, current: boolean) => {
    const start = startDate.trim();
    const end = current ? 'Present' : endDate.trim();
    if (start && end) return `${start} - ${end}`;
    return start || end;
  };

  let page: PDFPage = pdfDoc.addPage(pageDims);
  let cursorY = pageH - 46;

  const ensureSpace = (neededHeight: number) => {
    if (cursorY - neededHeight < bottomMargin) {
      page = pdfDoc.addPage(pageDims);
      cursorY = pageH - 46;
    }
  };

  const drawSectionHeader = (title: string) => {
    ensureSpace(32);
    cursorY -= draft.density === 'compact' ? 5 : 8;
    page.drawText(sanitizeWinAnsi(title.toUpperCase()), {
      x: marginX,
      y: cursorY,
      size: 9.5,
      font: fontBold,
      color: accent,
    });
    cursorY -= 5.5;
    page.drawLine({
      start: { x: marginX, y: cursorY },
      end: { x: pageW - marginX, y: cursorY },
      thickness: 0.9,
      color: ruleColor,
    });
    cursorY -= draft.density === 'compact' ? 13 : 15;
  };

  // Header Styles
  if (draft.template === 'executive') {
    const headerH = 104;
    page.drawRectangle({
      x: 0,
      y: pageH - headerH,
      width: pageW,
      height: headerH,
      color: rgb(0.06, 0.09, 0.16),
    });
    page.drawRectangle({
      x: 0,
      y: pageH - headerH,
      width: pageW,
      height: 4,
      color: accent,
    });

    page.drawText(sanitizeWinAnsi(draft.personal.fullName.trim() || 'Candidate Name'), {
      x: marginX,
      y: pageH - 42,
      size: 21.5,
      font: fontBold,
      color: white,
    });

    if (draft.personal.headline.trim()) {
      page.drawText(sanitizeWinAnsi(draft.personal.headline.trim()), {
        x: marginX,
        y: pageH - 63,
        size: 11.2,
        font: fontBold,
        color: rgb(0.58, 0.77, 0.99),
      });
    }

    if (contactItems.length > 0) {
      const contactLine = sanitizeWinAnsi(contactItems.join('  |  '));
      const wrappedContact = wrapPdfLines(contactLine, fontRegular, 8.8, contentW);
      wrappedContact.slice(0, 2).forEach((ln, idx) => {
        page.drawText(ln, {
          x: marginX,
          y: pageH - 82 - idx * 11,
          size: 8.8,
          font: fontRegular,
          color: rgb(0.82, 0.87, 0.93),
        });
      });
    }

    cursorY = pageH - headerH - 20;
  } else {
    if (draft.template === 'sidebar') {
      // Top vertical accent strip along left edge on page 1
      page.drawRectangle({
        x: 0,
        y: 0,
        width: 14,
        height: pageH,
        color: accent,
      });
    } else if (draft.template === 'minimal') {
      page.drawRectangle({
        x: marginX,
        y: cursorY - 2,
        width: 40,
        height: 4,
        color: accent,
      });
      cursorY -= 16;
    }

    page.drawText(sanitizeWinAnsi(draft.personal.fullName.trim() || 'Candidate Name'), {
      x: marginX,
      y: cursorY,
      size: 22.5,
      font: fontBold,
      color: inkDark,
    });
    cursorY -= 18;

    if (draft.personal.headline.trim()) {
      page.drawText(sanitizeWinAnsi(draft.personal.headline.trim()), {
        x: marginX,
        y: cursorY,
        size: 11.2,
        font: fontBold,
        color: accent,
      });
      cursorY -= 15;
    }

    if (contactItems.length > 0) {
      const contactLines = wrapPdfLines(contactItems.join('  |  '), fontRegular, 9, contentW);
      for (const ln of contactLines) {
        page.drawText(ln, {
          x: marginX,
          y: cursorY,
          size: 9,
          font: fontRegular,
          color: inkMuted,
        });
        cursorY -= 12.5;
      }
    }

    cursorY -= 4;
    page.drawLine({
      start: { x: marginX, y: cursorY },
      end: { x: pageW - marginX, y: cursorY },
      thickness: 1.1,
      color: draft.template === 'modern' || draft.template === 'sidebar' ? accent : ruleColor,
    });
    cursorY -= 15;
  }

  // Summary
  if (draft.personal.summary.trim()) {
    drawSectionHeader('Professional Summary');
    const lines = wrapPdfLines(draft.personal.summary, fontRegular, 9.8, contentW);
    for (const ln of lines) {
      ensureSpace(14);
      page.drawText(ln, {
        x: marginX,
        y: cursorY,
        size: 9.8,
        font: fontRegular,
        color: inkBody,
      });
      cursorY -= lineStep;
    }
    cursorY -= 3;
  }

  // Experience
  const validExp = draft.experience.filter(
    (e) => e.role.trim() || e.company.trim() || e.highlights.trim()
  );
  if (validExp.length > 0) {
    drawSectionHeader('Work Experience');
    for (const exp of validExp) {
      ensureSpace(40);
      const roleTitle = sanitizeWinAnsi(exp.role.trim() || 'Role');
      const companyPart = [exp.company.trim(), exp.location.trim()].filter(Boolean).join(', ');
      const period = sanitizeWinAnsi(formatPeriod(exp.startDate, exp.endDate, exp.current));

      page.drawText(roleTitle, {
        x: marginX,
        y: cursorY,
        size: 10.8,
        font: fontBold,
        color: inkDark,
      });

      if (period) {
        const pWidth = fontRegular.widthOfTextAtSize(period, 9);
        page.drawText(period, {
          x: pageW - marginX - pWidth,
          y: cursorY,
          size: 9,
          font: fontRegular,
          color: inkMuted,
        });
      }
      cursorY -= 13.5;

      if (companyPart) {
        page.drawText(sanitizeWinAnsi(companyPart), {
          x: marginX,
          y: cursorY,
          size: 9.6,
          font: fontOblique,
          color: inkMuted,
        });
        cursorY -= 13.5;
      }

      const bullets = exp.highlights
        .split('\n')
        .map((b) => b.replace(/^[•*-]\s*/, '').trim())
        .filter(Boolean);

      for (const bullet of bullets) {
        const bLines = wrapPdfLines(bullet, fontRegular, 9.6, contentW - 14);
        bLines.forEach((ln, idx) => {
          ensureSpace(14);
          if (idx === 0) {
            page.drawCircle({
              x: marginX + 4,
              y: cursorY + 3,
              size: 1.5,
              color: accent,
            });
          }
          page.drawText(ln, {
            x: marginX + 12,
            y: cursorY,
            size: 9.6,
            font: fontRegular,
            color: inkBody,
          });
          cursorY -= lineStep;
        });
      }
      cursorY -= 6;
    }
  }

  // Education
  const validEdu = draft.education.filter(
    (ed) => ed.degree.trim() || ed.school.trim() || ed.year.trim()
  );
  if (validEdu.length > 0) {
    drawSectionHeader('Education');
    for (const ed of validEdu) {
      ensureSpace(32);
      const deg = sanitizeWinAnsi(ed.degree.trim() || 'Degree');
      const yr = sanitizeWinAnsi(ed.year.trim());

      page.drawText(deg, {
        x: marginX,
        y: cursorY,
        size: 10.6,
        font: fontBold,
        color: inkDark,
      });

      if (yr) {
        const yWidth = fontRegular.widthOfTextAtSize(yr, 9);
        page.drawText(yr, {
          x: pageW - marginX - yWidth,
          y: cursorY,
          size: 9,
          font: fontRegular,
          color: inkMuted,
        });
      }
      cursorY -= 13.5;

      if (ed.school.trim()) {
        page.drawText(sanitizeWinAnsi(ed.school.trim()), {
          x: marginX,
          y: cursorY,
          size: 9.6,
          font: fontRegular,
          color: inkBody,
        });
        cursorY -= 13;
      }

      if (ed.details.trim()) {
        const dLines = wrapPdfLines(ed.details, fontOblique, 9.1, contentW);
        for (const ln of dLines) {
          ensureSpace(13);
          page.drawText(ln, {
            x: marginX,
            y: cursorY,
            size: 9.1,
            font: fontOblique,
            color: inkMuted,
          });
          cursorY -= 12.2;
        }
      }
      cursorY -= 5;
    }
  }

  // Skills
  if (skillList.length > 0) {
    drawSectionHeader('Skills');
    const skillLines = wrapPdfLines(skillList.join('  |  '), fontRegular, 9.6, contentW);
    for (const ln of skillLines) {
      ensureSpace(14);
      page.drawText(ln, {
        x: marginX,
        y: cursorY,
        size: 9.6,
        font: fontRegular,
        color: inkBody,
      });
      cursorY -= lineStep;
    }
    cursorY -= 3;
  }

  // Languages
  const validLangs = draft.languages.filter((l) => l.language.trim());
  if (validLangs.length > 0) {
    drawSectionHeader('Languages');
    const langLine = validLangs.map((l) => `${l.language.trim()} (${l.proficiency})`).join('  |  ');
    const langLines = wrapPdfLines(langLine, fontRegular, 9.6, contentW);
    for (const ln of langLines) {
      ensureSpace(14);
      page.drawText(ln, {
        x: marginX,
        y: cursorY,
        size: 9.6,
        font: fontRegular,
        color: inkBody,
      });
      cursorY -= lineStep;
    }
    cursorY -= 3;
  }

  // Certifications
  if (draft.certifications.trim()) {
    drawSectionHeader('Certifications & Awards');
    const certLines = wrapPdfLines(draft.certifications, fontRegular, 9.6, contentW);
    for (const ln of certLines) {
      ensureSpace(14);
      page.drawText(ln, {
        x: marginX,
        y: cursorY,
        size: 9.6,
        font: fontRegular,
        color: inkBody,
      });
      cursorY -= lineStep;
    }
    cursorY -= 3;
  }

  // Custom Sections
  for (const sec of draft.customSections) {
    if (!sec.heading.trim() || !sec.content.trim()) continue;
    drawSectionHeader(sec.heading.trim());
    for (const rawLine of sec.content.split(/\r?\n/)) {
      const wrapped = wrapPdfLines(rawLine, fontRegular, 9.6, contentW);
      for (const ln of wrapped) {
        ensureSpace(14);
        page.drawText(ln, {
          x: marginX,
          y: cursorY,
          size: 9.6,
          font: fontRegular,
          color: inkBody,
        });
        cursorY -= lineStep;
      }
    }
    cursorY -= 3;
  }

  // References
  const validRefs = draft.references.filter((r) => r.name.trim());
  if (draft.referencesOnRequest || validRefs.length > 0) {
    drawSectionHeader('References');
    if (validRefs.length > 0) {
      for (const rf of validRefs) {
        const line = [rf.name.trim(), rf.roleOrCompany.trim(), rf.contact.trim()]
          .filter(Boolean)
          .join(' — ');
        const rLines = wrapPdfLines(line, fontRegular, 9.6, contentW);
        for (const ln of rLines) {
          ensureSpace(14);
          page.drawText(ln, {
            x: marginX,
            y: cursorY,
            size: 9.6,
            font: fontRegular,
            color: inkBody,
          });
          cursorY -= lineStep;
        }
      }
    } else if (draft.referencesOnRequest) {
      ensureSpace(14);
      page.drawText('References available upon request.', {
        x: marginX,
        y: cursorY,
        size: 9.6,
        font: fontOblique,
        color: inkMuted,
      });
      cursorY -= lineStep;
    }
  }

  const bytes = await pdfDoc.save();
  return { bytes, pageCount: pdfDoc.getPageCount() };
}

export async function downloadCvPdf(draft: ResumeDraft): Promise<{
  pageCount: number;
  sizeKb: string;
}> {
  const { bytes, pageCount } = await generateCvPdfBytes(draft);
  const safeFile =
    draft.personal.fullName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'resume';
  if (typeof document !== 'undefined') {
    const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeFile}-cv-lifehub.pdf`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
  }
  return { pageCount, sizeKb: (bytes.length / 1024).toFixed(1) };
}
