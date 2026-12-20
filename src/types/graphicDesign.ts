export type GraphicDesignStudioToolId =
  | 'logo-maker'
  | 'poster-flyer-maker'
  | 'card-maker'
  | 'birthday-invitation-designer'
  | 'wedding-invitation-designer'
  | 'social-media-post-designer'
  | 'social-thumbnail-maker'
  | 'youtube-banner-maker'
  | 'business-flyer-maker'
  | 'business-card-designer'
  | 'certificate-maker'
  | 'instagram-post-designer'
  | 'greeting-card-maker';

export type GraphicDesignToolId = GraphicDesignStudioToolId | 'color-palette-generator';

export const DESIGN_TEMPLATE_CATEGORIES = [
  'Business',
  'Luxury',
  'Minimalist',
  'Modern',
  'Elegant',
  'Floral',
  'Birthday',
  'Wedding',
  'Graduation',
  'Fashion',
  'Beauty',
  'Restaurant',
  'Technology',
  'Education',
  'Events',
  'Social media',
] as const;

export type DesignTemplateCategory = (typeof DESIGN_TEMPLATE_CATEGORIES)[number];

export type CanvasBackgroundMode = 'solid' | 'gradient' | 'image' | 'transparent';

export interface CanvasBackground {
  mode: CanvasBackgroundMode;
  solidColor: string;
  gradientStart: string;
  gradientMid?: string;
  gradientEnd: string;
  gradientAngle: number;
  imageSrc?: string;
  scrimColor?: string;
  scrimOpacity?: number; // 0..100
}

export type DesignGuideMode =
  | 'none'
  | 'youtube-safe'
  | 'print-bleed'
  | 'folded-card'
  | 'certificate-margin';

export type ShapeKind =
  | 'rect'
  | 'rounded-rect'
  | 'circle'
  | 'pill'
  | 'line'
  | 'star'
  | 'heart'
  | 'triangle'
  | 'frame'
  | 'double-frame';

export type StickerId =
  | 'prism'
  | 'compass'
  | 'layers'
  | 'circle-arc'
  | 'crown'
  | 'sparkle'
  | 'confetti'
  | 'balloon'
  | 'cake'
  | 'rings'
  | 'floral-corner'
  | 'trophy'
  | 'seal'
  | 'ribbon'
  | 'verified'
  | 'starburst'
  | 'arrow-cta'
  | 'megaphone'
  | 'play-badge'
  | 'heart-badge'
  | 'camera'
  | 'graduation-cap'
  | 'leaf-branch';

export type QuickFieldRole =
  | 'kicker'
  | 'title'
  | 'subtitle'
  | 'details'
  | 'date'
  | 'venue'
  | 'rsvp'
  | 'company'
  | 'role'
  | 'phone'
  | 'email'
  | 'website'
  | 'recipient'
  | 'issuer'
  | 'signature'
  | 'cta'
  | 'price'
  | 'handle'
  | 'insideTitle'
  | 'insideMessage';

interface BaseDesignElement {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
  opacity: number; // 0..1
  locked?: boolean;
  visible?: boolean;
  role?: QuickFieldRole;
  fieldLabel?: string;
}

export interface TextDesignElement extends BaseDesignElement {
  type: 'text';
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  fontStyle: 'normal' | 'italic';
  color: string;
  align: 'left' | 'center' | 'right';
  lineHeight: number;
  letterSpacing: number;
  strokeColor?: string;
  strokeWidth?: number;
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  backgroundColor?: string;
  backgroundPadding?: number;
  borderRadius?: number;
}

export interface ShapeDesignElement extends BaseDesignElement {
  type: 'shape';
  shapeKind: ShapeKind;
  fill: string;
  strokeColor: string;
  strokeWidth: number;
  borderRadius: number;
}

export interface StickerDesignElement extends BaseDesignElement {
  type: 'sticker';
  stickerId: StickerId;
  color: string;
  secondaryColor: string;
}

export interface ImageDesignElement extends BaseDesignElement {
  type: 'image';
  src: string;
  fit: 'cover' | 'contain';
  borderRadius: number;
  strokeColor?: string;
  strokeWidth?: number;
}

export type DesignElement =
  | TextDesignElement
  | ShapeDesignElement
  | StickerDesignElement
  | ImageDesignElement;

export interface DesignPage {
  id: string;
  label: string;
  width: number;
  height: number;
  background: CanvasBackground;
  elements: DesignElement[];
  guideMode?: DesignGuideMode;
}

export interface DesignProject {
  id: string;
  toolId: GraphicDesignStudioToolId;
  title: string;
  category: DesignTemplateCategory;
  pages: DesignPage[];
  updatedAt: number;
  previewDataUrl?: string;
  source?: 'local' | 'cloud';
  hasCustomMedia?: boolean;
}

export interface DesignTemplate {
  id: string;
  name: string;
  toolId: GraphicDesignStudioToolId;
  category: DesignTemplateCategory;
  description: string;
  tags: string[];
  pages: DesignPage[];
}

export type ColorHarmonyMode =
  | 'complementary'
  | 'analogous'
  | 'triadic'
  | 'split-complementary'
  | 'tetradic'
  | 'monochromatic'
  | 'random';

export interface SavedColorPalette {
  id: string;
  title: string;
  mode: ColorHarmonyMode | 'extracted';
  baseHex: string;
  colors: string[];
  createdAt: number;
  updatedAt: number;
  source?: 'local' | 'cloud';
}
