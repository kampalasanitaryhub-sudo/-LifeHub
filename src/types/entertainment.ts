export type EntertainmentDifficulty = 'Easy' | 'Medium' | 'Difficult';
export type TriviaDifficulty = 'Easy' | 'Medium' | 'Hard';

export type EntertainmentToolId =
  | 'free-wallpapers'
  | 'riddles'
  | 'brain-teasers'
  | 'fun-quizzes'
  | 'daily-jokes'
  | 'trivia-games'
  | 'random-name-picker'
  | 'spin-the-wheel'
  | 'word-games'
  | 'memory-games'
  | 'puzzle-games';

export type DailyChallengeKind = 'riddle' | 'trivia' | 'brain-teaser' | 'memory' | 'word';

export interface RiddleItem {
  id: string;
  difficulty: EntertainmentDifficulty;
  topic: 'Nature' | 'Objects' | 'Wordplay' | 'Everyday' | 'Logic';
  question: string;
  hint: string;
  answer: string;
  acceptedAnswers: string[];
}

export interface BrainTeaserItem {
  id: string;
  kind: 'logic' | 'number' | 'visual' | 'reasoning';
  difficulty: EntertainmentDifficulty;
  title: string;
  prompt: string;
  visualGrid?: string[]; // optional symbolic visual clue rows
  options: string[];
  correctIndex: number;
  hint: string;
  explanation: string;
}

export type FunQuizGenre =
  | 'Personality Fun'
  | 'General Knowledge'
  | 'Entertainment'
  | 'Lifestyle'
  | 'Science'
  | 'Fun Challenge';

export interface FunQuizQuestion {
  id: string;
  prompt: string;
  options: Array<{
    label: string;
    isCorrect?: boolean; // for scored knowledge/challenge quizzes
    traitKey?: string; // for playful personality quizzes
  }>;
  explanation?: string;
}

export interface FunQuizDefinition {
  id: string;
  title: string;
  genre: FunQuizGenre;
  mode: 'scored' | 'personality';
  description: string;
  disclaimer?: string;
  questions: FunQuizQuestion[];
  personalityOutcomes?: Record<
    string,
    {
      title: string;
      summary: string;
      badgeColor: string;
    }
  >;
}

export interface CleanJokeItem {
  id: string;
  category: 'Everyday' | 'Science & Space' | 'Tech & Coding' | 'Wordplay' | 'Animals' | 'School & Work';
  setup: string;
  punchline: string;
}

export type TriviaTopic =
  | 'Geography'
  | 'History'
  | 'Science'
  | 'Sports'
  | 'Technology'
  | 'Entertainment'
  | 'General Knowledge';

export interface TriviaQuestionItem {
  id: string;
  topic: TriviaTopic;
  difficulty: TriviaDifficulty;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface WheelSlice {
  id: string;
  label: string;
  color: string;
}

export interface CustomWheelRecord {
  id: string;
  title: string;
  slices: WheelSlice[];
  updatedAt: number;
}

export interface WordScrambleItem {
  id: string;
  difficulty: EntertainmentDifficulty;
  word: string;
  hint: string;
  category: string;
}

export interface MissingLetterItem {
  id: string;
  difficulty: EntertainmentDifficulty;
  word: string;
  masked: string;
  clue: string;
}

export interface AnagramItem {
  id: string;
  difficulty: EntertainmentDifficulty;
  sourceWord: string;
  validAnagrams: string[];
  hint: string;
}

export interface SpellingChallengeItem {
  id: string;
  difficulty: EntertainmentDifficulty;
  prompt: string;
  options: string[];
  correctIndex: number;
  note: string;
}

export interface LogicPuzzleItem {
  id: string;
  difficulty: EntertainmentDifficulty;
  title: string;
  scenario: string;
  clues: string[];
  question: string;
  options: string[];
  correctIndex: number;
  hint: string;
  explanation: string;
}

export interface EntertainmentHistoryItem {
  id: string;
  toolId: string;
  label: string;
  score: number;
  playedAt: number;
}

export interface EntertainmentProgressState {
  totalScore: number;
  riddlesSolved: number;
  teasersSolved: number;
  quizzesCompleted: number;
  triviaBestScore: number;
  wordBestScore: number;
  memoryBestLevel: number;
  puzzlesSolved: number;
  dailyStreak: number;
  lastDailyDate: string; // YYYY-MM-DD or ''
  completedDailyKeys: string[]; // e.g. '2026-11-17:riddle'
  favoriteJokeIds: string[];
  reportedJokeIds: string[];
  recentHistory: EntertainmentHistoryItem[];
  updatedAt: number;
}

export interface TriviaLeaderboardRecord {
  id: string;
  ownerId: string;
  displayName: string;
  difficulty: TriviaDifficulty;
  score: number;
  accuracyPercent: number;
  questionsCount: number;
  updatedAt: number;
}

export interface AchievementBadgeDefinition {
  id: string;
  title: string;
  description: string;
  isEarned: (progress: EntertainmentProgressState) => boolean;
}
