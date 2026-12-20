import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { CATEGORIES, TOOLS, getCategoryById, getToolById } from '../src/tools/registry';
import {
  GRADIENT_PRESETS,
  analyzePasswordStrength,
  buildCssGradientValue,
  buildFullGradientCssSnippet,
  buildSandboxedPreviewDocument,
  buildStandaloneHtmlDownload,
  computeColorFormats,
  evaluateMetaRecommendations,
  generateColorPalettes,
  generateMetaTagsHtml,
  generateStrongPassword,
  parseColorString,
  processCss,
  processHtml,
  processJson,
  processJs,
} from '../src/utils/developerEngines';
import { createHtmlProjectZipBlob } from '../src/utils/developerStorage';

async function run(): Promise<void> {
  console.log('Verifying Developer & Website Tools Suite...');

  // 1. Registry completeness & preserved LifeHub categories
  const ids = TOOLS.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length, 'Every tool ID must be unique');
  assert.ok(CATEGORIES.length >= 10, `Expected at least 10 categories, got ${CATEGORIES.length}`);
  assert.ok(getCategoryById('developer'), 'Missing developer category');

  const devTools = TOOLS.filter((t) => t.category === 'developer');
  const expected9 = [
    'html-formatter',
    'css-formatter',
    'javascript-formatter',
    'json-formatter',
    'colour-code-converter',
    'website-meta-tag-generator',
    'html-previewer',
    'css-gradient-generator',
    'password-strength-checker',
  ] as const;

  assert.equal(devTools.length, 9, `Expected 9 developer tools, got ${devTools.length}`);
  for (const id of expected9) {
    assert.ok(getToolById(id), `Missing developer tool: ${id}`);
  }

  // Preserved sibling category counts
  assert.equal(TOOLS.filter((t) => t.category === 'image').length, 17, 'Image tools preserved (17)');
  assert.equal(TOOLS.filter((t) => t.category === 'pdf').length, 16, 'PDF tools preserved (16)');
  assert.equal(TOOLS.filter((t) => t.category === 'design').length, 15, 'Design tools preserved (15)');
  assert.equal(TOOLS.filter((t) => t.category === 'writing').length, 13, 'Writing tools preserved (13)');
  assert.equal(TOOLS.filter((t) => t.category === 'business').length, 14, 'Business tools preserved (14)');
  assert.equal(TOOLS.filter((t) => t.category === 'study').length, 12, 'Study tools preserved (12)');
  assert.equal(TOOLS.filter((t) => t.category === 'everyday').length, 12, 'Everyday tools preserved (12)');
  assert.equal(TOOLS.filter((t) => t.category === 'entertainment').length, 11, 'Entertainment tools preserved (11)');
  assert.equal(TOOLS.filter((t) => t.category === 'social').length, 8, 'Social tools preserved (8)');

  // 2. HTML Formatter & Minifier + Invalid Tag Detection
  const htmlFormatted = processHtml('<div><span>Hello</span><br><p>World</p></div>', 'format', 2);
  assert.equal(htmlFormatted.valid, true);
  assert.ok(htmlFormatted.output.includes('\n  <span>Hello</span>'));
  const htmlMin = processHtml('<div>  <!-- comment -->  <p> Hello </p> </div>', 'minify', 2);
  assert.equal(htmlMin.valid, true);
  assert.ok(!htmlMin.output.includes('comment') && htmlMin.output.includes('<div><p> Hello </p></div>'));
  const htmlBroken = processHtml('<div><section><p>Oops</div>', 'format', 2);
  assert.equal(htmlBroken.valid, false);
  assert.ok(htmlBroken.issues.length >= 1);

  // 3. CSS Formatter & Minifier + Syntax Checks
  const cssFormatted = processCss('.a,.b{color:#fff;margin:0px;}', 'format', 2);
  assert.equal(cssFormatted.valid, true);
  assert.ok(cssFormatted.output.includes('.a, .b {\n  color: #fff;\n  margin: 0px;\n}'));
  const cssMin = processCss('/* note */\n.a {\n  color: #fff;\n}', 'minify', 2);
  assert.equal(cssMin.valid, true);
  assert.equal(cssMin.output, '.a{color:#fff}');
  const cssBroken = processCss('.a { color: #fff;', 'format', 2);
  assert.equal(cssBroken.valid, false);
  assert.ok(cssBroken.issues.some((i) => i.line === 1));

  // 4. JavaScript Formatter, Minifier & Acorn AST Validation (never executes code)
  const jsFormatted = processJs('function add(a,b){return a+b;}', 'format', 2);
  assert.equal(jsFormatted.valid, true);
  assert.ok(jsFormatted.output.includes('function add(a, b) {\n'));
  const jsMin = processJs('const value = 42;\nfunction hi() { return value; }', 'minify', 2);
  assert.equal(jsMin.valid, true);
  assert.ok(jsMin.output.includes('const value=42;'));
  const jsBroken = processJs('const x = (1 + 2;', 'format', 2);
  assert.equal(jsBroken.valid, false);
  assert.ok(jsBroken.issues.length === 1 && jsBroken.issues[0].line === 1);

  // 5. JSON Formatter, Minifier & Line/Col Error Locator
  const jsonFmt = processJson('{"b":2,"a":[1,2]}', 'format', 2);
  assert.equal(jsonFmt.valid, true);
  assert.equal(jsonFmt.stats?.keys, 2);
  assert.equal(jsonFmt.stats?.arrays, 1);
  const jsonMin = processJson('{\n  "a": true,\n  "b": null\n}', 'minify', 2);
  assert.equal(jsonMin.output, '{"a":true,"b":null}');
  const jsonBad = processJson('{\n  "ok": 1,\n  "bad": [1, 2,]\n}', 'format', 2);
  assert.equal(jsonBad.valid, false);
  assert.ok(jsonBad.issues[0].line >= 1);

  // 6. Colour Code Converter (HEX, RGB, RGBA, HSL, HSLA, HSV + Palettes + Contrast)
  const parsedHex = parseColorString('#2563EB');
  assert.deepEqual(parsedHex, { r: 37, g: 99, b: 235, a: 1 });
  const parsedRgba = parseColorString('rgba(37, 99, 235, 0.5)');
  assert.deepEqual(parsedRgba, { r: 37, g: 99, b: 235, a: 0.5 });
  const parsedHsl = parseColorString('hsl(221, 83%, 53%)');
  assert.ok(parsedHsl && parsedHsl.b > parsedHsl.r);
  const parsedHsv = parseColorString('hsv(221, 84%, 92%)');
  assert.ok(parsedHsv && parsedHsv.b > parsedHsv.r);

  const fmt = computeColorFormats({ r: 37, g: 99, b: 235, a: 1 });
  assert.equal(fmt.hex, '#2563EB');
  assert.equal(fmt.rgbString, 'rgb(37, 99, 235)');
  assert.equal(fmt.rgbaString, 'rgba(37, 99, 235, 1)');
  assert.ok(fmt.hslString.startsWith('hsl(') && fmt.hslaString.startsWith('hsla('));
  assert.ok(fmt.hsvString.startsWith('hsv('));
  assert.ok(fmt.contrastOnWhite > 4.5);

  const pals = generateColorPalettes({ r: 37, g: 99, b: 235, a: 1 });
  assert.equal(pals.length, 5);
  assert.ok(pals[0].colors.every((c) => /^#[0-9A-F]{6}$/.test(c)));

  // 7. Website Meta Tag Generator & SEO Audit
  const metaInput = {
    title: 'LifeHub — Reliable Browser Developer Tools & Utilities',
    description:
      'Format HTML, CSS, JavaScript, and JSON locally in your browser with zero uploads and clean responsive developer workflows.',
    url: 'https://example.com/dev',
    author: 'LifeHub Team',
    keywords: 'html formatter, json validator',
    themeColor: '#0f172a',
    imageUrl: 'https://example.com/og.png',
    siteName: 'LifeHub',
    ogType: 'website' as const,
    twitterCard: 'summary_large_image' as const,
    robots: 'index, follow' as const,
    locale: 'en_US',
  };
  const metaHtml = generateMetaTagsHtml(metaInput);
  assert.ok(metaHtml.includes('<title>LifeHub'));
  assert.ok(metaHtml.includes('property="og:image" content="https://example.com/og.png"'));
  assert.ok(metaHtml.includes('name="twitter:card" content="summary_large_image"'));
  const escapedMeta = generateMetaTagsHtml({ ...metaInput, title: 'A "B" <script>' });
  assert.ok(escapedMeta.includes('&quot;B&quot; &lt;script&gt;'));
  const recs = evaluateMetaRecommendations(metaInput);
  assert.ok(recs.some((r) => r.field === 'Title' && r.status === 'good'));

  // 8. HTML Previewer Sandboxed Builder & Project ZIP Export
  const sandboxDoc = buildSandboxedPreviewDocument({
    html: '<p>Hi</p>',
    css: 'p{color:blue}</style>',
    js: 'console.log("ok");</script>',
    previewToken: 'tok_1',
  });
  assert.ok(sandboxDoc.includes("connect-src 'none'"), 'Sandbox CSP must restrict outbound connect-src');
  assert.ok(!sandboxDoc.includes('p{color:blue}</style></style>'), 'Closing style tag must be escaped');
  assert.ok(sandboxDoc.includes('<\\/script'), 'Closing script tag in user JS must be escaped');

  const standalone = buildStandaloneHtmlDownload('<p>Test</p>', 'p{margin:0}', 'console.log(1);');
  const zipBlob = await createHtmlProjectZipBlob({
    html: '<p>Test</p>',
    css: 'p{margin:0}',
    js: 'console.log(1);',
    combinedHtml: standalone,
  });
  const loadedZip = await JSZip.loadAsync(await zipBlob.arrayBuffer());
  assert.ok(loadedZip.file('index.html') && loadedZip.file('styles.css') && loadedZip.file('script.js'));

  // 9. CSS Gradient Generator
  const linearVal = buildCssGradientValue(GRADIENT_PRESETS[0].config);
  assert.ok(linearVal.startsWith('linear-gradient(135deg,'));
  const radialVal = buildCssGradientValue({ ...GRADIENT_PRESETS[0].config, type: 'radial' });
  assert.ok(radialVal.startsWith('radial-gradient(circle at 50% 50%,'));
  const conicVal = buildCssGradientValue({ ...GRADIENT_PRESETS[0].config, type: 'conic' });
  assert.ok(conicVal.startsWith('conic-gradient(from 135deg at 50% 50%,'));
  assert.ok(buildFullGradientCssSnippet(GRADIENT_PRESETS[0].config).includes('background-image:'));

  // 10. Password Strength Checker & Crypto Generator
  const pWeak = analyzePasswordStrength('password123');
  assert.equal(pWeak.level, 'Very Weak');
  assert.equal(pWeak.checks.noCommonPattern, false);

  const pSeq = analyzePasswordStrength('Abcdef1234!');
  assert.equal(pSeq.checks.noRepeatOrSequence, false);

  const pStrong = analyzePasswordStrength('K9$vR!mQ7#pL2@xZ4wT');
  assert.ok(pStrong.level === 'Strong' || pStrong.level === 'Very Strong');
  assert.ok(pStrong.entropyBits >= 70);

  const generatedPw = generateStrongPassword({
    length: 20,
    uppercase: true,
    lowercase: true,
    numbers: true,
    symbols: true,
  });
  assert.equal(generatedPw.length, 20);
  const analyzedGen = analyzePasswordStrength(generatedPw);
  assert.ok(analyzedGen.level === 'Strong' || analyzedGen.level === 'Very Strong');

  console.log('ALL DEVELOPER & WEBSITE TOOL VERIFICATIONS PASSED ✅');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
