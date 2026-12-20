import type {
  CustomWheelRecord,
  EntertainmentHistoryItem,
  EntertainmentProgressState,
  TriviaDifficulty,
  TriviaLeaderboardRecord,
} from '../types/entertainment';

const KEYS = {
  progress: 'lifehub_entertainment_progress_v1',
  wheels: 'lifehub_entertainment_wheels_v1',
};

export function defaultEntertainmentProgress(): EntertainmentProgressState {
  return {
    totalScore: 0,
    riddlesSolved: 0,
    teasersSolved: 0,
    quizzesCompleted: 0,
    triviaBestScore: 0,
    wordBestScore: 0,
    memoryBestLevel: 0,
    puzzlesSolved: 0,
    dailyStreak: 0,
    lastDailyDate: '',
    completedDailyKeys: [],
    favoriteJokeIds: [],
    reportedJokeIds: [],
    recentHistory: [],
    updatedAt: Date.now(),
  };
}

function clampInt(val: unknown, min: number, max: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function sanitizeStringArray(arr: unknown, maxLen: number, maxItemLen: number): string[] {
  if (!Array.isArray(arr)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of arr) {
    if (typeof item !== 'string') continue;
    const clean = item.trim().slice(0, maxItemLen);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= maxLen) break;
  }
  return out;
}

function sanitizeHistoryArray(arr: unknown): EntertainmentHistoryItem[] {
  if (!Array.isArray(arr)) return [];
  const out: EntertainmentHistoryItem[] = [];
  for (const item of arr) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<EntertainmentHistoryItem>;
    const id = String(obj.id || `hist_${out.length}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `hist_${out.length}`;
    const toolId = String(obj.toolId || 'entertainment').trim().slice(0, 64) || 'entertainment';
    const label = String(obj.label || 'Game').trim().slice(0, 100) || 'Game';
    const score = clampInt(obj.score, 0, 1000000);
    const playedAt = Math.max(0, Math.round(Number(obj.playedAt || Date.now())));
    out.push({ id, toolId, label, score, playedAt });
    if (out.length >= 30) break;
  }
  return out;
}

export function normalizeEntertainmentProgress(
  input?: Partial<EntertainmentProgressState> | null
): EntertainmentProgressState {
  const base = defaultEntertainmentProgress();
  if (!input) return base;
  const rawLastDaily = typeof input.lastDailyDate === 'string' ? input.lastDailyDate.trim() : '';
  const validLastDaily = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(rawLastDaily) ? rawLastDaily : '';
  return {
    totalScore: clampInt(input.totalScore, 0, 10000000),
    riddlesSolved: clampInt(input.riddlesSolved, 0, 100000),
    teasersSolved: clampInt(input.teasersSolved, 0, 100000),
    quizzesCompleted: clampInt(input.quizzesCompleted, 0, 100000),
    triviaBestScore: clampInt(input.triviaBestScore, 0, 100000),
    wordBestScore: clampInt(input.wordBestScore, 0, 100000),
    memoryBestLevel: clampInt(input.memoryBestLevel, 0, 1000),
    puzzlesSolved: clampInt(input.puzzlesSolved, 0, 100000),
    dailyStreak: clampInt(input.dailyStreak, 0, 10000),
    lastDailyDate: validLastDaily,
    completedDailyKeys: sanitizeStringArray(input.completedDailyKeys, 250, 64),
    favoriteJokeIds: sanitizeStringArray(input.favoriteJokeIds, 150, 64),
    reportedJokeIds: sanitizeStringArray(input.reportedJokeIds, 100, 64),
    recentHistory: sanitizeHistoryArray(input.recentHistory),
    updatedAt: Number(input.updatedAt || Date.now()),
  };
}

export function buildFirestoreEntertainmentProgressPayload(state: EntertainmentProgressState) {
  const norm = normalizeEntertainmentProgress(state);
  return {
    totalScore: norm.totalScore,
    riddlesSolved: norm.riddlesSolved,
    teasersSolved: norm.teasersSolved,
    quizzesCompleted: norm.quizzesCompleted,
    triviaBestScore: norm.triviaBestScore,
    wordBestScore: norm.wordBestScore,
    memoryBestLevel: norm.memoryBestLevel,
    puzzlesSolved: norm.puzzlesSolved,
    dailyStreak: norm.dailyStreak,
    lastDailyDate: norm.lastDailyDate,
    completedDailyKeys: norm.completedDailyKeys,
    favoriteJokeIds: norm.favoriteJokeIds,
    reportedJokeIds: norm.reportedJokeIds,
    recentHistory: norm.recentHistory,
  };
}

export function sanitizeCustomWheelRecord(wheel: Partial<CustomWheelRecord>): CustomWheelRecord {
  const id = String(wheel.id || `wheel_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `wheel_${Date.now()}`;
  const title = String(wheel.title || 'Custom Wheel').trim().slice(0, 80) || 'Custom Wheel';
  const rawSlices = Array.isArray(wheel.slices) ? wheel.slices : [];
  const palette = ['#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#0891b2'];
  const slices = rawSlices
    .slice(0, 32)
    .map((s, idx) => ({
      id: String(s?.id || `sl_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `sl_${idx + 1}`,
      label: String(s?.label || `Option ${idx + 1}`).trim().slice(0, 60) || `Option ${idx + 1}`,
      color: /^#[0-9a-fA-F]{3,8}$/.test(String(s?.color || '')) ? String(s.color) : palette[idx % palette.length],
    }));

  while (slices.length < 2) {
    const idx = slices.length;
    slices.push({
      id: `sl_${idx + 1}`,
      label: `Option ${idx + 1}`,
      color: palette[idx % palette.length],
    });
  }

  return {
    id,
    title,
    slices,
    updatedAt: Number(wheel.updatedAt || Date.now()),
  };
}

export function buildFirestoreEntertainmentWheelPayload(wheel: Partial<CustomWheelRecord>) {
  const clean = sanitizeCustomWheelRecord(wheel);
  return {
    title: clean.title,
    slices: clean.slices,
  };
}

export function sanitizeLeaderboardDisplayName(rawName: string | null | undefined): string {
  const cleaned = String(rawName || '')
    .replace(/@.*/, '') // Never leak email addresses on public leaderboard
    .trim()
    .slice(0, 60);
  return cleaned || 'LifeHub Player';
}

export function buildFirestoreTriviaLeaderboardPayload(params: {
  displayName: string;
  difficulty: TriviaDifficulty;
  score: number;
  accuracyPercent: number;
  questionsCount: number;
}) {
  const validDiff: TriviaDifficulty =
    params.difficulty === 'Easy' || params.difficulty === 'Hard' ? params.difficulty : 'Medium';
  return {
    displayName: sanitizeLeaderboardDisplayName(params.displayName),
    difficulty: validDiff,
    score: clampInt(params.score, 0, 5000),
    accuracyPercent: clampInt(params.accuracyPercent, 0, 100),
    questionsCount: clampInt(params.questionsCount, 1, 30),
  };
}

export function sortLeaderboardEntries(entries: TriviaLeaderboardRecord[]): TriviaLeaderboardRecord[] {
  return [...entries].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.accuracyPercent !== a.accuracyPercent) return b.accuracyPercent - a.accuracyPercent;
    return b.updatedAt - a.updatedAt;
  });
}

export function readLocalEntertainmentProgress(): EntertainmentProgressState {
  try {
    const raw = localStorage.getItem(KEYS.progress);
    if (!raw) return defaultEntertainmentProgress();
    return normalizeEntertainmentProgress(JSON.parse(raw) as Partial<EntertainmentProgressState>);
  } catch {
    return defaultEntertainmentProgress();
  }
}

export function writeLocalEntertainmentProgress(state: EntertainmentProgressState): void {
  try {
    localStorage.setItem(KEYS.progress, JSON.stringify(normalizeEntertainmentProgress(state)));
  } catch {
    // ignore storage quota errors
  }
}

export function readLocalCustomWheels(): CustomWheelRecord[] {
  try {
    const raw = localStorage.getItem(KEYS.wheels);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<CustomWheelRecord>[];
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeCustomWheelRecord);
  } catch {
    return [];
  }
}

export function writeLocalCustomWheels(wheels: CustomWheelRecord[]): void {
  try {
    localStorage.setItem(KEYS.wheels, JSON.stringify(wheels.map(sanitizeCustomWheelRecord)));
  } catch {
    // ignore storage quota errors
  }
}
