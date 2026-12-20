export type DeveloperToolId =
  | 'html-formatter'
  | 'css-formatter'
  | 'javascript-formatter'
  | 'json-formatter'
  | 'colour-code-converter'
  | 'website-meta-tag-generator'
  | 'html-previewer'
  | 'css-gradient-generator'
  | 'password-strength-checker';

export type CodeLanguage = 'html' | 'css' | 'javascript' | 'json';

export interface CodeIssue {
  severity: 'error' | 'warning';
  line: number;
  column: number;
  message: string;
}

export interface CodeProcessResult {
  output: string;
  valid: boolean;
  issues: CodeIssue[];
  inputBytes: number;
  outputBytes: number;
  lineCount: number;
}

export interface JsonProcessResult extends CodeProcessResult {
  stats?: {
    keys: number;
    arrays: number;
    primitives: number;
    maxDepth: number;
    rootType: string;
  };
}

export interface RgbaColor {
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
  a: number; // 0..1
}

export interface HslaColor {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
  a: number; // 0..1
}

export interface HsvaColor {
  h: number; // 0..360
  s: number; // 0..100
  v: number; // 0..100
  a: number; // 0..1
}

export interface ColorFormats {
  rgba: RgbaColor;
  hsla: HslaColor;
  hsva: HsvaColor;
  hex: string; // #RRGGBB
  hexAlpha: string; // #RRGGBBAA
  rgbString: string;
  rgbaString: string;
  hslString: string;
  hslaString: string;
  hsvString: string;
  contrastOnWhite: number;
  contrastOnNavy: number;
}

export interface ColorPaletteGroup {
  id: string;
  label: string;
  description: string;
  colors: string[]; // #RRGGBB
}

export interface MetaTagInput {
  title: string;
  description: string;
  url: string;
  author: string;
  keywords: string;
  themeColor: string;
  imageUrl: string;
  siteName: string;
  ogType: 'website' | 'article' | 'product';
  twitterCard: 'summary_large_image' | 'summary';
  robots: 'index, follow' | 'noindex, nofollow' | 'index, nofollow' | 'noindex, follow';
  locale: string;
}

export interface MetaRecommendation {
  status: 'good' | 'warning' | 'info';
  field: string;
  message: string;
}

export type GradientType = 'linear' | 'radial' | 'conic';

export interface GradientStop {
  id: string;
  color: string; // #RRGGBB
  opacity: number; // 0..100
  position: number; // 0..100
}

export interface GradientConfig {
  type: GradientType;
  angle: number; // 0..360
  radialShape: 'circle' | 'ellipse';
  positionX: number; // 0..100
  positionY: number; // 0..100
  stops: GradientStop[];
}

export type PasswordStrengthLevel =
  | 'Very Weak'
  | 'Weak'
  | 'Fair'
  | 'Strong'
  | 'Very Strong';

export interface PasswordAnalysisResult {
  level: PasswordStrengthLevel;
  score: number; // 0..100
  length: number;
  entropyBits: number;
  checks: {
    minLength8: boolean;
    recommendedLength12: boolean;
    hasLowercase: boolean;
    hasUppercase: boolean;
    hasDigit: boolean;
    hasSymbol: boolean;
    noCommonPattern: boolean;
    noRepeatOrSequence: boolean;
  };
  warnings: string[];
  suggestions: string[];
}
