import {
  DEFAULT_WALLPAPER_DESIGN,
  type WallpaperDesign,
  type WallpaperStudioToolId,
} from './wallpaperCatalog';

export interface AestheticPreset {
  id: string;
  label: string;
  description: string;
  apply: (base: WallpaperDesign) => WallpaperDesign;
}

export const AESTHETIC_PRESETS: AestheticPreset[] = [
  {
    id: 'minimalist',
    label: 'Minimalist Slate',
    description: 'Clean slate tones, subtle vignette, crisp geometric framing',
    apply: (base) => ({
      ...base,
      category: 'Minimalist',
      bgMode: 'gradient',
      gradientType: 'linear',
      gradientAngle: 155,
      gradientStops: 2,
      gradientStart: '#0f172a',
      gradientMid: '#1e293b',
      gradientEnd: '#334155',
      overlayType: 'vignette',
      overlayOpacity: 30,
      borderStyle: 'solid',
      borderColor: '#94a3b8',
      borderWidth: 3,
      photoFilter: 'none',
    }),
  },
  {
    id: 'pastel',
    label: 'Pastel Aura',
    description: 'Soft lavender, rose mist, and sky radial shimmer',
    apply: (base) => ({
      ...base,
      category: 'Aesthetic',
      bgMode: 'gradient',
      gradientType: 'radial',
      gradientAngle: 120,
      gradientStops: 3,
      gradientStart: '#fdf4ff',
      gradientMid: '#ddd6fe',
      gradientEnd: '#bae6fd',
      overlayType: 'glow',
      overlayOpacity: 45,
      borderStyle: 'rounded',
      borderColor: '#ffffff',
      borderWidth: 5,
      photoFilter: 'none',
    }),
  },
  {
    id: 'luxury',
    label: 'Luxury Obsidian & Gold',
    description: 'Deep obsidian canvas with royal double-gold frame',
    apply: (base) => ({
      ...base,
      category: 'Luxury',
      bgMode: 'gradient',
      gradientType: 'linear',
      gradientAngle: 135,
      gradientStops: 3,
      gradientStart: '#050507',
      gradientMid: '#18181b',
      gradientEnd: '#422006',
      overlayType: 'glow',
      overlayOpacity: 28,
      borderStyle: 'luxury-gold',
      borderColor: '#fbbf24',
      borderWidth: 6,
      photoFilter: 'none',
    }),
  },
  {
    id: 'dark',
    label: 'Midnight Navy',
    description: 'Signature deep navy & cobalt glow for OLED screens',
    apply: (base) => ({
      ...base,
      category: 'Aesthetic',
      bgMode: 'gradient',
      gradientType: 'linear',
      gradientAngle: 145,
      gradientStops: 3,
      gradientStart: '#020617',
      gradientMid: '#0f172a',
      gradientEnd: '#1d4ed8',
      overlayType: 'glow',
      overlayOpacity: 35,
      borderStyle: 'none',
      photoFilter: 'none',
    }),
  },
  {
    id: 'vintage',
    label: 'Vintage Warm Film',
    description: 'Amber espresso palette with soft film grain & sepia warmth',
    apply: (base) => ({
      ...base,
      category: 'Aesthetic',
      bgMode: 'gradient',
      gradientType: 'linear',
      gradientAngle: 160,
      gradientStops: 3,
      gradientStart: '#292524',
      gradientMid: '#78350f',
      gradientEnd: '#d97706',
      overlayType: 'grain',
      overlayOpacity: 65,
      borderStyle: 'double',
      borderColor: '#fde68a',
      borderWidth: 4,
      photoFilter: 'warm',
    }),
  },
  {
    id: 'modern',
    label: 'Modern Editorial',
    description: 'High-contrast cyan-indigo grid texture with clean framing',
    apply: (base) => ({
      ...base,
      category: 'Technology',
      bgMode: 'gradient',
      gradientType: 'linear',
      gradientAngle: 130,
      gradientStops: 3,
      gradientStart: '#090d16',
      gradientMid: '#1e1b4b',
      gradientEnd: '#0284c7',
      overlayType: 'grid',
      overlayOpacity: 28,
      borderStyle: 'solid',
      borderColor: '#38bdf8',
      borderWidth: 3,
      photoFilter: 'vivid',
    }),
  },
];

export const GRADIENT_PRESETS: Array<{
  name: string;
  start: string;
  mid: string;
  mid2?: string;
  end: string;
  angle: number;
  type: 'linear' | 'radial';
}> = [
  { name: 'Midnight Blue', start: '#020617', mid: '#1e3a8a', mid2: '#2563eb', end: '#38bdf8', angle: 140, type: 'linear' },
  { name: 'Aurora Emerald', start: '#022c22', mid: '#065f46', mid2: '#0d9488', end: '#6ee7b7', angle: 135, type: 'linear' },
  { name: 'Sunset Velvet', start: '#4c0519', mid: '#be123c', mid2: '#ea580c', end: '#fbbf24', angle: 150, type: 'linear' },
  { name: 'Royal Indigo', start: '#090d16', mid: '#312e81', mid2: '#4f46e5', end: '#a5b4fc', angle: 120, type: 'radial' },
  { name: 'Rose Quartz', start: '#fdf2f8', mid: '#fbcfe8', mid2: '#e9d5ff', end: '#bfdbfe', angle: 135, type: 'linear' },
  { name: 'Obsidian Gold', start: '#09090b', mid: '#27272a', mid2: '#78350f', end: '#fbbf24', angle: 145, type: 'linear' },
];

export const ISLAMIC_PHRASE_SUGGESTIONS: Array<{ label: string; arabic: string; english: string }> = [
  { label: 'Bismillah', arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', english: 'In the Name of Allah' },
  { label: 'Alhamdulillah', arabic: 'الْحَمْدُ لِلَّهِ', english: 'All praise belongs to Allah' },
  { label: 'SubhanAllah', arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', english: 'Glory and praise be to Allah' },
  { label: 'Ya Allah', arabic: 'يَا اللَّهُ', english: 'Peace & Gratitude' },
  { label: 'Custom', arabic: '', english: 'Type your own message' },
];

export const QUOTE_STARTERS: Array<{ quote: string; author: string }> = [
  { quote: 'Discipline turns quiet mornings into extraordinary years.', author: 'Daily Focus' },
  { quote: 'Small consistent progress outperforms bursts of perfection.', author: 'Studio Note' },
  { quote: 'Stay calm in the storm; let your clarity speak loudest.', author: 'Mindset' },
  { quote: 'Create work that respects your time and elevates others.', author: 'Craft' },
];

export function cloneWallpaperDesign(d: WallpaperDesign): WallpaperDesign {
  return {
    ...d,
    layers: d.layers.map((l) => ({ ...l })),
    patternConfig: d.patternConfig ? { ...d.patternConfig } : undefined,
    depth3d: d.depth3d ? { ...d.depth3d } : undefined,
    animation: d.animation ? { ...d.animation } : undefined,
    coupleConfig: d.coupleConfig ? { ...d.coupleConfig } : undefined,
    collageConfig: d.collageConfig
      ? { ...d.collageConfig, photos: [...d.collageConfig.photos] }
      : undefined,
  };
}

export function getStarterDesignForWallpaperTool(toolId: WallpaperStudioToolId): WallpaperDesign {
  const base = cloneWallpaperDesign(DEFAULT_WALLPAPER_DESIGN);
  base.sourceToolId = toolId;

  switch (toolId) {
    case 'ai-wallpaper-generator':
      return {
        ...base,
        title: 'AI & Studio Concept Wallpaper',
        category: 'Abstract',
        presetId: 'android-portrait',
        width: 1080,
        height: 2400,
        bgMode: 'gradient',
        gradientStart: '#020617',
        gradientMid: '#1e3a8a',
        gradientMid2: '#0284c7',
        gradientEnd: '#7dd3fc',
        gradientStops: 4,
        overlayType: 'glow',
        overlayOpacity: 40,
        layers: [],
      };

    case '4k-hd-wallpaper-creator':
      return {
        ...base,
        title: '4K UHD Studio Canvas',
        category: 'Luxury',
        presetId: 'desktop-4k',
        width: 3840,
        height: 2160,
        bgMode: 'artwork',
        artworkId: 'obsidian-facets',
        overlayType: 'glow',
        overlayOpacity: 30,
        layers: [
          {
            id: 'l_4k_title',
            kind: 'text',
            subtype: 'custom',
            text: 'ULTRA HD 4K EDITION',
            x: 0.5,
            y: 0.5,
            fontFamily: '"Plus Jakarta Sans", sans-serif',
            fontSize: 64,
            fontWeight: '800',
            color: '#f8fafc',
            shadow: true,
            align: 'center',
            opacity: 0.9,
            rotation: 0,
          },
        ],
      };

    case 'phone-wallpaper-maker':
      return {
        ...base,
        title: 'Phone Lockscreen Design',
        category: 'Minimalist',
        presetId: 'iphone-portrait',
        width: 1179,
        height: 2556,
        bgMode: 'gradient',
        gradientStart: '#020617',
        gradientMid: '#1e3a8a',
        gradientEnd: '#38bdf8',
        overlayType: 'bokeh',
        overlayOpacity: 35,
        layers: [
          {
            id: 'l_phone_txt',
            kind: 'text',
            subtype: 'custom',
            text: 'FOCUS · CREATE · REPEAT',
            x: 0.5,
            y: 0.62,
            fontFamily: '"Plus Jakarta Sans", sans-serif',
            fontSize: 44,
            fontWeight: '700',
            color: '#e0f2fe',
            shadow: true,
            align: 'center',
            opacity: 0.95,
            rotation: 0,
          },
        ],
      };

    case 'desktop-wallpaper-maker':
      return {
        ...base,
        title: 'Widescreen Desktop Workspace',
        category: 'Technology',
        presetId: 'desktop-fhd',
        width: 1920,
        height: 1080,
        bgMode: 'artwork',
        artworkId: 'studio-prism',
        overlayType: 'vignette',
        overlayOpacity: 30,
        layers: [],
      };

    case 'live-wallpaper-creator':
      return {
        ...base,
        title: 'Live Aurora Flow',
        category: 'Abstract',
        presetId: 'android-portrait',
        width: 1080,
        height: 2400,
        bgMode: 'gradient',
        gradientStart: '#020617',
        gradientMid: '#1e1b4b',
        gradientMid2: '#1d4ed8',
        gradientEnd: '#0ea5e9',
        gradientStops: 4,
        animation: {
          enabled: true,
          effect: 'aurora-wave',
          speed: 1.0,
          durationSec: 4,
          fps: 15,
          particleColor: '#7dd3fc',
        },
        layers: [
          {
            id: 'l_live_txt',
            kind: 'text',
            subtype: 'custom',
            text: 'LIVE HORIZON',
            x: 0.5,
            y: 0.48,
            fontFamily: '"Plus Jakarta Sans", sans-serif',
            fontSize: 68,
            fontWeight: '800',
            color: '#ffffff',
            shadow: true,
            align: 'center',
            opacity: 0.92,
            rotation: 0,
          },
        ],
      };

    case '3d-wallpaper-maker':
      return {
        ...base,
        title: '3D Spatial Depth',
        category: '3D Wallpapers',
        presetId: 'desktop-fhd',
        width: 1920,
        height: 1080,
        bgMode: 'gradient',
        gradientStart: '#020617',
        gradientMid: '#0f172a',
        gradientEnd: '#1e3a8a',
        depth3d: {
          enabled: true,
          style: 'floating-spheres',
          perspective: 72,
          shadowDepth: 65,
          lightAngle: 315,
          glowIntensity: 68,
          accentColor: '#38bdf8',
        },
        layers: [],
      };

    case 'gradient-wallpaper-maker':
      return {
        ...base,
        title: 'Navy Cobalt Multi-Stop Gradient',
        category: 'Abstract',
        presetId: 'android-portrait',
        width: 1080,
        height: 2400,
        bgMode: 'gradient',
        gradientType: 'linear',
        gradientAngle: 140,
        gradientStops: 4,
        gradientStart: '#020617',
        gradientMid: '#1e3a8a',
        gradientMid2: '#2563eb',
        gradientEnd: '#38bdf8',
        overlayType: 'grain',
        overlayOpacity: 25,
        layers: [],
      };

    case 'abstract-wallpaper-generator':
      return {
        ...base,
        title: 'Flowing Abstract Waves',
        category: 'Abstract',
        presetId: 'desktop-fhd',
        width: 1920,
        height: 1080,
        bgMode: 'pattern',
        patternConfig: {
          style: 'waves',
          primary: '#020617',
          secondary: '#1d4ed8',
          accent: '#38bdf8',
          density: 6,
          seed: 42,
        },
        layers: [],
      };

    case 'nature-wallpaper-creator':
      return {
        ...base,
        title: 'Alpine Morning Mist',
        category: 'Nature',
        presetId: 'desktop-fhd',
        width: 1920,
        height: 1080,
        bgMode: 'artwork',
        artworkId: 'alpine-dawn',
        overlayType: 'vignette',
        overlayOpacity: 25,
        layers: [],
      };

    case 'islamic-wallpaper-creator':
      return {
        ...base,
        title: 'Islamic Geometric Serenity',
        category: 'Islamic',
        presetId: 'android-portrait',
        width: 1080,
        height: 2400,
        bgMode: 'pattern',
        patternConfig: {
          style: 'islamic-star',
          primary: '#022c22',
          secondary: '#064e3b',
          accent: '#fbbf24',
          density: 5,
          seed: 18,
        },
        borderStyle: 'luxury-gold',
        borderColor: '#fbbf24',
        borderWidth: 6,
        layers: [
          {
            id: 'l_isl_crescent',
            kind: 'sticker',
            stickerKind: 'crescent',
            x: 0.5,
            y: 0.34,
            size: 165,
            color: '#fbbf24',
            accentColor: '#fef3c7',
            opacity: 0.95,
            rotation: 0,
          },
          {
            id: 'l_isl_ar',
            kind: 'text',
            subtype: 'custom',
            text: 'الْحَمْدُ لِلَّهِ',
            x: 0.5,
            y: 0.51,
            fontFamily: '"Amiri", Georgia, serif',
            fontSize: 96,
            fontWeight: '700',
            color: '#fef3c7',
            shadow: true,
            align: 'center',
            opacity: 1,
            rotation: 0,
          },
          {
            id: 'l_isl_en',
            kind: 'text',
            subtype: 'quote',
            text: 'Gratitude brings peace to the heart',
            x: 0.5,
            y: 0.61,
            fontFamily: '"Playfair Display", Georgia, serif',
            fontSize: 38,
            fontWeight: '600',
            color: '#fde68a',
            shadow: true,
            align: 'center',
            opacity: 0.92,
            rotation: 0,
          },
        ],
      };

    case 'aesthetic-wallpaper-maker':
      return {
        ...base,
        title: 'Editorial Pastel & Grain',
        category: 'Aesthetic',
        presetId: 'android-portrait',
        width: 1080,
        height: 2400,
        bgMode: 'gradient',
        gradientType: 'radial',
        gradientStart: '#fdf4ff',
        gradientMid: '#ddd6fe',
        gradientEnd: '#93c5fd',
        overlayType: 'grain',
        overlayOpacity: 35,
        borderStyle: 'rounded',
        borderColor: '#ffffff',
        borderWidth: 6,
        layers: [
          {
            id: 'l_aes_title',
            kind: 'text',
            subtype: 'custom',
            text: 'softly & intentionally',
            x: 0.5,
            y: 0.5,
            fontFamily: '"Playfair Display", Georgia, serif',
            fontSize: 64,
            fontWeight: '600',
            color: '#1e1b4b',
            shadow: false,
            align: 'center',
            opacity: 0.9,
            rotation: 0,
          },
        ],
      };

    case 'couple-wallpaper-maker':
      return {
        ...base,
        title: 'Matching Couple Wallpaper',
        category: 'Love',
        presetId: 'android-portrait',
        width: 1080,
        height: 2400,
        bgMode: 'gradient',
        gradientStart: '#4c0519',
        gradientMid: '#9f1239',
        gradientEnd: '#fb7185',
        coupleConfig: {
          layout: 'polaroid-pair',
          gap: 24,
          radius: 28,
          frameColor: '#fff1f2',
        },
        borderStyle: 'rounded',
        borderColor: '#fecdd3',
        borderWidth: 5,
        layers: [
          {
            id: 'l_cpl_heart',
            kind: 'sticker',
            stickerKind: 'heart',
            x: 0.5,
            y: 0.77,
            size: 110,
            color: '#fda4af',
            accentColor: '#ffffff',
            opacity: 0.95,
            rotation: 0,
          },
          {
            id: 'l_cpl_names',
            kind: 'text',
            subtype: 'name',
            text: 'Always Together',
            x: 0.5,
            y: 0.85,
            fontFamily: '"Playfair Display", Georgia, serif',
            fontSize: 62,
            fontWeight: '700',
            color: '#ffffff',
            shadow: true,
            align: 'center',
            opacity: 1,
            rotation: 0,
          },
        ],
      };

    case 'quote-wallpaper-maker':
      return {
        ...base,
        title: 'Daily Quote Wallpaper',
        category: 'Motivational',
        presetId: 'android-portrait',
        width: 1080,
        height: 2400,
        bgMode: 'gradient',
        gradientStart: '#020617',
        gradientMid: '#0f172a',
        gradientEnd: '#1e3a8a',
        overlayType: 'vignette',
        overlayOpacity: 40,
        borderStyle: 'double',
        borderColor: '#60a5fa',
        borderWidth: 4,
        layers: [
          {
            id: 'l_quote_main',
            kind: 'text',
            subtype: 'quote',
            text: '“Discipline turns quiet mornings into extraordinary years.”',
            x: 0.5,
            y: 0.46,
            fontFamily: '"Playfair Display", Georgia, serif',
            fontSize: 64,
            fontWeight: '700',
            color: '#f8fafc',
            shadow: true,
            align: 'center',
            opacity: 1,
            rotation: 0,
          },
          {
            id: 'l_quote_author',
            kind: 'text',
            subtype: 'custom',
            text: '— DAILY FOCUS',
            x: 0.5,
            y: 0.58,
            fontFamily: '"Plus Jakarta Sans", sans-serif',
            fontSize: 30,
            fontWeight: '600',
            color: '#7dd3fc',
            shadow: false,
            align: 'center',
            opacity: 0.9,
            rotation: 0,
          },
        ],
      };

    case 'wallpaper-collage-maker':
      return {
        ...base,
        title: 'Photo Grid Wallpaper Collage',
        category: 'Minimalist',
        presetId: 'android-portrait',
        width: 1080,
        height: 2400,
        bgMode: 'solid',
        solidColor: '#020617',
        collageConfig: {
          layout: '2x2',
          photos: [],
          gap: 22,
          radius: 26,
          frameColor: '#1e293b',
        },
        layers: [],
      };

    case 'free-wallpapers':
    default:
      return base;
  }
}
