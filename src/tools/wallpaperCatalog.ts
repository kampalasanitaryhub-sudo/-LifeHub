import {
  heroStudioPrism,
  wallpaperAlpineDawn,
  wallpaperBotanicalShadow,
  wallpaperCoastalHorizon,
  wallpaperFloralBloom,
  wallpaperIslamicArch,
  wallpaperLuxuryGold,
  wallpaperSpaceNebula,
  wallpaperSupercarNight,
} from '../assets/images';

export const WALLPAPER_CATEGORIES = [
  'Nature',
  'Flowers',
  'Luxury',
  'Cars',
  'Islamic',
  'Abstract',
  'Black and Gold',
  'Love',
  'Minimalist',
  'Animals',
  '3D Wallpapers',
  'Anime',
  'Aesthetic',
  'Motivational',
  'Space',
  'Architecture',
  'Fashion',
  'Technology',
] as const;

export type WallpaperCategory = (typeof WALLPAPER_CATEGORIES)[number];

export interface DimensionPreset {
  id: string;
  label: string;
  device: 'Android' | 'iPhone' | 'Tablet' | 'Desktop' | 'Laptop' | 'Square' | '4K' | 'Ultrawide' | 'Custom';
  width: number;
  height: number;
  orientation: 'portrait' | 'landscape' | 'square';
}

export const DIMENSION_PRESETS: DimensionPreset[] = [
  { id: 'android-portrait', label: 'Android FHD+', device: 'Android', width: 1080, height: 2400, orientation: 'portrait' },
  { id: 'android-qhd', label: 'Android QHD+', device: 'Android', width: 1440, height: 3200, orientation: 'portrait' },
  { id: 'android-landscape', label: 'Android Wide', device: 'Android', width: 2400, height: 1080, orientation: 'landscape' },
  { id: 'iphone-portrait', label: 'iPhone 15/16 Pro', device: 'iPhone', width: 1179, height: 2556, orientation: 'portrait' },
  { id: 'iphone-promax', label: 'iPhone 16 Pro Max', device: 'iPhone', width: 1320, height: 2868, orientation: 'portrait' },
  { id: 'iphone-landscape', label: 'iPhone Wide', device: 'iPhone', width: 2556, height: 1179, orientation: 'landscape' },
  { id: 'square-hd', label: 'Square 1:1', device: 'Square', width: 1080, height: 1080, orientation: 'square' },
  { id: 'tablet-portrait', label: 'Tablet Portrait', device: 'Tablet', width: 1640, height: 2360, orientation: 'portrait' },
  { id: 'tablet-landscape', label: 'Tablet Landscape', device: 'Tablet', width: 2360, height: 1640, orientation: 'landscape' },
  { id: 'laptop-hd', label: 'Laptop Retina', device: 'Laptop', width: 1440, height: 900, orientation: 'landscape' },
  { id: 'desktop-fhd', label: 'Desktop Full HD', device: 'Desktop', width: 1920, height: 1080, orientation: 'landscape' },
  { id: 'desktop-qhd', label: 'Desktop 2K QHD', device: 'Desktop', width: 2560, height: 1440, orientation: 'landscape' },
  { id: 'desktop-ultrawide', label: 'Ultrawide 21:9', device: 'Ultrawide', width: 3440, height: 1440, orientation: 'landscape' },
  { id: 'desktop-4k', label: '4K UHD Landscape', device: '4K', width: 3840, height: 2160, orientation: 'landscape' },
  { id: 'portrait-4k', label: '4K UHD Portrait', device: '4K', width: 2160, height: 3840, orientation: 'portrait' },
];

export type BackgroundMode = 'solid' | 'gradient' | 'photo' | 'artwork' | 'pattern' | 'transparent';
export type GradientStyle = 'linear' | 'radial';
export type PhotoFilterId = 'none' | 'vivid' | 'mono' | 'sepia' | 'warm' | 'cool';
export type OverlayTextureId = 'none' | 'vignette' | 'grain' | 'glow' | 'grid' | 'bokeh';
export type BorderStyleId = 'none' | 'solid' | 'double' | 'rounded' | 'luxury-gold';
export type ShapeKind = 'circle' | 'ring' | 'rounded-rect' | 'arch' | 'star' | 'diamond' | 'line';
export type StickerKind = 'heart' | 'crescent' | 'crown' | 'sparkle' | 'floral' | 'sunburst' | 'mountain' | 'camera';

export type PatternStyleId =
  | 'islamic-star'
  | 'arabesque'
  | 'bauhaus'
  | 'waves'
  | 'voronoi-shards'
  | 'hex-grid'
  | 'topography'
  | 'sakura-petals'
  | 'minimal-lines';

export type Depth3DStyleId =
  | 'floating-spheres'
  | 'extruded-blocks'
  | 'glass-prisms'
  | 'perspective-grid'
  | 'layered-rings';

export type LiveAnimationEffectId =
  | 'drift-blobs'
  | 'floating-particles'
  | 'aurora-wave'
  | 'gradient-shift'
  | 'text-float'
  | 'starfield';

export type CoupleLayoutId =
  | 'split-vertical'
  | 'split-horizontal'
  | 'diagonal'
  | 'heart-frame'
  | 'polaroid-pair';

export type CollageLayoutId = '2x2' | '3x2' | '3x3' | '1+2' | '2+1' | 'masonry-3';

export type WallpaperStudioToolId =
  | 'ai-wallpaper-generator'
  | '4k-hd-wallpaper-creator'
  | 'phone-wallpaper-maker'
  | 'desktop-wallpaper-maker'
  | 'live-wallpaper-creator'
  | '3d-wallpaper-maker'
  | 'gradient-wallpaper-maker'
  | 'abstract-wallpaper-generator'
  | 'nature-wallpaper-creator'
  | 'islamic-wallpaper-creator'
  | 'aesthetic-wallpaper-maker'
  | 'couple-wallpaper-maker'
  | 'quote-wallpaper-maker'
  | 'wallpaper-collage-maker'
  | 'free-wallpapers';

export interface BaseLayer {
  id: string;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  opacity: number; // 0.1..1
  rotation: number; // degrees
}

export interface TextLayer extends BaseLayer {
  kind: 'text';
  subtype: 'custom' | 'name' | 'quote';
  text: string;
  fontFamily: string;
  fontSize: number; // px relative to a 1080px reference width
  fontWeight: '400' | '600' | '700' | '800';
  color: string;
  shadow: boolean;
  align: 'left' | 'center' | 'right';
}

export interface ShapeLayer extends BaseLayer {
  kind: 'shape';
  shapeKind: ShapeKind;
  color: string;
  strokeColor: string;
  size: number; // relative to 1080px reference width
  strokeWidth: number;
  filled: boolean;
}

export interface StickerLayer extends BaseLayer {
  kind: 'sticker';
  stickerKind: StickerKind;
  color: string;
  accentColor: string;
  size: number; // relative to 1080px reference width
}

export interface ImageLayer extends BaseLayer {
  kind: 'image';
  src: string;
  size: number; // width relative to 1080px reference width
  aspectRatio: number; // w / h
  borderRadius: number;
  strokeColor: string;
  strokeWidth: number;
}

export type WallpaperLayer = TextLayer | ShapeLayer | StickerLayer | ImageLayer;

export interface PatternConfig {
  style: PatternStyleId;
  primary: string;
  secondary: string;
  accent: string;
  density: number; // 1..10
  seed: number;
}

export interface Depth3DConfig {
  enabled: boolean;
  style: Depth3DStyleId;
  perspective: number; // 10..100
  shadowDepth: number; // 0..100
  lightAngle: number; // 0..360
  glowIntensity: number; // 0..100
  accentColor: string;
}

export interface LiveAnimationConfig {
  enabled: boolean;
  effect: LiveAnimationEffectId;
  speed: number; // 0.4..2.5
  durationSec: number; // 2..8
  fps: number; // 10..30
  particleColor: string;
}

export interface CouplePhotoConfig {
  layout: CoupleLayoutId;
  photoA?: string;
  photoB?: string;
  gap: number; // 0..48
  radius: number; // 0..64
  frameColor: string;
}

export interface CollagePhotoConfig {
  layout: CollageLayoutId;
  photos: string[];
  gap: number; // 0..48
  radius: number; // 0..48
  frameColor: string;
}

export interface WallpaperDesign {
  title: string;
  category: WallpaperCategory;
  presetId: string;
  width: number;
  height: number;
  bgMode: BackgroundMode;
  solidColor: string;
  gradientStart: string;
  gradientMid: string;
  gradientMid2?: string;
  gradientEnd: string;
  gradientAngle: number;
  gradientType: GradientStyle;
  gradientStops?: 2 | 3 | 4;
  artworkId?: string;
  photoDataUrl?: string;
  photoScale: number; // 0.5..2.5
  photoOffsetX: number; // -0.5..0.5
  photoOffsetY: number; // -0.5..0.5
  photoCropMode: 'cover' | 'contain';
  photoBrightness: number; // 50..160
  photoContrast: number; // 50..160
  photoSaturation?: number; // 0..200
  photoBlur: number; // 0..30
  photoFilter: PhotoFilterId;
  overlayType: OverlayTextureId;
  overlayOpacity: number; // 0..100
  borderStyle: BorderStyleId;
  borderColor: string;
  borderWidth: number; // 2..36
  layers: WallpaperLayer[];
  // Extended unified studio metadata & engines (persisted inside Firestore designJson safely)
  sourceToolId?: WallpaperStudioToolId;
  isFavorite?: boolean;
  patternConfig?: PatternConfig;
  depth3d?: Depth3DConfig;
  animation?: LiveAnimationConfig;
  coupleConfig?: CouplePhotoConfig;
  collageConfig?: CollagePhotoConfig;
}

export function isTrue4KResolution(width: number, height: number): boolean {
  const maxDim = Math.max(width, height);
  const minDim = Math.min(width, height);
  return maxDim >= 3840 && minDim >= 2160;
}

export interface GalleryWallpaperItem {
  id: string;
  title: string;
  category: WallpaperCategory;
  orientation: 'portrait' | 'landscape';
  defaultWidth: number;
  defaultHeight: number;
  sourceType: 'asset' | 'procedural';
  assetSrc?: string;
  palette: [string, string, string];
  motif:
    | 'alpine-layers'
    | 'sunlit-ocean'
    | 'forest-mist'
    | 'botanical-petals'
    | 'rose-silk'
    | 'gold-veins'
    | 'obsidian-prism'
    | 'speed-streaks'
    | 'neon-grille'
    | 'islamic-star'
    | 'arabesque-arch'
    | 'fluid-waves'
    | 'bauhaus-blocks'
    | 'romance-bokeh'
    | 'minimal-horizon'
    | 'wildlife-silhouette'
    | '3d-spheres'
    | 'anime-twilight'
    | 'pastel-aura'
    | 'quote-card'
    | 'nebula-orbit'
    | 'brutalist-arch'
    | 'silk-editorial'
    | 'circuit-matrix';
  quoteText?: string;
  tags: string[];
}

export const BUNDLED_WALLPAPER_ASSETS: Record<string, string> = {
  'alpine-dawn': wallpaperAlpineDawn,
  'coastal-horizon': wallpaperCoastalHorizon,
  'botanical-shadow': wallpaperBotanicalShadow,
  'studio-prism': heroStudioPrism,
  'floral-bloom': wallpaperFloralBloom,
  'luxury-gold': wallpaperLuxuryGold,
  'supercar-night': wallpaperSupercarNight,
  'islamic-arch': wallpaperIslamicArch,
  'space-nebula': wallpaperSpaceNebula,
};

export const WALLPAPER_CATALOG: GalleryWallpaperItem[] = [
  // Nature (3)
  {
    id: 'alpine-dawn',
    title: 'Alpine Morning Mist',
    category: 'Nature',
    orientation: 'landscape',
    defaultWidth: 1920,
    defaultHeight: 1080,
    sourceType: 'asset',
    assetSrc: wallpaperAlpineDawn,
    palette: ['#0f172a', '#1e3a5f', '#7dd3fc'],
    motif: 'alpine-layers',
    tags: ['mountains', 'sunrise', 'mist', 'landscape'],
  },
  {
    id: 'coastal-horizon',
    title: 'Mediterranean Horizon',
    category: 'Nature',
    orientation: 'landscape',
    defaultWidth: 1920,
    defaultHeight: 1080,
    sourceType: 'asset',
    assetSrc: wallpaperCoastalHorizon,
    palette: ['#0c4a6e', '#0284c7', '#fde68a'],
    motif: 'sunlit-ocean',
    tags: ['ocean', 'sea', 'sunset', 'calm'],
  },
  {
    id: 'pine-ridge-emerald',
    title: 'Midnight Pine Ridge',
    category: 'Nature',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'procedural',
    palette: ['#022c22', '#065f46', '#6ee7b7'],
    motif: 'forest-mist',
    tags: ['forest', 'emerald', 'trees', 'mobile'],
  },

  // Flowers (3)
  {
    id: 'floral-bloom',
    title: 'Silk Peony & Eucalyptus',
    category: 'Flowers',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'asset',
    assetSrc: wallpaperFloralBloom,
    palette: ['#881337', '#f472b6', '#fce7f3'],
    motif: 'botanical-petals',
    tags: ['peony', 'pink', 'floral', 'bloom'],
  },
  {
    id: 'botanical-shadow',
    title: 'Sunlit Leaf Shadows',
    category: 'Flowers',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'asset',
    assetSrc: wallpaperBotanicalShadow,
    palette: ['#1e293b', '#475569', '#e2e8f0'],
    motif: 'botanical-petals',
    tags: ['botanical', 'leaves', 'minimal'],
  },
  {
    id: 'velvet-rose-noir',
    title: 'Velvet Rose Silk',
    category: 'Flowers',
    orientation: 'portrait',
    defaultWidth: 1179,
    defaultHeight: 2556,
    sourceType: 'procedural',
    palette: ['#1f0a14', '#9d174d', '#fbcfe8'],
    motif: 'rose-silk',
    tags: ['rose', 'flowers', 'velvet', 'iphone'],
  },

  // Luxury (3)
  {
    id: 'luxury-gold',
    title: 'Obsidian & Gold Marble',
    category: 'Luxury',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'asset',
    assetSrc: wallpaperLuxuryGold,
    palette: ['#09090b', '#78350f', '#fbbf24'],
    motif: 'gold-veins',
    tags: ['marble', 'gold', 'luxury', 'amoled'],
  },
  {
    id: 'studio-prism',
    title: 'Crystal Studio Prism',
    category: 'Luxury',
    orientation: 'landscape',
    defaultWidth: 1920,
    defaultHeight: 1080,
    sourceType: 'asset',
    assetSrc: heroStudioPrism,
    palette: ['#0f172a', '#1d4ed8', '#93c5fd'],
    motif: 'obsidian-prism',
    tags: ['glass', 'crystal', 'studio', 'desktop'],
  },
  {
    id: 'emerald-gilded-silk',
    title: 'Royal Emerald Satin',
    category: 'Luxury',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'procedural',
    palette: ['#021c17', '#064e3b', '#f59e0b'],
    motif: 'gold-veins',
    tags: ['emerald', 'satin', 'gilded', 'rich'],
  },

  // Cars (3)
  {
    id: 'supercar-night',
    title: 'Midnight Coupe Reflections',
    category: 'Cars',
    orientation: 'landscape',
    defaultWidth: 1920,
    defaultHeight: 1080,
    sourceType: 'asset',
    assetSrc: wallpaperSupercarNight,
    palette: ['#020617', '#1e3a8a', '#38bdf8'],
    motif: 'speed-streaks',
    tags: ['supercar', 'coupe', 'night', 'automotive'],
  },
  {
    id: 'hypercar-light-trails',
    title: 'Apex Velocity Trails',
    category: 'Cars',
    orientation: 'landscape',
    defaultWidth: 3840,
    defaultHeight: 2160,
    sourceType: 'procedural',
    palette: ['#090d16', '#dc2626', '#f97316'],
    motif: 'speed-streaks',
    tags: ['4k', 'racing', 'headlights', 'speed'],
  },
  {
    id: 'matte-carbon-grille',
    title: 'Carbon Fiber Cockpit',
    category: 'Cars',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'procedural',
    palette: ['#09090b', '#18181b', '#38bdf8'],
    motif: 'neon-grille',
    tags: ['carbon', 'sport', 'gauge', 'android'],
  },

  // Islamic (3)
  {
    id: 'islamic-arch',
    title: 'Sunlit Geometric Archway',
    category: 'Islamic',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'asset',
    assetSrc: wallpaperIslamicArch,
    palette: ['#451a03', '#b45309', '#fef3c7'],
    motif: 'arabesque-arch',
    tags: ['mosque', 'arch', 'islamic', 'geometry'],
  },
  {
    id: 'andalusian-star-navy',
    title: 'Andalusian Night Tessellation',
    category: 'Islamic',
    orientation: 'portrait',
    defaultWidth: 1179,
    defaultHeight: 2556,
    sourceType: 'procedural',
    palette: ['#09152b', '#1e3a8a', '#fbbf24'],
    motif: 'islamic-star',
    tags: ['stars', 'gold', 'navy', 'pattern'],
  },
  {
    id: 'crescent-sabr-sanctuary',
    title: 'Peace & Sabr Sanctuary',
    category: 'Islamic',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'procedural',
    palette: ['#042f2e', '#115e59', '#fde68a'],
    motif: 'arabesque-arch',
    quoteText: 'Patience is the quiet strength of the heart.',
    tags: ['crescent', 'teal', 'quote', 'inspiration'],
  },

  // Abstract (3)
  {
    id: 'cobalt-silk-waves',
    title: 'Cobalt Fluid Ribbons',
    category: 'Abstract',
    orientation: 'landscape',
    defaultWidth: 3840,
    defaultHeight: 2160,
    sourceType: 'procedural',
    palette: ['#020617', '#1d4ed8', '#60a5fa'],
    motif: 'fluid-waves',
    tags: ['waves', '4k', 'blue', 'fluid'],
  },
  {
    id: 'aurora-mesh-prism',
    title: 'Aurora Silk Refraction',
    category: 'Abstract',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'procedural',
    palette: ['#0f172a', '#7c3aed', '#2dd4bf'],
    motif: 'fluid-waves',
    tags: ['aurora', 'mesh', 'gradient', 'mobile'],
  },
  {
    id: 'kinetic-bauhaus-blocks',
    title: 'Bauhaus Kinetic Planes',
    category: 'Abstract',
    orientation: 'landscape',
    defaultWidth: 1920,
    defaultHeight: 1080,
    sourceType: 'procedural',
    palette: ['#0f172a', '#2563eb', '#f59e0b'],
    motif: 'bauhaus-blocks',
    tags: ['geometric', 'modern', 'shapes', 'art'],
  },

  // Black and Gold (3)
  {
    id: 'noir-aurum-veins',
    title: 'Noir Aurum Filigree',
    category: 'Black and Gold',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'procedural',
    palette: ['#050505', '#1c1917', '#f59e0b'],
    motif: 'gold-veins',
    tags: ['black', 'gold', 'amoled', 'sleek'],
  },
  {
    id: 'obsidian-crown-horizon',
    title: 'Obsidian Gold Horizon',
    category: 'Black and Gold',
    orientation: 'landscape',
    defaultWidth: 3840,
    defaultHeight: 2160,
    sourceType: 'procedural',
    palette: ['#000000', '#292524', '#fcd34d'],
    motif: 'obsidian-prism',
    tags: ['black and gold', 'desktop', '4k', 'dark'],
  },
  {
    id: 'gilded-geometry-noir',
    title: 'Midnight Gilded Lattice',
    category: 'Black and Gold',
    orientation: 'portrait',
    defaultWidth: 1179,
    defaultHeight: 2556,
    sourceType: 'procedural',
    palette: ['#09090b', '#451a03', '#fbbf24'],
    motif: 'islamic-star',
    tags: ['lattice', 'luxury', 'gold', 'iphone'],
  },

  // Love (3)
  {
    id: 'crimson-bokeh-romance',
    title: 'Warm Crimson Bokeh',
    category: 'Love',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'procedural',
    palette: ['#2e0619', '#be123c', '#fda4af'],
    motif: 'romance-bokeh',
    tags: ['love', 'hearts', 'romantic', 'crimson'],
  },
  {
    id: 'blush-velvet-promise',
    title: 'Blush Silk Glow',
    category: 'Love',
    orientation: 'portrait',
    defaultWidth: 1179,
    defaultHeight: 2556,
    sourceType: 'procedural',
    palette: ['#4c0519', '#e11d48', '#fecdd3'],
    motif: 'rose-silk',
    tags: ['rose', 'pink', 'romance', 'valentine'],
  },
  {
    id: 'moonlit-duo-aurora',
    title: 'Golden Hour Devotion',
    category: 'Love',
    orientation: 'landscape',
    defaultWidth: 1920,
    defaultHeight: 1080,
    sourceType: 'procedural',
    palette: ['#3b0764', '#db2777', '#fdba74'],
    motif: 'romance-bokeh',
    tags: ['couple', 'glow', 'desktop', 'warm'],
  },

  // Minimalist (3)
  {
    id: 'nordic-slate-horizon',
    title: 'Nordic Slate Horizon',
    category: 'Minimalist',
    orientation: 'landscape',
    defaultWidth: 1920,
    defaultHeight: 1080,
    sourceType: 'procedural',
    palette: ['#0f172a', '#1e293b', '#94a3b8'],
    motif: 'minimal-horizon',
    tags: ['minimalist', 'clean', 'calm', 'slate'],
  },
  {
    id: 'pure-monolith-matte',
    title: 'Quiet Monolith',
    category: 'Minimalist',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'procedural',
    palette: ['#020617', '#0f172a', '#38bdf8'],
    motif: 'minimal-horizon',
    tags: ['minimal', 'dark', 'focus', 'clean'],
  },
  {
    id: 'warm-linen-arch',
    title: 'Soft Paper Balance',
    category: 'Minimalist',
    orientation: 'portrait',
    defaultWidth: 1640,
    defaultHeight: 2360,
    sourceType: 'procedural',
    palette: ['#27272a', '#52525b', '#e4e4e7'],
    motif: 'brutalist-arch',
    tags: ['tablet', 'arch', 'calm', 'neutral'],
  },

  // Animals (3)
  {
    id: 'savanna-lion-dusk',
    title: 'Savanna Dusk Silhouette',
    category: 'Animals',
    orientation: 'landscape',
    defaultWidth: 1920,
    defaultHeight: 1080,
    sourceType: 'procedural',
    palette: ['#1c0f06', '#9a3412', '#fbbf24'],
    motif: 'wildlife-silhouette',
    tags: ['wildlife', 'sunset', 'savanna', 'safari'],
  },
  {
    id: 'arctic-owl-moonlight',
    title: 'Arctic Ridge Flight',
    category: 'Animals',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'procedural',
    palette: ['#081426', '#1e3a8a', '#bae6fd'],
    motif: 'wildlife-silhouette',
    tags: ['birds', 'night', 'moonlight', 'mountains'],
  },
  {
    id: 'ocean-whale-depth',
    title: 'Abyssal Sanctuary',
    category: 'Animals',
    orientation: 'portrait',
    defaultWidth: 1179,
    defaultHeight: 2556,
    sourceType: 'procedural',
    palette: ['#041527', '#0e7490', '#67e8f9'],
    motif: 'sunlit-ocean',
    tags: ['ocean', 'marine', 'blue', 'calm'],
  },

  // 3D Wallpapers (3)
  {
    id: '3d-chrome-spheres',
    title: 'Iridescent 3D Spheres',
    category: '3D Wallpapers',
    orientation: 'landscape',
    defaultWidth: 3840,
    defaultHeight: 2160,
    sourceType: 'procedural',
    palette: ['#090d16', '#2563eb', '#38bdf8'],
    motif: '3d-spheres',
    tags: ['3d', 'render', 'spheres', 'glossy'],
  },
  {
    id: '3d-cobalt-poly',
    title: 'Volumetric Glass Orbs',
    category: '3D Wallpapers',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'procedural',
    palette: ['#0f0728', '#6d28d9', '#ec4899'],
    motif: '3d-spheres',
    tags: ['3d', 'orbs', 'purple', 'glassmorphism'],
  },
  {
    id: '3d-monolith-render',
    title: 'Sculptural Studio Rings',
    category: '3D Wallpapers',
    orientation: 'landscape',
    defaultWidth: 1440,
    defaultHeight: 900,
    sourceType: 'procedural',
    palette: ['#0f172a', '#0284c7', '#e0f2fe'],
    motif: 'obsidian-prism',
    tags: ['3d', 'laptop', 'rings', 'studio'],
  },

  // Anime (3)
  {
    id: 'anime-tokyo-dusk',
    title: 'Neo-Skyline Twilight',
    category: 'Anime',
    orientation: 'landscape',
    defaultWidth: 1920,
    defaultHeight: 1080,
    sourceType: 'procedural',
    palette: ['#1e1b4b', '#db2777', '#fb923c'],
    motif: 'anime-twilight',
    tags: ['anime', 'cityscape', 'twilight', 'clouds'],
  },
  {
    id: 'anime-sakura-comet',
    title: 'Starfall Over Clouds',
    category: 'Anime',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'procedural',
    palette: ['#0f172a', '#4338ca', '#f472b6'],
    motif: 'anime-twilight',
    tags: ['comet', 'sakura', 'stars', 'anime'],
  },
  {
    id: 'anime-moon-temple',
    title: 'Celestial Night Breeze',
    category: 'Anime',
    orientation: 'portrait',
    defaultWidth: 1179,
    defaultHeight: 2556,
    sourceType: 'procedural',
    palette: ['#090d26', '#1d4ed8', '#93c5fd'],
    motif: 'anime-twilight',
    tags: ['moon', 'night', 'indigo', 'sky'],
  },

  // Aesthetic (3)
  {
    id: 'aesthetic-pastel-aura',
    title: 'Dreamy Blush Aura',
    category: 'Aesthetic',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'procedural',
    palette: ['#3b0764', '#ec4899', '#fbcfe8'],
    motif: 'pastel-aura',
    tags: ['aesthetic', 'pink', 'aura', 'soft'],
  },
  {
    id: 'aesthetic-lavender-mist',
    title: 'Lavender Haze Silk',
    category: 'Aesthetic',
    orientation: 'portrait',
    defaultWidth: 1179,
    defaultHeight: 2556,
    sourceType: 'procedural',
    palette: ['#1e1b4b', '#8b5cf6', '#ddd6fe'],
    motif: 'pastel-aura',
    tags: ['lavender', 'pastel', 'vibe', 'mobile'],
  },
  {
    id: 'aesthetic-peach-solstice',
    title: 'Peach Solstice Gradient',
    category: 'Aesthetic',
    orientation: 'landscape',
    defaultWidth: 1920,
    defaultHeight: 1080,
    sourceType: 'procedural',
    palette: ['#431407', '#f97316', '#fed7aa'],
    motif: 'pastel-aura',
    tags: ['peach', 'warm', 'minimal', 'desktop'],
  },

  // Motivational (3)
  {
    id: 'quote-focus-forward',
    title: 'Focus & Momentum',
    category: 'Motivational',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'procedural',
    palette: ['#020617', '#1e3a8a', '#38bdf8'],
    motif: 'quote-card',
    quoteText: 'SMALL DAILY STEPS CREATE MASSIVE RESULTS.',
    tags: ['discipline', 'focus', 'hustle', 'quote'],
  },
  {
    id: 'quote-quiet-craft',
    title: 'Create Every Day',
    category: 'Motivational',
    orientation: 'landscape',
    defaultWidth: 1920,
    defaultHeight: 1080,
    sourceType: 'procedural',
    palette: ['#09090b', '#27272a', '#fbbf24'],
    motif: 'quote-card',
    quoteText: 'MAKE TODAY SO USEFUL THAT YESTERDAY APPLAUDS.',
    tags: ['productivity', 'mindset', 'typography'],
  },
  {
    id: 'quote-calm-strength',
    title: 'Calm Persistence',
    category: 'Motivational',
    orientation: 'portrait',
    defaultWidth: 1179,
    defaultHeight: 2556,
    sourceType: 'procedural',
    palette: ['#042f2e', '#0f766e', '#99f6e4'],
    motif: 'quote-card',
    quoteText: 'STAY CONSISTENT EVEN WHEN NOBODY IS WATCHING.',
    tags: ['consistency', 'mindfulness', 'lockscreen'],
  },

  // Space (3)
  {
    id: 'space-nebula',
    title: 'Saturn & Cobalt Nebula',
    category: 'Space',
    orientation: 'landscape',
    defaultWidth: 3840,
    defaultHeight: 2160,
    sourceType: 'asset',
    assetSrc: wallpaperSpaceNebula,
    palette: ['#020617', '#1e1b4b', '#38bdf8'],
    motif: 'nebula-orbit',
    tags: ['cosmos', 'planet', 'nebula', '4k'],
  },
  {
    id: 'deep-galaxy-orbit',
    title: 'Event Horizon Orbit',
    category: 'Space',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'procedural',
    palette: ['#02030d', '#312e81', '#a5b4fc'],
    motif: 'nebula-orbit',
    tags: ['galaxy', 'stars', 'orbit', 'deep space'],
  },
  {
    id: 'solar-eclipse-corona',
    title: 'Total Eclipse Corona',
    category: 'Space',
    orientation: 'landscape',
    defaultWidth: 1920,
    defaultHeight: 1080,
    sourceType: 'procedural',
    palette: ['#000000', '#1e293b', '#f59e0b'],
    motif: 'nebula-orbit',
    tags: ['eclipse', 'sun', 'corona', 'space'],
  },

  // Architecture (3)
  {
    id: 'concrete-light-arch',
    title: 'Brutalist Sunlit Gallery',
    category: 'Architecture',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'procedural',
    palette: ['#0f172a', '#334155', '#cbd5e1'],
    motif: 'brutalist-arch',
    tags: ['concrete', 'museum', 'shadows', 'arch'],
  },
  {
    id: 'glass-facade-twilight',
    title: 'Glass Curtain Skyline',
    category: 'Architecture',
    orientation: 'landscape',
    defaultWidth: 1920,
    defaultHeight: 1080,
    sourceType: 'procedural',
    palette: ['#020617', '#1e40af', '#93c5fd'],
    motif: 'brutalist-arch',
    tags: ['skyscraper', 'modern', 'glass', 'grid'],
  },
  {
    id: 'travertine-colonade',
    title: 'Travertine Colonnade',
    category: 'Architecture',
    orientation: 'portrait',
    defaultWidth: 1640,
    defaultHeight: 2360,
    sourceType: 'procedural',
    palette: ['#292524', '#78716c', '#fde68a'],
    motif: 'brutalist-arch',
    tags: ['columns', 'warm', 'stone', 'minimal'],
  },

  // Fashion (3)
  {
    id: 'couture-silk-drape',
    title: 'Editorial Crimson Silk',
    category: 'Fashion',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'procedural',
    palette: ['#18181b', '#7f1d1d', '#fca5a5'],
    motif: 'silk-editorial',
    tags: ['fashion', 'silk', 'runway', 'editorial'],
  },
  {
    id: 'atelier-monochrome-grid',
    title: 'Atelier Monochrome Chic',
    category: 'Fashion',
    orientation: 'portrait',
    defaultWidth: 1179,
    defaultHeight: 2556,
    sourceType: 'procedural',
    palette: ['#09090b', '#27272a', '#f4f4f5'],
    motif: 'silk-editorial',
    tags: ['chic', 'noir', 'atelier', 'minimal'],
  },
  {
    id: 'champagne-velvet-drape',
    title: 'Champagne Couture Wave',
    category: 'Fashion',
    orientation: 'landscape',
    defaultWidth: 1920,
    defaultHeight: 1080,
    sourceType: 'procedural',
    palette: ['#1c1917', '#78350f', '#fde68a'],
    motif: 'silk-editorial',
    tags: ['champagne', 'gold', 'drape', 'style'],
  },

  // Technology (3)
  {
    id: 'cyber-circuit-navy',
    title: 'Quantum Silicon Trace',
    category: 'Technology',
    orientation: 'landscape',
    defaultWidth: 3840,
    defaultHeight: 2160,
    sourceType: 'procedural',
    palette: ['#020617', '#1d4ed8', '#22d3ee'],
    motif: 'circuit-matrix',
    tags: ['circuit', 'processor', 'cyan', '4k'],
  },
  {
    id: 'neural-mesh-blueprint',
    title: 'Neural Data Blueprint',
    category: 'Technology',
    orientation: 'portrait',
    defaultWidth: 1080,
    defaultHeight: 2400,
    sourceType: 'procedural',
    palette: ['#030712', '#0f766e', '#5eead4'],
    motif: 'circuit-matrix',
    tags: ['tech', 'data', 'nodes', 'android'],
  },
  {
    id: 'terminal-phosphor-grid',
    title: 'Developer Dark Matrix',
    category: 'Technology',
    orientation: 'landscape',
    defaultWidth: 1440,
    defaultHeight: 900,
    sourceType: 'procedural',
    palette: ['#020617', '#1e293b', '#60a5fa'],
    motif: 'circuit-matrix',
    tags: ['code', 'matrix', 'laptop', 'developer'],
  },
];

export interface WallpaperTemplate {
  id: string;
  name: string;
  subtitle: string;
  previewColors: [string, string, string];
  design: WallpaperDesign;
}

export const WALLPAPER_TEMPLATES: WallpaperTemplate[] = [
  {
    id: 'tpl-luxury-gold',
    name: 'Luxury Gold Wallpaper',
    subtitle: 'Obsidian marble tone with gilded double frame & monogram',
    previewColors: ['#09090b', '#78350f', '#fbbf24'],
    design: {
      title: 'Luxury Gold Edition',
      category: 'Luxury',
      presetId: 'android-portrait',
      width: 1080,
      height: 2400,
      bgMode: 'artwork',
      solidColor: '#09090b',
      gradientStart: '#09090b',
      gradientMid: '#292524',
      gradientEnd: '#78350f',
      gradientAngle: 145,
      gradientType: 'linear',
      artworkId: 'luxury-gold',
      photoScale: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
      photoCropMode: 'cover',
      photoBrightness: 100,
      photoContrast: 105,
      photoBlur: 0,
      photoFilter: 'none',
      overlayType: 'vignette',
      overlayOpacity: 35,
      borderStyle: 'luxury-gold',
      borderColor: '#f59e0b',
      borderWidth: 8,
      layers: [
        {
          id: 'tpl_gold_crown',
          kind: 'sticker',
          stickerKind: 'crown',
          x: 0.5,
          y: 0.24,
          size: 130,
          color: '#fbbf24',
          accentColor: '#fef3c7',
          opacity: 0.95,
          rotation: 0,
        },
        {
          id: 'tpl_gold_title',
          kind: 'text',
          subtype: 'name',
          text: 'EXCELLENCE',
          x: 0.5,
          y: 0.48,
          fontFamily: '"Playfair Display", Georgia, serif',
          fontSize: 82,
          fontWeight: '700',
          color: '#fde68a',
          shadow: true,
          align: 'center',
          opacity: 1,
          rotation: 0,
        },
        {
          id: 'tpl_gold_sub',
          kind: 'text',
          subtype: 'quote',
          text: 'Crafted with quiet confidence',
          x: 0.5,
          y: 0.54,
          fontFamily: '"Plus Jakarta Sans", sans-serif',
          fontSize: 32,
          fontWeight: '400',
          color: '#e5e7eb',
          shadow: true,
          align: 'center',
          opacity: 0.9,
          rotation: 0,
        },
      ],
    },
  },
  {
    id: 'tpl-pink-aesthetic',
    name: 'Pink Aesthetic Wallpaper',
    subtitle: 'Soft aurora gradient with sparkles & calm affirmation',
    previewColors: ['#831843', '#ec4899', '#fbcfe8'],
    design: {
      title: 'Soft Pink Aura',
      category: 'Aesthetic',
      presetId: 'iphone-portrait',
      width: 1179,
      height: 2556,
      bgMode: 'gradient',
      solidColor: '#ec4899',
      gradientStart: '#4c0519',
      gradientMid: '#db2777',
      gradientEnd: '#fbcfe8',
      gradientAngle: 155,
      gradientType: 'linear',
      photoScale: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
      photoCropMode: 'cover',
      photoBrightness: 100,
      photoContrast: 100,
      photoBlur: 0,
      photoFilter: 'none',
      overlayType: 'glow',
      overlayOpacity: 45,
      borderStyle: 'rounded',
      borderColor: '#fce7f3',
      borderWidth: 6,
      layers: [
        {
          id: 'tpl_pink_ring',
          kind: 'shape',
          shapeKind: 'ring',
          x: 0.5,
          y: 0.44,
          size: 460,
          color: '#fdf2f8',
          strokeColor: '#fdf2f8',
          strokeWidth: 4,
          filled: false,
          opacity: 0.35,
          rotation: 0,
        },
        {
          id: 'tpl_pink_sparkle',
          kind: 'sticker',
          stickerKind: 'sparkle',
          x: 0.5,
          y: 0.32,
          size: 110,
          color: '#fdf2f8',
          accentColor: '#fbcfe8',
          opacity: 0.95,
          rotation: 0,
        },
        {
          id: 'tpl_pink_txt',
          kind: 'text',
          subtype: 'quote',
          text: 'Radiate Soft Energy',
          x: 0.5,
          y: 0.46,
          fontFamily: '"Playfair Display", Georgia, serif',
          fontSize: 72,
          fontWeight: '700',
          color: '#ffffff',
          shadow: true,
          align: 'center',
          opacity: 1,
          rotation: 0,
        },
      ],
    },
  },
  {
    id: 'tpl-black-minimalist',
    name: 'Black Minimalist Wallpaper',
    subtitle: 'True AMOLED dark slate with geometric ring & clean focus text',
    previewColors: ['#020617', '#0f172a', '#38bdf8'],
    design: {
      title: 'Black Minimalist Focus',
      category: 'Minimalist',
      presetId: 'android-portrait',
      width: 1080,
      height: 2400,
      bgMode: 'solid',
      solidColor: '#050811',
      gradientStart: '#020617',
      gradientMid: '#0f172a',
      gradientEnd: '#1e293b',
      gradientAngle: 180,
      gradientType: 'linear',
      photoScale: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
      photoCropMode: 'cover',
      photoBrightness: 100,
      photoContrast: 100,
      photoBlur: 0,
      photoFilter: 'none',
      overlayType: 'grid',
      overlayOpacity: 18,
      borderStyle: 'none',
      borderColor: '#38bdf8',
      borderWidth: 4,
      layers: [
        {
          id: 'tpl_min_line',
          kind: 'shape',
          shapeKind: 'line',
          x: 0.5,
          y: 0.45,
          size: 280,
          color: '#38bdf8',
          strokeColor: '#38bdf8',
          strokeWidth: 4,
          filled: false,
          opacity: 0.8,
          rotation: 0,
        },
        {
          id: 'tpl_min_txt',
          kind: 'text',
          subtype: 'custom',
          text: 'DEEP FOCUS',
          x: 0.5,
          y: 0.41,
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: 54,
          fontWeight: '700',
          color: '#f8fafc',
          shadow: false,
          align: 'center',
          opacity: 0.95,
          rotation: 0,
        },
      ],
    },
  },
  {
    id: 'tpl-floral',
    name: 'Floral Wallpaper',
    subtitle: 'Botanical blooms with warm cream caption',
    previewColors: ['#881337', '#f472b6', '#fef3c7'],
    design: {
      title: 'Botanical Bloom',
      category: 'Flowers',
      presetId: 'android-portrait',
      width: 1080,
      height: 2400,
      bgMode: 'artwork',
      solidColor: '#881337',
      gradientStart: '#881337',
      gradientMid: '#be185d',
      gradientEnd: '#fbcfe8',
      gradientAngle: 135,
      gradientType: 'linear',
      artworkId: 'floral-bloom',
      photoScale: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
      photoCropMode: 'cover',
      photoBrightness: 95,
      photoContrast: 104,
      photoBlur: 0,
      photoFilter: 'warm',
      overlayType: 'vignette',
      overlayOpacity: 28,
      borderStyle: 'double',
      borderColor: '#fef2f2',
      borderWidth: 6,
      layers: [
        {
          id: 'tpl_floral_st',
          kind: 'sticker',
          stickerKind: 'floral',
          x: 0.5,
          y: 0.25,
          size: 120,
          color: '#fef2f2',
          accentColor: '#fbcfe8',
          opacity: 0.95,
          rotation: 0,
        },
        {
          id: 'tpl_floral_txt',
          kind: 'text',
          subtype: 'quote',
          text: 'Bloom Where You Are Planted',
          x: 0.5,
          y: 0.72,
          fontFamily: '"Playfair Display", Georgia, serif',
          fontSize: 52,
          fontWeight: '700',
          color: '#ffffff',
          shadow: true,
          align: 'center',
          opacity: 1,
          rotation: 0,
        },
      ],
    },
  },
  {
    id: 'tpl-islamic',
    name: 'Islamic Inspirational Wallpaper',
    subtitle: 'Sunlit geometric arch with crescent emblem & peaceful reminder',
    previewColors: ['#042f2e', '#b45309', '#fef3c7'],
    design: {
      title: 'Peace & Gratitude',
      category: 'Islamic',
      presetId: 'android-portrait',
      width: 1080,
      height: 2400,
      bgMode: 'artwork',
      solidColor: '#042f2e',
      gradientStart: '#022c22',
      gradientMid: '#115e59',
      gradientEnd: '#d97706',
      gradientAngle: 160,
      gradientType: 'linear',
      artworkId: 'islamic-arch',
      photoScale: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
      photoCropMode: 'cover',
      photoBrightness: 94,
      photoContrast: 106,
      photoBlur: 0,
      photoFilter: 'none',
      overlayType: 'vignette',
      overlayOpacity: 32,
      borderStyle: 'luxury-gold',
      borderColor: '#fbbf24',
      borderWidth: 8,
      layers: [
        {
          id: 'tpl_isl_crescent',
          kind: 'sticker',
          stickerKind: 'crescent',
          x: 0.5,
          y: 0.21,
          size: 135,
          color: '#fde68a',
          accentColor: '#fbbf24',
          opacity: 0.96,
          rotation: 0,
        },
        {
          id: 'tpl_isl_main',
          kind: 'text',
          subtype: 'quote',
          text: 'Verily, with hardship comes ease',
          x: 0.5,
          y: 0.74,
          fontFamily: '"Playfair Display", Georgia, serif',
          fontSize: 54,
          fontWeight: '700',
          color: '#fef3c7',
          shadow: true,
          align: 'center',
          opacity: 1,
          rotation: 0,
        },
      ],
    },
  },
  {
    id: 'tpl-name-wallpaper',
    name: 'Name Wallpaper',
    subtitle: 'Customizable personal monogram & bold nameplate',
    previewColors: ['#020617', '#1d4ed8', '#60a5fa'],
    design: {
      title: 'Personal Nameplate',
      category: 'Minimalist',
      presetId: 'android-portrait',
      width: 1080,
      height: 2400,
      bgMode: 'gradient',
      solidColor: '#0f172a',
      gradientStart: '#020617',
      gradientMid: '#1e3a8a',
      gradientEnd: '#2563eb',
      gradientAngle: 135,
      gradientType: 'linear',
      photoScale: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
      photoCropMode: 'cover',
      photoBrightness: 100,
      photoContrast: 100,
      photoBlur: 0,
      photoFilter: 'none',
      overlayType: 'glow',
      overlayOpacity: 35,
      borderStyle: 'solid',
      borderColor: '#60a5fa',
      borderWidth: 6,
      layers: [
        {
          id: 'tpl_name_shape',
          kind: 'shape',
          shapeKind: 'rounded-rect',
          x: 0.5,
          y: 0.48,
          size: 560,
          color: '#ffffff',
          strokeColor: '#93c5fd',
          strokeWidth: 4,
          filled: false,
          opacity: 0.4,
          rotation: 0,
        },
        {
          id: 'tpl_name_main',
          kind: 'text',
          subtype: 'name',
          text: 'YOUR NAME',
          x: 0.5,
          y: 0.47,
          fontFamily: '"Oswald", sans-serif',
          fontSize: 96,
          fontWeight: '800',
          color: '#ffffff',
          shadow: true,
          align: 'center',
          opacity: 1,
          rotation: 0,
        },
        {
          id: 'tpl_name_sub',
          kind: 'text',
          subtype: 'custom',
          text: 'EST. 2026 · PERSONAL EDITION',
          x: 0.5,
          y: 0.54,
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: 28,
          fontWeight: '600',
          color: '#bfdbfe',
          shadow: false,
          align: 'center',
          opacity: 0.9,
          rotation: 0,
        },
      ],
    },
  },
  {
    id: 'tpl-birthday',
    name: 'Birthday Wallpaper',
    subtitle: 'Festive celebration backdrop with golden crown & custom name',
    previewColors: ['#312e81', '#7c3aed', '#fbbf24'],
    design: {
      title: 'Happy Birthday Celebration',
      category: 'Aesthetic',
      presetId: 'iphone-portrait',
      width: 1179,
      height: 2556,
      bgMode: 'gradient',
      solidColor: '#312e81',
      gradientStart: '#1e1b4b',
      gradientMid: '#6d28d9',
      gradientEnd: '#db2777',
      gradientAngle: 140,
      gradientType: 'linear',
      photoScale: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
      photoCropMode: 'cover',
      photoBrightness: 100,
      photoContrast: 100,
      photoBlur: 0,
      photoFilter: 'none',
      overlayType: 'bokeh',
      overlayOpacity: 55,
      borderStyle: 'double',
      borderColor: '#fde68a',
      borderWidth: 6,
      layers: [
        {
          id: 'tpl_bday_crown',
          kind: 'sticker',
          stickerKind: 'crown',
          x: 0.5,
          y: 0.32,
          size: 145,
          color: '#fbbf24',
          accentColor: '#fef3c7',
          opacity: 1,
          rotation: 0,
        },
        {
          id: 'tpl_bday_title',
          kind: 'text',
          subtype: 'custom',
          text: 'Happy Birthday',
          x: 0.5,
          y: 0.46,
          fontFamily: '"Playfair Display", Georgia, serif',
          fontSize: 82,
          fontWeight: '700',
          color: '#ffffff',
          shadow: true,
          align: 'center',
          opacity: 1,
          rotation: 0,
        },
        {
          id: 'tpl_bday_name',
          kind: 'text',
          subtype: 'name',
          text: 'Wishing You Endless Joy',
          x: 0.5,
          y: 0.54,
          fontFamily: '"Plus Jakarta Sans", sans-serif',
          fontSize: 38,
          fontWeight: '600',
          color: '#fde68a',
          shadow: true,
          align: 'center',
          opacity: 1,
          rotation: 0,
        },
      ],
    },
  },
  {
    id: 'tpl-romantic',
    name: 'Romantic Wallpaper',
    subtitle: 'Crimson velvet bokeh with floating heart & custom message',
    previewColors: ['#4c0519', '#be123c', '#fda4af'],
    design: {
      title: 'Forever Romantic',
      category: 'Love',
      presetId: 'android-portrait',
      width: 1080,
      height: 2400,
      bgMode: 'gradient',
      solidColor: '#881337',
      gradientStart: '#2e0619',
      gradientMid: '#9f1239',
      gradientEnd: '#fb7185',
      gradientAngle: 150,
      gradientType: 'linear',
      photoScale: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
      photoCropMode: 'cover',
      photoBrightness: 100,
      photoContrast: 100,
      photoBlur: 0,
      photoFilter: 'none',
      overlayType: 'bokeh',
      overlayOpacity: 50,
      borderStyle: 'rounded',
      borderColor: '#fecdd3',
      borderWidth: 6,
      layers: [
        {
          id: 'tpl_rom_heart',
          kind: 'sticker',
          stickerKind: 'heart',
          x: 0.5,
          y: 0.36,
          size: 155,
          color: '#fda4af',
          accentColor: '#ffffff',
          opacity: 0.95,
          rotation: 0,
        },
        {
          id: 'tpl_rom_txt',
          kind: 'text',
          subtype: 'quote',
          text: 'Always & Forever',
          x: 0.5,
          y: 0.52,
          fontFamily: '"Playfair Display", Georgia, serif',
          fontSize: 72,
          fontWeight: '700',
          color: '#ffffff',
          shadow: true,
          align: 'center',
          opacity: 1,
          rotation: 0,
        },
      ],
    },
  },
  {
    id: 'tpl-abstract-gradient',
    name: 'Abstract Gradient Wallpaper',
    subtitle: 'Signature LifeHub deep navy & electric blue widescreen gradient',
    previewColors: ['#020617', '#1d4ed8', '#38bdf8'],
    design: {
      title: 'Abstract Navy Prism',
      category: 'Abstract',
      presetId: 'desktop-fhd',
      width: 1920,
      height: 1080,
      bgMode: 'artwork',
      solidColor: '#020617',
      gradientStart: '#020617',
      gradientMid: '#1d4ed8',
      gradientEnd: '#38bdf8',
      gradientAngle: 135,
      gradientType: 'linear',
      artworkId: 'cobalt-silk-waves',
      photoScale: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
      photoCropMode: 'cover',
      photoBrightness: 100,
      photoContrast: 105,
      photoBlur: 0,
      photoFilter: 'none',
      overlayType: 'glow',
      overlayOpacity: 30,
      borderStyle: 'none',
      borderColor: '#38bdf8',
      borderWidth: 4,
      layers: [],
    },
  },
];

export const DEFAULT_WALLPAPER_DESIGN: WallpaperDesign = {
  ...WALLPAPER_TEMPLATES[8].design,
  title: 'Custom Wallpaper',
  presetId: 'android-portrait',
  width: 1080,
  height: 2400,
  bgMode: 'gradient',
  layers: [
    {
      id: 'layer_welcome_title',
      kind: 'text',
      subtype: 'custom',
      text: 'STAY INSPIRED',
      x: 0.5,
      y: 0.45,
      fontFamily: '"Plus Jakarta Sans", sans-serif',
      fontSize: 74,
      fontWeight: '800',
      color: '#ffffff',
      shadow: true,
      align: 'center',
      opacity: 1,
      rotation: 0,
    },
  ],
};
