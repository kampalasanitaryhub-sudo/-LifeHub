import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { TOOLS, getToolById } from '../src/tools/registry';
import { DESIGN_TEMPLATE_CATEGORIES, type ColorHarmonyMode } from '../src/types/graphicDesign';
import {
  DESIGN_TEMPLATES,
  cloneDesignPages,
  collectQuickFields,
  getDefaultTemplateForTool,
  getTemplatesForTool,
} from '../src/tools/designTemplates';
import {
  contrastTextColor,
  exportDesignPageToSvg,
  exportDesignPagesToPdfBytes,
  extractDominantColorsFromPixels,
  generateHarmonyPalette,
  hexToRgb,
  hslToHex,
  rgbToHsl,
} from '../src/utils/graphicDesignRenderer';
import { buildFirestoreGraphicDesignPayload } from '../src/utils/graphicDesignStorage';

// Minimal valid 1x1 blue PNG bytes for Node PDF embedding verification
const TINY_PNG_BYTES = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64'
  )
);

async function run(): Promise<void> {
  console.log('Verifying Graphic Design Tools Suite...');

  // 1. Registry uniqueness & preserved categories
  const ids = TOOLS.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length, 'Every tool ID must be unique');

  const designTools = TOOLS.filter((t) => t.category === 'design');
  const expected14 = [
    'logo-maker',
    'poster-flyer-maker',
    'card-maker',
    'birthday-invitation-designer',
    'wedding-invitation-designer',
    'social-media-post-designer',
    'social-thumbnail-maker',
    'youtube-banner-maker',
    'business-flyer-maker',
    'business-card-designer',
    'certificate-maker',
    'instagram-post-designer',
    'greeting-card-maker',
    'color-palette-generator',
  ] as const;

  for (const id of expected14) {
    const found = designTools.find((t) => t.id === id);
    assert.ok(found, `Missing expected graphic design tool: ${id}`);
  }
  assert.ok(getToolById('cv-resume-builder'), 'Preserved cv-resume-builder must remain in registry');
  assert.equal(
    getToolById('youtube-thumbnail-maker')?.id,
    'social-thumbnail-maker',
    'youtube-thumbnail-maker alias must resolve'
  );
  assert.equal(TOOLS.filter((t) => t.category === 'image').length, 17, 'Image tools count preserved (17)');
  assert.equal(TOOLS.filter((t) => t.category === 'pdf').length, 16, 'PDF tools count preserved (16)');
  assert.equal(TOOLS.filter((t) => t.category === 'business').length, 14, 'Business tools count preserved (14)');

  // 2. Template library coverage (13 studio tools & 16 categories)
  const studioTools = expected14.filter((id) => id !== 'color-palette-generator');
  for (const stId of studioTools) {
    const tpls = getTemplatesForTool(stId);
    assert.ok(tpls.length >= 3, `Tool ${stId} should have >= 3 templates, got ${tpls.length}`);
    const def = getDefaultTemplateForTool(stId);
    assert.ok(def.pages.length >= 1, `Default template for ${stId} needs at least 1 page`);
    assert.ok(collectQuickFields(def.pages).length >= 2, `Default template for ${stId} needs editable quick fields`);
  }

  for (const cat of DESIGN_TEMPLATE_CATEGORIES) {
    const matches = DESIGN_TEMPLATES.filter((t) => t.category === cat);
    assert.ok(matches.length >= 1, `Template category "${cat}" must have at least 1 template`);
  }

  // Multi-page checks: Business Card (Front/Back), Greeting Card (Front/Inside), IG Carousel (3 slides)
  const bcTpl = getDefaultTemplateForTool('business-card-designer');
  assert.equal(bcTpl.pages.length, 2, 'Business card template must be double-sided (Front & Back)');
  const gcTpl = getDefaultTemplateForTool('greeting-card-maker');
  assert.equal(gcTpl.pages.length, 2, 'Greeting card template must have Front Cover & Inside Card');
  const igCarouselTpl = DESIGN_TEMPLATES.find((t) => t.id === 'ig-carousel-tips');
  assert.equal(igCarouselTpl?.pages.length, 3, 'Instagram carousel template must have 3 slides');

  // 3. Real SVG export checks (gradient + transparent background + edited text + stroke)
  const logoTpl = cloneDesignPages(getDefaultTemplateForTool('logo-maker').pages)[0];
  const logoTitle = logoTpl.elements.find((e) => e.type === 'text' && e.role === 'title');
  assert.ok(logoTitle && logoTitle.type === 'text');
  logoTitle.text = 'CUSTOM STUDIO PRO';
  const svgOut = exportDesignPageToSvg(logoTpl);
  assert.ok(svgOut.startsWith('<?xml'), 'SVG export must include XML header');
  assert.ok(svgOut.includes('<svg'), 'SVG export must contain <svg root');
  assert.ok(svgOut.includes('CUSTOM STUDIO PRO'), 'SVG export must reflect edited element text');
  assert.ok(svgOut.includes('linearGradient'), 'Gradient background must serialize in SVG defs');

  const transparentLogoTpl = DESIGN_TEMPLATES.find((t) => t.id === 'logo-minimal-leaf')!.pages[0];
  assert.equal(transparentLogoTpl.background.mode, 'transparent');
  const transSvg = exportDesignPageToSvg(transparentLogoTpl);
  assert.ok(!transSvg.includes('url(#bgGrad)'), 'Transparent logo SVG must omit background fill rect');

  const thumbTpl = getDefaultTemplateForTool('social-thumbnail-maker').pages[0];
  const thumbSvg = exportDesignPageToSvg(thumbTpl);
  assert.ok(thumbSvg.includes('stroke-width="10"'), 'Thumbnail SVG must preserve text outline stroke');

  // 4. Multi-page PDF export check (Business Card 2-page PDF & IG Carousel 3-page PDF)
  const bcPdfBytes = await exportDesignPagesToPdfBytes(bcTpl.pages, async () => TINY_PNG_BYTES);
  const bcPdfDoc = await PDFDocument.load(bcPdfBytes);
  assert.equal(bcPdfDoc.getPageCount(), 2, 'Double-sided business card PDF must have 2 pages');

  const carouselPdfBytes = await exportDesignPagesToPdfBytes(
    igCarouselTpl!.pages,
    async () => TINY_PNG_BYTES
  );
  const carouselPdfDoc = await PDFDocument.load(carouselPdfBytes);
  assert.equal(carouselPdfDoc.getPageCount(), 3, '3-slide Instagram carousel PDF must have 3 pages');

  // 5. Color Palette Generator harmonies, conversions, locks & pixel extractor
  const rgb = hexToRgb('#2563EB');
  assert.deepEqual(rgb, { r: 37, g: 99, b: 235 });
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  assert.ok(hsl.h >= 215 && hsl.h <= 225, `Unexpected hue for #2563EB: ${hsl.h}`);
  assert.equal(contrastTextColor('#FFFFFF'), '#0F172A');
  assert.equal(contrastTextColor('#0F172A'), '#F8FAFC');
  assert.match(hslToHex(220, 80, 50), /^#[0-9A-F]{6}$/);

  const modes: ColorHarmonyMode[] = [
    'complementary',
    'analogous',
    'triadic',
    'split-complementary',
    'tetradic',
    'monochromatic',
    'random',
  ];
  for (const m of modes) {
    const sw = generateHarmonyPalette('#2563EB', m);
    assert.equal(sw.length, 5, `Harmony ${m} must produce 5 swatches`);
    sw.forEach((c) => assert.match(c, /^#[0-9A-F]{6}$/));
  }

  const lockedSet = new Set<number>([1, 3]);
  const lockedExisting = ['#111111', '#AABBCC', '#222222', '#DDEEFF', '#333333'];
  const regenerated = generateHarmonyPalette('#EF4444', 'triadic', lockedSet, lockedExisting);
  assert.equal(regenerated[1], '#AABBCC', 'Locked swatch index 1 must stay unchanged');
  assert.equal(regenerated[3], '#DDEEFF', 'Locked swatch index 3 must stay unchanged');
  assert.notEqual(regenerated[0], '#111111', 'Unlocked swatch index 0 should regenerate');

  // Synthetic 40x1 RGBA buffer: 20 crimson pixels, 20 emerald pixels
  const px = new Uint8ClampedArray(40 * 4);
  for (let i = 0; i < 40; i++) {
    const off = i * 4;
    if (i < 20) {
      px[off] = 220;
      px[off + 1] = 30;
      px[off + 2] = 60;
      px[off + 3] = 255;
    } else {
      px[off] = 16;
      px[off + 1] = 185;
      px[off + 2] = 129;
      px[off + 3] = 255;
    }
  }
  const extracted = extractDominantColorsFromPixels(px, 5);
  assert.equal(extracted.length, 2, 'Pixel extractor should distinguish 2 distinct color clusters');

  // 6. Firestore serializer safety check
  const hugeDataUrl = 'data:image/png;base64,' + 'A'.repeat(20000);
  const payload = buildFirestoreGraphicDesignPayload({
    id: 'test_proj',
    toolId: 'poster-flyer-maker',
    title: 'My Custom Poster',
    category: 'Events',
    pages: [
      {
        ...logoTpl,
        background: { ...logoTpl.background, mode: 'image', imageSrc: hugeDataUrl },
      },
    ],
    updatedAt: Date.now(),
  });
  assert.ok(payload.designJson.length <= 180000, 'Serialized Firestore payload must respect byte cap');
  assert.ok(!payload.designJson.includes('AAAA'), 'Huge image binaries must be stripped from cloud payload');

  console.log('PASS: All 14 Graphic Design Tools, 40+ templates, SVG/PDF exports, Color Palette math, and security serializers verified!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
