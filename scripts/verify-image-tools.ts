import assert from 'node:assert/strict';
import { TOOLS, CATEGORIES } from '../src/tools/registry';
import {
  analyzeAutoEnhanceParams,
  applyGrayscaleMaskToImageData,
  applyUnsharpMaskPixels,
  applyWarmthAndFadeToPixels,
  buildMeaningfulFilename,
  calculateResizeDimensions,
  combineMaskOrAlphaWithOriginal,
  computePrintSheetGrid,
  featherAlphaEdges,
  formatFileSize,
  hasAlphaTransparency,
  IMAGE_FILTER_PRESETS,
  interpolateFilterPreset,
  MAX_SAFE_DIMENSION_PX,
  MEDIAPIPE_SELFIE_SEGMENTATION_CDN,
  PASSPORT_PRESETS,
  PASSPORT_SHEET_PRESETS,
  removeBackgroundPixels,
  sampleAverageBorderColor,
  validateImageFile,
} from '../src/utils/imageProcessing';

const EXPECTED_IMAGE_TOOL_IDS = [
  'image-compressor',
  'image-resizer',
  'image-converter',
  'image-cropper',
  'image-filters',
  'background-remover',
  'photo-editor',
  'photo-collage-maker',
  'photo-enhancer',
  'image-format-converter',
  'image-blur-tool',
  'image-brightness-adjuster',
  'image-contrast-adjuster',
  'image-rotator',
  'image-watermark-maker',
  'image-upscaler',
  'passport-photo-maker',
];

function testRegistryCompleteness() {
  const imageCategory = CATEGORIES.find((c) => c.id === 'image');
  assert.ok(imageCategory, 'Image category should exist');
  assert.equal(imageCategory.name, 'Image & Photo Tools');

  const imageTools = TOOLS.filter((t) => t.category === 'image');
  assert.equal(
    imageTools.length,
    17,
    `Expected 17 image tools, found ${imageTools.length}`
  );

  const imageIds = imageTools.map((t) => t.id);
  for (const id of EXPECTED_IMAGE_TOOL_IDS) {
    assert.ok(imageIds.includes(id), `Missing expected image tool ID: ${id}`);
  }

  // Ensure zero duplicate IDs across entire TOOLS registry
  const allIds = TOOLS.map((t) => t.id);
  assert.equal(
    new Set(allIds).size,
    allIds.length,
    'TOOLS registry contains duplicate tool IDs'
  );
}

function testValidationAndFilenames() {
  assert.equal(formatFileSize(0), '0 B');
  assert.equal(formatFileSize(1024), '1.0 KB');
  assert.equal(formatFileSize(2.5 * 1024 * 1024), '2.5 MB');

  assert.equal(
    buildMeaningfulFilename('My Holiday Photo (1).JPEG', 'compressed', 'webp'),
    'My-Holiday-Photo-1-compressed.webp'
  );

  const goodFile = new File([new Uint8Array(128)], 'portrait.png', { type: 'image/png' });
  assert.equal(validateImageFile(goodFile), null);

  const badType = new File([new Uint8Array(128)], 'notes.pdf', { type: 'application/pdf' });
  assert.ok(validateImageFile(badType)?.includes('not a supported image file'));

  const emptyFile = new File([], 'empty.jpg', { type: 'image/jpeg' });
  assert.ok(validateImageFile(emptyFile)?.includes('empty'));

  const hugeMock = {
    name: 'huge.png',
    type: 'image/png',
    size: 51 * 1024 * 1024,
  } as File;
  assert.ok(validateImageFile(hugeMock)?.includes('50 MB'));
}

function testResizeCalculations() {
  const scaledW = calculateResizeDimensions({
    origW: 2000,
    origH: 1000,
    targetW: 1000,
    targetH: 1000,
    lockAspect: true,
    changedAxis: 'w',
  });
  assert.deepEqual(scaledW, { width: 1000, height: 500 });

  const scaledH = calculateResizeDimensions({
    origW: 1600,
    origH: 900,
    targetW: 1600,
    targetH: 450,
    lockAspect: true,
    changedAxis: 'h',
  });
  assert.deepEqual(scaledH, { width: 800, height: 450 });

  const clamped = calculateResizeDimensions({
    origW: 4000,
    origH: 4000,
    targetW: 12000,
    targetH: 12000,
    lockAspect: true,
    changedAxis: 'w',
  });
  assert.equal(clamped.width, MAX_SAFE_DIMENSION_PX);
  assert.equal(clamped.height, MAX_SAFE_DIMENSION_PX);
}

function testFiltersAndToneMath() {
  const requiredFilterNames = [
    'Black and white',
    'Vintage',
    'Warm',
    'Cool',
    'Cinematic',
    'Retro',
    'Sepia',
    'Bright',
    'Dramatic',
    'Soft',
    'Natural',
    'Luxury',
    'Aesthetic',
  ];
  const presetNames = IMAGE_FILTER_PRESETS.map((p) => p.name);
  assert.ok(presetNames.includes('Original'));
  for (const name of requiredFilterNames) {
    assert.ok(presetNames.includes(name), `Missing filter preset: ${name}`);
  }

  const vintage = IMAGE_FILTER_PRESETS.find((p) => p.id === 'vintage')!;
  const zeroPct = interpolateFilterPreset(vintage, 0);
  assert.equal(zeroPct.sepia, 0);
  assert.equal(zeroPct.contrast, 100);

  const halfPct = interpolateFilterPreset(vintage, 50);
  assert.equal(halfPct.sepia, vintage.sepia / 2);

  // Warmth & fade pixel transformation
  const pixels = new Uint8ClampedArray([10, 10, 10, 255, 250, 250, 250, 255]);
  applyWarmthAndFadeToPixels(pixels, 50, 20);
  assert.ok(pixels[0] > pixels[2], 'Warm shift should raise red over blue');
  assert.ok(pixels[1] > 10, 'Fade should lift deep blacks');
  assert.ok(pixels[4] <= 255 && pixels[6] >= 0, 'Channels stay clamped 0..255');
}

function testUnsharpMaskAndAutoEnhance() {
  // 5x5 image with crisp center brightness step
  const w = 5;
  const h = 5;
  const sharpenBuf = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const v = x >= 2 ? 180 : 80;
      sharpenBuf[i] = v;
      sharpenBuf[i + 1] = v;
      sharpenBuf[i + 2] = v;
      sharpenBuf[i + 3] = 255;
    }
  }
  const beforeEdge = sharpenBuf[(2 * w + 2) * 4];
  applyUnsharpMaskPixels(sharpenBuf, w, h, 80);
  const afterEdge = sharpenBuf[(2 * w + 2) * 4];
  assert.ok(afterEdge > beforeEdge, 'Unsharp mask should amplify bright side of edge');

  // Dark, narrow-dynamic-range buffer
  const darkBuf = new Uint8ClampedArray(100 * 4);
  for (let i = 0; i < darkBuf.length; i += 4) {
    darkBuf[i] = 40;
    darkBuf[i + 1] = 42;
    darkBuf[i + 2] = 45;
    darkBuf[i + 3] = 255;
  }
  const darkStats = analyzeAutoEnhanceParams(darkBuf);
  assert.ok(darkStats.brightnessPct > 105, 'Dark buffer should boost brightness');
  assert.ok(darkStats.contrastPct > 105, 'Flat buffer should boost contrast');

  // Overbright buffer
  const brightBuf = new Uint8ClampedArray(100 * 4);
  for (let i = 0; i < brightBuf.length; i += 4) {
    brightBuf[i] = 230;
    brightBuf[i + 1] = 228;
    brightBuf[i + 2] = 225;
    brightBuf[i + 3] = 255;
  }
  const brightStats = analyzeAutoEnhanceParams(brightBuf);
  assert.ok(brightStats.brightnessPct < 100, 'Overbright buffer should pull brightness down');
}

function testBackgroundRemovalFloodAndGlobal() {
  // 10x10 image: white border (255,255,255), blue inner square (40,90,220)
  const w = 10;
  const h = 10;
  const img = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const inside = x >= 3 && x <= 6 && y >= 3 && y <= 6;
      img[i] = inside ? 40 : 255;
      img[i + 1] = inside ? 90 : 255;
      img[i + 2] = inside ? 220 : 255;
      img[i + 3] = 255;
    }
  }

  const avgBorder = sampleAverageBorderColor(img, w, h);
  assert.deepEqual(avgBorder, { r: 255, g: 255, b: 255 });

  const floodRes = removeBackgroundPixels(img, w, h, {
    mode: 'flood-edges',
    targetColor: avgBorder,
    tolerance: 25,
    feather: 2,
  });

  // 10*10 total (100) minus 4*4 blue square (16) = 84 border pixels removed
  assert.equal(floodRes.removedCount, 84);
  assert.equal(img[3], 0, 'Top-left corner pixel alpha should be 0');
  const centerIdx = (5 * w + 5) * 4;
  assert.equal(img[centerIdx + 3], 255, 'Center subject pixel alpha should stay 255');
}

function testPassportPrintSheetLayout() {
  const us = PASSPORT_PRESETS.find((p) => p.id === 'us')!;
  const sheet4x6 = PASSPORT_SHEET_PRESETS.find((s) => s.id === '4x6')!;
  const sheetA4 = PASSPORT_SHEET_PRESETS.find((s) => s.id === 'a4')!;

  const coords4x6 = computePrintSheetGrid(
    sheet4x6.widthPx,
    sheet4x6.heightPx,
    us.widthPx,
    us.heightPx
  );
  // 1800x1200 with 600x600 photos fits 2 across cleanly without overlap
  assert.ok(coords4x6.length >= 2, '4x6 sheet should fit multiple US passport photos');
  for (let i = 0; i < coords4x6.length; i++) {
    for (let j = i + 1; j < coords4x6.length; j++) {
      const a = coords4x6[i];
      const b = coords4x6[j];
      const overlapsX = Math.abs(a.x - b.x) < us.widthPx;
      const overlapsY = Math.abs(a.y - b.y) < us.heightPx;
      assert.equal(overlapsX && overlapsY, false, 'Passport sheet grid coordinates overlapped');
    }
  }

  const uk = PASSPORT_PRESETS.find((p) => p.id === 'uk-eu')!;
  const coordsA4 = computePrintSheetGrid(
    sheetA4.widthPx,
    sheetA4.heightPx,
    uk.widthPx,
    uk.heightPx
  );
  assert.ok(coordsA4.length >= 20, `A4 should fit >=20 35x45mm photos, got ${coordsA4.length}`);
}

function testAlphaMaskAndFeatherEdges() {
  const w = 16;
  const h = 16;
  const subject = new Uint8ClampedArray(w * h * 4);
  const mask = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      subject[i] = 120;
      subject[i + 1] = 160;
      subject[i + 2] = 220;
      subject[i + 3] = 255;

      const inside = x >= 4 && x <= 11 && y >= 4 && y <= 11;
      const mVal = inside ? 255 : 0;
      mask[i] = mVal;
      mask[i + 1] = mVal;
      mask[i + 2] = mVal;
      mask[i + 3] = 255;
    }
  }

  assert.equal(hasAlphaTransparency(subject), false);
  applyGrayscaleMaskToImageData(subject, mask);
  assert.equal(hasAlphaTransparency(subject), true);
  assert.equal(subject[3], 0);
  assert.equal(subject[(8 * w + 8) * 4 + 3], 255);

  featherAlphaEdges(subject, w, h, 4);
  // Boundary pixel right outside the 4..11 box should soften above 0 while core center stays 255 and RGB untouched
  const edgeOutsideAlpha = subject[(8 * w + 3) * 4 + 3];
  const coreCenterIdx = (8 * w + 8) * 4;
  assert.ok(edgeOutsideAlpha > 0 && edgeOutsideAlpha < 255, '4px edge feather should smooth boundary alpha');
  assert.equal(subject[coreCenterIdx], 120, 'Feathering must not alter subject RGB channels');

  // Verify MediaPipe Selfie Segmentation CDN URL and registry privacy mode
  assert.equal(
    MEDIAPIPE_SELFIE_SEGMENTATION_CDN,
    'https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation',
    'MediaPipe CDN must point to cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation'
  );
  const bgTool = TOOLS.find((t) => t.id === 'background-remover');
  assert.equal(bgTool?.privacyMode, 'browser-local', 'Background Remover must run on-device');

  // Verify combineMaskOrAlphaWithOriginal preserves original RGB while making masked background transparent
  const origSubject = new Uint8ClampedArray([
    10, 20, 30, 255,   // pixel 0 (background color)
    200, 150, 100, 255 // pixel 1 (person/foreground color)
  ]);
  const grayscaleMask = new Uint8ClampedArray([
    0, 0, 0, 255,       // pixel 0: black in mask -> alpha 0
    255, 255, 255, 255  // pixel 1: white in mask -> alpha 255
  ]);
  combineMaskOrAlphaWithOriginal(origSubject, grayscaleMask);
  assert.equal(origSubject[3], 0, 'Masked background pixel must become transparent');
  assert.equal(origSubject[4], 200, 'Person RGB must come from original photo, not mask');
  assert.equal(origSubject[7], 255, 'Masked person pixel must stay opaque');
}

testRegistryCompleteness();
testValidationAndFilenames();
testResizeCalculations();
testFiltersAndToneMath();
testUnsharpMaskAndAutoEnhance();
testBackgroundRemovalFloodAndGlobal();
testPassportPrintSheetLayout();
testAlphaMaskAndFeatherEdges();

console.log('ALL IMAGE & PHOTO TOOL VERIFICATION CHECKS PASSED (17 tools registered + core logic verified).');
