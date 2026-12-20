export type StudyToolId =
  | 'english-learning-centre'
  | 'english-vocab-grammar'
  | 'math-calculator'
  | 'flashcards'
  | 'quiz-maker'
  | 'daily-learning-challenges'
  | 'timetable-maker'
  | 'study-planner'
  | 'exam-countdown'
  | 'vocabulary-trainer'
  | 'spelling-practice'
  | 'reading-practice';

export type StudyLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type StudyDifficulty = 'Easy' | 'Medium' | 'Difficult';
export type EnglishVariant = 'US' | 'UK' | 'Both';

export interface EnglishLessonExercise {
  id: string;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface EnglishLesson {
  id: string;
  pathId: string;
  pathTitle: string;
  order: number;
  level: StudyLevel;
  topic: string;
  title: string;
  summary: string;
  explanation: string[];
  examples: Array<{ sentence: string; note: string }>;
  usUkNote?: string;
  pronunciationTip?: string;
  writingPrompt: string;
  writingModel: string;
  exercises: EnglishLessonExercise[];
}

export type GrammarExerciseFormat = 'mcq' | 'fill-blank' | 'correction';

export type GrammarTopic =
  | 'Nouns'
  | 'Pronouns'
  | 'Verbs'
  | 'Adjectives'
  | 'Adverbs'
  | 'Prepositions'
  | 'Conjunctions'
  | 'Articles'
  | 'Sentence structure'
  | 'Punctuation'
  | 'Tenses'
  | 'Active & passive voice'
  | 'Direct & indirect speech'
  | 'Subject-verb agreement';

export interface GrammarQuestion {
  id: string;
  topic: GrammarTopic;
  difficulty: StudyDifficulty;
  format: GrammarExerciseFormat;
  prompt: string;
  options?: string[];
  correctAnswer: string;
  acceptedAnswers?: string[];
  explanation: string;
  usUkNote?: string;
}

export type MathPracticeTopic =
  | 'Arithmetic'
  | 'Fractions & Decimals'
  | 'Percentages & Ratios'
  | 'Powers & Roots'
  | 'Algebra'
  | 'Geometry & Volume';

export interface MathPracticeItem {
  id: string;
  topic: MathPracticeTopic;
  difficulty: StudyDifficulty;
  prompt: string;
  options?: string[];
  answer: string;
  steps: string[];
}

export type FlashcardRating = 'new' | 'easy' | 'difficult' | 'learned';

export interface StudyFlashcardMedia {
  frontImageDataUrl?: string;
  backImageDataUrl?: string;
}

export type QuizQuestionType = 'mcq' | 'true-false' | 'fill-blank';

export interface QuizQuestionItem {
  id: string;
  type: QuizQuestionType;
  prompt: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
}

export interface StudyQuiz {
  id: string;
  title: string;
  subject: 'English' | 'Mathematics' | 'Science' | 'Geography' | 'History' | 'General Knowledge' | string;
  difficulty: StudyDifficulty;
  timeLimitSeconds: number;
  questions: QuizQuestionItem[];
  isSample?: boolean;
  updatedAt: number;
}

export type DailyChallengeSubject =
  | 'English Vocabulary'
  | 'Grammar'
  | 'Mathematics'
  | 'General Knowledge'
  | 'Science'
  | 'Reading Comprehension'
  | 'Spelling';

export interface DailyChallengeItem {
  id: string;
  subject: DailyChallengeSubject;
  prompt: string;
  passage?: string;
  options?: string[];
  correctAnswer: string;
  hint: string;
  explanation: string;
  points: number;
}

export type WeekDay =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

export type PriorityLevel = 'High' | 'Medium' | 'Low';

export interface StudyTimetableSession {
  id: string;
  subject: string;
  day: WeekDay;
  startTime: string; // HH:MM
  durationMinutes: number;
  priority: PriorityLevel;
  roomOrNote: string;
  updatedAt: number;
}

export interface StudyPlanTask {
  id: string;
  goalTitle: string;
  subject: string;
  chapterTopic: string;
  dueDate: string; // YYYY-MM-DD
  estimatedMinutes: number;
  loggedMinutes: number;
  completed: boolean;
  notes: string;
  updatedAt: number;
}

export interface ExamMilestone {
  id: string;
  title: string;
  done: boolean;
}

export interface StudyExamItem {
  id: string;
  examName: string;
  subject: string;
  examDateTime: string; // YYYY-MM-DDTHH:MM
  milestones: ExamMilestone[];
  notes: string;
  updatedAt: number;
}

export interface StudyVocabEntry {
  id: string;
  word: string;
  ukVariant?: string;
  usVariant?: string;
  ipa: string;
  level: StudyLevel;
  partOfSpeech: string;
  meaning: string;
  examples: string[];
  synonyms: string[];
  antonyms: string[];
  usageNote: string;
  fillSentence: string;
}

export interface StudySpellingWord {
  id: string;
  word: string;
  ukVariant?: string;
  usVariant?: string;
  level: StudyLevel;
  partOfSpeech: string;
  definition: string;
  exampleSentence: string;
  misspelledForm: string;
  missingPattern: string;
  tip: string;
}

export type ReadingGenre =
  | 'Short Stories'
  | 'Educational Articles'
  | 'Everyday Conversations'
  | 'Professional Passages';

export interface ReadingComprehensionQ {
  id: string;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface ReadingPassage {
  id: string;
  title: string;
  level: StudyLevel;
  genre: ReadingGenre;
  wordCount: number;
  estimatedMinutes: number;
  paragraphs: string[];
  usUkNote?: string;
  vocabularyNotes: Array<{ term: string; meaning: string }>;
  questions: ReadingComprehensionQ[];
}

export interface StudyProgressState {
  completedLessonIds: string[];
  grammarCorrect: number;
  grammarAttempted: number;
  mathCorrect: number;
  mathAttempted: number;
  quizzesCompleted: number;
  quizBestPercent: number;
  vocabLearnedIds: string[];
  vocabDifficultIds: string[];
  vocabFavoriteIds: string[];
  spellingCorrect: number;
  spellingAttempted: number;
  spellingDifficultIds: string[];
  readingCompletedIds: string[];
  studyMinutesTotal: number;
  dailyPoints: number;
  dailyStreak: number;
  lastChallengeDate: string;
  completedChallengeDates: string[];
  favoriteLessonIds: string[];
  recentLessonIds: string[];
  updatedAt: number;
}

export interface StudyAchievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
}
