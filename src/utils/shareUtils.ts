export type ShareTargetKind = 'tool' | 'category' | 'home' | 'creation';

export interface SharePayload {
  kind: ShareTargetKind;
  title: string;
  description: string;
  hashRoute: string;
  shareMessage?: string;
  shareId?: string;
  toolId?: string;
  previewDataUrl?: string;
  paletteColors?: string[];
  onDownload?: () => void;
}

const DEPLOYED_APP_FALLBACK =
  'https://ais-pre-wy5vtpc4tjw6bwaqmtobri-582308374640.europe-west2.run.app';

export function getAppBaseUrl(): string {
  if (typeof window === 'undefined') {
    return `${DEPLOYED_APP_FALLBACK}/`;
  }
  return `${window.location.origin}${window.location.pathname}`;
}

export function buildAbsoluteShareUrl(hashRoute: string): string {
  const cleanHash = hashRoute.startsWith('#') ? hashRoute : `#${hashRoute}`;
  return `${getAppBaseUrl()}${cleanHash}`;
}

export function buildShareMessage(payload: SharePayload, shareUrl: string): string {
  if (payload.shareMessage) {
    return `${payload.shareMessage} ${shareUrl}`.trim();
  }
  switch (payload.kind) {
    case 'tool':
      return `Try this useful tool on LifeHub! Open it here: ${shareUrl}`;
    case 'category':
      return `Explore ${payload.title.replace(/\s*—\s*LifeHub$/, '')} on LifeHub! Open it here: ${shareUrl}`;
    case 'creation':
      return `Check out "${payload.title}" created on LifeHub! View it here: ${shareUrl}`;
    case 'home':
    default:
      return `Discover LifeHub, a collection of useful tools for business, creativity, learning and everyday tasks. Explore it here: ${shareUrl}`;
  }
}

export function buildToolSharePayload(
  toolId: string,
  toolName: string,
  description: string
): SharePayload {
  return {
    kind: 'tool',
    toolId,
    title: `${toolName} — LifeHub`,
    description,
    hashRoute: `#tool/${toolId}?ref=share`,
  };
}

export function buildCategorySharePayload(
  categoryId: string,
  categoryName: string,
  description: string
): SharePayload {
  return {
    kind: 'category',
    title: `${categoryName} — LifeHub`,
    description,
    hashRoute: `#category/${categoryId}?ref=share`,
  };
}

export function buildInviteSharePayload(): SharePayload {
  return {
    kind: 'home',
    title: 'LifeHub — Everything You Need. All in One Place.',
    description:
      'Discover LifeHub, a collection of useful tools for business, creativity, learning and everyday tasks.',
    hashRoute: '#home?invite=1',
  };
}

export function buildCreationSharePayload(opts: {
  shareId: string;
  title: string;
  subtitle: string;
  toolId?: string;
  previewDataUrl?: string;
  paletteColors?: string[];
  onDownload?: () => void;
}): SharePayload {
  return {
    kind: 'creation',
    shareId: opts.shareId,
    toolId: opts.toolId,
    title: opts.title,
    description: opts.subtitle,
    hashRoute: `#share/${opts.shareId}`,
    previewDataUrl: opts.previewDataUrl,
    paletteColors: opts.paletteColors,
    onDownload: opts.onDownload,
  };
}
