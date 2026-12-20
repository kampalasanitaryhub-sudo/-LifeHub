export type WritingToolId =
  | 'text-formatter'
  | 'word-counter'
  | 'grammar-checker'
  | 'paragraph-summarizer'
  | 'caption-generator'
  | 'hashtag-generator'
  | 'professional-email-generator'
  | 'cover-letter-maker'
  | 'story-writer'
  | 'letter-generator'
  | 'text-translator'
  | 'sentence-rewriter'
  | 'vocabulary-builder';

export type EnglishDialect = 'en-US' | 'en-GB';

export type WritingEngineKind = 'local-rules' | 'languagetool-api' | 'mymemory-api' | 'gemini-ai' | 'local-template';

export interface WritingDocument {
  id: string;
  title: string;
  folder: string;
  toolId: WritingToolId | 'shared-workspace';
  content: string;
  wordCount: number;
  charCount: number;
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
  source?: 'local' | 'cloud';
}

export interface WritingVocabProgress {
  favoriteWords: string[];
  masteredWords: string[];
  savedCaptions: string[];
  quizCorrect: number;
  quizTotal: number;
  dailyChallengeDate: string; // YYYY-MM-DD
  dailyChallengeCompleted: boolean;
  updatedAt: number;
}

export interface WordStatsResult {
  words: number;
  charsWithSpaces: number;
  charsWithoutSpaces: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  readingSeconds: number;
  speakingSeconds: number;
  readingLabel: string;
  speakingLabel: string;
  topKeywords: Array<[string, number]>;
}

export interface GrammarSuggestion {
  id: string;
  offset: number;
  length: number;
  original: string;
  replacement: string | null;
  category: 'Spelling' | 'Grammar' | 'Punctuation' | 'Typography' | 'Style';
  title: string;
  explanation: string;
  source: 'local' | 'languagetool' | 'gemini';
  status: 'pending' | 'accepted' | 'rejected';
}

export type SummaryLength = 'short' | 'medium' | 'detailed';

export interface SummaryResult {
  summaryText: string;
  keyPoints: string[];
  originalWordCount: number;
  summaryWordCount: number;
  compressionPercent: number;
}

export type CaptionPlatform = 'social' | 'photo' | 'business' | 'personal';
export type CaptionStyle =
  | 'funny'
  | 'romantic'
  | 'inspirational'
  | 'professional'
  | 'aesthetic'
  | 'motivational';
export type CaptionLength = 'short' | 'medium' | 'long';

export type HashtagPlatform = 'instagram' | 'tiktok' | 'youtube';

export interface HashtagGroups {
  broad: string[];
  niche: string[];
  specific: string[];
}

export type EmailTone = 'formal' | 'friendly' | 'polite' | 'business';

export interface GeneratedEmailResult {
  subjects: string[];
  body: string;
}

export type CoverLetterStyle = 'executive' | 'modern' | 'enthusiastic' | 'concise';

export type StoryGenre =
  | 'romance'
  | 'adventure'
  | 'mystery'
  | 'fantasy'
  | 'comedy'
  | 'drama'
  | 'horror'
  | 'inspirational';

export type StoryLength = 'short' | 'medium' | 'long';

export type StoryStyle =
  | 'First Person Intimate'
  | 'Third Person Literary'
  | 'Cinematic Present'
  | 'Storybook Warm'
  | 'Fast-Paced Thriller';

export type LetterCategory =
  | 'formal-request'
  | 'apology'
  | 'complaint'
  | 'invitation'
  | 'thank-you'
  | 'resignation'
  | 'permission'
  | 'recommendation'
  | 'personal'
  | 'business';

export type RewriteStyle =
  | 'simple'
  | 'professional'
  | 'formal'
  | 'friendly'
  | 'academic'
  | 'creative';

export type RewriteLengthMode = 'shorter' | 'balanced' | 'longer';

export interface TranslationLanguage {
  code: string;
  name: string;
  nativeName?: string;
  myMemorySupported: boolean;
}

export type VocabLevel = 'beginner' | 'intermediate' | 'advanced';

export interface VocabularyWord {
  id: string;
  word: string;
  level: VocabLevel;
  partOfSpeech: 'noun' | 'verb' | 'adjective' | 'adverb';
  phonetic: string;
  syllables: string;
  definition: string;
  synonyms: string[];
  antonyms: string[];
  example: string;
  fillInSentence: string;
}
