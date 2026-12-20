export type AdUnitVariant = 'horizontal' | 'rectangle' | 'in-feed';

export type AdPlacementKey =
  | 'homeTopBanner'
  | 'homeBottomBanner'
  | 'categoriesDirectoryBanner'
  | 'categoryFeed'
  | 'toolFooterBanner'
  | 'educationContent'
  | 'infoContent';

export interface AdPlacementConfig {
  enabled: boolean;
  /** Real 10-digit AdSense ad unit slot ID (leave empty until approved in AdSense). */
  slotId: string;
  defaultVariant: AdUnitVariant;
  description: string;
}

export interface AdSenseConfiguration {
  /** Global master switch. Keep false until your AdSense account is approved and configured. */
  enabled: boolean;
  /** Real AdSense publisher ID (format: ca-pub-XXXXXXXXXXXXXXXX). Leave empty until approved. */
  publisherId: string;
  /** Optional non-production test attribute (data-adtest="on") when verifying approved units. */
  testMode: boolean;
  placements: Record<AdPlacementKey, AdPlacementConfig>;
}

const PUBLISHER_ID_RE = /^ca-pub-\d{16}$/;
const AD_SLOT_ID_RE = /^\d{10}$/;

function readEnvString(key: string): string {
  try {
    const val = (import.meta as unknown as { env?: Record<string, unknown> }).env?.[key];
    return typeof val === 'string' ? val.trim() : '';
  } catch {
    return '';
  }
}

function readEnvBool(key: string): boolean {
  const raw = readEnvString(key).toLowerCase();
  return raw === 'true' || raw === '1';
}

/**
 * Central Google AdSense configuration for LifeHub.
 *
 * No fake publisher IDs or ad unit IDs are included.
 * Ads remain completely dormant (zero scripts loaded, zero empty boxes) until:
 *   1. VITE_ADSENSE_ENABLED="true" (or enabled: true below)
 *   2. VITE_ADSENSE_PUBLISHER_ID="ca-pub-XXXXXXXXXXXXXXXX"
 *   3. A valid 10-digit slot ID is supplied for the placement
 *   4. The user grants advertising consent via the Cookie & Privacy preferences dialog
 */
export const adsenseConfig: AdSenseConfiguration = {
  enabled: readEnvBool('VITE_ADSENSE_ENABLED'),
  publisherId: readEnvString('VITE_ADSENSE_PUBLISHER_ID'),
  testMode: readEnvBool('VITE_ADSENSE_TEST_MODE'),
  placements: {
    homeTopBanner: {
      enabled: true,
      slotId: readEnvString('VITE_ADSENSE_SLOT_HOME_TOP'),
      defaultVariant: 'horizontal',
      description: 'Homepage banner placed below the welcome hero and featured section.',
    },
    homeBottomBanner: {
      enabled: true,
      slotId: readEnvString('VITE_ADSENSE_SLOT_HOME_BOTTOM'),
      defaultVariant: 'horizontal',
      description: 'Homepage lower banner placed between content sections near the footer.',
    },
    categoriesDirectoryBanner: {
      enabled: true,
      slotId: readEnvString('VITE_ADSENSE_SLOT_CATEGORIES'),
      defaultVariant: 'in-feed',
      description: 'Categories directory placement between the spotlight and category grid.',
    },
    categoryFeed: {
      enabled: true,
      slotId: readEnvString('VITE_ADSENSE_SLOT_CATEGORY_FEED'),
      defaultVariant: 'in-feed',
      description: 'Tool category page placement separated from tool cards and controls.',
    },
    toolFooterBanner: {
      enabled: true,
      slotId: readEnvString('VITE_ADSENSE_SLOT_TOOL_FOOTER'),
      defaultVariant: 'horizontal',
      description: 'Optional banner near the bottom of eligible (non-protected) tool pages.',
    },
    educationContent: {
      enabled: true,
      slotId: readEnvString('VITE_ADSENSE_SLOT_EDUCATION'),
      defaultVariant: 'horizontal',
      description: 'Study hub and Help Centre placement between educational content sections.',
    },
    infoContent: {
      enabled: false,
      slotId: readEnvString('VITE_ADSENSE_SLOT_INFO'),
      defaultVariant: 'rectangle',
      description: 'Optional display slot for standalone information sections.',
    },
  },
};

/**
 * Tool IDs where advertisements are strictly prohibited to protect financial data,
 * document/image/design editing workspaces, camera previews, and sensitive forms.
 */
export const PROTECTED_TOOL_IDS = new Set<string>([
  // Financial & personal records
  'expense-tracker',
  'stock-inventory-tracker',
  'invoice-generator',
  'receipt-generator',
  'business-plan-generator',
  'tax-calculator',
  'salary-calculator',
  'loan-calculator',
  'sales-calculator',
  'profit-margin-calculator',
  // Camera previews & scanners
  'document-scanner',
  'qr-scanner',
  // Document, PDF, image, design & wallpaper workspaces/editors
  'pdf-merger',
  'pdf-splitter',
  'pdf-compressor',
  'pdf-to-word',
  'word-to-pdf',
  'pdf-to-image',
  'image-to-pdf',
  'pdf-editor',
  'pdf-signer',
  'pdf-watermark',
  'pdf-page-organizer',
  'pdf-rotator',
  'pdf-protect',
  'pdf-unlock',
  'photo-editor',
  'background-remover',
  'image-compressor',
  'image-resizer',
  'image-converter',
  'image-cropper',
  'image-filters',
  'image-collage',
  'image-enhancer',
  'image-blur',
  'image-adjust',
  'passport-photo-maker',
  'logo-maker',
  'poster-maker',
  'flyer-maker',
  'social-banner-maker',
  'business-card-maker',
  'certificate-maker',
  'cv-resume-builder',
  'career-cv-builder',
  'cover-letter-builder',
  'wallpaper-studio',
  '4k-hd-wallpaper-creator',
  'phone-wallpaper-maker',
  'desktop-wallpaper-maker',
  'profile-banner-maker',
  'ai-wallpaper-generator',
  'signature-generator',
  // Sensitive credential / security utilities
  'password-generator',
  'password-strength-checker',
  'hash-generator',
  'jwt-decoder',
]);

const PROTECTED_TOOL_PATTERNS: RegExp[] = [
  /expense/i,
  /invoice/i,
  /receipt/i,
  /inventory/i,
  /scanner/i,
  /camera/i,
  /editor/i,
  /password/i,
  /sign(er|ature)/i,
  /protect/i,
];

/** Areas of the app where ads must never render. */
export const PROTECTED_AREAS = new Set<string>([
  'workspace',
  'profile',
  'account',
  'auth',
  'support-form',
  'contact-form',
  'assistant',
  'modal',
  'editor',
  'camera-preview',
  'financial-form',
]);

export function isValidPublisherId(publisherId: string): boolean {
  return PUBLISHER_ID_RE.test(publisherId.trim());
}

export function isValidAdSlotId(slotId: string): boolean {
  return AD_SLOT_ID_RE.test(slotId.trim());
}

export function isAdSenseConfigured(config: AdSenseConfiguration = adsenseConfig): boolean {
  return Boolean(config.enabled && isValidPublisherId(config.publisherId));
}

export function isProtectedToolId(toolId?: string): boolean {
  if (!toolId) return false;
  const clean = toolId.trim().toLowerCase();
  if (!clean) return false;
  if (PROTECTED_TOOL_IDS.has(clean)) return true;
  return PROTECTED_TOOL_PATTERNS.some((pattern) => pattern.test(clean));
}

export function isAdPlacementBlocked(options: {
  toolId?: string;
  area?: string;
}): boolean {
  if (options.area && PROTECTED_AREAS.has(options.area.trim().toLowerCase())) {
    return true;
  }
  if (options.toolId && isProtectedToolId(options.toolId)) {
    return true;
  }
  return false;
}

export function getResolvedAdSlotId(
  placement: AdPlacementKey,
  slotIdOverride?: string,
  config: AdSenseConfiguration = adsenseConfig
): string {
  const candidate = (slotIdOverride || config.placements[placement]?.slotId || '').trim();
  return isValidAdSlotId(candidate) ? candidate : '';
}

export function canRenderAdPlacement(
  placement: AdPlacementKey,
  options: {
    toolId?: string;
    area?: string;
    slotIdOverride?: string;
    config?: AdSenseConfiguration;
  } = {}
): boolean {
  const cfg = options.config ?? adsenseConfig;
  if (!isAdSenseConfigured(cfg)) return false;
  if (isAdPlacementBlocked({ toolId: options.toolId, area: options.area })) return false;
  const placementCfg = cfg.placements[placement];
  if (!placementCfg || !placementCfg.enabled) return false;
  return Boolean(getResolvedAdSlotId(placement, options.slotIdOverride, cfg));
}

export function getAdSenseScriptUrl(publisherId: string): string {
  return `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
    publisherId.trim()
  )}`;
}
