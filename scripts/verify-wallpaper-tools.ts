import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Register lightweight ESM hook so Node 22 can import modules referencing static .jpg Vite assets.
registerHooks({
  load(url, context, nextLoad) {
    if (/\.(jpg|jpeg|png|webp|svg)$/i.test(url)) {
      return {
        format: 'module',
        shortCircuit: true,
        source: `export default ${JSON.stringify(url)};`,
      };
    }
    return nextLoad(url, context);
  },
});

async function run(): Promise<void> {
  const { CATEGORIES, TOOLS, getCategoryById } = await import('../src/tools/registry.ts');
  const {
    DIMENSION_PRESETS,
    WALLPAPER_CATEGORIES,
    WALLPAPER_CATALOG,
    WALLPAPER_TEMPLATES,
    isTrue4KResolution,
  } = await import('../src/tools/wallpaperCatalog.ts');
  const {
    AESTHETIC_PRESETS,
    GRADIENT_PRESETS,
    ISLAMIC_PHRASE_SUGGESTIONS,
    QUOTE_STARTERS,
    cloneWallpaperDesign,
    getStarterDesignForWallpaperTool,
  } = await import('../src/tools/wallpaperStarters.ts');
  const { buildFirestoreWallpaperPayload } = await import('../src/utils/wallpaperStorage.ts');

  console.log('Verifying Wallpaper Studio Suite...');

  // 1. Registry uniqueness and category counts (preserved + 14 Wallpaper Studio tools)
  const allIds = TOOLS.map((t) => t.id);
  assert.equal(new Set(allIds).size, allIds.length, 'Every tool ID must be unique');

  const wallCat = getCategoryById('wallpaper');
  assert.ok(wallCat && wallCat.name === 'Wallpaper Studio', 'Category must be named Wallpaper Studio');
  assert.equal(CATEGORIES.length, 12, 'Total categories must be 12');

  const wallpaperTools = TOOLS.filter((t) => t.category === 'wallpaper');
  const expected14 = [
    'ai-wallpaper-generator',
    '4k-hd-wallpaper-creator',
    'phone-wallpaper-maker',
    'desktop-wallpaper-maker',
    'live-wallpaper-creator',
    '3d-wallpaper-maker',
    'gradient-wallpaper-maker',
    'abstract-wallpaper-generator',
    'nature-wallpaper-creator',
    'islamic-wallpaper-creator',
    'aesthetic-wallpaper-maker',
    'couple-wallpaper-maker',
    'quote-wallpaper-maker',
    'wallpaper-collage-maker',
  ] as const;

  assert.equal(wallpaperTools.length, 14, `Expected 14 wallpaper tools, got ${wallpaperTools.length}`);
  for (const id of expected14) {
    assert.ok(wallpaperTools.find((t) => t.id === id), `Missing wallpaper tool: ${id}`);
  }

  // Preserved sibling category tool counts
  assert.equal(TOOLS.filter((t) => t.category === 'entertainment').length, 11, 'Entertainment preserved (11)');
  assert.equal(TOOLS.filter((t) => t.category === 'image').length, 17, 'Image preserved (17)');
  assert.equal(TOOLS.filter((t) => t.category === 'pdf').length, 16, 'PDF preserved (16)');
  assert.equal(TOOLS.filter((t) => t.category === 'design').length, 15, 'Design preserved (15)');
  assert.equal(TOOLS.filter((t) => t.category === 'writing').length, 13, 'Writing preserved (13)');
  assert.equal(TOOLS.filter((t) => t.category === 'business').length, 14, 'Business preserved (14)');
  assert.equal(TOOLS.filter((t) => t.category === 'study').length, 12, 'Study preserved (12)');
  assert.equal(TOOLS.filter((t) => t.category === 'everyday').length, 12, 'Everyday preserved (12)');
  assert.equal(TOOLS.filter((t) => t.category === 'social').length, 8, 'Social preserved (8)');
  assert.equal(TOOLS.filter((t) => t.category === 'developer').length, 9, 'Developer preserved (9)');
  assert.equal(TOOLS.filter((t) => t.category === 'career').length, 10, 'Career preserved (10)');

  // 2. True 4K validation must be strictly honest
  assert.equal(isTrue4KResolution(3840, 2160), true, '3840x2160 is true 4K');
  assert.equal(isTrue4KResolution(2160, 3840), true, '2160x3840 is true 4K');
  assert.equal(isTrue4KResolution(2560, 1440), false, '2K QHD must not be labeled 4K');
  assert.equal(isTrue4KResolution(1920, 1080), false, '1080p must not be labeled 4K');
  assert.equal(isTrue4KResolution(1080, 2400), false, 'Phone FHD+ must not be labeled 4K');

  // 3. Starter configs across all 14 tools + free-wallpapers
  for (const id of [...expected14, 'free-wallpapers' as const]) {
    const d = getStarterDesignForWallpaperTool(id);
    assert.ok(d.title.length > 0, `Starter title required for ${id}`);
    assert.ok(d.width >= 200 && d.height >= 200, `Valid dims required for ${id}`);
    assert.equal(d.sourceToolId, id, `Starter sourceToolId must match ${id}`);
  }

  assert.equal(getStarterDesignForWallpaperTool('4k-hd-wallpaper-creator').width, 3840);
  assert.equal(getStarterDesignForWallpaperTool('4k-hd-wallpaper-creator').height, 2160);
  assert.equal(getStarterDesignForWallpaperTool('live-wallpaper-creator').animation?.enabled, true);
  assert.equal(getStarterDesignForWallpaperTool('3d-wallpaper-maker').depth3d?.enabled, true);
  assert.ok(getStarterDesignForWallpaperTool('couple-wallpaper-maker').coupleConfig);
  assert.ok(getStarterDesignForWallpaperTool('wallpaper-collage-maker').collageConfig);

  // 4. Aesthetic presets, gradients, Islamic & quote starters
  assert.ok(AESTHETIC_PRESETS.length >= 6);
  const sampleBase = getStarterDesignForWallpaperTool('aesthetic-wallpaper-maker');
  for (const preset of AESTHETIC_PRESETS) {
    const applied = preset.apply(cloneWallpaperDesign(sampleBase));
    assert.ok(applied.bgMode.length > 0);
  }
  assert.ok(GRADIENT_PRESETS.length >= 6);
  assert.ok(ISLAMIC_PHRASE_SUGGESTIONS.length >= 4);
  assert.ok(QUOTE_STARTERS.length >= 4);
  assert.ok(DIMENSION_PRESETS.length >= 14);
  assert.ok(WALLPAPER_CATEGORIES.length >= 18);
  assert.ok(WALLPAPER_CATALOG.length >= 30);
  assert.ok(WALLPAPER_TEMPLATES.length >= 8);

  // 5. Privacy guarantee: strip all local base64 photos before syncing to Firestore
  const dirtyDesign = {
    ...getStarterDesignForWallpaperTool('couple-wallpaper-maker'),
    photoDataUrl: 'data:image/png;base64,SENSITIVE_BG_DATA',
    coupleConfig: {
      layout: 'polaroid-pair' as const,
      photoA: 'data:image/jpeg;base64,SENSITIVE_A',
      photoB: 'data:image/jpeg;base64,SENSITIVE_B',
      gap: 24,
      radius: 28,
      frameColor: '#ffffff',
    },
    collageConfig: {
      layout: '2x2' as const,
      photos: ['data:image/png;base64,C1', 'data:image/png;base64,C2'],
      gap: 20,
      radius: 24,
      frameColor: '#000000',
    },
    layers: [
      ...getStarterDesignForWallpaperTool('couple-wallpaper-maker').layers,
      {
        id: 'img_sensitive',
        kind: 'image' as const,
        src: 'data:image/png;base64,LAYER_SECRET',
        x: 0.5,
        y: 0.5,
        size: 300,
        aspectRatio: 1,
        borderRadius: 12,
        strokeColor: '#fff',
        strokeWidth: 2,
        opacity: 1,
        rotation: 0,
      },
    ],
  };

  const fsPayload = buildFirestoreWallpaperPayload({
    id: 'test_wp_1',
    title: '  Couple Keepsake  ',
    category: 'Love',
    width: 1080,
    height: 2400,
    design: dirtyDesign,
    previewDataUrl: 'data:image/jpeg;base64,SMALL_THUMB',
    updatedAt: Date.now(),
    hasCustomPhoto: true,
  });

  assert.equal(fsPayload.title, 'Couple Keepsake');
  assert.ok(!fsPayload.designJson.includes('SENSITIVE_'), 'Personal photoDataUrl & couple photos must be stripped');
  assert.ok(!fsPayload.designJson.includes('LAYER_SECRET'), 'Image layers must be stripped from cloud JSON');
  assert.ok(!fsPayload.designJson.includes('C1'), 'Collage photos must be stripped from cloud JSON');

  console.log('All Wallpaper Studio verification assertions passed!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
