import type {
  PriorityLevel,
  QuizQuestionType,
  StudyDifficulty,
  StudyExamItem,
  StudyFlashcardMedia,
  StudyPlanTask,
  StudyProgressState,
  StudyQuiz,
  StudyTimetableSession,
  WeekDay,
} from '../types/study';

const STORAGE_KEYS = {
  progress: 'lifehub_study_progress_v1',
  customQuizzes: 'lifehub_study_custom_quizzes_v1',
  timetable: 'lifehub_study_timetable_v1',
  plans: 'lifehub_study_plans_v1',
  exams: 'lifehub_study_exams_v1',
};

const IDB_NAME = 'lifehub_study_db';
const IDB_VERSION = 1;
const STORE_MEDIA = 'flashcard_media';

function openStudyDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_MEDIA)) {
          db.createObjectStore(STORE_MEDIA);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function putFlashcardMedia(
  deckId: string,
  cardId: string,
  media: StudyFlashcardMedia
): Promise<void> {
  const db = await openStudyDb();
  if (!db) return;
  const key = `${deckId}::${cardId}`;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_MEDIA, 'readwrite');
      tx.objectStore(STORE_MEDIA).put(media, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getFlashcardMedia(
  deckId: string,
  cardId: string
): Promise<StudyFlashcardMedia | null> {
  const db = await openStudyDb();
  if (!db) return null;
  const key = `${deckId}::${cardId}`;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_MEDIA, 'readonly');
      const req = tx.objectStore(STORE_MEDIA).get(key);
      req.onsuccess = () => resolve((req.result as StudyFlashcardMedia) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function removeFlashcardMedia(deckId: string, cardId: string): Promise<void> {
  const db = await openStudyDb();
  if (!db) return;
  const key = `${deckId}::${cardId}`;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_MEDIA, 'readwrite');
      tx.objectStore(STORE_MEDIA).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function defaultStudyProgress(): StudyProgressState {
  return {
    completedLessonIds: [],
    grammarCorrect: 0,
    grammarAttempted: 0,
    mathCorrect: 0,
    mathAttempted: 0,
    quizzesCompleted: 0,
    quizBestPercent: 0,
    vocabLearnedIds: [],
    vocabDifficultIds: [],
    vocabFavoriteIds: [],
    spellingCorrect: 0,
    spellingAttempted: 0,
    spellingDifficultIds: [],
    readingCompletedIds: [],
    studyMinutesTotal: 0,
    dailyPoints: 0,
    dailyStreak: 0,
    lastChallengeDate: '',
    completedChallengeDates: [],
    favoriteLessonIds: [],
    recentLessonIds: [],
    updatedAt: 0,
  };
}

function cleanStringList(input: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of input) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, maxLen);
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function normalizeStudyProgress(raw: Partial<StudyProgressState>): StudyProgressState {
  const base = defaultStudyProgress();
  const lastDateRaw = typeof raw.lastChallengeDate === 'string' ? raw.lastChallengeDate.trim() : '';
  const lastChallengeDate = /^\d{4}-\d{2}-\d{2}$/.test(lastDateRaw) ? lastDateRaw : '';

  return {
    completedLessonIds: cleanStringList(raw.completedLessonIds, 100, 80),
    grammarCorrect: Math.min(100000, Math.max(0, Math.round(Number(raw.grammarCorrect) || 0))),
    grammarAttempted: Math.min(100000, Math.max(0, Math.round(Number(raw.grammarAttempted) || 0))),
    mathCorrect: Math.min(100000, Math.max(0, Math.round(Number(raw.mathCorrect) || 0))),
    mathAttempted: Math.min(100000, Math.max(0, Math.round(Number(raw.mathAttempted) || 0))),
    quizzesCompleted: Math.min(100000, Math.max(0, Math.round(Number(raw.quizzesCompleted) || 0))),
    quizBestPercent: Math.min(100, Math.max(0, Math.round(Number(raw.quizBestPercent) || 0))),
    vocabLearnedIds: cleanStringList(raw.vocabLearnedIds, 200, 80),
    vocabDifficultIds: cleanStringList(raw.vocabDifficultIds, 200, 80),
    vocabFavoriteIds: cleanStringList(raw.vocabFavoriteIds, 200, 80),
    spellingCorrect: Math.min(100000, Math.max(0, Math.round(Number(raw.spellingCorrect) || 0))),
    spellingAttempted: Math.min(100000, Math.max(0, Math.round(Number(raw.spellingAttempted) || 0))),
    spellingDifficultIds: cleanStringList(raw.spellingDifficultIds, 200, 80),
    readingCompletedIds: cleanStringList(raw.readingCompletedIds, 100, 80),
    studyMinutesTotal: Math.min(1000000, Math.max(0, Math.round(Number(raw.studyMinutesTotal) || 0))),
    dailyPoints: Math.min(1000000, Math.max(0, Math.round(Number(raw.dailyPoints) || 0))),
    dailyStreak: Math.min(10000, Math.max(0, Math.round(Number(raw.dailyStreak) || 0))),
    lastChallengeDate,
    completedChallengeDates: cleanStringList(raw.completedChallengeDates, 366, 10),
    favoriteLessonIds: cleanStringList(raw.favoriteLessonIds, 100, 80),
    recentLessonIds: cleanStringList(raw.recentLessonIds, 30, 80),
    updatedAt: Number(raw.updatedAt) || base.updatedAt,
  };
}

export function buildFirestoreStudyProgressPayload(progress: StudyProgressState) {
  const n = normalizeStudyProgress(progress);
  return {
    completedLessonIds: n.completedLessonIds,
    grammarCorrect: n.grammarCorrect,
    grammarAttempted: n.grammarAttempted,
    mathCorrect: n.mathCorrect,
    mathAttempted: n.mathAttempted,
    quizzesCompleted: n.quizzesCompleted,
    quizBestPercent: n.quizBestPercent,
    vocabLearnedIds: n.vocabLearnedIds,
    vocabDifficultIds: n.vocabDifficultIds,
    vocabFavoriteIds: n.vocabFavoriteIds,
    spellingCorrect: n.spellingCorrect,
    spellingAttempted: n.spellingAttempted,
    spellingDifficultIds: n.spellingDifficultIds,
    readingCompletedIds: n.readingCompletedIds,
    studyMinutesTotal: n.studyMinutesTotal,
    dailyPoints: n.dailyPoints,
    dailyStreak: n.dailyStreak,
    lastChallengeDate: n.lastChallengeDate,
    completedChallengeDates: n.completedChallengeDates,
    favoriteLessonIds: n.favoriteLessonIds,
    recentLessonIds: n.recentLessonIds,
  };
}

export function buildFirestoreCustomQuizPayload(quiz: StudyQuiz) {
  const difficulty: StudyDifficulty =
    quiz.difficulty === 'Easy' || quiz.difficulty === 'Difficult' ? quiz.difficulty : 'Medium';
  return {
    title: (quiz.title.trim() || 'Untitled Quiz').slice(0, 100),
    subject: (quiz.subject.trim() || 'General Knowledge').slice(0, 50),
    difficulty,
    timeLimitSeconds: Math.min(7200, Math.max(0, Math.round(Number(quiz.timeLimitSeconds) || 0))),
    questions: quiz.questions.slice(0, 40).map((q, idx) => {
      const qType: QuizQuestionType =
        q.type === 'true-false' || q.type === 'fill-blank' ? q.type : 'mcq';
      return {
        id: (q.id || `q_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64),
        type: qType,
        prompt: q.prompt.trim().slice(0, 400),
        ...(Array.isArray(q.options) && q.options.length > 0
          ? { options: q.options.slice(0, 6).map((opt) => opt.trim().slice(0, 160)) }
          : {}),
        correctAnswer: q.correctAnswer.trim().slice(0, 200),
        explanation: q.explanation.trim().slice(0, 400),
      };
    }),
  };
}

export function buildFirestoreTimetablePayload(s: StudyTimetableSession) {
  const validDays = new Set<WeekDay>([
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
  ]);
  const startTime = /^[0-2]\d:[0-5]\d$/.test(s.startTime) ? s.startTime : '09:00';
  const priority: PriorityLevel =
    s.priority === 'High' || s.priority === 'Low' ? s.priority : 'Medium';
  return {
    subject: (s.subject.trim() || 'Study Session').slice(0, 80),
    day: validDays.has(s.day) ? s.day : ('Monday' as WeekDay),
    startTime,
    durationMinutes: Math.min(480, Math.max(5, Math.round(Number(s.durationMinutes) || 45))),
    priority,
    roomOrNote: (s.roomOrNote || '').trim().slice(0, 120),
  };
}

export function buildFirestoreStudyPlanPayload(p: StudyPlanTask) {
  const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(p.dueDate)
    ? p.dueDate
    : new Date().toISOString().slice(0, 10);
  return {
    goalTitle: (p.goalTitle.trim() || 'Term Revision').slice(0, 100),
    subject: (p.subject.trim() || 'General').slice(0, 60),
    chapterTopic: (p.chapterTopic.trim() || 'Topic Review').slice(0, 120),
    dueDate,
    estimatedMinutes: Math.min(600, Math.max(5, Math.round(Number(p.estimatedMinutes) || 30))),
    loggedMinutes: Math.min(10000, Math.max(0, Math.round(Number(p.loggedMinutes) || 0))),
    completed: Boolean(p.completed),
    notes: (p.notes || '').trim().slice(0, 500),
  };
}

export function buildFirestoreExamPayload(e: StudyExamItem) {
  const examDateTime = /^\d{4}-\d{2}-\d{2}T[0-2]\d:[0-5]\d$/.test(e.examDateTime)
    ? e.examDateTime
    : `${new Date().toISOString().slice(0, 10)}T09:00`;
  return {
    examName: (e.examName.trim() || 'Exam').slice(0, 100),
    subject: (e.subject.trim() || 'General').slice(0, 60),
    examDateTime,
    milestones: (e.milestones || []).slice(0, 15).map((m, idx) => ({
      id: (m.id || `m_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64),
      title: (m.title.trim() || 'Revision milestone').slice(0, 120),
      done: Boolean(m.done),
    })),
    notes: (e.notes || '').trim().slice(0, 300),
  };
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota limits
  }
}

export function readLocalStudyProgress(): StudyProgressState {
  return normalizeStudyProgress(readJson<Partial<StudyProgressState>>(STORAGE_KEYS.progress, {}));
}

export function writeLocalStudyProgress(state: StudyProgressState): void {
  writeJson(STORAGE_KEYS.progress, normalizeStudyProgress(state));
}

export function readLocalStudyQuizzes(): StudyQuiz[] {
  const arr = readJson<StudyQuiz[]>(STORAGE_KEYS.customQuizzes, []);
  return Array.isArray(arr) ? arr : [];
}

export function writeLocalStudyQuizzes(items: StudyQuiz[]): void {
  writeJson(STORAGE_KEYS.customQuizzes, items);
}

export function readLocalTimetable(): StudyTimetableSession[] {
  const arr = readJson<StudyTimetableSession[]>(STORAGE_KEYS.timetable, []);
  return Array.isArray(arr) ? arr : [];
}

export function writeLocalTimetable(items: StudyTimetableSession[]): void {
  writeJson(STORAGE_KEYS.timetable, items);
}

export function readLocalStudyPlans(): StudyPlanTask[] {
  const arr = readJson<StudyPlanTask[]>(STORAGE_KEYS.plans, []);
  return Array.isArray(arr) ? arr : [];
}

export function writeLocalStudyPlans(items: StudyPlanTask[]): void {
  writeJson(STORAGE_KEYS.plans, items);
}

export function readLocalStudyExams(): StudyExamItem[] {
  const arr = readJson<StudyExamItem[]>(STORAGE_KEYS.exams, []);
  return Array.isArray(arr) ? arr : [];
}

export function writeLocalStudyExams(items: StudyExamItem[]): void {
  writeJson(STORAGE_KEYS.exams, items);
}
