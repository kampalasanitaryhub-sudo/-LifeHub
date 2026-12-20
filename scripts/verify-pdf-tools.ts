import assert from 'node:assert/strict';
import mammoth from 'mammoth';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { CATEGORIES, TOOLS } from '../src/tools/registry';
import {
  addPageNumbersToPdfBytes,
  buildDocxBlobFromExtractedPdf,
  buildPdfFromDocBlocks,
  compressPdfLossless,
  formatPageNumberLabel,
  imagesToPdfBytes,
  inspectAndExtractWordSource,
  inspectMagicSignature,
  inspectPdfSecurity,
  mergePdfBuffers,
  organizeOrRotatePdfBytes,
  parsePageRanges,
  parseRangeGroups,
  protectPdfWithPassword,
  signPdfBytes,
  splitPdfByIndices,
  splitPdfIntoMultiple,
  unlockPdfWithAuthorizedPassword,
  validateDocumentFile,
  watermarkPdfBytes,
} from '../src/utils/pdfProcessing';

// Minimal valid 1x1 transparent PNG (67 bytes)
const TINY_PNG_BYTES = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64'
  )
);

async function makeSamplePdf(pageTexts: string[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const txt of pageTexts) {
    const page = doc.addPage([595.28, 841.89]);
    page.drawText(txt, { x: 60, y: 760, size: 16, font });
  }
  return new Uint8Array(await doc.save());
}

async function run() {
  console.log('1. Checking registry & category integrity...');
  const pdfCat = CATEGORIES.find((c) => c.id === 'pdf');
  assert.ok(pdfCat, 'pdf category must exist');
  assert.equal(pdfCat.name, 'PDF & Document Tools');

  const pdfTools = TOOLS.filter((t) => t.category === 'pdf');
  assert.equal(pdfTools.length, 16, `Expected 16 PDF tools, got ${pdfTools.length}`);

  const allIds = TOOLS.map((t) => t.id);
  assert.equal(new Set(allIds).size, allIds.length, 'All tool IDs in registry must be unique');
  assert.equal(
    TOOLS.filter((t) => t.category === 'image').length,
    17,
    'Existing Image & Photo Tools (17) must remain intact'
  );

  console.log('2. Checking file & header validation...');
  assert.ok(validateDocumentFile({ name: 'empty.pdf', size: 0, type: 'application/pdf' }, ['pdf']));
  assert.ok(
    validateDocumentFile(
      { name: 'huge.pdf', size: 70 * 1024 * 1024, type: 'application/pdf' },
      ['pdf']
    )
  );
  assert.equal(
    validateDocumentFile({ name: 'ok.pdf', size: 1024, type: 'application/pdf' }, ['pdf']),
    null
  );
  assert.equal(inspectMagicSignature(new TextEncoder().encode('%PDF-1.7')), 'pdf');
  assert.equal(
    inspectMagicSignature(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1])),
    'ole2-doc'
  );

  const pdfA = await makeSamplePdf(['Alpha Page 1', 'Alpha Page 2']);
  const pdfB = await makeSamplePdf(['Beta Page 1']);

  console.log('3. Testing PDF Merger...');
  const merged = await mergePdfBuffers([pdfA.buffer as ArrayBuffer, pdfB.buffer as ArrayBuffer]);
  assert.equal(merged.pageCount, 3);
  const mergedLoaded = await PDFDocument.load(merged.bytes);
  assert.equal(mergedLoaded.getPageCount(), 3);

  console.log('4. Testing PDF Splitter...');
  assert.deepEqual(parsePageRanges('1, 3-4', 5), [0, 2, 3]);
  assert.deepEqual(parseRangeGroups('1-2, 3', 5), [[0, 1], [2]]);
  const splitSingle = await splitPdfByIndices(merged.bytes.buffer as ArrayBuffer, [1, 2]);
  assert.equal((await PDFDocument.load(splitSingle)).getPageCount(), 2);
  const splitParts = await splitPdfIntoMultiple(merged.bytes.buffer as ArrayBuffer, [[0], [1, 2]]);
  assert.equal(splitParts.length, 2);
  assert.equal(splitParts[0].pageCount, 1);
  assert.equal(splitParts[1].pageCount, 2);

  console.log('5. Testing PDF Compressor...');
  const compRes = await compressPdfLossless(merged.bytes.buffer as ArrayBuffer);
  assert.equal(compRes.pageCount, 3);
  assert.ok(compRes.bytes.byteLength > 100);

  console.log('6. Testing PDF to Word (.docx) & Word to PDF round-trip...');
  const docxBuilt = await buildDocxBlobFromExtractedPdf(
    [
      { pageNumber: 1, lines: ['ANNUAL REPORT', 'Quarterly summary for all teams.', '- Revenue grew 18%'] },
      { pageNumber: 2, lines: ['Next steps and closing remarks.'] },
    ],
    { title: 'Sample Report.pdf' }
  );
  assert.ok(docxBuilt.extractedWordCount >= 10);
  const mammothCheck = await mammoth.extractRawText({ buffer: Buffer.from(docxBuilt.uint8) });
  assert.ok(mammothCheck.value.includes('Quarterly summary'));

  const docxFileLike = {
    name: 'sample.docx',
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    arrayBuffer: async () =>
      docxBuilt.uint8.buffer.slice(
        docxBuilt.uint8.byteOffset,
        docxBuilt.uint8.byteOffset + docxBuilt.uint8.byteLength
      ) as ArrayBuffer,
  };
  const extractedWord = await inspectAndExtractWordSource(docxFileLike);
  assert.equal(extractedWord.sourceFormat, 'docx');
  assert.ok(extractedWord.blocks.length >= 3);
  const wordPdf = await buildPdfFromDocBlocks(extractedWord.blocks, { pageSize: 'a4' });
  assert.ok(wordPdf.pageCount >= 1);
  assert.equal((await PDFDocument.load(wordPdf.bytes)).getPageCount(), wordPdf.pageCount);

  // Reject legacy binary OLE2 .doc honestly
  await assert.rejects(
    () =>
      inspectAndExtractWordSource({
        name: 'legacy.doc',
        type: 'application/msword',
        arrayBuffer: async () => new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1]).buffer,
      }),
    /legacy binary Word 97-2003/i
  );

  console.log('7. Testing Image to PDF Converter...');
  const imgPdf = await imagesToPdfBytes(
    [
      { bytes: TINY_PNG_BYTES, mimeType: 'image/png', rotation: 0 },
      { bytes: TINY_PNG_BYTES, mimeType: 'image/png', rotation: 90 },
    ],
    { pageSize: 'a4', orientation: 'landscape', marginPt: 20 }
  );
  assert.equal(imgPdf.pageCount, 2);

  console.log('8. Testing PDF Organizer / Extractor / Rotator...');
  const orgRes = await organizeOrRotatePdfBytes(merged.bytes.buffer as ArrayBuffer, [
    { index: 2, rotation: 90 },
    { index: 0, rotation: 180 },
  ]);
  assert.equal(orgRes.pageCount, 2);
  const orgLoaded = await PDFDocument.load(orgRes.bytes);
  assert.equal(orgLoaded.getPage(0).getRotation().angle, 90);
  assert.equal(orgLoaded.getPage(1).getRotation().angle, 180);

  console.log('9. Testing PDF Watermark Maker...');
  const wmRes = await watermarkPdfBytes(merged.bytes.buffer as ArrayBuffer, {
    mode: 'text',
    text: 'CONFIDENTIAL',
    opacity: 0.3,
    rotationDeg: 45,
    position: 'tiled',
  });
  assert.equal(wmRes.pageCount, 3);

  console.log('10. Testing PDF Page Numbering...');
  assert.equal(formatPageNumberLabel(2, 5, 'roman'), 'ii');
  assert.equal(formatPageNumberLabel(2, 5, 'page-of'), 'Page 2 of 5');
  const pnRes = await addPageNumbersToPdfBytes(merged.bytes.buffer as ArrayBuffer, {
    position: 'bottom-center',
    style: 'page-of',
    startNumber: 1,
    fontSize: 11,
    colorHex: '#1e293b',
    skipFirstPage: true,
  });
  assert.equal(pnRes.pageCount, 3);

  console.log('11. Testing PDF Password Protector & Authorized Unlocker...');
  const protectedPdf = await protectPdfWithPassword(merged.bytes.buffer as ArrayBuffer, {
    userPassword: 'SecretUser!2026',
    ownerPassword: 'OwnerKey!2026',
    algorithm: 'AES-256',
    allowPrinting: true,
    allowCopying: false,
    allowModifying: false,
  });
  const secCheck = await inspectPdfSecurity(protectedPdf.bytes.buffer as ArrayBuffer);
  assert.equal(secCheck.encrypted, true);

  await assert.rejects(() => PDFDocument.load(protectedPdf.bytes));

  // Must reject missing authorization confirmation
  await assert.rejects(
    () =>
      unlockPdfWithAuthorizedPassword(
        protectedPdf.bytes.buffer as ArrayBuffer,
        'SecretUser!2026',
        false
      ),
    /authorized/i
  );

  // Must reject wrong password
  await assert.rejects(() =>
    unlockPdfWithAuthorizedPassword(
      protectedPdf.bytes.buffer as ArrayBuffer,
      'WrongPassword',
      true
    )
  );

  // Succeeds with real authorized password
  const unlockedPdf = await unlockPdfWithAuthorizedPassword(
    protectedPdf.bytes.buffer as ArrayBuffer,
    'SecretUser!2026',
    true
  );
  assert.equal(unlockedPdf.pageCount, 3);
  const reopened = await PDFDocument.load(unlockedPdf.bytes);
  assert.equal(reopened.getPageCount(), 3);

  console.log('12. Testing PDF Signer...');
  const signedPdf = await signPdfBytes(merged.bytes.buffer as ArrayBuffer, {
    signaturePngBytes: TINY_PNG_BYTES,
    pageIndex: 0,
    allPages: false,
    xPct: 75,
    yPct: 82,
    widthPct: 24,
    signerLabel: 'A. Sterling',
    includeDate: true,
  });
  assert.equal(signedPdf.pageCount, 3);

  console.log('\nALL 12 PDF & DOCUMENT TOOL VERIFICATION CHECKS PASSED ✅');
}

run().catch((err) => {
  console.error('VERIFICATION FAILED ❌:', err);
  process.exit(1);
});
