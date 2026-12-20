// Advanced local business naming engine for LifeHub
// Generates pronounceable, memorable, non-duplicate business names across 26 industries and 14 styles.

export const BUSINESS_INDUSTRIES = [
  'Fashion',
  'Clothing',
  'Beauty',
  'Cosmetics',
  'Restaurants',
  'Hotels',
  'Technology',
  'Real estate',
  'Construction',
  'Agriculture',
  'Transport',
  'Photography',
  'Entertainment',
  'Education',
  'Healthcare',
  'Supermarkets',
  'E-commerce',
  'Jewelry',
  'Furniture',
  'Sports',
  'Cleaning services',
  'Digital marketing',
  'Financial services',
  'Automotive',
  'Hair and beauty salons',
  'General businesses',
] as const;

export const NAMING_STYLES = [
  'Luxury',
  'Premium',
  'Elegant',
  'Modern',
  'Professional',
  'Creative',
  'Unique',
  'Minimalist',
  'International',
  'Short and catchy',
  'Classic',
  'Sophisticated',
  'Futuristic',
  'Trendy',
] as const;

export type NamingStyle = (typeof NAMING_STYLES)[number];

export const GENERATION_QUANTITIES = [10, 20, 50, 100, 200] as const;
export type GenerationQuantity = (typeof GENERATION_QUANTITIES)[number];

export interface GeneratedBusinessBrand {
  id: string;
  name: string;
  description: string;
  style: NamingStyle;
  handle: string;
  domainSlug: string;
}

const OFFENSIVE_BLOCKLIST = new Set([
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'bastard',
  'cunt',
  'dick',
  'porn',
  'xxx',
  'nazi',
  'hate',
  'kill',
  'scam',
  'fraud',
  'slime',
  'trash',
  'crap',
  'damn',
  'hell',
]);

// Curated evocative nouns & imagery per industry
const INDUSTRY_LEXICON: Record<string, string[]> = {
  Fashion: ['Atelier', 'Silhouette', 'Vogue', 'Loom', 'Thread', 'Velvet', 'Sartoria', 'Line', 'Drape', 'Maison', 'Runway', 'Aura'],
  Clothing: ['Apparel', 'Thread', 'Stitch', 'Weave', 'Wardrobe', 'Cotton', 'Linen', 'Outfit', 'Garment', 'Denim', 'Tailor', 'Fold'],
  Beauty: ['Radiance', 'Glow', 'Bloom', 'Petal', 'Silk', 'Luster', 'Dew', 'Blush', 'Essence', 'Pure', 'Grace', 'Velvet'],
  Cosmetics: ['Serum', 'Pigment', 'Botanica', 'Elixir', 'Tint', 'Lumina', 'Alchemy', 'Palette', 'Muse', 'Veil', 'Nectar', 'Gloss'],
  Restaurants: ['Table', 'Hearth', 'Bistro', 'Kitchen', 'Saffron', 'Palate', 'Fork', 'Pantry', 'Harvest', 'Platter', 'Terrace', 'Spice'],
  Hotels: ['Suites', 'Manor', 'Haven', 'Residency', 'Stay', 'Retreat', 'Sanctuary', 'Court', 'Inn', 'Palace', 'Horizon', 'Lodge'],
  Technology: ['Grid', 'Pulse', 'Logic', 'Stack', 'Cloud', 'Vector', 'Circuit', 'Signal', 'Node', 'Core', 'Sync', 'Vertex'],
  'Real estate': ['Estates', 'Keystone', 'Crest', 'Meridian', 'Harbor', 'Crown', 'Residences', 'Vista', 'Pillar', 'Square', 'Terra', 'Haven'],
  Construction: ['Build', 'Structure', 'Frame', 'Stone', 'Iron', 'Arch', 'Summit', 'Foundation', 'Bridge', 'Craft', 'Forge', 'Civic'],
  Agriculture: ['Harvest', 'Verdant', 'Orchard', 'Meadow', 'Terra', 'Grain', 'Field', 'Grove', 'Sprout', 'Root', 'Pasture', 'Soil'],
  Transport: ['Transit', 'Swift', 'Cargo', 'Route', 'Fleet', 'Freight', 'Express', 'Horizon', 'Path', 'Link', 'Motion', 'Bridge'],
  Photography: ['Lens', 'Aperture', 'Frame', 'Shutter', 'Light', 'Focus', 'Prism', 'Portrait', 'Canvas', 'Candid', 'Studio', 'Flash'],
  Entertainment: ['Stage', 'Encore', 'Spotlight', 'Vibe', 'Rhythm', 'Cinema', 'Marquee', 'Pulse', 'Echo', 'Showtime', 'Arena', 'Show'],
  Education: ['Academy', 'Scholars', 'Beacon', 'Campus', 'Mentors', 'Quest', 'Wisdom', 'Mind', 'Summit', 'Bridge', 'Compass', 'Read'],
  Healthcare: ['Care', 'Vital', 'Wellness', 'Clinic', 'Remedy', 'Pulse', 'Harmony', 'Relief', 'Shield', 'Balance', 'Life', 'Spring'],
  Supermarkets: ['Market', 'Pantry', 'Basket', 'Mart', 'Fresh', 'Grocer', 'Daily', 'Provision', 'Corner', 'Select', 'Plaza', 'Goods'],
  'E-commerce': ['Cart', 'Parcel', 'Bazaar', 'Depot', 'Direct', 'Select', 'Emporium', 'Shelf', 'Store', 'Boutique', 'Exchange', 'Ship'],
  Jewelry: ['Carat', 'Luster', 'Gilt', 'Gem', 'Crown', 'Solitaire', 'Opal', 'Aurelia', 'Sovereign', 'Facet', 'Gleam', 'Karat'],
  Furniture: ['Timber', 'Oak', 'Joinery', 'Hearth', 'Loft', 'Form', 'Nest', 'Grain', 'Craft', 'Living', 'Atelier', 'Suite'],
  Sports: ['Stride', 'Apex', 'Arena', 'Velocity', 'Peak', 'Sprint', 'Pulse', 'Titan', 'Track', 'Motion', 'Force', 'League'],
  'Cleaning services': ['Pristine', 'Spark', 'Breeze', 'Fresh', 'Gleam', 'Clear', 'Pure', 'Spotless', 'Polish', 'Shine', 'Haven', 'Crisp'],
  'Digital marketing': ['Reach', 'Beacon', 'Signal', 'Amplify', 'Spark', 'Metric', 'Impact', 'Story', 'Growth', 'Agency', 'Wave', 'Media'],
  'Financial services': ['Ledger', 'Capital', 'Vault', 'Trust', 'Meridian', 'Asset', 'Summit', 'Equity', 'Shield', 'Harbor', 'Reserve', 'Wealth'],
  Automotive: ['Drive', 'Torque', 'Motor', 'Apex', 'Wheel', 'Cruise', 'Gear', 'Track', 'Auto', 'Piston', 'Axle', 'Velocity'],
  'Hair and beauty salons': ['Tress', 'Crown', 'Mirror', 'Silk', 'Salon', 'Allure', 'Velvet', 'Glow', 'Comb', 'Chic', 'Aura', 'Blossom'],
  'General businesses': ['Group', 'Ventures', 'Partners', 'Collective', 'House', 'Hub', 'Works', 'Enterprise', 'Holdings', 'Guild', 'Co.', 'Line'],
};

const STYLE_MODIFIERS: Record<NamingStyle, string[]> = {
  Luxury: ['Maison', 'Aurelia', 'Sovereign', 'Velvet', 'Imperial', 'Monarch', 'Noir', 'Gilded', 'Chateau', 'Opal', 'Crown', 'Marquis'],
  Premium: ['Prime', 'Select', 'Signature', 'Reserve', 'Apex', 'First', 'Vantage', 'Sterling', 'Gold', 'Preferred', 'Elite', 'Pinnacle'],
  Elegant: ['Grace', 'Serene', 'Belle', 'Ivory', 'Poise', 'Fleur', 'Celeste', 'Pearl', 'Solace', 'Clara', 'Linen', 'Muse'],
  Modern: ['Novo', 'Sync', 'Shift', 'Flow', 'Slate', 'Grid', 'Kinetix', 'Velo', 'Pulse', 'Moda', 'Axis', 'Edge'],
  Professional: ['Northstar', 'Meridian', 'Bridge', 'Summit', 'Keystone', 'Vanguard', 'Atlas', 'Anchor', 'Charter', 'Trust', 'Beacon', 'Cornerstone'],
  Creative: ['Kindred', 'Canvas', 'Spark', 'Wildflower', 'Foundry', 'Prism', 'Alchemy', 'Mosaic', 'Echo', 'Quill', 'Fable', 'Story'],
  Unique: ['Kova', 'Zora', 'Zephyr', 'Calder', 'Nori', 'Vesper', 'Luma', 'Sora', 'Talon', 'Brio', 'Cove', 'Solis'],
  Minimalist: ['Mono', 'Form', 'Base', 'Pure', 'Bare', 'Line', 'Calm', 'Still', 'True', 'Root', 'Blank', 'One'],
  International: ['Global', 'Atlas', 'Terra', 'Meridian', 'Cosmo', 'Pacific', 'Continental', 'Veritas', 'Sol', 'Via', 'Orbis', 'Trans'],
  'Short and catchy': ['Zest', 'Snap', 'Blink', 'Buzz', 'Pop', 'Vibe', 'Fizz', 'Dash', 'Mint', 'Zoom', 'Hype', 'Loop'],
  Classic: ['Heritage', 'Regent', 'Royal', 'Standard', 'Crown', 'Union', 'Oldtown', 'Harbor', 'Guild', 'Liberty', 'Beacon', 'Grand'],
  Sophisticated: ['Savile', 'Estelle', 'Montclair', 'Astor', 'Avery', 'Kensington', 'Sloane', 'Palais', 'Verona', 'Linden', 'Huxley', 'Valen'],
  Futuristic: ['Aether', 'Quantum', 'Hyper', 'Ion', 'Astro', 'Lumen', 'Nebula', 'Cyber', 'Orbit', 'Helios', 'Vortex', 'Vector'],
  Trendy: ['Hype', 'Aura', 'Vibe', 'Wave', 'Lush', 'Chic', 'Glow', 'Bold', 'Fresh', 'Swoon', 'Drip', 'Spark'],
};

const STYLE_BRAND_SUFFIXES: Record<NamingStyle, string[]> = {
  Luxury: ['Maison', 'Atelier', 'Reserve', 'Privé', 'House', 'Collection'],
  Premium: ['Select', 'Group', 'Reserve', 'Partners', 'Co.', 'Collective'],
  Elegant: ['Atelier', 'Studio', 'House', 'Gallery', 'Boutique', 'Line'],
  Modern: ['Labs', 'Hub', 'Works', 'Studio', 'Co.', 'Space'],
  Professional: ['Advisory', 'Group', 'Partners', 'Associates', 'Solutions', 'Holdings'],
  Creative: ['Studio', 'Foundry', 'Collective', 'Workshop', 'Press', 'Lab'],
  Unique: ['Collective', 'House', 'Works', 'Guild', 'Co.', 'District'],
  Minimalist: ['Studio', 'Form', 'Co.', 'Supply', 'Objects', 'Goods'],
  International: ['Global', 'Group', 'International', 'Trade', 'Ventures', 'Network'],
  'Short and catchy': ['Co', 'Box', 'Spot', 'Lab', 'Go', 'Now'],
  Classic: ['& Co.', 'Sons', 'House', 'Guild', 'Trading', 'Company'],
  Sophisticated: ['& Partners', 'Atelier', 'House', 'Circle', 'Society', 'Bureau'],
  Futuristic: ['Systems', 'Labs', 'Dynamics', 'Tech', 'AI', 'Networks'],
  Trendy: ['Club', 'Collective', 'Studio', 'Edit', 'Drop', 'Co.'],
};

// Pronounceable phonetic syllables for coined brandable words
const ONSETS = [
  'b', 'c', 'd', 'f', 'g', 'h', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'w', 'z',
  'bl', 'br', 'cl', 'cr', 'fl', 'fr', 'gl', 'gr', 'pl', 'pr', 'sl', 'tr', 'vel', 'mar', 'sol', 'ver', 'lum', 'kor', 'nov', 'zen', 'avi',
];
const NUCLEI = ['a', 'e', 'i', 'o', 'u', 'ae', 'ia', 'io', 'ou'];
const CODA_ENDINGS = [
  'ra', 'la', 'na', 'va', 'ta', 'sa', 'za', 'ma', 'ka',
  'ora', 'ia', 'ella', 'iva', 'ara', 'eo', 'is', 'on', 'um', 'ix', 'yx', 'ia', 'ly', 'ify', 'iq',
];

const KEYWORD_ENDINGS = ['a', 'o', 'ia', 'ora', 'ella', 'ify', 'ly', 'va', 'is', 'ara', 'ux', 'ex'];

const DESCRIPTION_TEMPLATES: Record<NamingStyle, string[]> = {
  Luxury: [
    'An opulent {industry} identity crafted for high-end clientele seeking exclusivity and prestige.',
    'A distinguished {industry} brand evocative of bespoke craftsmanship and timeless status.',
  ],
  Premium: [
    'A high-trust {industry} name built to command strong margins and elevated customer expectations.',
    'A refined {industry} identity signaling superior quality and dependable excellence.',
  ],
  Elegant: [
    'A graceful, poised {industry} brand with soft phonetics and enduring visual appeal.',
    'An understated {industry} name that balances beauty, calm authority, and sophistication.',
  ],
  Modern: [
    'A crisp, contemporary {industry} brand built for digital-first audiences and fast growth.',
    'A clean, forward-looking {industry} identity ready for apps, packaging, and modern commerce.',
  ],
  Professional: [
    'An authoritative {industry} brand designed to inspire immediate B2B and client confidence.',
    'A credible, structured {industry} name tailored for established firms and growing teams.',
  ],
  Creative: [
    'An imaginative {industry} identity packed with personality, storytelling, and artistic flair.',
    'An expressive {industry} brand designed to stand out memorably in crowded marketplaces.',
  ],
  Unique: [
    'A distinctive, low-competition {industry} name crafted to own a memorable category space.',
    'An original {industry} identity balancing unexpected character with effortless pronunciation.',
  ],
  Minimalist: [
    'A stripped-back, essential {industry} name focused on clarity, calm, and clean typography.',
    'A concise {industry} brand that communicates effortless confidence in very few syllables.',
  ],
  International: [
    'A borderless {industry} name easy to spell, pronounce, and scale across global markets.',
    'A versatile {industry} identity engineered for cross-regional recognition and expansion.',
  ],
  'Short and catchy': [
    'A snappy, high-recall {industry} name made to stick after a single glance.',
    'An energetic, compact {industry} identity ideal for viral word-of-mouth and social handles.',
  ],
  Classic: [
    'A heritage-inspired {industry} brand evoking reliability, tradition, and lasting trust.',
    'A timeless {industry} name built to feel established from day one.',
  ],
  Sophisticated: [
    'A worldly, cultured {industry} identity curated for discerning modern buyers.',
    'An articulate, polished {industry} brand with editorial poise and quiet confidence.',
  ],
  Futuristic: [
    'A visionary {industry} name signaling innovation, speed, and next-generation ambition.',
    'A sleek, forward-edge {industry} brand crafted for ambitious pioneers and disruptors.',
  ],
  Trendy: [
    'A vibrant, culture-forward {industry} identity primed for social buzz and modern lifestyle appeal.',
    'A fresh, stylish {industry} name designed to resonate strongly with today’s trendsetters.',
  ],
};

function sanitizeWord(raw: string): string {
  return raw.replace(/[^a-zA-Z]/g, '');
}

function titleCase(word: string): string {
  if (!word) return '';
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

function hasOffensiveWord(text: string): boolean {
  const lower = text.toLowerCase();
  const parts = lower.split(/[^a-z]+/).filter(Boolean);
  return parts.some((p) => OFFENSIVE_BLOCKLIST.has(p));
}

export function isPronounceableBrandName(name: string): boolean {
  const cleaned = name.trim();
  if (cleaned.length < 3 || cleaned.length > 28) return false;
  if (hasOffensiveWord(cleaned)) return false;

  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length > 4) return false;

  for (const w of words) {
    const letters = w
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z]/g, '')
      .toLowerCase();
    if (!letters) continue;
    // Skip short legal suffixes
    if (['llc', 'inc', 'co', 'ai', 'hq', 'io'].includes(letters)) continue;
    if (!/[aeiouy]/.test(letters)) return false;
    // Reject 4+ consecutive consonants (hard to pronounce)
    if (/[bcdfghjklmnpqrstvwxz]{4,}/.test(letters)) return false;
    // Reject 3+ consecutive vowels (clunky pronunciation like "iaella")
    if (/[aeiou]{3,}/.test(letters)) return false;
    // Reject 3+ identical characters in a row
    if (/(.)\1\1/.test(letters)) return false;
  }
  return true;
}

function stripAccents(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function normalizeNameKey(name: string): string {
  return stripAccents(name).toLowerCase().replace(/[^a-z0-9]/g, '');
}

function toHandle(name: string): string {
  const slug = stripAccents(name).toLowerCase().replace(/[^a-z0-9]/g, '');
  return `@${slug || 'brand'}`;
}

function toDomainSlug(name: string): string {
  return stripAccents(name).toLowerCase().replace(/[^a-z0-9]/g, '') || 'brand';
}

function createHashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function coinBrandableWord(rng: () => number, keywordRoot?: string): string {
  if (keywordRoot && keywordRoot.length >= 3 && rng() < 0.45) {
    const stem = keywordRoot.slice(0, Math.min(5, keywordRoot.length)).toLowerCase();
    const ending = KEYWORD_ENDINGS[Math.floor(rng() * KEYWORD_ENDINGS.length)];
    // Smooth vowel/consonant junction
    const stemEndsVowel = /[aeiou]$/.test(stem);
    const endingStartsVowel = /^[aeiou]/.test(ending);
    const merged =
      stemEndsVowel && endingStartsVowel
        ? stem.replace(/[aeiou]+$/, '') + ending
        : !stemEndsVowel && !endingStartsVowel
        ? `${stem}a${ending}`
        : `${stem}${ending}`;
    return titleCase(merged);
  }

  const onset = ONSETS[Math.floor(rng() * ONSETS.length)];
  const nucleus = NUCLEI[Math.floor(rng() * NUCLEI.length)];
  const coda = CODA_ENDINGS[Math.floor(rng() * CODA_ENDINGS.length)];
  // Avoid double/triple vowel collisions across syllable boundaries
  const base = /[aeiou]$/.test(onset) ? onset : `${onset}${nucleus}`;
  const full = /[aeiou]$/.test(base) && /^[aeiou]/.test(coda)
    ? `${base.replace(/[aeiou]+$/, '')}${coda}`
    : `${base}${coda}`;
  return titleCase(full);
}

function getIndustryWords(industry: string): string[] {
  const exact = INDUSTRY_LEXICON[industry];
  if (exact) return exact;
  const tokens = industry
    .split(/[\s,/&-]+/)
    .map(sanitizeWord)
    .filter((w) => w.length >= 3 && !hasOffensiveWord(w))
    .map(titleCase);
  return [...tokens, ...INDUSTRY_LEXICON['General businesses']];
}

export interface GenerateBusinessBrandsParams {
  keywords: string;
  industry: string;
  style: NamingStyle | 'All';
  quantity: number;
  businessType?: string;
  sessionBatchIndex?: number;
  excludeNormalizedNames?: Set<string>;
}

export function generateBusinessBrands(
  params: GenerateBusinessBrandsParams
): GeneratedBusinessBrand[] {
  const rawKeywords = params.keywords
    .split(/[\s,;|]+/)
    .map(sanitizeWord)
    .filter((w) => w.length >= 2 && !hasOffensiveWord(w))
    .map(titleCase);

  const uniqueKeywords = Array.from(new Set(rawKeywords));
  const industryLabel = params.industry.trim() || 'General businesses';
  const industryPool = getIndustryWords(industryLabel);
  const typeSuffix = params.businessType?.trim() ? ` ${params.businessType.trim()}` : '';

  const activeStyles: NamingStyle[] =
    params.style === 'All' ? [...NAMING_STYLES] : [params.style];

  const batchIndex = Math.max(0, params.sessionBatchIndex ?? 0);
  const seedKey = `${uniqueKeywords.join('-')}|${industryLabel}|${params.style}|${params.businessType || ''}|${batchIndex}`;
  const rng = mulberry32(createHashSeed(seedKey));

  const seenNormalized = new Set<string>(params.excludeNormalizedNames ?? []);
  const results: GeneratedBusinessBrand[] = [];
  const targetCount = Math.max(1, Math.min(500, Math.round(params.quantity || 20)));

  let attempts = 0;
  const maxAttempts = targetCount * 40 + 400;

  while (results.length < targetCount && attempts < maxAttempts) {
    attempts++;
    const style = activeStyles[(results.length + attempts) % activeStyles.length];
    const modPool = STYLE_MODIFIERS[style];
    const sufPool = STYLE_BRAND_SUFFIXES[style];

    const kw1 =
      uniqueKeywords.length > 0 ? uniqueKeywords[Math.floor(rng() * uniqueKeywords.length)] : '';
    const kw2 =
      uniqueKeywords.length > 1 ? uniqueKeywords[Math.floor(rng() * uniqueKeywords.length)] : '';
    const mod = modPool[Math.floor(rng() * modPool.length)];
    const indWord = industryPool[Math.floor(rng() * industryPool.length)];
    const suf = sufPool[Math.floor(rng() * sufPool.length)];

    const patternRoll = Math.floor(rng() * 10);
    let candidate = '';

    switch (patternRoll) {
      case 0:
        // Keyword + Industry noun
        candidate = kw1 ? `${kw1} ${indWord}` : `${mod} ${indWord}`;
        break;
      case 1:
        // Style modifier + Keyword
        candidate = kw1 ? `${mod} ${kw1}` : `${mod} ${suf}`;
        break;
      case 2:
        // Coined brandable word + Industry or Suffix
        candidate = `${coinBrandableWord(rng, kw1)} ${rng() < 0.55 ? indWord : suf}`;
        break;
      case 3:
        // Single strong coined brandable word (with optional keyword stem)
        candidate = coinBrandableWord(rng, kw1);
        break;
      case 4:
        // Keyword + Brand Suffix
        candidate = kw1 ? `${kw1} ${suf}` : `${indWord} ${suf}`;
        break;
      case 5:
        // Two-keyword pairing or Modifier + Coined word
        candidate =
          kw1 && kw2 && kw1 !== kw2
            ? `${kw1} & ${kw2}`
            : `${mod} ${coinBrandableWord(rng)}`;
        break;
      case 6:
        // Alliterative pairing or Editorial "The / Maison / Atelier" lockup
        candidate = kw1
          ? `${rng() < 0.5 ? 'Atelier' : 'Studio'} ${kw1}`
          : `${mod} & ${indWord}`;
        break;
      case 7:
        // Industry anchor + modifier
        candidate = `${indWord} ${mod}`;
        break;
      case 8:
        // Short two-syllable fusion / coined word + short tag
        candidate =
          style === 'Short and catchy' || style === 'Minimalist'
            ? coinBrandableWord(rng, kw1)
            : `${coinBrandableWord(rng)} ${kw1 || indWord}`;
        break;
      default:
        // Prefix/Coined + Industry
        candidate = `${mod} ${indWord}${kw1 && rng() < 0.3 ? ` ${kw1}` : ''}`;
        break;
    }

    if (typeSuffix && rng() < 0.35 && candidate.split(' ').length <= 2) {
      candidate = `${candidate}${typeSuffix}`;
    }

    candidate = candidate.replace(/\s+/g, ' ').trim();

    if (!isPronounceableBrandName(candidate)) continue;

    const norm = normalizeNameKey(candidate);
    if (!norm || seenNormalized.has(norm)) continue;

    seenNormalized.add(norm);
    const descPool = DESCRIPTION_TEMPLATES[style];
    const descTemplate = descPool[Math.floor(rng() * descPool.length)];
    const description = descTemplate.replace('{industry}', industryLabel.toLowerCase());

    results.push({
      id: `bn_${batchIndex}_${results.length}_${norm.slice(0, 10)}`,
      name: candidate,
      description,
      style,
      handle: toHandle(candidate),
      domainSlug: toDomainSlug(candidate),
    });
  }

  return results;
}
