import type {
  CaptionLength,
  CaptionPlatform,
  CaptionStyle,
  CoverLetterStyle,
  EmailTone,
  EnglishDialect,
  GeneratedEmailResult,
  GrammarSuggestion,
  HashtagGroups,
  HashtagPlatform,
  LetterCategory,
  RewriteLengthMode,
  RewriteStyle,
  StoryGenre,
  StoryLength,
  StoryStyle,
  SummaryLength,
  SummaryResult,
  TranslationLanguage,
  WordStatsResult,
} from '../types/writing';

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
  'do', 'does', 'did', 'will', 'would', 'could', 'should', 'can', 'may', 'might', 'this',
  'that', 'these', 'those', 'it', 'its', 'as', 'if', 'not', 'no', 'so', 'than', 'too',
  'very', 'just', 'about', 'into', 'over', 'after', 'before', 'between', 'such', 'which',
  'who', 'whom', 'what', 'when', 'where', 'why', 'how', 'all', 'each', 'more', 'most',
  'they', 'them', 'their', 'you', 'your', 'our', 'we', 'he', 'she', 'his', 'her',
]);

const MINOR_TITLE_WORDS = new Set([
  'a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'yet', 'so',
  'at', 'by', 'for', 'in', 'of', 'on', 'to', 'up', 'via', 'as', 'per',
]);

// =============================
// 1. TEXT FORMATTER ENGINE
// =============================
export type TextFormatAction =
  | 'uppercase'
  | 'lowercase'
  | 'sentence-case'
  | 'title-case'
  | 'remove-extra-spaces'
  | 'remove-duplicate-lines'
  | 'add-line-breaks'
  | 'remove-line-breaks'
  | 'format-paragraphs'
  | 'sort-lines'
  | 'trim-lines';

export function formatTextAction(input: string, action: TextFormatAction): string {
  switch (action) {
    case 'uppercase':
      return input.toUpperCase();
    case 'lowercase':
      return input.toLowerCase();
    case 'sentence-case': {
      const normalized = input.toLowerCase();
      return normalized
        .replace(/(^\s*|[.!?]["')\]]*\s+|\n+\s*)([a-z])/g, (_, pre: string, ch: string) => `${pre}${ch.toUpperCase()}`)
        .replace(/\bi\b/g, 'I');
    }
    case 'title-case': {
      const lines = input.split(/\r?\n/);
      return lines
        .map((line) => {
          const tokens = line.split(/(\s+)/);
          const wordIndices = tokens
            .map((tok, i) => (/\S/.test(tok) ? i : -1))
            .filter((i) => i >= 0);
          const firstIdx = wordIndices[0];
          const lastIdx = wordIndices[wordIndices.length - 1];
          return tokens
            .map((tok, i) => {
              if (!/\S/.test(tok)) return tok;
              const lower = tok.toLowerCase();
              if (i !== firstIdx && i !== lastIdx && MINOR_TITLE_WORDS.has(lower.replace(/[^a-z]/g, ''))) {
                return lower;
              }
              return lower.replace(/[a-zA-Z]/, (c) => c.toUpperCase());
            })
            .join('');
        })
        .join('\n');
    }
    case 'remove-extra-spaces':
      return input
        .split(/\r?\n/)
        .map((line) => line.replace(/[ \t]{2,}/g, ' ').trim())
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    case 'remove-duplicate-lines': {
      const seen = new Set<string>();
      const out: string[] = [];
      for (const line of input.split(/\r?\n/)) {
        const key = line.trim();
        if (!key) {
          if (out[out.length - 1] !== '') out.push('');
          continue;
        }
        if (!seen.has(key)) {
          seen.add(key);
          out.push(line);
        }
      }
      return out.join('\n');
    }
    case 'add-line-breaks':
      return input
        .replace(/([.!?])\s+(?=[A-Z0-9"'])/g, '$1\n\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    case 'remove-line-breaks':
      return input
        .replace(/\r?\n+/g, ' ')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();
    case 'format-paragraphs': {
      const blocks = input
        .replace(/\r\n/g, '\n')
        .split(/\n\s*\n/)
        .map((para) =>
          para
            .replace(/\s*\n\s*/g, ' ')
            .replace(/[ \t]{2,}/g, ' ')
            .replace(/\s+([.,!?;:])/g, '$1')
            .replace(/([.,!?;:])([A-Za-z])/g, '$1 $2')
            .trim()
        )
        .filter(Boolean);
      return blocks.join('\n\n');
    }
    case 'sort-lines':
      return input
        .split(/\r?\n/)
        .filter((l) => l.trim().length > 0)
        .sort((a, b) => a.localeCompare(b))
        .join('\n');
    case 'trim-lines':
      return input
        .split(/\r?\n/)
        .map((l) => l.trim())
        .join('\n');
  }
}

// =============================
// 2. WORD COUNTER ENGINE
// =============================
function formatDurationSeconds(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0 sec';
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) return `${secs} sec`;
  if (secs === 0) return `${mins} min`;
  return `${mins} min ${secs} sec`;
}

export function analyzeWordStats(text: string): WordStatsResult {
  const trimmed = text.trim();
  const wordsArr = trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
  const words = wordsArr.length;
  const charsWithSpaces = text.length;
  const charsWithoutSpaces = text.replace(/\s/g, '').length;
  const sentences = trimmed
    ? text
        .split(/(?<=[.!?])\s+|\n+/)
        .map((s) => s.trim())
        .filter((s) => /[a-zA-Z0-9\u00C0-\u024F]/.test(s)).length
    : 0;
  const paragraphs = trimmed
    ? trimmed
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean).length
    : 0;
  const lines = trimmed ? text.split(/\r?\n/).length : 0;

  const readingSeconds = words === 0 ? 0 : Math.max(1, Math.round((words / 200) * 60));
  const speakingSeconds = words === 0 ? 0 : Math.max(1, Math.round((words / 135) * 60));

  const freq = new Map<string, number>();
  for (const raw of wordsArr) {
    const clean = raw.toLowerCase().replace(/[^a-z0-9']/g, '');
    if (clean.length > 2 && !STOP_WORDS.has(clean)) {
      freq.set(clean, (freq.get(clean) ?? 0) + 1);
    }
  }
  const topKeywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  return {
    words,
    charsWithSpaces,
    charsWithoutSpaces,
    sentences,
    paragraphs,
    lines,
    readingSeconds,
    speakingSeconds,
    readingLabel: formatDurationSeconds(readingSeconds),
    speakingLabel: formatDurationSeconds(speakingSeconds),
    topKeywords,
  };
}

// =============================
// 3. LOCAL GRAMMAR & DIALECT CHECKER
// =============================
const COMMON_TYPOS: Array<[RegExp, string, string]> = [
  [/\brecieve\b/gi, 'receive', 'Remember "i before e except after c" in "receive".'],
  [/\bseperate\b/gi, 'separate', '"Separate" is spelled with an "a" after "p".'],
  [/\bdefinately\b/gi, 'definitely', '"Definitely" comes from "finite" (spelled with "i").'],
  [/\boccured\b/gi, 'occurred', '"Occurred" requires a double "r".'],
  [/\balot\b/gi, 'a lot', '"A lot" is always written as two separate words.'],
  [/\bteh\b/gi, 'the', 'Common keyboard transposition typo ("teh" -> "the").'],
  [/\buntill\b/gi, 'until', '"Until" ends with a single "l".'],
  [/\bwich\b/gi, 'which', 'Missing "h" in "which".'],
  [/\bbecuase\b/gi, 'because', 'Common letter swap typo ("becuase" -> "because").'],
  [/\badress\b/gi, 'address', '"Address" requires a double "d".'],
  [/\baccomodate\b/gi, 'accommodate', '"Accommodate" has double "c" and double "m".'],
  [/\benviroment\b/gi, 'environment', 'Missing "n" after "o" in "environment".'],
  [/\bgoverment\b/gi, 'government', 'Missing first "n" in "government".'],
  [/\bneccessary\b/gi, 'necessary', '"Necessary" has one "c" and two "s" letters.'],
  [/\brecomend\b/gi, 'recommend', '"Recommend" has double "m".'],
  [/\btommorrow\b/gi, 'tomorrow', '"Tomorrow" has one "m" and double "r".'],
  [/\bwierd\b/gi, 'weird', '"Weird" is an exception to "i before e".'],
  [/\bindependant\b/gi, 'independent', '"Independent" ends with "-ent".'],
  [/\bsuccesful\b/gi, 'successful', '"Successful" requires double "c" and double "s".'],
  [/\bpublically\b/gi, 'publicly', 'Standard spelling is "publicly".'],
];

const US_TO_UK_PAIRS: Array<[string, string]> = [
  ['color', 'colour'],
  ['colors', 'colours'],
  ['favor', 'favour'],
  ['favorite', 'favourite'],
  ['honor', 'honour'],
  ['labor', 'labour'],
  ['neighbor', 'neighbour'],
  ['center', 'centre'],
  ['theater', 'theatre'],
  ['organize', 'organise'],
  ['realize', 'realise'],
  ['analyze', 'analyse'],
  ['defense', 'defence'],
  ['traveling', 'travelling'],
  ['canceled', 'cancelled'],
  ['program', 'programme'],
];

function preserveMatchCase(sample: string, target: string): string {
  if (sample.toUpperCase() === sample) return target.toUpperCase();
  if (/^[A-Z]/.test(sample)) return target.charAt(0).toUpperCase() + target.slice(1);
  return target;
}

export function analyzeGrammarLocal(text: string, dialect: EnglishDialect): GrammarSuggestion[] {
  const suggestions: GrammarSuggestion[] = [];
  if (!text.trim()) return suggestions;

  let seq = 0;
  const pushSuggestion = (item: Omit<GrammarSuggestion, 'id' | 'source' | 'status'>) => {
    // Avoid exact overlap duplicates
    const overlaps = suggestions.some(
      (existing) =>
        item.offset < existing.offset + existing.length &&
        item.offset + item.length > existing.offset
    );
    if (overlaps) return;
    suggestions.push({
      ...item,
      id: `loc-${seq++}-${item.offset}`,
      source: 'local',
      status: 'pending',
    });
  };

  // 1. Common misspellings
  for (const [regex, fix, explanation] of COMMON_TYPOS) {
    const re = new RegExp(regex.source, 'gi');
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      pushSuggestion({
        offset: m.index,
        length: m[0].length,
        original: m[0],
        replacement: preserveMatchCase(m[0], fix),
        category: 'Spelling',
        title: `Spelling: "${m[0]}" → "${preserveMatchCase(m[0], fix)}"`,
        explanation,
      });
    }
  }

  // 2. Dialect spelling differences (en-US vs en-GB)
  for (const [usWord, ukWord] of US_TO_UK_PAIRS) {
    const targetFind = dialect === 'en-GB' ? usWord : ukWord;
    const replacementBase = dialect === 'en-GB' ? ukWord : usWord;
    const re = new RegExp(`\\b${targetFind}\\b`, 'gi');
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const fixed = preserveMatchCase(m[0], replacementBase);
      pushSuggestion({
        offset: m.index,
        length: m[0].length,
        original: m[0],
        replacement: fixed,
        category: 'Spelling',
        title: `${dialect === 'en-GB' ? 'British' : 'American'} English: "${m[0]}" → "${fixed}"`,
        explanation:
          dialect === 'en-GB'
            ? `"${m[0]}" is American English spelling; "${fixed}" matches British English settings.`
            : `"${m[0]}" is British English spelling; "${fixed}" matches American English settings.`,
      });
    }
  }

  // 3. Repeated consecutive words
  const repeatRe = /\b([a-zA-Z]{2,})\s+\1\b/gi;
  let m: RegExpExecArray | null;
  while ((m = repeatRe.exec(text)) !== null) {
    pushSuggestion({
      offset: m.index,
      length: m[0].length,
      original: m[0],
      replacement: m[1],
      category: 'Grammar',
      title: `Repeated word: "${m[0]}"`,
      explanation: 'Duplicate consecutive words usually indicate an accidental repeat.',
    });
  }

  // 4. Standalone lowercase pronoun "i"
  const loneIRe = /(^|[\s("'])i(?=[\s.,!?;:)'"]|$)/g;
  while ((m = loneIRe.exec(text)) !== null) {
    const start = m.index + m[1].length;
    pushSuggestion({
      offset: start,
      length: 1,
      original: 'i',
      replacement: 'I',
      category: 'Grammar',
      title: 'Capitalize pronoun "I"',
      explanation: 'The first-person singular pronoun "I" is always capitalized in English.',
    });
  }

  // 5. Article a/an mismatch for unambiguous common cases
  const aVowelRe = /\b(a)\s+(apple|orange|hour|honest|idea|umbrella|example|email|invoice|opportunity|engineer|article)\b/gi;
  while ((m = aVowelRe.exec(text)) !== null) {
    const prefix = m[1] === 'A' ? 'An' : 'an';
    pushSuggestion({
      offset: m.index,
      length: m[0].length,
      original: m[0],
      replacement: `${prefix} ${m[2]}`,
      category: 'Grammar',
      title: `Article mismatch: "${m[0]}"`,
      explanation: `Use "${prefix}" before words beginning with a vowel sound.`,
    });
  }

  // 6. Multiple spaces
  const multiSpaceRe = / {2,}/g;
  while ((m = multiSpaceRe.exec(text)) !== null) {
    pushSuggestion({
      offset: m.index,
      length: m[0].length,
      original: m[0],
      replacement: ' ',
      category: 'Typography',
      title: 'Multiple consecutive spaces',
      explanation: 'Replace extra horizontal spaces with a single space for clean formatting.',
    });
  }

  // 7. Space before punctuation (e.g., "hello ,")
  const spacePunctRe = /\s+([,.;!?])/g;
  while ((m = spacePunctRe.exec(text)) !== null) {
    pushSuggestion({
      offset: m.index,
      length: m[0].length,
      original: m[0],
      replacement: m[1],
      category: 'Punctuation',
      title: `Extra space before "${m[1]}"`,
      explanation: 'Punctuation marks should immediately follow the preceding word without a space.',
    });
  }

  // 8. Missing space after punctuation
  const missingSpacePunctRe = /([,!?;:])([A-Za-z])/g;
  while ((m = missingSpacePunctRe.exec(text)) !== null) {
    pushSuggestion({
      offset: m.index,
      length: m[0].length,
      original: m[0],
      replacement: `${m[1]} ${m[2]}`,
      category: 'Punctuation',
      title: `Missing space after "${m[1]}"`,
      explanation: 'Add a space after punctuation before the next word.',
    });
  }

  // 9. Lowercase sentence start
  const lowerStartRe = /(^|[.!?]\s+)([a-z])/g;
  while ((m = lowerStartRe.exec(text)) !== null) {
    const charOffset = m.index + m[1].length;
    pushSuggestion({
      offset: charOffset,
      length: 1,
      original: m[2],
      replacement: m[2].toUpperCase(),
      category: 'Punctuation',
      title: `Capitalize sentence start ("${m[2]}" → "${m[2].toUpperCase()}")`,
      explanation: 'Begin each new sentence with an uppercase letter.',
    });
  }

  // 10. Conciseness advisories
  const wordyPhrases: Array<[RegExp, string, string]> = [
    [/\bdue to the fact that\b/gi, 'because', '"Because" is clearer and more direct than "due to the fact that".'],
    [/\bin order to\b/gi, 'to', 'Consider "to" unless emphasis is needed.'],
    [/\bat this point in time\b/gi, 'now', '"Now" or "currently" is more concise.'],
  ];
  for (const [re, fix, explanation] of wordyPhrases) {
    const r = new RegExp(re.source, 'gi');
    while ((m = r.exec(text)) !== null) {
      pushSuggestion({
        offset: m.index,
        length: m[0].length,
        original: m[0],
        replacement: preserveMatchCase(m[0], fix),
        category: 'Style',
        title: `Wordy phrase: "${m[0]}" → "${preserveMatchCase(m[0], fix)}"`,
        explanation,
      });
    }
  }

  return suggestions.sort((a, b) => a.offset - b.offset);
}

// =============================
// 4. PARAGRAPH SUMMARIZER (EXTRACTIVE)
// =============================
export function summarizeTextLocal(text: string, depth: SummaryLength): SummaryResult {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  const originalWordCount = cleaned ? cleaned.split(/\s+/).length : 0;
  const sentences = cleaned
    .match(/[^.!?]+[.!?]*/g)
    ?.map((s) => s.trim())
    .filter((s) => s.length > 10) ?? [];

  if (sentences.length === 0) {
    return {
      summaryText: '',
      keyPoints: [],
      originalWordCount,
      summaryWordCount: 0,
      compressionPercent: 0,
    };
  }

  const targetRatio = depth === 'short' ? 0.25 : depth === 'medium' ? 0.45 : 0.7;
  const minCount = depth === 'short' ? 1 : depth === 'medium' ? 2 : 3;
  const targetCount = Math.min(sentences.length, Math.max(minCount, Math.round(sentences.length * targetRatio)));

  const freq = new Map<string, number>();
  for (const s of sentences) {
    const tokens = s.toLowerCase().match(/[a-z0-9']+/g) ?? [];
    for (const tok of tokens) {
      if (tok.length > 2 && !STOP_WORDS.has(tok)) {
        freq.set(tok, (freq.get(tok) ?? 0) + 1);
      }
    }
  }

  const scored = sentences.map((sentence, idx) => {
    const tokens = sentence.toLowerCase().match(/[a-z0-9']+/g) ?? [];
    let score = 0;
    for (const tok of tokens) {
      score += freq.get(tok) ?? 0;
    }
    const base = tokens.length > 0 ? score / Math.sqrt(tokens.length) : 0;
    const positionBonus = idx === 0 ? 1.25 : idx === sentences.length - 1 ? 1.08 : 1.0;
    const factSignalBonus = /\d/.test(sentence) ? 1.1 : 1.0;
    return { idx, sentence, score: base * positionBonus * factSignalBonus };
  });

  const selected = [...scored]
    .sort((a, b) => b.score - a.score)
    .slice(0, targetCount)
    .sort((a, b) => a.idx - b.idx)
    .map((item) => item.sentence);

  const summaryText = selected.join(' ');
  const summaryWordCount = summaryText ? summaryText.split(/\s+/).length : 0;
  const keyPointCount = Math.min(sentences.length, depth === 'short' ? 3 : depth === 'medium' ? 4 : 5);
  const keyPoints = [...scored]
    .sort((a, b) => b.score - a.score)
    .slice(0, keyPointCount)
    .sort((a, b) => a.idx - b.idx)
    .map((item) => item.sentence);

  const compressionPercent =
    originalWordCount > 0 ? Math.max(1, Math.round((summaryWordCount / originalWordCount) * 100)) : 0;

  return {
    summaryText,
    keyPoints,
    originalWordCount,
    summaryWordCount,
    compressionPercent,
  };
}

// =============================
// 5. CAPTION GENERATOR ENGINE
// =============================
const EMOJI_MAP: Record<CaptionStyle, string[]> = {
  funny: ['😅', '😂', '🙌', '👀'],
  romantic: ['💛', '✨', '🌹', '🤍'],
  inspirational: ['🌟', '🧭', '💫', '🌱'],
  professional: ['📌', '💼', '🚀', '✅'],
  aesthetic: ['☁️', '🕯️', '🎞️', '🌿'],
  motivational: ['🔥', '💪', '⚡', '🏆'],
};

export function generateCaptionsLocal(opts: {
  topic: string;
  platform: CaptionPlatform;
  style: CaptionStyle;
  length: CaptionLength;
  includeEmojis: boolean;
  seed?: number;
}): string[] {
  const topic = opts.topic.trim() || 'today’s milestone';
  const emojis = opts.includeEmojis ? EMOJI_MAP[opts.style] : ['', '', '', ''];
  const e = (idx: number) => (emojis[idx] ? ` ${emojis[idx]}` : '');

  const poolByStyle: Record<CaptionStyle, Array<{ short: string; medium: string; long: string }>> = {
    funny: [
      {
        short: `Current status: ${topic}, fueled mostly by optimism and coffee.${e(0)}`,
        medium: `Tried to keep ${topic} low-key today, and somehow turned it into a full production.${e(0)} Anyone else start simple and escalate immediately?`,
        long: `Behind every smooth look at ${topic} is at least three unplanned detours and one snack break.${e(1)} Honestly, wouldn’t trade the chaos for anything—progress still counts when you laugh through the middle chapters.${e(2)}`,
      },
      {
        short: `Plot twist: ${topic} actually went according to plan.${e(2)}`,
        medium: `Wait until you see the outtakes from ${topic}.${e(1)} Perfection is overrated when the real story is way funnier.`,
        long: `Me before starting ${topic}: "This will take ten minutes." Me two hours later: still rearranging details like it’s a museum exhibit.${e(0)} Drop your own relatable "quick task" stories below.${e(2)}`,
      },
      {
        short: `Doing my best with ${topic}—mostly winging it.${e(3)}`,
        medium: `Less worrying, more ${topic}—with a healthy dose of humor along the way.${e(0)} Good energy always carries further than stiff perfection.`,
        long: `Some days you conquer the whole checklist, and other days ${topic} teaches you patience and comedic timing.${e(1)} Celebrating the small wins anyway and saving the serious face for tomorrow.${e(2)}`,
      },
    ],
    romantic: [
      {
        short: `Every detail of ${topic} feels warmer with you beside me.${e(0)}`,
        medium: `Holding onto quiet moments like ${topic}—where time slows down and ordinary hours feel unforgettable.${e(1)}`,
        long: `It’s rarely the grand speeches that stay with us; it’s the gentle stillness inside ${topic}, shared glances, and choosing each other in every season.${e(2)} Grateful for moments like this.${e(3)}`,
      },
      {
        short: `My favorite chapter always circles back to ${topic}.${e(2)}`,
        medium: `Soft light, honest smiles, and ${topic} reminding us what matters most.${e(0)}`,
        long: `When we look back years from now, ${topic} will be one of those memories that still feels warm at the edges.${e(1)} Here is to building something steady, kind, and entirely ours.${e(3)}`,
      },
      {
        short: `Still smiling about ${topic}.${e(1)}`,
        medium: `Just a quiet thank-you to the person who makes ${topic} feel effortless and bright.${e(3)}`,
        long: `The best parts of ${topic} happen between the planned moments—unhurried conversation, shared laughter, and feeling right at home wherever we are.${e(0)}`,
      },
    ],
    inspirational: [
      {
        short: `Small steady steps toward ${topic} become tomorrow’s breakthroughs.${e(0)}`,
        medium: `Growth rarely announces itself overnight. Keep showing up for ${topic} with patience, curiosity, and heart.${e(1)}`,
        long: `You don’t need every answer before starting ${topic}. Clarity arrives through motion: each thoughtful attempt builds the skill, confidence, and perspective you couldn’t see from the sidelines.${e(3)} Keep planting seeds.${e(0)}`,
      },
      {
        short: `Trust the quiet season you’re building inside ${topic}.${e(3)}`,
        medium: `Even slow progress in ${topic} outpaces standing still.${e(2)} Stay faithful to what sparks genuine purpose.`,
        long: `Look at how far you’ve come since you first dreamed about ${topic}.${e(0)} Today’s effort may feel modest in the moment, yet consistency turns small promises to yourself into lasting change.${e(1)}`,
      },
      {
        short: `Meaningful work starts with caring deeply about ${topic}.${e(1)}`,
        medium: `Let ${topic} stretch your perspective rather than shrinking your ambition.${e(0)} Better chapters are written one deliberate day at a time.`,
        long: `When doubt gets loud around ${topic}, return to why you began.${e(2)} Purpose doesn’t require perfection—only honest effort, willingness to learn, and courage to keep building.${e(3)}`,
      },
    ],
    professional: [
      {
        short: `Focused update on ${topic}: clear priorities, measurable execution.${e(3)}`,
        medium: `Sharing a closer look at how our team approaches ${topic}—balancing thoughtful planning with practical delivery.${e(0)} What principles guide your workflow?`,
        long: `Consistent outcomes in ${topic} come down to fundamentals: clear alignment early, transparent communication during execution, and disciplined iteration afterward.${e(1)} Excited to share what we’ve learned and hear how your team tackles similar goals.${e(2)}`,
      },
      {
        short: `Turning insights from ${topic} into reliable results.${e(2)}`,
        medium: `Real progress in ${topic} starts when complexity is simplified into repeatable habits.${e(3)} Grateful to everyone contributing behind the scenes.`,
        long: `This week’s milestone around ${topic} reinforced a simple lesson: listening closely to users saves months of guesswork.${e(0)} Looking forward to the next phase and collaborating with partners who value craft and clarity.${e(1)}`,
      },
      {
        short: `Raising the standard on ${topic} one release at a time.${e(1)}`,
        medium: `A practical breakdown of what worked—and what we refined—while delivering ${topic}.${e(0)}`,
        long: `Quality in ${topic} isn’t accidental; it’s built through attention to detail, clear documentation, and steady teamwork.${e(3)} Connect with us if you’d like to explore how these workflows can support your organization.${e(2)}`,
      },
    ],
    aesthetic: [
      {
        short: `Soft shadows, calm pace, and ${topic}.${e(0)}`,
        medium: `Capturing the texture and stillness around ${topic}—less noise, more presence.${e(1)}`,
        long: `There’s a quiet beauty in slowing down long enough to notice ${topic}: gentle light across the frame, unhurried details, and space to breathe between busy days.${e(2)}${e(3)}`,
      },
      {
        short: `Neutral tones & unhurried ${topic}.${e(3)}`,
        medium: `Keeping frames minimal and mornings intentional—today’s mood centers on ${topic}.${e(2)}`,
        long: `Curating calm moments around ${topic}.${e(1)} Clean lines, natural textures, and memories saved softly in between the rush of the week.${e(0)}`,
      },
      {
        short: `Still frames from ${topic}.${e(2)}`,
        medium: `Letting simplicity speak through ${topic} today.${e(0)}`,
        long: `When everything speeds up, returning to simple aesthetics in ${topic} restores balance.${e(3)} Quiet mornings, warm tones, and room to think clearly.${e(1)}`,
      },
    ],
    motivational: [
      {
        short: `Show up for ${topic} today—momentum rewards action.${e(0)}`,
        medium: `Discipline carries you forward when motivation dips. Lock in on ${topic} and finish strong.${e(1)}`,
        long: `Nobody builds excellence in ${topic} by waiting for the perfect mood.${e(2)} Start with the hardest twenty minutes, honor your standards, and watch confidence catch up with your effort.${e(3)}`,
      },
      {
        short: `Outwork hesitation. Build ${topic}.${e(2)}`,
        medium: `Every rep invested in ${topic} compounds over time.${e(1)} Keep raising your baseline.`,
        long: `If ${topic} matters to your future, protect your focus for it daily.${e(0)} Cut distractions, measure real output, and remember that ordinary persistence beats talent that quits early.${e(3)}`,
      },
      {
        short: `One focused hour on ${topic} changes the whole week.${e(3)}`,
        medium: `Stop negotiating with doubt—take the next decisive step in ${topic} right now.${e(0)}`,
        long: `Goals around ${topic} turn real the moment habits match ambition.${e(1)} Stay consistent when nobody is clapping yet; the results will speak loudly enough later.${e(2)}`,
      },
    ],
  };

  const contextSuffix: Record<CaptionPlatform, string> = {
    social: '',
    photo: '',
    business: '',
    personal: '',
  };
  void contextSuffix;

  const baseList = poolByStyle[opts.style];
  const offset = opts.seed ?? 0;
  const results: string[] = [];

  for (let i = 0; i < 6; i++) {
    const item = baseList[(i + offset) % baseList.length];
    let line = item[opts.length];
    if (opts.platform === 'business' && i % 2 === 1 && !line.includes('partner')) {
      line += opts.length === 'short' ? '' : ' Save this for your next project check-in.';
    } else if (opts.platform === 'photo' && i % 2 === 0 && opts.length !== 'short') {
      line = line.replace(/\.$/, '') + ' — captured in the moment.';
    } else if (opts.platform === 'personal' && i >= 3) {
      line = line.replace('our team', 'my week');
    }
    if (!results.includes(line)) {
      results.push(line);
    }
  }

  return results;
}

// =============================
// 6. HASHTAG GENERATOR ENGINE
// =============================
export function generateHashtagsLocal(
  topic: string,
  platform: HashtagPlatform,
  variation = 0
): HashtagGroups {
  const cleanTokens = topic
    .trim()
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));

  const words = cleanTokens.length > 0 ? cleanTokens : ['creative', 'project'];
  const pascal = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
  const joinedTopic = words.map(pascal).join('');
  const primary = pascal(words[0]);
  const secondary = words[1] ? pascal(words[1]) : 'Studio';

  const platformBroad: Record<HashtagPlatform, string[]> = {
    instagram: ['#InstaDaily', '#PhotoOfTheDay', '#ExplorePage', '#VisualStorytelling', '#CreateEveryDay', '#CreativeLife', '#DailyInspiration'],
    tiktok: ['#TikTokCreators', '#LearnOnTikTok', '#CreatorCommunity', '#DailyClips', '#StoryTime', '#CreativeTok', '#ShareTheJourney'],
    youtube: ['#YouTubeCreator', '#YouTubeCommunity', '#VideoCreators', '#WatchNow', '#CreatorStudio', '#HowToGuide', '#NewUpload'],
  };

  const broad = Array.from(
    new Set([
      `#${primary}`,
      `#${secondary}`,
      `#${primary}Life`,
      ...platformBroad[platform],
    ])
  ).slice(variation % 2, (variation % 2) + 8);

  const niche = Array.from(
    new Set([
      `#${joinedTopic}`,
      `#${primary}Community`,
      `#${primary}Tips`,
      `#${primary}Inspiration`,
      `#${primary}Journey`,
      `#${primary}Craft`,
      `#${secondary}Notes`,
      `#Modern${primary}`,
      `#${primary}Workflow`,
      `#${primary}Culture`,
    ])
  ).slice(0, 8);

  const specificSuffixes =
    platform === 'youtube'
      ? ['Tutorial', 'Walkthrough', 'Breakdown', 'BehindTheScenes', 'DeepDive', 'TipsAndTricks']
      : platform === 'tiktok'
      ? ['Hacks', 'Checklist', 'Routine', 'Process', 'StepByStep', 'MiniVlog']
      : ['Details', 'Editorial', 'Moodboard', 'Diary', 'Craftsmanship', 'Showcase'];

  const specific = Array.from(
    new Set([
      ...specificSuffixes.map((sfx) => `#${joinedTopic}${sfx}`),
      ...words.map((w) => `#${pascal(w)}Focused`),
      `#MadeWithCare`,
    ])
  ).slice(0, 8);

  return { broad, niche, specific };
}

// =============================
// 7. PROFESSIONAL EMAIL GENERATOR
// =============================
export function generateEmailLocal(opts: {
  recipientRole: string;
  recipientName: string;
  senderName: string;
  purpose: string;
  details: string;
  tone: EmailTone;
}): GeneratedEmailResult {
  const role = opts.recipientRole.trim() || 'Team Lead';
  const recip = opts.recipientName.trim() || role;
  const sender = opts.senderName.trim() || 'Alex Morgan';
  const purpose = opts.purpose.trim() || 'upcoming coordination';
  const details = opts.details.trim() || 'I would appreciate confirming our next steps and schedule.';

  const subjects = [
    `${purpose.charAt(0).toUpperCase() + purpose.slice(1)} — Quick Update`,
    `Regarding ${purpose} (${role})`,
    `Next Steps: ${purpose}`,
  ];

  const greeting: Record<EmailTone, string> = {
    formal: `Dear ${recip},`,
    business: `Dear ${recip},`,
    polite: `Hello ${recip},`,
    friendly: `Hi ${recip},`,
  };

  const opener: Record<EmailTone, string> = {
    formal: `I am writing to formally follow up in your capacity as ${role} regarding ${purpose}.`,
    business: `I hope this message finds you well. I am reaching out to coordinate on ${purpose}.`,
    polite: `I hope your week is going smoothly. Thank you in advance for taking a moment to review ${purpose}.`,
    friendly: `Hope you’re having a great week! I wanted to touch base quickly about ${purpose}.`,
  };

  const closingLine: Record<EmailTone, string> = {
    formal: 'Please let me know at your earliest convenience how you would like to proceed.',
    business: 'Please share any feedback or preferred timing so we can keep things on schedule.',
    polite: 'Whenever you have a brief moment, I would be grateful for your thoughts on this.',
    friendly: 'Let me know what works best on your end—happy to adjust!',
  };

  const signoff: Record<EmailTone, string> = {
    formal: 'Sincerely',
    business: 'Best regards',
    polite: 'Warm regards',
    friendly: 'Best',
  };

  const body = `${greeting[opts.tone]}\n\n${opener[opts.tone]}\n\n${details}\n\n${closingLine[opts.tone]}\n\n${signoff[opts.tone]},\n${sender}`;

  return { subjects, body };
}

// =============================
// 8. COVER LETTER MAKER (STRICTLY NON-FABRICATING)
// =============================
export function generateCoverLetterLocal(opts: {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  jobTitle: string;
  company: string;
  hiringManager: string;
  qualifications: string;
  skills: string;
  experience: string;
  style: CoverLetterStyle;
  dateFormatted: string;
}): string {
  const fullName = opts.fullName.trim() || '[Your Name]';
  const jobTitle = opts.jobTitle.trim() || '[Target Job Title]';
  const company = opts.company.trim() || '[Company Name]';
  const hiringManager = opts.hiringManager.trim() || 'Hiring Team';

  const contactParts = [opts.email.trim(), opts.phone.trim(), opts.location.trim()].filter(Boolean);
  const headerLines = [fullName];
  if (contactParts.length > 0) headerLines.push(contactParts.join(' | '));
  headerLines.push('', opts.dateFormatted, '', `Dear ${hiringManager},`);

  const openingMap: Record<CoverLetterStyle, string> = {
    executive: `I am writing to submit my candidacy for the ${jobTitle} position at ${company}.`,
    modern: `I am excited to apply for the ${jobTitle} role at ${company}.`,
    enthusiastic: `It is with genuine enthusiasm that I apply for the ${jobTitle} opportunity at ${company}.`,
    concise: `Please accept my application for the ${jobTitle} opening at ${company}.`,
  };

  const paragraphs: string[] = [];

  let firstPara = openingMap[opts.style];
  if (opts.qualifications.trim()) {
    firstPara += ` My background includes ${opts.qualifications.trim()}.`;
  }
  paragraphs.push(firstPara);

  if (opts.skills.trim()) {
    paragraphs.push(
      `Across my work, I have developed practical strengths in ${opts.skills.trim()}, which align directly with the responsibilities of a ${jobTitle}.`
    );
  }

  if (opts.experience.trim()) {
    paragraphs.push(
      `In particular, my experience includes: ${opts.experience.trim()}. I focus on clear communication, dependable follow-through, and thoughtful problem-solving.`
    );
  }

  if (!opts.qualifications.trim() && !opts.skills.trim() && !opts.experience.trim()) {
    paragraphs.push(
      `I welcome the chance to contribute my background directly to ${company} and discuss how I can support your team’s goals.`
    );
  }

  const closingMap: Record<CoverLetterStyle, string> = {
    executive: `Thank you for your time and consideration. I look forward to discussing how I can add value to ${company}.`,
    modern: `Thank you for considering my application. I would appreciate the opportunity to speak with your team about this role.`,
    enthusiastic: `Thank you for reviewing my application—I would be delighted to speak further about contributing to ${company}.`,
    concise: `Thank you for your consideration. I am available for an interview at your convenience.`,
  };

  paragraphs.push(closingMap[opts.style]);

  return `${headerLines.join('\n')}\n\n${paragraphs.join('\n\n')}\n\nSincerely,\n${fullName}`;
}

// =============================
// 9. STORY WRITER ENGINE (BUILT-IN TEMPLATE ENGINE)
// =============================
export function generateStoryLocal(opts: {
  idea: string;
  genre: StoryGenre;
  length: StoryLength;
  style: StoryStyle;
  protagonist?: string;
}): { outline: string; story: string } {
  const idea = opts.idea.trim() || 'an unexpected message arriving just before midnight';
  const hero = opts.protagonist?.trim() || 'Maya';
  const firstPerson = opts.style === 'First Person Intimate';
  const subj = firstPerson ? 'I' : hero;
  const obj = firstPerson ? 'me' : hero;
  const poss = firstPerson ? 'my' : 'her';
  const verbS = firstPerson ? '' : 's';

  const genreOpeners: Record<StoryGenre, string> = {
    romance: `Rain tapped softly against the café glass while lanterns reflected down the wet street.`,
    adventure: `Maps lay spread across the timber table as salt wind rattled the harbor shutters.`,
    mystery: `At eleven minutes past midnight, the brass clock in the hallway stopped without a sound.`,
    fantasy: `Blue starlight shimmered along the stone aqueduct where old runes quietly woke.`,
    comedy: `What was meant to be a calm Tuesday morning unravelled before the kettle even boiled.`,
    drama: `An unopened envelope sat beside two untouched cups on the kitchen counter.`,
    horror: `Every streetlight on Elm Row flickered out in sequence, leaving only the porch bulb humming.`,
    inspirational: `Dawn broke gold over the quiet workshop where months of patient effort sat half-finished.`,
  };

  const genreTurns: Record<StoryGenre, string> = {
    romance: `Instead of hurrying past, two conversations overlapped—honest, unguarded, and warmer than expected.`,
    adventure: `Within an hour, a single compass bearing turned uncertainty into an open route north.`,
    mystery: `A smudge of ink inside the margin pointed to someone everyone assumed had left years ago.`,
    fantasy: `Silver sparks lifted from the cobblestone path, answering a question older than the city wall.`,
    comedy: `Trying to fix one tiny mistake somehow convinced three neighbors that a parade was starting.`,
    drama: `Saying the truth aloud felt heavier than silence, yet the air in the room finally cleared.`,
    horror: `On the far side of the frosted window, footsteps paused—then slowly mirrored the breathing inside.`,
    inspirational: `Remembering why the work mattered in the first place steadied every uncertain hand.`,
  };

  const outline = [
    `Story Outline (${opts.genre.toUpperCase()} · ${opts.style})`,
    `• Act I — Setup: ${subj} face${verbS} ${idea} inside an evocative setting.`,
    `• Act II — Turning Point: ${genreTurns[opts.genre]}`,
    `• Act III — Resolution: ${subj} confront${verbS} the central choice and emerge changed.`,
  ].join('\n');

  const p1 = `${genreOpeners[opts.genre]} ${subj} had been thinking about ${idea} all week, convinced nothing unusual could come from one ordinary decision.`;
  const p2 = `${genreTurns[opts.genre]} Looking down at ${poss} notes, ${subj} realized turning back now would leave the most important answer forever out of reach.`;
  const p3 = `Step by step, every clue and small decision began to connect. What initially unsettled ${obj} slowly clarified into purpose and resolve.`;
  const p4 = `By the time the light shifted across the horizon, ${idea} was no longer an unanswered question—it was the doorway into a brand-new chapter.`;

  const sceneExtra1 = `\n\nAlong the way, an unexpected ally offered a detail ${subj} nearly missed: a quiet reminder that patience reveals what haste hides.`;
  const sceneExtra2 = `\n\nAt the final crossroads, the tension peaked. ${subj} took one steady breath, trusted ${poss} instincts, and spoke with unmistakable conviction.`;

  let story = `${p1}\n\n${p2}`;
  if (opts.length === 'medium') {
    story = `${p1}\n\n${p2}\n\n${p3}\n\n${p4}`;
  } else if (opts.length === 'long') {
    story = `Chapter 1 — Spark\n${p1}${sceneExtra1}\n\nChapter 2 — Rising Momentum\n${p2}\n\n${p3}${sceneExtra2}\n\nChapter 3 — Turning Horizon\n${p4}`;
  }

  return { outline, story };
}

export function continueStoryLocal(existingStory: string, genre: StoryGenre, protagonist = 'Maya'): string {
  const clean = existingStory.trim();
  const nextBeats: Record<StoryGenre, string> = {
    romance: `As the evening quieted, ${protagonist} smiled and reached for the handwritten note still tucked beside the cup, knowing neither of them wanted the conversation to end.`,
    adventure: `Beyond the ridge lay an uncharted valley bathed in amber light, and ${protagonist} tightened the pack straps ready for the next ascent.`,
    mystery: `A second key dropped from behind the frame—engraved with tomorrow’s date and a symbol nobody in the archive recognized.`,
    fantasy: `The ancient lantern flared emerald once more, unveiling a staircase suspended above the misty canyon.`,
    comedy: `Before anyone could restore dignity to the living room, the delivery driver arrived holding yet another oversized box.`,
    drama: `After a long silence, they sat down across from each other and began the conversation that should have happened years ago.`,
    horror: `When the basement door clicked shut on its own, the thermometer on the wall plummeted below freezing.`,
    inspirational: `With renewed confidence, ${protagonist} opened the blank page at the front of the journal and wrote down tomorrow’s boldest goal.`,
  };
  return clean ? `${clean}\n\n${nextBeats[genre]}` : nextBeats[genre];
}

// =============================
// 10. FORMAL LETTER GENERATOR (10 CATEGORIES)
// =============================
export function generateFormalLetterLocal(opts: {
  category: LetterCategory;
  senderName: string;
  recipientName: string;
  organization: string;
  subject: string;
  detailPrimary: string;
  detailSecondary: string;
  dateFormatted: string;
}): string {
  const sender = opts.senderName.trim() || 'Alex Morgan';
  const recipient = opts.recipientName.trim() || 'Recipient Name';
  const org = opts.organization.trim();
  const subject = opts.subject.trim() || 'Correspondence';
  const d1 = opts.detailPrimary.trim() || 'the matter discussed earlier';
  const d2 = opts.detailSecondary.trim() || 'Please let me know if any additional details are needed.';

  const header = `${opts.dateFormatted}\n\nTo: ${recipient}${org ? `\n${org}` : ''}\nSubject: ${subject}\n\nDear ${recipient},`;

  const bodies: Record<LetterCategory, string> = {
    'formal-request': `I am writing to formally request ${d1}.\n\n${d2}\n\nThank you very much for your time and consideration of this request.`,
    apology: `Please accept my sincere apologies regarding ${d1}.\n\nI take full responsibility for any inconvenience caused. ${d2}\n\nThank you for your patience and understanding.`,
    complaint: `I am writing to raise a formal concern regarding ${d1}.\n\n${d2}\n\nI kindly request a prompt review and resolution, and I appreciate your attention to this matter.`,
    invitation: `We are delighted to invite you to ${d1}.\n\n${d2}\n\nKindly RSVP at your convenience so we can finalize arrangements.`,
    'thank-you': `I wanted to express my heartfelt thanks for ${d1}.\n\n${d2}\n\nYour kindness and support are truly appreciated.`,
    resignation: `Please accept this letter as formal notice of my resignation from my position, with my final working day on ${d1}.\n\n${d2}\n\nI am grateful for the opportunities and collaboration during my time here and will support a smooth transition.`,
    permission: `I am writing to respectfully ask permission for ${d1}.\n\n${d2}\n\nI will ensure all responsibilities and guidelines are carefully respected. Thank you for considering my request.`,
    recommendation: `I am pleased to write this letter of recommendation on behalf of ${d1}.\n\n${d2}\n\nI recommend them without hesitation and remain available if you require any further verification.`,
    personal: `I hope this letter finds you in good health and spirits. I wanted to reach out regarding ${d1}.\n\n${d2}\n\nLooking forward to catching up with you soon.`,
    business: `On behalf of ${org || 'our team'}, I am writing regarding ${d1}.\n\n${d2}\n\nWe value our ongoing partnership and look forward to confirming next steps.`,
  };

  const signoff = opts.category === 'personal' ? 'Warmly' : 'Sincerely';
  return `${header}\n\n${bodies[opts.category]}\n\n${signoff},\n${sender}`;
}

// =============================
// 11. TRANSLATOR REGISTRY & CHUNKING
// =============================
export const TRANSLATION_LANGUAGES: TranslationLanguage[] = [
  { code: 'en', name: 'English', nativeName: 'English', myMemorySupported: true },
  { code: 'fr', name: 'French', nativeName: 'Français', myMemorySupported: true },
  { code: 'sw', name: 'Swahili', nativeName: 'Kiswahili', myMemorySupported: true },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', myMemorySupported: true },
  { code: 'es', name: 'Spanish', nativeName: 'Español', myMemorySupported: true },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', myMemorySupported: true },
  { code: 'de', name: 'German', nativeName: 'Deutsch', myMemorySupported: true },
  { code: 'zh-CN', name: 'Chinese (Simplified)', nativeName: '简体中文', myMemorySupported: true },
  { code: 'zh-TW', name: 'Chinese (Traditional)', nativeName: '繁體中文', myMemorySupported: true },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', myMemorySupported: true },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', myMemorySupported: true },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', myMemorySupported: true },
  { code: 'ko', name: 'Korean', nativeName: '한국어', myMemorySupported: true },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', myMemorySupported: true },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', myMemorySupported: true },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', myMemorySupported: true },
  { code: 'pl', name: 'Polish', nativeName: 'Polski', myMemorySupported: true },
  { code: 'sv', name: 'Swedish', nativeName: 'Svenska', myMemorySupported: true },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', myMemorySupported: true },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', myMemorySupported: true },
  { code: 'th', name: 'Thai', nativeName: 'ไทย', myMemorySupported: true },
  { code: 'el', name: 'Greek', nativeName: 'Ελληνικά', myMemorySupported: true },
  { code: 'uk', name: 'Ukrainian', nativeName: 'Українська', myMemorySupported: true },
  { code: 'am', name: 'Amharic', nativeName: 'አማርኛ', myMemorySupported: true },
  { code: 'yo', name: 'Yoruba', nativeName: 'Yorùbá', myMemorySupported: true },
  { code: 'zu', name: 'Zulu', nativeName: 'isiZulu', myMemorySupported: true },
  { code: 'lg', name: 'Luganda', nativeName: 'Oluganda', myMemorySupported: false },
];

export function detectLikelyLanguageLocal(text: string): { code: string; name: string; confident: boolean } {
  const sample = text.trim();
  if (/[\u0600-\u06FF]/.test(sample)) return { code: 'ar', name: 'Arabic', confident: true };
  if (/[\u4E00-\u9FFF]/.test(sample)) return { code: 'zh-CN', name: 'Chinese (Simplified)', confident: true };
  if (/[\u3040-\u30FF]/.test(sample)) return { code: 'ja', name: 'Japanese', confident: true };
  if (/[\uAC00-\uD7AF]/.test(sample)) return { code: 'ko', name: 'Korean', confident: true };
  if (/[\u0900-\u097F]/.test(sample)) return { code: 'hi', name: 'Hindi', confident: true };
  if (/[\u0400-\u04FF]/.test(sample)) return { code: 'ru', name: 'Russian', confident: true };
  if (/[\u1200-\u137F]/.test(sample)) return { code: 'am', name: 'Amharic', confident: true };

  const lower = ` ${sample.toLowerCase()} `;
  if (/\b(habari|asante|karibu|sana|nyumbani|kazi|rafiki|kwaheri)\b/.test(lower)) {
    return { code: 'sw', name: 'Swahili', confident: true };
  }
  if (/\b(bonjour|merci|avec|pour|dans|les|des|est|vous)\b/.test(lower)) {
    return { code: 'fr', name: 'French', confident: true };
  }
  if (/\b(hola|gracias|para|con|los|las|que|pero)\b/.test(lower)) {
    return { code: 'es', name: 'Spanish', confident: true };
  }
  if (/\b(obrigado|olá|para|com|você|não|mais|uma)\b/.test(lower)) {
    return { code: 'pt', name: 'Portuguese', confident: true };
  }
  if (/\b(hallo|danke|und|der|die|das|mit|für|ist)\b/.test(lower)) {
    return { code: 'de', name: 'German', confident: true };
  }
  return { code: 'en', name: 'English', confident: false };
}

export function chunkTextForTranslation(text: string, maxChunkLen = 450): string[] {
  const clean = text.trim();
  if (!clean) return [];
  if (clean.length <= maxChunkLen) return [clean];

  const sentences = clean.match(/[^.!?]+[.!?]*\s*/g) || [clean];
  const chunks: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    if (sentence.length > maxChunkLen) {
      if (current.trim()) {
        chunks.push(current.trim());
        current = '';
      }
      const words = sentence.split(/\s+/);
      let piece = '';
      for (const word of words) {
        if ((piece + ' ' + word).trim().length > maxChunkLen) {
          if (piece.trim()) chunks.push(piece.trim());
          piece = word;
        } else {
          piece = (piece + ' ' + word).trim();
        }
      }
      if (piece.trim()) chunks.push(piece.trim());
      continue;
    }

    if ((current + ' ' + sentence).trim().length > maxChunkLen) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current = `${current} ${sentence}`.trim();
    }
  }

  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

// =============================
// 12. SENTENCE REWRITER ENGINE
// =============================
const SIMPLE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\butilize\b/gi, 'use'],
  [/\bfacilitate\b/gi, 'help'],
  [/\bcommence\b/gi, 'start'],
  [/\bterminate\b/gi, 'end'],
  [/\bsubsequently\b/gi, 'later'],
  [/\bapproximately\b/gi, 'about'],
  [/\bdemonstrate\b/gi, 'show'],
  [/\bassistance\b/gi, 'help'],
  [/\bobtain\b/gi, 'get'],
  [/\bsubstantial\b/gi, 'large'],
  [/\bin order to\b/gi, 'to'],
  [/\bdue to the fact that\b/gi, 'because'],
  [/\bwith regard to\b/gi, 'about'],
];

const ELEVATED_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\buse\b/gi, 'utilize'],
  [/\bhelp\b/gi, 'assist'],
  [/\bget\b/gi, 'obtain'],
  [/\bshow\b/gi, 'demonstrate'],
  [/\bbig\b/gi, 'significant'],
  [/\bfast\b/gi, 'efficient'],
  [/\bgood\b/gi, 'effective'],
  [/\bneed\b/gi, 'require'],
  [/\bstart\b/gi, 'initiate'],
  [/\bfix\b/gi, 'resolve'],
  [/\bbuy\b/gi, 'acquire'],
  [/\bcheck\b/gi, 'verify'],
];

const EXPAND_CONTRACTIONS: Array<[RegExp, string]> = [
  [/\bcan't\b/gi, 'cannot'],
  [/\bwon't\b/gi, 'will not'],
  [/\bdon't\b/gi, 'do not'],
  [/\bdoesn't\b/gi, 'does not'],
  [/\bdidn't\b/gi, 'did not'],
  [/\bisn't\b/gi, 'is not'],
  [/\baren't\b/gi, 'are not'],
  [/\bi'm\b/gi, 'I am'],
  [/\bwe're\b/gi, 'we are'],
  [/\bthey're\b/gi, 'they are'],
  [/\bit's\b/gi, 'it is'],
  [/\bthat's\b/gi, 'that is'],
];

const ADD_CONTRACTIONS: Array<[RegExp, string]> = [
  [/\bcannot\b/gi, "can't"],
  [/\bdo not\b/gi, "don't"],
  [/\bdoes not\b/gi, "doesn't"],
  [/\bis not\b/gi, "isn't"],
  [/\bare not\b/gi, "aren't"],
  [/\bwe are\b/gi, "we're"],
  [/\bit is\b/gi, "it's"],
];

function applyReplacementList(input: string, pairs: Array<[RegExp, string]>): string {
  let out = input;
  for (const [regex, replacement] of pairs) {
    out = out.replace(regex, (match) => preserveMatchCase(match, replacement));
  }
  return out;
}

export function rewriteTextLocal(
  text: string,
  style: RewriteStyle,
  lengthMode: RewriteLengthMode
): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';

  const sentences = clean
    .match(/[^.!?]+[.!?]*/g)
    ?.map((s) => s.trim())
    .filter(Boolean) ?? [clean];

  const transformed = sentences.map((sentence, idx) => {
    let s = sentence;

    if (style === 'simple') {
      s = applyReplacementList(s, SIMPLE_REPLACEMENTS);
      s = applyReplacementList(s, ADD_CONTRACTIONS);
    } else if (style === 'professional') {
      s = applyReplacementList(s, EXPAND_CONTRACTIONS);
      s = applyReplacementList(s, [
        [/\bget\b/gi, 'receive'],
        [/\bfix\b/gi, 'resolve'],
        [/\bcheck\b/gi, 'review'],
        [/\ba lot of\b/gi, 'numerous'],
      ]);
    } else if (style === 'formal') {
      s = applyReplacementList(s, EXPAND_CONTRACTIONS);
      s = applyReplacementList(s, ELEVATED_REPLACEMENTS);
    } else if (style === 'academic') {
      s = applyReplacementList(s, EXPAND_CONTRACTIONS);
      s = applyReplacementList(s, ELEVATED_REPLACEMENTS);
      if (idx > 0 && !/^(However|Furthermore|Moreover|Additionally|Consequently)/i.test(s)) {
        s = `Furthermore, ${s.charAt(0).toLowerCase()}${s.slice(1)}`;
      }
    } else if (style === 'friendly') {
      s = applyReplacementList(s, SIMPLE_REPLACEMENTS);
      s = applyReplacementList(s, ADD_CONTRACTIONS);
      s = applyReplacementList(s, [
        [/\bverify\b/gi, 'check'],
        [/\binform\b/gi, 'let you know'],
        [/\bassist\b/gi, 'help'],
      ]);
    } else if (style === 'creative') {
      s = applyReplacementList(s, [
        [/\bgood\b/gi, 'remarkable'],
        [/\bbig\b/gi, 'sweeping'],
        [/\bfast\b/gi, 'brisk'],
        [/\bvery\b/gi, 'vividly'],
      ]);
    }

    if (lengthMode === 'shorter') {
      s = s
        .replace(/\b(really|actually|basically|literally|very|quite)\s+/gi, '')
        .replace(/\bin order to\b/gi, 'to')
        .replace(/\bdue to the fact that\b/gi, 'because')
        .replace(/\bat the present time\b/gi, 'now');
    } else if (lengthMode === 'longer') {
      if (!/[!?]$/.test(s) && s.split(/\s+/).length < 22) {
        const body = s.replace(/\.$/, '');
        const ext =
          style === 'academic'
            ? ', which underscores the broader context of this point.'
            : style === 'friendly'
            ? ', keeping everything clear and approachable for readers.'
            : ', ensuring greater clarity and practical impact.';
        s = `${body}${ext}`;
      }
    }

    // Ensure proper punctuation and capital letter
    s = s.trim();
    s = s.charAt(0).toUpperCase() + s.slice(1);
    if (!/[.!?]$/.test(s)) s += '.';
    return s;
  });

  return transformed.join(' ');
}
