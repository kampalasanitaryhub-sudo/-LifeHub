import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { DocumentLineItem, DocumentTotalsResult } from './businessMath';

function sanitizeWinAnsi(input: string): string {
  // Replace non-WinAnsi characters safely so Helvetica/HelveticaBold never throw
  return input
    .replace(/₹/g, 'INR ')
    .replace(/€|£|\$/g, (m) => m)
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ');
}

function wrapTextToLines(
  text: string,
  maxWidth: number,
  font: Awaited<ReturnType<PDFDocument['embedFont']>>,
  size: number
): string[] {
  const clean = sanitizeWinAnsi(text).replace(/\r/g, '');
  const paragraphs = clean.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (font.widthOfTextAtSize(candidate, size) > maxWidth && current) {
        lines.push(current);
        current = w;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

async function embedOptionalLogo(pdfDoc: PDFDocument, dataUrl?: string) {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;
  try {
    const base64 = dataUrl.split(',')[1];
    if (!base64) return null;
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    if (dataUrl.startsWith('data:image/png')) {
      return await pdfDoc.embedPng(bytes);
    }
    if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
      return await pdfDoc.embedJpg(bytes);
    }
  } catch {
    return null;
  }
  return null;
}

export interface InvoicePdfInput {
  businessName: string;
  businessLogo?: string;
  businessAddress: string;
  businessEmail: string;
  businessPhone: string;
  customerName: string;
  customerAddress: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  currencyPrefix: string;
  items: DocumentLineItem[];
  taxRatePct: number;
  totals: DocumentTotalsResult;
  paymentInstructions: string;
  notes: string;
}

export async function buildInvoicePdfBlob(data: InvoicePdfInput): Promise<Blob> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const margin = 46;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin + 30) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  };

  // Header Band
  const logo = await embedOptionalLogo(pdfDoc, data.businessLogo);
  let headerTextX = margin;
  if (logo) {
    const dims = logo.scaleToFit(56, 56);
    page.drawImage(logo, {
      x: margin,
      y: y - dims.height,
      width: dims.width,
      height: dims.height,
    });
    headerTextX = margin + dims.width + 14;
  }

  page.drawText(sanitizeWinAnsi(data.businessName || 'Business Name'), {
    x: headerTextX,
    y: y - 16,
    size: 16,
    font: bold,
    color: rgb(0.06, 0.09, 0.16),
  });

  const bizDetails = [data.businessAddress, data.businessEmail, data.businessPhone]
    .filter(Boolean)
    .join(' · ');
  const bizLines = wrapTextToLines(bizDetails, 270, font, 9);
  bizLines.forEach((line, idx) => {
    page.drawText(line, {
      x: headerTextX,
      y: y - 32 - idx * 12,
      size: 9,
      font,
      color: rgb(0.35, 0.41, 0.5),
    });
  });

  // Right-aligned Invoice Meta
  page.drawText('INVOICE', {
    x: pageWidth - margin - 120,
    y: y - 18,
    size: 20,
    font: bold,
    color: rgb(0.14, 0.39, 0.92),
  });
  const metaRows = [
    `No: ${data.invoiceNumber}`,
    `Date: ${data.invoiceDate}`,
    `Due: ${data.dueDate}`,
  ];
  metaRows.forEach((m, idx) => {
    page.drawText(sanitizeWinAnsi(m), {
      x: pageWidth - margin - 160,
      y: y - 38 - idx * 13,
      size: 9.5,
      font,
      color: rgb(0.2, 0.25, 0.33),
    });
  });

  y -= Math.max(76, 48 + bizLines.length * 12);
  page.drawLine({
    start: { x: margin, y },
    end: { x: pageWidth - margin, y },
    thickness: 1,
    color: rgb(0.85, 0.88, 0.92),
  });

  // Bill To
  y -= 24;
  page.drawText('BILL TO', {
    x: margin,
    y,
    size: 8.5,
    font: bold,
    color: rgb(0.42, 0.48, 0.57),
  });
  y -= 15;
  page.drawText(sanitizeWinAnsi(data.customerName || 'Customer'), {
    x: margin,
    y,
    size: 12,
    font: bold,
    color: rgb(0.06, 0.09, 0.16),
  });
  y -= 14;
  const custLines = wrapTextToLines(data.customerAddress || '', 300, font, 9.5);
  for (const line of custLines) {
    page.drawText(line, { x: margin, y, size: 9.5, font, color: rgb(0.3, 0.36, 0.45) });
    y -= 12;
  }

  // Table Header
  y -= 14;
  page.drawRectangle({
    x: margin,
    y: y - 6,
    width: pageWidth - margin * 2,
    height: 22,
    color: rgb(0.95, 0.97, 1),
  });
  page.drawText('Description', { x: margin + 8, y, size: 9, font: bold, color: rgb(0.15, 0.2, 0.3) });
  page.drawText('Qty', { x: pageWidth - margin - 200, y, size: 9, font: bold, color: rgb(0.15, 0.2, 0.3) });
  page.drawText('Unit Price', { x: pageWidth - margin - 140, y, size: 9, font: bold, color: rgb(0.15, 0.2, 0.3) });
  page.drawText('Total', { x: pageWidth - margin - 62, y, size: 9, font: bold, color: rgb(0.15, 0.2, 0.3) });
  y -= 22;

  const curr = sanitizeWinAnsi(data.currencyPrefix);
  for (const item of data.items) {
    ensureSpace(28);
    const descLines = wrapTextToLines(item.description || 'Item', 240, font, 9.5);
    const lineTotal = (Math.max(0, item.qty) * Math.max(0, item.unitPrice)).toFixed(2);
    page.drawText(descLines[0] || 'Item', { x: margin + 8, y, size: 9.5, font, color: rgb(0.08, 0.1, 0.16) });
    page.drawText(String(item.qty), { x: pageWidth - margin - 200, y, size: 9.5, font, color: rgb(0.08, 0.1, 0.16) });
    page.drawText(`${curr}${Number(item.unitPrice || 0).toFixed(2)}`, {
      x: pageWidth - margin - 140,
      y,
      size: 9.5,
      font,
      color: rgb(0.08, 0.1, 0.16),
    });
    page.drawText(`${curr}${lineTotal}`, {
      x: pageWidth - margin - 62,
      y,
      size: 9.5,
      font: bold,
      color: rgb(0.08, 0.1, 0.16),
    });
    y -= 18;
    page.drawLine({
      start: { x: margin, y: y + 6 },
      end: { x: pageWidth - margin, y: y + 6 },
      thickness: 0.5,
      color: rgb(0.9, 0.92, 0.95),
    });
  }

  // Totals Block
  ensureSpace(120);
  y -= 10;
  const labelX = pageWidth - margin - 190;
  const valX = pageWidth - margin - 74;
  const drawTotalLine = (label: string, val: string, isBold = false) => {
    page.drawText(sanitizeWinAnsi(label), {
      x: labelX,
      y,
      size: isBold ? 11.5 : 9.5,
      font: isBold ? bold : font,
      color: isBold ? rgb(0.14, 0.39, 0.92) : rgb(0.25, 0.3, 0.38),
    });
    page.drawText(sanitizeWinAnsi(val), {
      x: valX,
      y,
      size: isBold ? 11.5 : 9.5,
      font: bold,
      color: isBold ? rgb(0.06, 0.09, 0.16) : rgb(0.15, 0.2, 0.28),
    });
    y -= isBold ? 20 : 15;
  };

  drawTotalLine('Subtotal', `${curr}${data.totals.subtotal.toFixed(2)}`);
  if (data.totals.discountAmount > 0) {
    drawTotalLine('Discount', `-${curr}${data.totals.discountAmount.toFixed(2)}`);
  }
  drawTotalLine(`Tax (${data.taxRatePct}%)`, `${curr}${data.totals.taxAmount.toFixed(2)}`);
  if (data.totals.shippingAmount > 0) {
    drawTotalLine('Shipping', `${curr}${data.totals.shippingAmount.toFixed(2)}`);
  }
  y -= 4;
  drawTotalLine('GRAND TOTAL', `${curr}${data.totals.grandTotal.toFixed(2)}`, true);

  // Payment Instructions & Notes
  if (data.paymentInstructions.trim()) {
    ensureSpace(60);
    y -= 12;
    page.drawText('Payment Instructions', { x: margin, y, size: 9.5, font: bold, color: rgb(0.1, 0.14, 0.2) });
    y -= 13;
    for (const line of wrapTextToLines(data.paymentInstructions, pageWidth - margin * 2, font, 9)) {
      page.drawText(line, { x: margin, y, size: 9, font, color: rgb(0.32, 0.38, 0.46) });
      y -= 12;
    }
  }
  if (data.notes.trim()) {
    ensureSpace(50);
    y -= 8;
    page.drawText('Notes', { x: margin, y, size: 9.5, font: bold, color: rgb(0.1, 0.14, 0.2) });
    y -= 13;
    for (const line of wrapTextToLines(data.notes, pageWidth - margin * 2, font, 9)) {
      page.drawText(line, { x: margin, y, size: 9, font, color: rgb(0.32, 0.38, 0.46) });
      y -= 12;
    }
  }

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes.slice()], { type: 'application/pdf' });
}

export interface ReceiptPdfInput {
  businessName: string;
  businessAddress: string;
  businessPhone: string;
  businessEmail: string;
  businessLogo?: string;
  customerName: string;
  customerContact: string;
  receiptNumber: string;
  dateTime: string;
  paymentMethod: string;
  transactionRef: string;
  currencyPrefix: string;
  items: DocumentLineItem[];
  taxRatePct: number;
  totals: DocumentTotalsResult;
  thankYouMessage: string;
}

export async function buildReceiptPdfBlob(data: ReceiptPdfInput): Promise<Blob> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pageWidth = 420;
  const pageHeight = 620 + Math.max(0, data.items.length * 18);
  const margin = 32;
  const page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  const logo = await embedOptionalLogo(pdfDoc, data.businessLogo);
  let textX = margin;
  if (logo) {
    const dims = logo.scaleToFit(42, 42);
    page.drawImage(logo, { x: margin, y: y - dims.height, width: dims.width, height: dims.height });
    textX = margin + dims.width + 10;
  }

  page.drawText(sanitizeWinAnsi(data.businessName || 'Business Name'), {
    x: textX,
    y: y - 14,
    size: 14,
    font: bold,
    color: rgb(0.06, 0.09, 0.16),
  });
  const bizContact = [data.businessAddress, data.businessPhone, data.businessEmail].filter(Boolean).join(' · ');
  wrapTextToLines(bizContact, pageWidth - textX - margin, font, 8.5).forEach((l, i) => {
    page.drawText(l, { x: textX, y: y - 28 - i * 11, size: 8.5, font, color: rgb(0.38, 0.44, 0.52) });
  });

  y -= 62;
  page.drawText('PAYMENT RECEIPT', { x: margin, y, size: 12, font: bold, color: rgb(0.14, 0.39, 0.92) });
  y -= 15;
  [
    `Receipt #: ${data.receiptNumber}`,
    `Date & Time: ${data.dateTime}`,
    `Customer: ${data.customerName}${data.customerContact ? ` (${data.customerContact})` : ''}`,
    `Payment Method: ${data.paymentMethod}`,
    data.transactionRef ? `Reference: ${data.transactionRef}` : '',
  ]
    .filter(Boolean)
    .forEach((line) => {
      page.drawText(sanitizeWinAnsi(line), { x: margin, y, size: 9, font, color: rgb(0.22, 0.27, 0.35) });
      y -= 13;
    });

  y -= 6;
  page.drawLine({ start: { x: margin, y }, end: { x: pageWidth - margin, y }, thickness: 1, color: rgb(0.84, 0.87, 0.92) });
  y -= 16;

  const curr = sanitizeWinAnsi(data.currencyPrefix);
  for (const item of data.items) {
    const label = sanitizeWinAnsi(`${item.description || 'Item'} (x${item.qty} @ ${curr}${Number(item.unitPrice).toFixed(2)})`);
    const totalStr = `${curr}${(Math.max(0, item.qty) * Math.max(0, item.unitPrice)).toFixed(2)}`;
    page.drawText(label.slice(0, 44), { x: margin, y, size: 9, font, color: rgb(0.08, 0.1, 0.16) });
    page.drawText(sanitizeWinAnsi(totalStr), { x: pageWidth - margin - 64, y, size: 9, font: bold, color: rgb(0.08, 0.1, 0.16) });
    y -= 16;
  }

  y -= 4;
  page.drawLine({ start: { x: margin, y }, end: { x: pageWidth - margin, y }, thickness: 1, color: rgb(0.84, 0.87, 0.92) });
  y -= 16;

  const summary = [
    { label: 'Subtotal', val: `${curr}${data.totals.subtotal.toFixed(2)}` },
    ...(data.totals.discountAmount > 0
      ? [{ label: 'Discount', val: `-${curr}${data.totals.discountAmount.toFixed(2)}` }]
      : []),
    { label: `Tax (${data.taxRatePct}%)`, val: `${curr}${data.totals.taxAmount.toFixed(2)}` },
  ];
  summary.forEach((row) => {
    page.drawText(row.label, { x: margin, y, size: 9, font, color: rgb(0.35, 0.4, 0.48) });
    page.drawText(sanitizeWinAnsi(row.val), { x: pageWidth - margin - 64, y, size: 9, font, color: rgb(0.12, 0.16, 0.22) });
    y -= 14;
  });

  y -= 4;
  page.drawText('TOTAL PAID', { x: margin, y, size: 12, font: bold, color: rgb(0.06, 0.09, 0.16) });
  page.drawText(sanitizeWinAnsi(`${curr}${data.totals.grandTotal.toFixed(2)}`), {
    x: pageWidth - margin - 76,
    y,
    size: 12,
    font: bold,
    color: rgb(0.06, 0.52, 0.34),
  });

  if (data.thankYouMessage.trim()) {
    y -= 28;
    wrapTextToLines(data.thankYouMessage, pageWidth - margin * 2, font, 9).forEach((l) => {
      page.drawText(l, { x: margin, y, size: 9, font, color: rgb(0.3, 0.36, 0.45) });
      y -= 12;
    });
  }

  const bytes = await pdfDoc.save();
  return new Blob([bytes.slice()], { type: 'application/pdf' });
}

export async function buildBusinessPlanPdfBlob(params: {
  businessName: string;
  industry: string;
  location: string;
  sections: { heading: string; body: string }[];
}): Promise<Blob> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 48;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  page.drawText(sanitizeWinAnsi(params.businessName || 'Business Plan'), {
    x: margin,
    y: y - 10,
    size: 20,
    font: bold,
    color: rgb(0.06, 0.09, 0.16),
  });
  y -= 30;
  page.drawText(sanitizeWinAnsi(`${params.industry} · ${params.location}`), {
    x: margin,
    y,
    size: 10.5,
    font,
    color: rgb(0.14, 0.39, 0.92),
  });
  y -= 22;

  for (const sec of params.sections) {
    if (y < margin + 60) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
    page.drawText(sanitizeWinAnsi(sec.heading), {
      x: margin,
      y,
      size: 12,
      font: bold,
      color: rgb(0.06, 0.09, 0.16),
    });
    y -= 16;

    const lines = wrapTextToLines(sec.body, pageWidth - margin * 2, font, 9.8);
    for (const line of lines) {
      if (y < margin + 24) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        y = pageHeight - margin;
      }
      page.drawText(line, { x: margin, y, size: 9.8, font, color: rgb(0.22, 0.27, 0.35) });
      y -= 13.5;
    }
    y -= 10;
  }

  const bytes = await pdfDoc.save();
  return new Blob([bytes.slice()], { type: 'application/pdf' });
}

export async function buildBusinessNamesPdfBlob(params: {
  industry: string;
  style: string;
  keywords: string;
  items: Array<{ name: string; style: string; description: string; handle: string }>;
}): Promise<Blob> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 46;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  page.drawText('LifeHub Business Name Portfolio', {
    x: margin,
    y: y - 8,
    size: 18,
    font: bold,
    color: rgb(0.06, 0.09, 0.16),
  });
  y -= 26;

  const metaLine = sanitizeWinAnsi(
    `Industry: ${params.industry || 'General'} · Style: ${params.style} · Keywords: ${params.keywords || 'None'} · Count: ${params.items.length}`
  );
  for (const l of wrapTextToLines(metaLine, pageWidth - margin * 2, font, 9.5)) {
    page.drawText(l, { x: margin, y, size: 9.5, font, color: rgb(0.14, 0.39, 0.92) });
    y -= 13;
  }

  y -= 4;
  page.drawLine({
    start: { x: margin, y },
    end: { x: pageWidth - margin, y },
    thickness: 1,
    color: rgb(0.85, 0.88, 0.92),
  });
  y -= 18;

  params.items.forEach((item, idx) => {
    const descLines = wrapTextToLines(item.description, pageWidth - margin * 2 - 14, font, 8.8);
    const neededHeight = 32 + descLines.length * 11;
    if (y - neededHeight < margin + 28) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }

    page.drawText(sanitizeWinAnsi(`${idx + 1}. ${item.name}`), {
      x: margin,
      y,
      size: 11,
      font: bold,
      color: rgb(0.06, 0.09, 0.16),
    });
    page.drawText(sanitizeWinAnsi(`${item.style} · ${item.handle}`), {
      x: pageWidth - margin - 210,
      y,
      size: 8.5,
      font,
      color: rgb(0.35, 0.41, 0.5),
    });
    y -= 13;

    for (const dl of descLines) {
      page.drawText(dl, { x: margin + 12, y, size: 8.8, font, color: rgb(0.28, 0.33, 0.42) });
      y -= 11;
    }
    y -= 7;
  });

  if (y < margin + 30) {
    page = pdfDoc.addPage([pageWidth, pageHeight]);
    y = pageHeight - margin;
  }
  const note =
    'Note: Generated names are creative suggestions. Verify domain, social handle, and trademark availability with official registries before registering.';
  for (const nl of wrapTextToLines(note, pageWidth - margin * 2, font, 8.2)) {
    page.drawText(nl, { x: margin, y, size: 8.2, font, color: rgb(0.45, 0.5, 0.58) });
    y -= 11;
  }

  const bytes = await pdfDoc.save();
  return new Blob([bytes.slice()], { type: 'application/pdf' });
}

