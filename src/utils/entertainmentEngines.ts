import type {
  DailyChallengeKind,
  EntertainmentProgressState,
  TriviaQuestionItem,
  WheelSlice,
} from '../types/entertainment';
import {
  BRAIN_TEASERS_BANK,
  CLEAN_JOKES_BANK,
  ENTERTAINMENT_BADGES,
  RIDDLES_BANK,
  TRIVIA_BANK,
  WORD_CHAIN_DICTIONARY,
  WORD_SCRAMBLE_BANK,
} from '../tools/entertainmentContentBank';

// ============================================================================
// DETERMINISTIC DATE ROTATION & DAILY ENTERTAINMENT CHALLENGES
// ============================================================================

export function getLocalIsoDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function hashDateSeed(dateKey: string, salt = ''): number {
  const str = `${dateKey}:${salt}`;
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

export function getDailyChallengeSet(dateKey: string = getLocalIsoDate()) {
  const riddle = RIDDLES_BANK[hashDateSeed(dateKey, 'riddle') % RIDDLES_BANK.length];
  const teaser = BRAIN_TEASERS_BANK[hashDateSeed(dateKey, 'teaser') % BRAIN_TEASERS_BANK.length];
  const joke = CLEAN_JOKES_BANK[hashDateSeed(dateKey, 'joke') % CLEAN_JOKES_BANK.length];

  // Pick 5 varied trivia questions deterministically for Daily Trivia
  const triviaIndices = new Set<number>();
  let offset = 0;
  while (triviaIndices.size < Math.min(5, TRIVIA_BANK.length)) {
    triviaIndices.add(hashDateSeed(dateKey, `triv_${offset}`) % TRIVIA_BANK.length);
    offset += 1;
  }
  const dailyTrivia: TriviaQuestionItem[] = Array.from(triviaIndices).map((idx) => TRIVIA_BANK[idx]);

  const wordChallenge = WORD_SCRAMBLE_BANK[hashDateSeed(dateKey, 'word') % WORD_SCRAMBLE_BANK.length];
  const memorySeed = hashDateSeed(dateKey, 'memory');

  return {
    dateKey,
    riddle,
    teaser,
    joke,
    dailyTrivia,
    wordChallenge,
    memorySeed,
  };
}

export function makeDailyKey(dateKey: string, kind: DailyChallengeKind): string {
  return `${dateKey}:${kind}`;
}

export function computeNextDailyStreak(
  lastDate: string,
  currentStreak: number,
  todayKey: string
): number {
  if (!lastDate) return 1;
  if (lastDate === todayKey) return Math.max(1, currentStreak);
  const prevMs = Date.parse(`${lastDate}T00:00:00Z`);
  const todayMs = Date.parse(`${todayKey}T00:00:00Z`);
  if (!Number.isFinite(prevMs) || !Number.isFinite(todayMs)) return 1;
  const diffDays = Math.round((todayMs - prevMs) / 86400000);
  if (diffDays === 1) return Math.max(1, currentStreak) + 1;
  return 1;
}

export function getEarnedBadgeIds(progress: EntertainmentProgressState): string[] {
  return ENTERTAINMENT_BADGES.filter((b) => b.isEarned(progress)).map((b) => b.id);
}

// ============================================================================
// UNBIASED CRYPTO RANDOM UTILITIES (PICKER & WHEEL)
// ============================================================================

export function cryptoRandomFloat(): number {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    return arr[0] / 4294967296;
  }
  return Math.random();
}

export function fisherYatesShuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(cryptoRandomFloat() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pickRandomNames(
  participants: string[],
  count: number,
  removeSelectedAfterDraw: boolean
): {
  winners: string[];
  remaining: string[];
} {
  const cleanPool = participants.map((p) => p.trim()).filter(Boolean);
  if (cleanPool.length === 0 || count <= 0) {
    return { winners: [], remaining: cleanPool };
  }
  const actualCount = Math.min(count, cleanPool.length);
  const shuffled = fisherYatesShuffle(cleanPool);
  const winners = shuffled.slice(0, actualCount);
  if (!removeSelectedAfterDraw) {
    return { winners, remaining: cleanPool };
  }
  const winCounts = new Map<string, number>();
  for (const w of winners) {
    winCounts.set(w, (winCounts.get(w) ?? 0) + 1);
  }
  const remaining: string[] = [];
  for (const name of cleanPool) {
    const cnt = winCounts.get(name) ?? 0;
    if (cnt > 0) {
      winCounts.set(name, cnt - 1);
    } else {
      remaining.push(name);
    }
  }
  return { winners, remaining };
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells.map((c) => c.replace(/^["']|["']$/g, '').trim()).filter(Boolean);
}

export function parseParticipantImportText(rawText: string): string[] {
  const lines = rawText.split(/\r?\n/);
  const result: string[] = [];
  const nonEmptyCount = lines.filter((l) => l.trim()).length;
  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i].trim();
    if (!rawLine) continue;
    const cells = splitCsvLine(rawLine);
    if (cells.length === 0) continue;
    // Skip obvious single CSV header row
    if (i === 0 && /^(name|names|participant|participants|player|players|member)$/i.test(cells[0])) {
      continue;
    }
    // If the entire file is one comma-separated line (e.g. "Alice, Bob, Carol"), expand all cells
    if (nonEmptyCount === 1 && cells.length > 1) {
      result.push(...cells);
    } else {
      result.push(cells[0]);
    }
  }
  return result;
}

export function computeWheelSpinTarget(
  slices: WheelSlice[],
  currentRotationDeg: number
): {
  winnerIndex: number;
  winnerSlice: WheelSlice;
  nextRotationDeg: number;
} {
  if (slices.length === 0) {
    throw new Error('Wheel requires at least one slice');
  }
  const n = slices.length;
  const winnerIndex = Math.floor(cryptoRandomFloat() * n);
  const sliceDeg = 360 / n;
  // Pointer sits at 0 deg (top center). Slice i spans [i * sliceDeg, (i+1) * sliceDeg] clockwise.
  // After clockwise CSS rotation R deg, the point originally at theta is at (theta + R) % 360.
  // So for center of slice winnerIndex to land at top (0 deg), we want (center + R) % 360 == 0
  const centerDeg = winnerIndex * sliceDeg + sliceDeg / 2;
  const jitter = (cryptoRandomFloat() - 0.5) * sliceDeg * 0.65;
  const desiredMod = (360 - ((centerDeg + jitter) % 360) + 360) % 360;
  const baseFullTurns = 5 * 360 + Math.floor(cryptoRandomFloat() * 3) * 360;
  const currentMod = ((currentRotationDeg % 360) + 360) % 360;
  const deltaMod = (desiredMod - currentMod + 360) % 360;
  const nextRotationDeg = currentRotationDeg + baseFullTurns + deltaMod;
  return {
    winnerIndex,
    winnerSlice: slices[winnerIndex],
    nextRotationDeg,
  };
}

export function resolveSliceIndexFromRotation(sliceCount: number, rotationDeg: number): number {
  if (sliceCount <= 0) return 0;
  const sliceDeg = 360 / sliceCount;
  const pointerAngle = ((-rotationDeg % 360) + 360) % 360;
  return Math.floor(pointerAngle / sliceDeg) % sliceCount;
}

// ============================================================================
// WORD GAMES ENGINES (SCRAMBLE, SEARCH, WORDLE-STYLE, ANAGRAM, WORD CHAIN)
// ============================================================================

export function scrambleWordDeterministic(word: string, seedOffset = 0): string {
  const letters = word.toUpperCase().split('');
  if (letters.length <= 1) return word.toUpperCase();
  const res = [...letters];
  let seed = 17 + seedOffset;
  for (let i = res.length - 1; i > 0; i -= 1) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const j = seed % (i + 1);
    [res[i], res[j]] = [res[j], res[i]];
  }
  const joined = res.join('');
  if (joined === word.toUpperCase()) {
    return `${joined.slice(1)}${joined[0]}`;
  }
  return joined;
}

export type LetterGuessMark = 'correct' | 'present' | 'absent';

export function evaluateWordGuess(guess: string, target: string): LetterGuessMark[] {
  const g = guess.toUpperCase().split('');
  const t = target.toUpperCase().split('');
  const marks: LetterGuessMark[] = new Array(t.length).fill('absent');
  const remainingCounts = new Map<string, number>();

  for (let i = 0; i < t.length; i += 1) {
    if (g[i] === t[i]) {
      marks[i] = 'correct';
    } else {
      remainingCounts.set(t[i], (remainingCounts.get(t[i]) ?? 0) + 1);
    }
  }

  for (let i = 0; i < t.length; i += 1) {
    if (marks[i] === 'correct') continue;
    const ch = g[i];
    const avail = remainingCounts.get(ch) ?? 0;
    if (avail > 0) {
      marks[i] = 'present';
      remainingCounts.set(ch, avail - 1);
    }
  }
  return marks;
}

export interface WordSearchPlacement {
  word: string;
  cells: Array<{ r: number; c: number }>;
}

export interface WordSearchBoard {
  size: number;
  grid: string[][];
  placements: WordSearchPlacement[];
}

export function generateWordSearchBoard(
  words: string[],
  size = 10,
  seedNum = Date.now()
): WordSearchBoard {
  const grid: string[][] = Array.from({ length: size }, () => Array(size).fill(''));
  const placements: WordSearchPlacement[] = [];
  const directions = [
    [0, 1],   // horizontal right
    [1, 0],   // vertical down
    [1, 1],   // diagonal down-right
    [-1, 1],  // diagonal up-right
  ];

  let rngState = Math.abs(seedNum) || 1234567;
  const nextRand = () => {
    rngState = (Math.imul(1664525, rngState) + 1013904223) >>> 0;
    return rngState / 4294967296;
  };

  const sortedWords = [...words].map((w) => w.toUpperCase()).sort((a, b) => b.length - a.length);

  for (const word of sortedWords) {
    let placed = false;
    for (let attempt = 0; attempt < 250 && !placed; attempt += 1) {
      const [dr, dc] = directions[Math.floor(nextRand() * directions.length)];
      const startR = Math.floor(nextRand() * size);
      const startC = Math.floor(nextRand() * size);
      const endR = startR + dr * (word.length - 1);
      const endC = startC + dc * (word.length - 1);
      if (endR < 0 || endR >= size || endC < 0 || endC >= size) continue;

      let fits = true;
      const cells: Array<{ r: number; c: number }> = [];
      for (let k = 0; k < word.length; k += 1) {
        const r = startR + dr * k;
        const c = startC + dc * k;
        const existing = grid[r][c];
        if (existing !== '' && existing !== word[k]) {
          fits = false;
          break;
        }
        cells.push({ r, c });
      }
      if (!fits) continue;

      cells.forEach((pos, idx) => {
        grid[pos.r][pos.c] = word[idx];
      });
      placements.push({ word, cells });
      placed = true;
    }

    // Fallback deterministic linear scan if random tries miss
    if (!placed) {
      outer: for (const [dr, dc] of directions) {
        for (let r = 0; r < size; r += 1) {
          for (let c = 0; c < size; c += 1) {
            const endR = r + dr * (word.length - 1);
            const endC = c + dc * (word.length - 1);
            if (endR < 0 || endR >= size || endC < 0 || endC >= size) continue;
            let fits = true;
            const cells: Array<{ r: number; c: number }> = [];
            for (let k = 0; k < word.length; k += 1) {
              const rr = r + dr * k;
              const cc = c + dc * k;
              if (grid[rr][cc] !== '' && grid[rr][cc] !== word[k]) {
                fits = false;
                break;
              }
              cells.push({ r: rr, c: cc });
            }
            if (fits) {
              cells.forEach((pos, idx) => {
                grid[pos.r][pos.c] = word[idx];
              });
              placements.push({ word, cells });
              break outer;
            }
          }
        }
      }
    }
  }

  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (!grid[r][c]) {
        grid[r][c] = alphabet[Math.floor(nextRand() * alphabet.length)];
      }
    }
  }

  return { size, grid, placements };
}

const CHAIN_DICT_SET = new Set(WORD_CHAIN_DICTIONARY.map((w) => w.toUpperCase()));

export function validateWordChainMove(
  candidateRaw: string,
  previousWord: string,
  usedWords: string[]
): { ok: true; word: string; botReply: string | null } | { ok: false; reason: string } {
  const clean = candidateRaw.trim().toUpperCase();
  if (!/^[A-Z]{3,}$/.test(clean)) {
    return { ok: false, reason: 'Enter a valid English word with at least 3 letters (A-Z).' };
  }
  const requiredStart = previousWord.trim().toUpperCase().slice(-1);
  if (clean[0] !== requiredStart) {
    return { ok: false, reason: `Word must start with "${requiredStart}" (last letter of ${previousWord.toUpperCase()}).` };
  }
  const usedSet = new Set(usedWords.map((u) => u.toUpperCase()));
  if (usedSet.has(clean)) {
    return { ok: false, reason: `"${clean}" has already been played in this chain.` };
  }
  if (!CHAIN_DICT_SET.has(clean) && clean.length < 4) {
    return { ok: false, reason: `Please play a recognized dictionary word starting with "${requiredStart}".` };
  }
  // If user plays a solid >=4-letter alphabetic word even outside our compact set, allow it OR pick bot reply cleanly
  const nextStart = clean.slice(-1);
  const botCandidates = WORD_CHAIN_DICTIONARY.filter(
    (w) => w[0] === nextStart && w !== clean && !usedSet.has(w)
  );
  const botReply = botCandidates.length > 0 ? botCandidates[0] : null;
  return { ok: true, word: clean, botReply };
}

// ============================================================================
// SLIDING PUZZLE SOLVABILITY & ENGINE (3x3, 4x4, 5x5 GUARANTEED SOLVABLE)
// ============================================================================

export function isSlidingBoardSolved(board: number[]): boolean {
  for (let i = 0; i < board.length - 1; i += 1) {
    if (board[i] !== i + 1) return false;
  }
  return board[board.length - 1] === 0;
}

export function isSlidingBoardSolvable(board: number[], size: number): boolean {
  let inversions = 0;
  for (let i = 0; i < board.length; i += 1) {
    if (board[i] === 0) continue;
    for (let j = i + 1; j < board.length; j += 1) {
      if (board[j] !== 0 && board[i] > board[j]) inversions += 1;
    }
  }
  if (size % 2 === 1) {
    return inversions % 2 === 0;
  }
  const blankIdx = board.indexOf(0);
  const blankRowFromBottom = size - Math.floor(blankIdx / size);
  // Even grid solvable iff (blankRowFromBottom odd && inversions even) || (blankRowFromBottom even && inversions odd)
  return (blankRowFromBottom % 2 === 1) === (inversions % 2 === 0);
}

export function generateSolvableSlidingBoard(size: number): number[] {
  const total = size * size;
  const solved = Array.from({ length: total - 1 }, (_, i) => i + 1).concat(0);
  let board = fisherYatesShuffle(solved);

  if (!isSlidingBoardSolvable(board, size)) {
    // Swap two non-zero tiles to flip parity
    const idx1 = board[0] !== 0 ? 0 : 1;
    const idx2 = board[1] !== 0 && idx1 !== 1 ? 1 : 2;
    [board[idx1], board[idx2]] = [board[idx2], board[idx1]];
  }
  if (isSlidingBoardSolved(board)) {
    // Perform a valid blank move + adjacent tile swap if trivially solved
    board = [...solved];
    [board[total - 2], board[total - 1]] = [board[total - 1], board[total - 2]];
    [board[0], board[1]] = [board[1], board[0]];
  }
  return board;
}

export function getSlidingNeighbors(blankIndex: number, size: number): number[] {
  const row = Math.floor(blankIndex / size);
  const col = blankIndex % size;
  const neighbors: number[] = [];
  if (row > 0) neighbors.push(blankIndex - size);
  if (row < size - 1) neighbors.push(blankIndex + size);
  if (col > 0) neighbors.push(blankIndex - 1);
  if (col < size - 1) neighbors.push(blankIndex + 1);
  return neighbors;
}

export function moveSlidingTile(board: number[], tileIndex: number, size: number): number[] | null {
  const blankIndex = board.indexOf(0);
  const neighbors = getSlidingNeighbors(blankIndex, size);
  if (!neighbors.includes(tileIndex)) return null;
  const next = [...board];
  [next[blankIndex], next[tileIndex]] = [next[tileIndex], next[blankIndex]];
  return next;
}

// ============================================================================
// DECOUPLED MULTIPLAYER-READY TURN STATE FOUNDATION (NO FAKE ONLINE PLAYERS)
// ============================================================================

export interface LocalTurnSessionState {
  players: string[];
  scores: number[];
  activePlayerIndex: number;
  roundNumber: number;
}

export function createLocalTurnSession(playerNames: string[]): LocalTurnSessionState {
  const clean = playerNames.map((n) => n.trim()).filter(Boolean);
  const players = clean.length >= 2 ? clean : ['Player 1', 'Player 2'];
  return {
    players,
    scores: players.map(() => 0),
    activePlayerIndex: 0,
    roundNumber: 1,
  };
}

export function advanceLocalTurn(
  session: LocalTurnSessionState,
  pointsEarnedForActivePlayer: number
): LocalTurnSessionState {
  const nextScores = [...session.scores];
  nextScores[session.activePlayerIndex] += Math.max(0, Math.round(pointsEarnedForActivePlayer));
  const nextPlayer = (session.activePlayerIndex + 1) % session.players.length;
  const nextRound = nextPlayer === 0 ? session.roundNumber + 1 : session.roundNumber;
  return {
    ...session,
    scores: nextScores,
    activePlayerIndex: nextPlayer,
    roundNumber: nextRound,
  };
}

// ============================================================================
// WEB AUDIO SYNTHESIZED SFX (NO EXTERNAL ASSETS, GRACEFUL FALLBACK)
// ============================================================================

let sharedAudioCtx: AudioContext | null = null;

export function playGameSound(
  type: 'tick' | 'win' | 'correct' | 'wrong' | 'flip',
  enabled = true
): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    const ctx = sharedAudioCtx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'tick') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(660, now);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.start(now);
      osc.stop(now + 0.05);
    } else if (type === 'flip') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(560, now + 0.07);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (type === 'correct') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.08);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (type === 'win') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.09);
      osc.frequency.setValueAtTime(783.99, now + 0.18);
      osc.frequency.setValueAtTime(1046.5, now + 0.27);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.start(now);
      osc.stop(now + 0.5);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.18);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.21);
    }
  } catch {
    // Audio unavailable or blocked by browser autoplay policy
  }
}
