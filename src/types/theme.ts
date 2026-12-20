export type ThemeModePreference = 'dark' | 'light' | 'system';

export type ThemeColorPreset =
  | 'default-navy'
  | 'blue'
  | 'purple'
  | 'violet'
  | 'green'
  | 'pink'
  | 'red'
  | 'custom';

export type BackgroundAppearance = 'ambient-glow' | 'gradient' | 'solid';
export type CardAppearance = 'glass' | 'bordered' | 'elevated';
export type FontSizePreference = 'small' | 'medium' | 'large';

export interface AppearanceSettings {
  colorPreset: ThemeColorPreset;
  customAccentHex: string;
  backgroundAppearance: BackgroundAppearance;
  cardAppearance: CardAppearance;
  fontSize: FontSizePreference;
}

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  colorPreset: 'default-navy',
  customAccentHex: '#2878FF',
  backgroundAppearance: 'ambient-glow',
  cardAppearance: 'glass',
  fontSize: 'medium',
};

export interface ThemePresetDefinition {
  id: Exclude<ThemeColorPreset, 'custom'>;
  name: string;
  primary: string;
  primaryHover: string;
  primarySoft: string;
  secondary: string;
  secondaryHover: string;
  secondarySoft: string;
  swatchGradient: string;
}

export const THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: 'default-navy',
    name: 'Midnight Navy',
    primary: '#2878FF',
    primaryHover: '#3E88FF',
    primarySoft: '#66A3FF',
    secondary: '#7654E8',
    secondaryHover: '#8869F5',
    secondarySoft: '#A78FFF',
    swatchGradient: 'linear-gradient(135deg, #081426 0%, #2878FF 55%, #7654E8 100%)',
  },
  {
    id: 'blue',
    name: 'Electric Blue',
    primary: '#0EA5E9',
    primaryHover: '#38BDF8',
    primarySoft: '#7DD3FC',
    secondary: '#2563EB',
    secondaryHover: '#3B82F6',
    secondarySoft: '#60A5FA',
    swatchGradient: 'linear-gradient(135deg, #0EA5E9 0%, #2563EB 100%)',
  },
  {
    id: 'purple',
    name: 'Deep Purple',
    primary: '#9333EA',
    primaryHover: '#A855F7',
    primarySoft: '#C084FC',
    secondary: '#6366F1',
    secondaryHover: '#818CF8',
    secondarySoft: '#A5B4FC',
    swatchGradient: 'linear-gradient(135deg, #9333EA 0%, #6366F1 100%)',
  },
  {
    id: 'violet',
    name: 'Royal Violet',
    primary: '#7654E8',
    primaryHover: '#8B6CF6',
    primarySoft: '#A78FFF',
    secondary: '#A855F7',
    secondaryHover: '#C084FC',
    secondarySoft: '#D8B4FE',
    swatchGradient: 'linear-gradient(135deg, #7654E8 0%, #A855F7 100%)',
  },
  {
    id: 'green',
    name: 'Emerald Green',
    primary: '#10B981',
    primaryHover: '#34D399',
    primarySoft: '#6EE7B7',
    secondary: '#0D9488',
    secondaryHover: '#14B8A6',
    secondarySoft: '#5EEAD4',
    swatchGradient: 'linear-gradient(135deg, #10B981 0%, #0D9488 100%)',
  },
  {
    id: 'pink',
    name: 'Rose Pink',
    primary: '#EC4899',
    primaryHover: '#F472B6',
    primarySoft: '#F9A8D4',
    secondary: '#A855F7',
    secondaryHover: '#C084FC',
    secondarySoft: '#D8B4FE',
    swatchGradient: 'linear-gradient(135deg, #EC4899 0%, #A855F7 100%)',
  },
  {
    id: 'red',
    name: 'Crimson Red',
    primary: '#EF4444',
    primaryHover: '#F87171',
    primarySoft: '#FCA5A5',
    secondary: '#F97316',
    secondaryHover: '#FB923C',
    secondarySoft: '#FDBA74',
    swatchGradient: 'linear-gradient(135deg, #EF4444 0%, #F97316 100%)',
  },
];

export const APPEARANCE_STORAGE_KEYS = {
  colorPreset: 'lifehub_theme_preset',
  customAccentHex: 'lifehub_custom_accent',
  backgroundAppearance: 'lifehub_bg_appearance',
  cardAppearance: 'lifehub_card_appearance',
  fontSize: 'lifehub_font_size',
} as const;

export function normalizeHexColor(value: string | undefined | null, fallback = '#2878FF'): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  const match3 = /^#?([0-9a-fA-F]{3})$/.exec(trimmed);
  if (match3) {
    const [r, g, b] = match3[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const match6 = /^#?([0-9a-fA-F]{6})$/.exec(trimmed);
  if (match6) {
    return `#${match6[1].toUpperCase()}`;
  }
  return fallback;
}

function hexToRgb(hex: string): [number, number, number] {
  const norm = normalizeHexColor(hex);
  const num = parseInt(norm.slice(1), 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.min(255, Math.max(0, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function mixHex(hexA: string, hexB: string, ratio: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return rgbToHex(r1 + (r2 - r1) * ratio, g1 + (g2 - g1) * ratio, b1 + (b2 - b1) * ratio);
}

export function resolvePaletteForAppearance(settings: AppearanceSettings): {
  primary: string;
  primaryHover: string;
  primarySoft: string;
  secondary: string;
  secondaryHover: string;
  secondarySoft: string;
} {
  if (settings.colorPreset === 'custom') {
    const primary = normalizeHexColor(settings.customAccentHex, '#2878FF');
    const secondary = mixHex(primary, '#7654E8', 0.38);
    return {
      primary,
      primaryHover: mixHex(primary, '#FFFFFF', 0.14),
      primarySoft: mixHex(primary, '#FFFFFF', 0.34),
      secondary,
      secondaryHover: mixHex(secondary, '#FFFFFF', 0.14),
      secondarySoft: mixHex(secondary, '#FFFFFF', 0.34),
    };
  }
  const preset =
    THEME_PRESETS.find((item) => item.id === settings.colorPreset) ?? THEME_PRESETS[0];
  return {
    primary: preset.primary,
    primaryHover: preset.primaryHover,
    primarySoft: preset.primarySoft,
    secondary: preset.secondary,
    secondaryHover: preset.secondaryHover,
    secondarySoft: preset.secondarySoft,
  };
}

export function readStoredAppearance(): AppearanceSettings {
  try {
    const rawPreset = localStorage.getItem(APPEARANCE_STORAGE_KEYS.colorPreset);
    const colorPreset: ThemeColorPreset =
      rawPreset === 'default-navy' ||
      rawPreset === 'blue' ||
      rawPreset === 'purple' ||
      rawPreset === 'violet' ||
      rawPreset === 'green' ||
      rawPreset === 'pink' ||
      rawPreset === 'red' ||
      rawPreset === 'custom'
        ? rawPreset
        : DEFAULT_APPEARANCE.colorPreset;

    const customAccentHex = normalizeHexColor(
      localStorage.getItem(APPEARANCE_STORAGE_KEYS.customAccentHex),
      DEFAULT_APPEARANCE.customAccentHex
    );

    const rawBg = localStorage.getItem(APPEARANCE_STORAGE_KEYS.backgroundAppearance);
    const backgroundAppearance: BackgroundAppearance =
      rawBg === 'ambient-glow' || rawBg === 'gradient' || rawBg === 'solid'
        ? rawBg
        : DEFAULT_APPEARANCE.backgroundAppearance;

    const rawCard = localStorage.getItem(APPEARANCE_STORAGE_KEYS.cardAppearance);
    const cardAppearance: CardAppearance =
      rawCard === 'glass' || rawCard === 'bordered' || rawCard === 'elevated'
        ? rawCard
        : DEFAULT_APPEARANCE.cardAppearance;

    const rawFont = localStorage.getItem(APPEARANCE_STORAGE_KEYS.fontSize);
    const fontSize: FontSizePreference =
      rawFont === 'small' || rawFont === 'medium' || rawFont === 'large'
        ? rawFont
        : DEFAULT_APPEARANCE.fontSize;

    return {
      colorPreset,
      customAccentHex,
      backgroundAppearance,
      cardAppearance,
      fontSize,
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function writeStoredAppearance(settings: AppearanceSettings): void {
  try {
    localStorage.setItem(APPEARANCE_STORAGE_KEYS.colorPreset, settings.colorPreset);
    localStorage.setItem(APPEARANCE_STORAGE_KEYS.customAccentHex, normalizeHexColor(settings.customAccentHex));
    localStorage.setItem(APPEARANCE_STORAGE_KEYS.backgroundAppearance, settings.backgroundAppearance);
    localStorage.setItem(APPEARANCE_STORAGE_KEYS.cardAppearance, settings.cardAppearance);
    localStorage.setItem(APPEARANCE_STORAGE_KEYS.fontSize, settings.fontSize);
  } catch {
    // ignore storage limits
  }
}

export function applyAppearanceToRoot(
  settings: AppearanceSettings,
  resolvedTheme: 'light' | 'dark'
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const palette = resolvePaletteForAppearance(settings);
  const [r1, g1, b1] = hexToRgb(palette.primary);
  const [r2, g2, b2] = hexToRgb(palette.secondary);

  root.setAttribute('data-color-preset', settings.colorPreset);
  root.setAttribute('data-bg-appearance', settings.backgroundAppearance);
  root.setAttribute('data-card-appearance', settings.cardAppearance);
  root.setAttribute('data-font-size', settings.fontSize);

  root.style.setProperty('--lh-accent-from', palette.primary);
  root.style.setProperty('--lh-accent-to', palette.secondary);
  root.style.setProperty('--lh-accent-from-rgb', `${r1} ${g1} ${b1}`);
  root.style.setProperty('--lh-accent-to-rgb', `${r2} ${g2} ${b2}`);

  if (settings.colorPreset === 'default-navy' && resolvedTheme === 'light') {
    root.style.removeProperty('--color-blue-600');
    root.style.removeProperty('--color-blue-500');
    root.style.removeProperty('--color-blue-400');
    root.style.removeProperty('--color-violet-600');
    root.style.removeProperty('--color-violet-500');
    root.style.removeProperty('--color-violet-400');
  } else {
    root.style.setProperty('--color-blue-600', palette.primary);
    root.style.setProperty('--color-blue-500', palette.primaryHover);
    root.style.setProperty('--color-blue-400', palette.primarySoft);
    root.style.setProperty('--color-violet-600', palette.secondary);
    root.style.setProperty('--color-violet-500', palette.secondaryHover);
    root.style.setProperty('--color-violet-400', palette.secondarySoft);
  }

  root.style.fontSize =
    settings.fontSize === 'small' ? '14.5px' : settings.fontSize === 'large' ? '17.5px' : '16px';
}
