import type {
  CalendarContentType,
  CalendarPlatform,
  HashtagGroupsResult,
  InstagramCaptionStyle,
  PostIdeaPillar,
  PostIdeaSuggestion,
  SocialBioStyle,
  SocialCalendarPost,
  TikTokCaptionStyle,
  UsernameStyle,
} from '../types/social';

export interface PlatformLimitSpec {
  id: string;
  label: string;
  maxChars: number;
  recommendedChars?: number;
  note: string;
}

export const SOCIAL_PLATFORM_LIMITS: Record<string, PlatformLimitSpec> = {
  instagramCaption: {
    id: 'instagramCaption',
    label: 'Instagram Caption',
    maxChars: 2200,
    recommendedChars: 125,
    note: 'First ~125 characters appear before "...more". Max 2,200 chars.',
  },
  tiktokCaption: {
    id: 'tiktokCaption',
    label: 'TikTok Caption',
    maxChars: 2200,
    recommendedChars: 150,
    note: 'First ~80–150 chars display cleanly above the video overlay.',
  },
  youtubeDescription: {
    id: 'youtubeDescription',
    label: 'YouTube Description',
    maxChars: 5000,
    recommendedChars: 200,
    note: 'First ~150–200 chars appear above "Show more". Max 5,000 chars.',
  },
  tiktokBio: {
    id: 'tiktokBio',
    label: 'TikTok Bio',
    maxChars: 80,
    note: 'TikTok allows up to 80 characters in a profile bio.',
  },
  facebookBio: {
    id: 'facebookBio',
    label: 'Facebook Bio',
    maxChars: 101,
    note: 'Facebook profile intro bio limit is 101 characters.',
  },
  instagramBio: {
    id: 'instagramBio',
    label: 'Instagram Bio',
    maxChars: 150,
    note: 'Instagram profile bio limit is 150 characters.',
  },
  twitterBio: {
    id: 'twitterBio',
    label: 'X / Twitter Bio',
    maxChars: 160,
    note: 'X / Twitter profile bio limit is 160 characters.',
  },
  linkedinBio: {
    id: 'linkedinBio',
    label: 'LinkedIn Headline',
    maxChars: 220,
    note: 'LinkedIn headline limit is 220 characters.',
  },
  youtubeBio: {
    id: 'youtubeBio',
    label: 'YouTube Channel About',
    maxChars: 1000,
    note: 'YouTube channel description supports up to 1,000 characters.',
  },
  xPost: {
    id: 'xPost',
    label: 'X / Twitter Post',
    maxChars: 280,
    note: 'Standard X post limit is 280 characters.',
  },
  threadsPost: {
    id: 'threadsPost',
    label: 'Threads Post',
    maxChars: 500,
    note: 'Threads post limit is 500 characters.',
  },
  linkedinPost: {
    id: 'linkedinPost',
    label: 'LinkedIn Post',
    maxChars: 3000,
    note: 'LinkedIn posts allow up to 3,000 characters.',
  },
};

export function evaluatePlatformLimit(text: string, limitKey: keyof typeof SOCIAL_PLATFORM_LIMITS): {
  length: number;
  maxChars: number;
  remaining: number;
  overLimit: boolean;
  percentUsed: number;
  label: string;
} {
  const spec = SOCIAL_PLATFORM_LIMITS[limitKey] || SOCIAL_PLATFORM_LIMITS.instagramCaption;
  const length = text.length;
  const remaining = spec.maxChars - length;
  return {
    length,
    maxChars: spec.maxChars,
    remaining,
    overLimit: length > spec.maxChars,
    percentUsed: Math.min(100, Math.round((length / spec.maxChars) * 100)),
    label: spec.label,
  };
}

function cleanTopic(raw: string, fallback = 'your latest update'): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  return trimmed || fallback;
}

function toTagToken(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

function extractTopicWords(raw: string): string[] {
  const stop = new Set([
    'a',
    'an',
    'the',
    'and',
    'or',
    'but',
    'for',
    'with',
    'from',
    'into',
    'about',
    'your',
    'my',
    'our',
    'that',
    'this',
    'to',
    'of',
    'in',
    'on',
    'at',
    'by',
  ]);
  return raw
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !stop.has(w));
}

function rotateSlice<T>(items: T[], seed: number, count: number): T[] {
  if (items.length === 0) return [];
  const offset = Math.abs(seed) % items.length;
  const ordered = [...items.slice(offset), ...items.slice(0, offset)];
  return ordered.slice(0, Math.min(count, items.length));
}

export const SOCIAL_EMOJI_GROUPS: Array<{ label: string; emojis: string[] }> = [
  { label: 'Popular', emojis: ['✨', '🔥', '🚀', '💡', '🤍', '🌿', '📸', '🎯'] },
  { label: 'Creator', emojis: ['🎬', '🎙️', '📌', '📝', '👇', '💬', '🔖', '✅'] },
  { label: 'Lifestyle', emojis: ['☕', '🌅', '🌸', '💫', '🎉', '💪', '🌍', '🫶'] },
];

export const COMMON_CTAS: string[] = [
  'Save this post so you can revisit it later.',
  'Drop your thoughts in the comments below.',
  'Share this with someone who needs to see it today.',
  'Follow for more practical breakdowns and updates.',
  'Tap the link in bio to explore the full details.',
  'Which option would you pick? Tell me below.',
];

// ---------------------------------------------------------------------------
// 1. INSTAGRAM CAPTION GENERATOR
// ---------------------------------------------------------------------------
export function generateInstagramCaptions(params: {
  topic: string;
  style: InstagramCaptionStyle;
  includeEmojis: boolean;
  includeCta: boolean;
  ctaText?: string;
  seed?: number;
}): Array<{ id: string; text: string; style: InstagramCaptionStyle }> {
  const topic = cleanTopic(params.topic, 'building something meaningful');
  const seed = params.seed ?? 0;
  const e = (emoji: string) => (params.includeEmojis ? `${emoji} ` : '');
  const eEnd = (emoji: string) => (params.includeEmojis ? ` ${emoji}` : '');
  const cta = params.includeCta
    ? `\n\n${(params.ctaText || COMMON_CTAS[seed % COMMON_CTAS.length]).trim()}`
    : '';

  const templates: Record<InstagramCaptionStyle, string[]> = {
    short: [
      `${e('✨')}Focused on ${topic}.${eEnd('📸')}`,
      `${e('🤍')}Less noise, more ${topic}.${eEnd('🌿')}`,
      `${e('🔥')}Current chapter: ${topic}.`,
      `${e('💡')}Simple reminder around ${topic}.`,
      `${e('📌')}Captured right in the middle of ${topic}.`,
      `${e('⚡')}${topic.charAt(0).toUpperCase() + topic.slice(1)} — built step by step.`,
    ],
    long: [
      `${e('🌿')}A closer look at ${topic}.\n\nMost of the progress happens quietly long before the final snapshot shows up in a feed. Keeping the process steady, intentional, and honest makes all the difference.\n\nTake one small step today and let consistency do the heavy lifting.${eEnd('✨')}`,
      `${e('📝')}Real progress on ${topic} rarely happens all at once.\n\nInstead of waiting for everything to look effortless, we are focusing on the details that actually hold up over time: clear craft, patient iteration, and showing up even on slower days.${eEnd('💡')}`,
      `${e('📸')}Behind this post on ${topic} is a simple goal: make useful work that feels grounded and human.\n\nNotice the pacing, test what resonates with your audience, and refine one piece at a time.${eEnd('🎯')}`,
      `${e('🚀')}Putting ${topic} out into the world with full clarity.\n\nWhen you strip away unnecessary complexity, you leave room for work people genuinely connect with and remember.${eEnd('🤍')}`,
      `${e('☕')}Notes from today’s focus on ${topic}:\n• Keep the message clear from line one\n• Stay consistent with your craft\n• Build for real people, not just algorithms`,
    ],
    funny: [
      `${e('☕')}Me pretending ${topic} didn’t take three tries and two coffees.${eEnd('😅')}`,
      `${e('😂')}Plot twist: ${topic} actually went according to plan today.`,
      `${e('😌')}Step 1: Start ${topic}. Step 2: Overthink it. Step 3: Post anyway.${eEnd('📸')}`,
      `${e('🙃')}My mood right now is 90% ${topic} and 10% hoping nobody notices the outtakes.`,
      `${e('⚡')}Official update on ${topic}: still winging it, just with better lighting.${eEnd('✨')}`,
      `${e('😎')}If ${topic} looks effortless, please respect the chaos that made it possible.`,
    ],
    inspirational: [
      `${e('🌅')}Every big milestone in ${topic} begins with showing up before you feel completely ready.${eEnd('✨')}`,
      `${e('💪')}Small daily discipline with ${topic} quietly builds what sudden bursts of motivation never could.`,
      `${e('🌟')}You do not need perfection to move forward with ${topic} — you only need your next honest step.${eEnd('🌿')}`,
      `${e('🧭')}Stay patient with ${topic}. Seeds take time underground before anything breaks the surface.`,
      `${e('🔥')}Let your focus on ${topic} outlast your doubts.${eEnd('🚀')}`,
      `${e('💫')}Growth looks ordinary while you are living it, and remarkable when you look back at ${topic}.`,
    ],
    professional: [
      `${e('💼')}A concise breakdown on ${topic} — designed to keep quality high and execution clear.`,
      `${e('📊')}Focused this week on ${topic}: practical outcomes, thoughtful design, and consistent delivery.${eEnd('✅')}`,
      `${e('🎯')}Sharing our latest perspective on ${topic}. Clear standards create reliable results.`,
      `${e('📌')}Key takeaway around ${topic}: alignment between strategy and everyday habits beats quick fixes.`,
      `${e('🤝')}Grateful to collaborate and keep raising the bar on ${topic}.${eEnd('✨')}`,
      `${e('📝')}Structured thinking around ${topic} helps teams move faster with fewer mistakes.`,
    ],
    romantic: [
      `${e('🤍')}Golden light, quiet moments, and ${topic} with you.${eEnd('✨')}`,
      `${e('🌸')}Some memories around ${topic} deserve to stay right here forever.`,
      `${e('💫')}Everything feels softer and brighter when ${topic} is shared together.${eEnd('🫶')}`,
      `${e('🌙')}Little chapters like ${topic} turn ordinary days into favorite stories.`,
      `${e('💌')}Here is to slow mornings, warm smiles, and ${topic}.${eEnd('🤍')}`,
      `${e('🌿')}The best view is always the one built around ${topic} side by side.`,
    ],
    aesthetic: [
      `${e('🌿')}quiet tones · ${topic.toLowerCase()} · slow moments${eEnd('✨')}`,
      `${e('🕯️')}soft light & thoughtful ${topic.toLowerCase()}${eEnd('🤍')}`,
      `${e('🎞️')}framed in calm: ${topic.toLowerCase()}.`,
      `${e('☁️')}minimal clutter, intentional ${topic.toLowerCase()}${eEnd('🌾')}`,
      `${e('🍵')}morning stillness and ${topic.toLowerCase()} in frame.`,
      `${e('✨')}details worth noticing — ${topic.toLowerCase()}.`,
    ],
  };

  const chosen = rotateSlice(templates[params.style], seed, 5);
  return chosen.map((body, idx) => ({
    id: `ig_${params.style}_${seed}_${idx}`,
    style: params.style,
    text: `${body}${cta}`.trim(),
  }));
}

// ---------------------------------------------------------------------------
// 2. TIKTOK CAPTION GENERATOR
// ---------------------------------------------------------------------------
export function generateTikTokCaptions(params: {
  topic: string;
  style: TikTokCaptionStyle;
  includeEmojis: boolean;
  ctaText?: string;
  seed?: number;
}): {
  captions: Array<{ id: string; text: string; style: TikTokCaptionStyle }>;
  suggestedHashtags: string[];
} {
  const topic = cleanTopic(params.topic, 'this quick tip');
  const seed = params.seed ?? 0;
  const e = (emoji: string) => (params.includeEmojis ? `${emoji} ` : '');
  const eEnd = (emoji: string) => (params.includeEmojis ? ` ${emoji}` : '');
  const ctaSuffix = params.ctaText?.trim() ? ` ${params.ctaText.trim()}` : '';

  const templates: Record<TikTokCaptionStyle, string[]> = {
    funny: [
      `${e('💀')}Nobody asked, yet here is ${topic} in 15 seconds.${ctaSuffix}`,
      `${e('😂')}Wait till the end for how ${topic} actually turned out.${ctaSuffix}`,
      `${e('🙃')}My brain at 2am: let’s try ${topic} right now.${ctaSuffix}`,
      `${e('☕')}Trying ${topic} so you don’t have to make the same mistake.${eEnd('😅')}${ctaSuffix}`,
      `${e('😭')}Why did nobody warn me about ${topic} sooner?${ctaSuffix}`,
      `${e('⚡')}Expectation vs reality when doing ${topic}.${ctaSuffix}`,
    ],
    trendy: [
      `${e('✨')}POV: you finally figured out ${topic}.${ctaSuffix}`,
      `${e('🔥')}Save this before you try ${topic} next time.${ctaSuffix}`,
      `${e('🎬')}Mini breakdown of ${topic} — clean and fast.${ctaSuffix}`,
      `${e('👀')}Keep watching if ${topic} has been on your list.${ctaSuffix}`,
      `${e('💫')}The easiest way to approach ${topic} right now.${ctaSuffix}`,
      `${e('📌')}Real talk about ${topic} in under 30 seconds.${ctaSuffix}`,
    ],
    educational: [
      `${e('💡')}3 quick things to know about ${topic}.${ctaSuffix}`,
      `${e('📝')}How to handle ${topic} step by step (save for later).${ctaSuffix}`,
      `${e('🎯')}One simple fix that improves ${topic} immediately.${ctaSuffix}`,
      `${e('📚')}Beginner-friendly guide to ${topic} — no fluff.${ctaSuffix}`,
      `${e('✅')}Stop skipping this step when working on ${topic}.${ctaSuffix}`,
      `${e('🔍')}Watch how ${topic} works when broken into small steps.${ctaSuffix}`,
    ],
    promotional: [
      `${e('🚀')}Meet a simpler way to handle ${topic}.${ctaSuffix}`,
      `${e('✨')}Built for anyone serious about ${topic} — check our profile link.${ctaSuffix}`,
      `${e('🛍️')}Here’s how ${topic} looks in real use today.${ctaSuffix}`,
      `${e('💼')}Upgrade your workflow around ${topic} in minutes.${ctaSuffix}`,
      `${e('🔥')}What changed once we simplified ${topic}.${ctaSuffix}`,
      `${e('📌')}Ready to try ${topic} for yourself? Details on our page.${ctaSuffix}`,
    ],
    storytelling: [
      `${e('🎙️')}Storytime: how ${topic} completely shifted my routine.${ctaSuffix}`,
      `${e('🌿')}A quick behind-the-scenes look at ${topic}.${ctaSuffix}`,
      `${e('📖')}How ${topic} started vs where it stands today.${ctaSuffix}`,
      `${e('💬')}The honest moment that kicked off ${topic}.${ctaSuffix}`,
      `${e('✨')}Day one of trying ${topic} — let’s see what works.${ctaSuffix}`,
      `${e('🎬')}Part 1 of documenting ${topic} from scratch.${ctaSuffix}`,
    ],
  };

  const words = extractTopicWords(topic).slice(0, 4);
  const compound = words.slice(0, 2).join('');
  const rawTags = [
    ...words.map((w) => `#${toTagToken(w)}`),
    compound ? `#${compound}` : '',
    params.style === 'educational'
      ? '#learnontiktok'
      : params.style === 'funny'
        ? '#relatable'
        : params.style === 'storytelling'
          ? '#storytime'
          : '#creatornotes',
    '#tiktoktips',
    '#contentcreator',
    '#dailyworkflow',
  ].filter((t) => t.length > 1);

  const uniqueHashtags = Array.from(new Set(rawTags)).slice(0, 8);

  return {
    captions: rotateSlice(templates[params.style], seed, 5).map((text, idx) => ({
      id: `tt_${params.style}_${seed}_${idx}`,
      style: params.style,
      text: text.trim(),
    })),
    suggestedHashtags: uniqueHashtags,
  };
}

// ---------------------------------------------------------------------------
// 3. YOUTUBE DESCRIPTION GENERATOR
// ---------------------------------------------------------------------------
export function generateYouTubeDescription(params: {
  title: string;
  topic: string;
  channelName?: string;
  timestamps?: string;
  links?: string;
  cta?: string;
  mode: 'short' | 'detailed';
}): string {
  const title = cleanTopic(params.title, 'Untitled Video');
  const topic = cleanTopic(params.topic, title);
  const channel = params.channelName?.trim();
  const timestamps = params.timestamps?.trim();
  const links = params.links?.trim();
  const cta =
    params.cta?.trim() ||
    `If this walkthrough on ${title} helped you, subscribe${channel ? ` to ${channel}` : ''} and share your thoughts in the comments.`;

  const words = extractTopicWords(`${title} ${topic}`).slice(0, 4);
  const tags = Array.from(new Set(words.map((w) => `#${toTagToken(w)}`).filter((t) => t.length > 2))).slice(0, 4);
  if (tags.length === 0) tags.push('#youtube', '#guide', '#tutorial');

  if (params.mode === 'short') {
    const blocks = [
      `${title} — ${topic}.`,
      timestamps ? `TIMESTAMPS\n${timestamps}` : '',
      links ? `LINKS\n${links}` : '',
      cta,
      tags.join(' '),
    ].filter(Boolean);
    return blocks.join('\n\n').slice(0, 5000);
  }

  const summaryBlock = [
    `In this video${channel ? ` on ${channel}` : ''}, we walk through ${title}.`,
    topic !== title ? `Topic focus: ${topic}` : '',
    `What you'll take away:\n• Clear step-by-step context around ${words.slice(0, 3).join(', ') || title}\n• Practical examples you can apply right away`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const sections: string[] = [
    `${title.toUpperCase()}`,
    summaryBlock,
  ];

  if (timestamps) {
    sections.push(`TIMESTAMPS\n${timestamps}`);
  } else {
    sections.push(
      `TIMESTAMPS (Edit with your actual video times)\n00:00 Introduction & Overview\n01:15 Core Walkthrough\n04:00 Key Takeaways & Next Steps`
    );
  }

  if (links) {
    sections.push(`IMPORTANT LINKS & RESOURCES\n${links}`);
  }

  sections.push(`NEXT STEPS\n${cta}`);
  sections.push(tags.join(' '));

  return sections.join('\n\n').slice(0, 5000);
}

// ---------------------------------------------------------------------------
// 4. SOCIAL MEDIA HASHTAG GENERATOR
// ---------------------------------------------------------------------------
export function generateSocialHashtags(params: {
  topic: string;
  platform: 'Instagram' | 'TikTok' | 'YouTube';
  seed?: number;
}): HashtagGroupsResult & { recommendedMix: string[]; guidance: string } {
  const seed = params.seed ?? 0;
  const tokens = extractTopicWords(params.topic);
  const primary = tokens[0] || 'creator';
  const secondary = tokens[1] || 'daily';
  const joined = tokens.slice(0, 2).join('') || primary;

  const broadPool = [
    `#${primary}`,
    `#${joined}`,
    '#contentcreator',
    '#socialmedia',
    '#creativelife',
    '#digitalcraft',
    '#dailyinspiration',
    '#learnandgrow',
    '#behindthescenes',
    '#communityfirst',
  ];

  const nichePool = [
    `#${primary}tips`,
    `#${primary}community`,
    `#${primary}guide`,
    `#${primary}workflow`,
    `#${primary}notes`,
    `#${secondary}${primary}`,
    `#${joined}ideas`,
    `#${primary}studio`,
    `#${primary}lovers`,
    `#${primary}habits`,
  ];

  const platformPool: Record<'Instagram' | 'TikTok' | 'YouTube', string[]> = {
    Instagram: [
      `#${joined}ig`,
      `#${primary}reels`,
      `#${primary}carousel`,
      '#igcreators',
      '#visualstorytelling',
      `#explore${primary}`,
      `#${primary}journal`,
      '#saveforlater',
    ],
    TikTok: [
      `#${primary}tok`,
      `#${joined}tok`,
      '#learnontiktok',
      '#tiktokguide',
      '#shortformvideo',
      `#watch${primary}`,
      '#creatorpov',
      '#quickhowto',
    ],
    YouTube: [
      `#${primary}tutorial`,
      `#${joined}explained`,
      '#youtubeshorts',
      '#youtubecreator',
      `#${primary}walkthrough`,
      '#videoguide',
      '#stepbystep',
      `#${primary}channel`,
    ],
  };

  const specificPool = Array.from(
    new Set([
      ...platformPool[params.platform],
      ...tokens.map((t) => `#${t}basics`),
      ...tokens.map((t) => `#${t}checklist`),
    ])
  ).filter((t) => t.length > 2 && t.length <= 42);

  const broad = Array.from(new Set(rotateSlice(broadPool, seed, 8)));
  const niche = Array.from(new Set(rotateSlice(nichePool, seed, 8)));
  const specific = Array.from(new Set(rotateSlice(specificPool, seed, 8)));

  const mixCount =
    params.platform === 'YouTube'
      ? { broad: 1, niche: 2, specific: 2 }
      : params.platform === 'TikTok'
        ? { broad: 2, niche: 2, specific: 2 }
        : { broad: 3, niche: 4, specific: 4 };

  const recommendedMix = Array.from(
    new Set([
      ...broad.slice(0, mixCount.broad),
      ...niche.slice(0, mixCount.niche),
      ...specific.slice(0, mixCount.specific),
    ])
  );

  const guidance =
    params.platform === 'Instagram'
      ? 'Recommended Instagram mix: 5–12 focused tags balancing broad discovery with niche relevance.'
      : params.platform === 'TikTok'
        ? 'Recommended TikTok mix: 3–6 concise tags so your caption stays scannable.'
        : 'Recommended YouTube mix: 3–5 accurate topic tags placed at the bottom of your description.';

  return { broad, niche, specific, recommendedMix, guidance };
}

// ---------------------------------------------------------------------------
// 5. SOCIAL MEDIA BIO GENERATOR
// ---------------------------------------------------------------------------
export function generateSocialBios(params: {
  name: string;
  profession: string;
  interests: string;
  business: string;
  personality: string;
  style: SocialBioStyle;
  maxChars: number;
  seed?: number;
}): Array<{ id: string; text: string; length: number; overLimit: boolean }> {
  const name = params.name.trim();
  const profession = params.profession.trim() || 'Creator';
  const interests = params.interests.trim();
  const business = params.business.trim();
  const personality = params.personality.trim();
  const seed = params.seed ?? 0;

  const who = name ? `${name} · ${profession}` : profession;
  const brandLine = business ? `${business}` : profession;
  const interestPart = interests ? `into ${interests}` : '';
  const vibePart = personality ? `${personality}` : '';

  const candidatesByStyle: Record<SocialBioStyle, string[]> = {
    professional: [
      `${who}${business ? ` at ${business}` : ''}.${interests ? ` Focused on ${interests}.` : ''}`,
      `${profession}${business ? ` | ${business}` : ''}\n${interests ? `Work & focus: ${interests}` : 'Practical ideas & updates.'}`,
      `${name ? `${name} — ` : ''}${profession}.${vibePart ? ` ${vibePart}.` : ''}${business ? ` Building ${business}.` : ''}`,
      `${brandLine}${interests ? ` · ${interests}` : ''}\nClear work, useful resources & updates below.`,
      `${profession} helping people with ${interests || business || 'practical solutions'}.`,
    ],
    creative: [
      `${name ? `${name} | ` : ''}${profession} sketching ideas${interestPart ? ` & ${interests}` : ''}.${vibePart ? ` ${vibePart}.` : ''}`,
      `Making ${business || interests || 'new ideas'} feel tangible.\n${who}`,
      `${profession} by day, collector of ${interests || 'good stories'} always.${vibePart ? ` (${vibePart})` : ''}`,
      `${business ? `${business} · ` : ''}${profession} turning curiosity into craft.`,
      `${who}\nExperiments, visuals & notes on ${interests || 'creative work'}.`,
    ],
    funny: [
      `${who}. Probably thinking about ${interests || 'coffee'} right now.${vibePart ? ` ${vibePart}.` : ''}`,
      `${profession}${business ? ` @ ${business}` : ''}. Powered by curiosity and snacks.`,
      `${name ? `${name}: ` : ''}${profession} with too many tabs open${interests ? ` about ${interests}` : ''}.`,
      `Doing ${business || profession} seriously, taking myself less seriously.`,
      `${vibePart ? `${vibePart}. ` : ''}${profession} figuring it out in real time.`,
    ],
    aesthetic: [
      `${name ? `${name.toLowerCase()} · ` : ''}${profession.toLowerCase()}${interests ? ` · ${interests.toLowerCase()}` : ''}`,
      `slow craft & ${business || profession.toLowerCase()}${vibePart ? `\n${vibePart.toLowerCase()}` : ''}`,
      `${profession.toLowerCase()}${business ? ` at ${business.toLowerCase()}` : ''}\nnotes on ${interests.toLowerCase() || 'everyday design'}`,
      `quietly building ${business || interests || 'good things'}`,
      `${name ? `${name} / ` : ''}${profession.toLowerCase()} · ${interests.toLowerCase() || 'stories & light'}`,
    ],
    minimalist: [
      `${who}${business ? ` · ${business}` : ''}`,
      `${profession}${interests ? ` — ${interests}` : ''}`,
      `${name || profession}. ${business || interests || 'Less, better.'}`,
      `${business || who}`,
      `${profession}. ${vibePart || interests || 'Creating & sharing.'}`,
    ],
    business: [
      `${business || profession}${name ? ` | Led by ${name}` : ''}\n${interests ? `Specializing in ${interests}.` : 'Practical solutions for modern customers.'}`,
      `${brandLine} — ${profession}\nHelpful resources, updates & inquiries below.`,
      `${business ? `${business}: ` : ''}${interests || profession}.${vibePart ? ` ${vibePart}.` : ''} Link below.`,
      `Serving clients with ${interests || profession}${business ? ` at ${business}` : ''}.`,
      `${who} · ${business || 'Official Page'} · Inquiries welcome.`,
    ],
  };

  const fitBio = (text: string): string => {
    const clean = text.replace(/\n{3,}/g, '\n\n').trim();
    if (clean.length <= params.maxChars) return clean;
    const clipped = clean.slice(0, Math.max(20, params.maxChars - 1)).trim();
    const lastSpace = clipped.lastIndexOf(' ');
    if (lastSpace > params.maxChars * 0.6) {
      return clipped.slice(0, lastSpace).replace(/[.,;:\-·]+$/, '').trim();
    }
    return clipped;
  };

  const pool = rotateSlice(candidatesByStyle[params.style], seed, 5);
  return pool.map((raw, idx) => {
    const fitted = fitBio(raw);
    return {
      id: `bio_${params.style}_${seed}_${idx}`,
      text: fitted,
      length: fitted.length,
      overLimit: fitted.length > params.maxChars,
    };
  });
}

// ---------------------------------------------------------------------------
// 6. USERNAME GENERATOR
// ---------------------------------------------------------------------------
export function generateUsernames(params: {
  name: string;
  keyword: string;
  niche: string;
  style: UsernameStyle;
  includeDots?: boolean;
  includeUnderscores?: boolean;
  includeNumbers?: boolean;
  seed?: number;
}): Array<{ handle: string; style: UsernameStyle }> {
  const seed = params.seed ?? 0;
  const cleanPart = (v: string) =>
    v
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 14);

  const nameTokens = params.name
    .toLowerCase()
    .split(/\s+/)
    .map(cleanPart)
    .filter(Boolean);
  const first = nameTokens[0] || cleanPart(params.keyword) || 'nova';
  const last = nameTokens[1] || '';
  const kw = cleanPart(params.keyword) || cleanPart(params.niche) || 'studio';
  const niche = cleanPart(params.niche) || kw;

  const sepDot = params.includeDots ? '.' : '';
  const sepUnder = params.includeUnderscores ? '_' : '';
  const primarySep = sepDot || sepUnder || '';
  const numTag = String(((seed * 17 + 24) % 89) + 10);

  const rawByStyle: Record<UsernameStyle, string[]> = {
    short: [
      `${first}${kw.slice(0, 4)}`,
      `${first.slice(0, 4)}${niche.slice(0, 4)}`,
      `by${first}`,
      `hey${first}`,
      `${first}hq`,
      `${kw}${first.slice(0, 3)}`,
      `${first}${last.slice(0, 2) || 'co'}`,
      `go${kw}`,
      `its${first}`,
      `${first}x`,
    ],
    aesthetic: [
      `${first}${primarySep || '.'}muse`,
      `soft${primarySep}${kw}`,
      `${first}atelier`,
      `${niche}diaries`,
      `purely${primarySep}${first}`,
      `quiet${primarySep}${kw}`,
      `${first}inbloom`,
      `velvet${primarySep}${niche}`,
      `${first}journal`,
      `linen${primarySep}${first}`,
    ],
    professional: [
      `${first}${last ? `${sepDot || '.'}${last}` : `${sepDot || '.'}${kw}`}`,
      `${first}${niche}pro`,
      `${first}${sepUnder || '_'}official`,
      `${kw}with${first}`,
      `the${first}${last || kw}`,
      `${first}advisory`,
      `meet${first}${last}`,
      `${first}works`,
      `${niche}by${first}`,
      `${first}consult`,
    ],
    creative: [
      `${first}creates`,
      `craftby${first}`,
      `${kw}spark`,
      `${first}sketchbook`,
      `pixel${primarySep}${kw}`,
      `madeby${first}`,
      `${first}vibes`,
      `${niche}remix`,
      `storyof${first}`,
      `${first}canvas`,
    ],
    business: [
      `${kw}hub`,
      `${first}${kw}co`,
      `${niche}collective`,
      `${kw}supply`,
      `shop${first}${kw}`,
      `${kw}works`,
      `${niche}partners`,
      `${first}brand`,
      `use${kw}`,
      `${kw}direct`,
    ],
    catchy: [
      `daily${first}`,
      `hello${kw}`,
      `simply${first}`,
      `vivid${kw}`,
      `${first}onair`,
      `real${first}${kw}`,
      `nextlevel${kw}`,
      `${kw}pulse`,
      `just${first}`,
      `${first}now`,
    ],
  };

  let pool = [...rawByStyle[params.style]];
  if (params.includeNumbers) {
    pool = [
      ...pool.slice(0, 6),
      ...pool.slice(0, 6).map((h, idx) => `${h}${Number(numTag) + idx}`),
    ];
  }
  if (params.includeDots) {
    pool.push(`${first}.${kw}`, `${kw}.${niche}`, `hey.${first}`);
  }
  if (params.includeUnderscores) {
    pool.push(`${first}_${kw}`, `${kw}_${niche}`, `${first}_hub`);
  }

  const normalized = Array.from(
    new Set(
      pool
        .map((h) =>
          h
            .toLowerCase()
            .replace(/[^a-z0-9._]/g, '')
            .replace(/^\.+|\.+$/g, '')
            .replace(/\.{2,}/g, '.')
            .slice(0, 28)
        )
        .filter((h) => h.length >= 3)
    )
  );

  return rotateSlice(normalized, seed, 16).map((handle) => ({
    handle,
    style: params.style,
  }));
}

export function buildUsernameCheckLinks(handle: string): Array<{
  platform: string;
  url: string;
}> {
  const clean = encodeURIComponent(handle.replace(/^@/, ''));
  return [
    { platform: 'Instagram', url: `https://www.instagram.com/${clean}/` },
    { platform: 'TikTok', url: `https://www.tiktok.com/@${clean}` },
    { platform: 'YouTube', url: `https://www.youtube.com/@${clean}` },
    { platform: 'X / Twitter', url: `https://x.com/${clean}` },
    { platform: 'Threads', url: `https://www.threads.net/@${clean}` },
  ];
}

// ---------------------------------------------------------------------------
// 7. POST IDEA GENERATOR
// ---------------------------------------------------------------------------
export function generatePostIdeas(params: {
  platform: CalendarPlatform;
  niche: string;
  audience: string;
  pillar?: PostIdeaPillar | 'all';
  seed?: number;
}): PostIdeaSuggestion[] {
  const niche = cleanTopic(params.niche, 'creative productivity');
  const audience = cleanTopic(params.audience, 'everyday learners and creators');
  const seed = params.seed ?? 0;

  const defaultFormatByPlatform: Record<CalendarPlatform, CalendarContentType> = {
    Instagram: 'Carousel',
    TikTok: 'Reel / Short',
    YouTube: 'Video',
    'X / Twitter': 'Thread / Text',
    LinkedIn: 'Carousel',
    Facebook: 'Single Post',
    Threads: 'Thread / Text',
  };

  const format = defaultFormatByPlatform[params.platform];

  const allIdeas: Array<Omit<PostIdeaSuggestion, 'id' | 'platform' | 'sourceEngine'>> = [
    {
      pillar: 'educational',
      format,
      title: `5 Common Mistakes in ${niche} (And Practical Fixes)`,
      description: `Break down 5 avoidable mistakes ${audience} run into with ${niche} and show a side-by-side better habit for each.`,
      hook: `"If your ${niche} results feel stuck, check mistake #3 first."`,
      callToAction: `Save this checklist and comment which mistake surprised you most.`,
    },
    {
      pillar: 'educational',
      format: params.platform === 'YouTube' ? 'Video' : 'Reel / Short',
      title: `Beginner’s 60-Second Starter Roadmap for ${niche}`,
      description: `Walk ${audience} through Step 1, Step 2, and Step 3 so they can start with ${niche} using what they already have.`,
      hook: `"You don’t need complicated tools to begin ${niche} — start with these 3 steps."`,
      callToAction: `Follow for part 2 where we go deeper into tools and templates.`,
    },
    {
      pillar: 'entertaining',
      format: params.platform === 'Instagram' || params.platform === 'TikTok' ? 'Reel / Short' : format,
      title: `Expectation vs. Reality in ${niche}`,
      description: `Contrast the polished final highlight of ${niche} with the candid, relatable moments behind the scenes.`,
      hook: `"What people think ${niche} looks like vs. Tuesday morning reality."`,
      callToAction: `Tag someone in ${audience} who relates to frame 2.`,
    },
    {
      pillar: 'entertaining',
      format: 'Single Post',
      title: `Unpopular Opinion About ${niche}`,
      description: `Share a playful yet thoughtful contrarian perspective tailored to ${audience} that sparks friendly debate.`,
      hook: `"Hot take for ${audience}: simple always beats fancy in ${niche}."`,
      callToAction: `Agree or disagree? Tell me why in the replies.`,
    },
    {
      pillar: 'promotional',
      format,
      title: `How Our ${niche} Workflow Solves an Everyday Bottleneck`,
      description: `Demonstrate a clear before-and-after transformation for ${audience} showing real features without exaggerated hype.`,
      hook: `"Here is how we cut setup time in ${niche} in half with a cleaner process."`,
      callToAction: `Check the link in bio or message us "START" to try it out.`,
    },
    {
      pillar: 'inspirational',
      format: 'Single Post',
      title: `Progress Takes Time: A Note for ${audience}`,
      description: `Encourage ${audience} who are in the quiet early stages of building consistency with ${niche}.`,
      hook: `"Month 1 of ${niche} feels invisible. Month 6 changes everything."`,
      callToAction: `Send this to a friend who needs encouragement today.`,
    },
    {
      pillar: 'storytelling',
      format: params.platform === 'YouTube' ? 'Video' : 'Reel / Short',
      title: `How We Started From Scratch in ${niche}`,
      description: `Tell the real origin story: initial obstacle, key lesson learned, and one practical tip for ${audience} starting now.`,
      hook: `"Here is what went wrong the first week we tried ${niche} — and what fixed it."`,
      callToAction: `Comment your biggest takeaway or current goal below.`,
    },
    {
      pillar: 'engagement',
      format: 'Story',
      title: `This or That: ${niche} Edition`,
      description: `Run a quick 3-slide poll or comment prompt asking ${audience} to vote on tools, habits, or styles inside ${niche}.`,
      hook: `"Quick poll for ${audience} — A or B for your daily ${niche} setup?"`,
      callToAction: `Vote in the comments and tell us what you’d add as option C.`,
    },
  ];

  const filtered =
    params.pillar && params.pillar !== 'all'
      ? allIdeas.filter((i) => i.pillar === params.pillar)
      : allIdeas;

  return rotateSlice(filtered, seed, 6).map((idea, idx) => ({
    ...idea,
    id: `idea_${params.platform}_${seed}_${idx}`,
    platform: params.platform,
    sourceEngine: 'template-engine',
  }));
}

// ---------------------------------------------------------------------------
// 8. CONTENT CALENDAR EXPORT & CONSISTENCY STATS
// ---------------------------------------------------------------------------
function escapeCsvCell(val: string): string {
  const safe = String(val ?? '').replace(/\r?\n/g, ' ');
  if (/[",]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildCalendarCsv(posts: SocialCalendarPost[]): string {
  const header = [
    'Date',
    'Time',
    'Platform',
    'Format',
    'Status',
    'Title',
    'Folder',
    'Description',
    'Notes',
  ].join(',');

  const sorted = [...posts].sort((a, b) =>
    `${a.dateKey} ${a.time}`.localeCompare(`${b.dateKey} ${b.time}`)
  );

  const rows = sorted.map((p) =>
    [
      escapeCsvCell(p.dateKey),
      escapeCsvCell(p.time),
      escapeCsvCell(p.platform),
      escapeCsvCell(p.contentType),
      escapeCsvCell(p.status),
      escapeCsvCell(p.title),
      escapeCsvCell(p.folder),
      escapeCsvCell(p.description),
      escapeCsvCell(p.notes),
    ].join(',')
  );

  return [header, ...rows].join('\n');
}

export function buildCalendarSummaryText(
  posts: SocialCalendarPost[],
  headingLabel: string
): string {
  const sorted = [...posts].sort((a, b) =>
    `${a.dateKey} ${a.time}`.localeCompare(`${b.dateKey} ${b.time}`)
  );
  if (sorted.length === 0) {
    return `No scheduled posts found for ${headingLabel}.`;
  }
  return sorted
    .map((p, idx) => {
      const lines = [
        `${idx + 1}. [${p.dateKey} ${p.time}] ${p.title}`,
        `   Platform: ${p.platform} | Type: ${p.contentType} | Status: ${p.status.toUpperCase()} | Folder: ${p.folder}`,
        p.description ? `   Caption/Brief: ${p.description}` : '',
        p.notes ? `   Notes: ${p.notes}` : '',
      ].filter(Boolean);
      return lines.join('\n');
    })
    .join('\n\n');
}

export function computePostingConsistency(
  posts: SocialCalendarPost[],
  referenceDateKey?: string
): {
  total: number;
  scheduledCount: number;
  publishedCount: number;
  draftCount: number;
  thisWeekCount: number;
  last30DaysCount: number;
  longestStreakDays: number;
  topPlatform: string;
} {
  const ref = referenceDateKey || new Date().toISOString().slice(0, 10);
  const refTime = new Date(`${ref}T12:00:00Z`).getTime();

  const scheduledCount = posts.filter((p) => p.status === 'scheduled').length;
  const publishedCount = posts.filter((p) => p.status === 'published').length;
  const draftCount = posts.filter((p) => p.status === 'draft').length;

  const activePosts = posts.filter((p) => p.status !== 'cancelled');
  const activeDates = Array.from(new Set(activePosts.map((p) => p.dateKey))).sort();

  const weekStart = new Date(refTime);
  const dayOfWeek = weekStart.getUTCDay(); // 0 Sun..6 Sat
  weekStart.setUTCDate(weekStart.getUTCDate() - dayOfWeek);
  const weekEnd = new Date(weekStart);
  weekEnd.setUTCDate(weekStart.getUTCDate() + 6);
  const weekStartKey = weekStart.toISOString().slice(0, 10);
  const weekEndKey = weekEnd.toISOString().slice(0, 10);

  const thirtyAgo = new Date(refTime);
  thirtyAgo.setUTCDate(thirtyAgo.getUTCDate() - 30);
  const thirtyAgoKey = thirtyAgo.toISOString().slice(0, 10);

  const thisWeekCount = activePosts.filter(
    (p) => p.dateKey >= weekStartKey && p.dateKey <= weekEndKey
  ).length;
  const last30DaysCount = activePosts.filter(
    (p) => p.dateKey >= thirtyAgoKey && p.dateKey <= ref
  ).length;

  let longestStreakDays = 0;
  let currentStreak = 0;
  let prevDayMs: number | null = null;
  for (const dKey of activeDates) {
    const ms = new Date(`${dKey}T12:00:00Z`).getTime();
    if (prevDayMs !== null && Math.round((ms - prevDayMs) / 86400000) === 1) {
      currentStreak += 1;
    } else {
      currentStreak = 1;
    }
    if (currentStreak > longestStreakDays) longestStreakDays = currentStreak;
    prevDayMs = ms;
  }

  const countsByPlatform = new Map<string, number>();
  for (const p of activePosts) {
    countsByPlatform.set(p.platform, (countsByPlatform.get(p.platform) || 0) + 1);
  }
  let topPlatform = 'None';
  let topPlatformCount = 0;
  countsByPlatform.forEach((c, plat) => {
    if (c > topPlatformCount) {
      topPlatformCount = c;
      topPlatform = plat;
    }
  });

  return {
    total: posts.length,
    scheduledCount,
    publishedCount,
    draftCount,
    thisWeekCount,
    last30DaysCount,
    longestStreakDays,
    topPlatform,
  };
}
