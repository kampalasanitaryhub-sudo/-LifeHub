import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  HelpCircle,
  Link2,
  RotateCcw,
  Sparkles,
  Trophy,
  Type,
} from 'lucide-react';
import {
  ANAGRAM_BANK,
  MISSING_LETTERS_BANK,
  SPELLING_CHALLENGE_BANK,
  WORD_CHAIN_DICTIONARY,
  WORD_GUESS_5LETTER_ANSWERS,
  WORD_SCRAMBLE_BANK,
  WORD_SEARCH_POOLS,
} from '../../../tools/entertainmentContentBank';
import type { EntertainmentDifficulty } from '../../../types/entertainment';
import {
  cryptoRandomFloat,
  evaluateWordGuess,
  generateWordSearchBoard,
  getDailyChallengeSet,
  getLocalIsoDate,
  makeDailyKey,
  playGameSound,
  scrambleWordDeterministic,
  validateWordChainMove,
  type LetterGuessMark,
} from '../../../utils/entertainmentEngines';
import { useWorkspace } from '../../../context/WorkspaceContext';

type WordGameTab =
  | 'scramble'
  | 'search'
  | 'guessing'
  | 'missing'
  | 'anagram'
  | 'chain'
  | 'spelling';

const WORD_TABS: Array<{ id: WordGameTab; label: string }> = [
  { id: 'scramble', label: 'Word Scramble' },
  { id: 'search', label: 'Word Search' },
  { id: 'guessing', label: 'Word Guessing' },
  { id: 'missing', label: 'Missing Letters' },
  { id: 'anagram', label: 'Anagram Challenge' },
  { id: 'chain', label: 'Word Chain' },
  { id: 'spelling', label: 'Spelling Challenge' },
];

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

export const WordGamesTool: React.FC = () => {
  const { entertainmentProgress, recordEntertainmentSession } = useWorkspace();
  const [activeTab, setActiveTab] = useState<WordGameTab>('scramble');
  const [difficulty, setDifficulty] = useState<EntertainmentDifficulty>('Easy');
  const [score, setScore] = useState(0);
  const [dailyMode, setDailyMode] = useState(false);

  const todayKey = getLocalIsoDate();
  const dailyWordItem = useMemo(() => getDailyChallengeSet(todayKey).wordChallenge, [todayKey]);
  const dailyWordDone = entertainmentProgress.completedDailyKeys.includes(
    makeDailyKey(todayKey, 'word')
  );

  const awardWordPoints = useCallback(
    (pts: number, label: string, isDaily = false) => {
      setScore((prevScore) => {
        const nextTotal = prevScore + pts;
        void recordEntertainmentSession({
          toolId: 'word-games',
          label,
          points: pts,
          dailyKind: isDaily ? 'word' : undefined,
          statPatch: {
            wordBestScore: Math.max(entertainmentProgress.wordBestScore, nextTotal),
          },
        });
        return nextTotal;
      });
    },
    [entertainmentProgress.wordBestScore, recordEntertainmentSession]
  );

  // ---------------- 1. WORD SCRAMBLE ----------------
  const [scrambleIdx, setScrambleIdx] = useState(0);
  const [scrambleInput, setScrambleInput] = useState('');
  const [scrambleHint, setScrambleHint] = useState(false);
  const [scrambleMsg, setScrambleMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const scramblePool = useMemo(
    () => WORD_SCRAMBLE_BANK.filter((w) => w.difficulty === difficulty),
    [difficulty]
  );
  const activeScramble = dailyMode
    ? dailyWordItem
    : scramblePool[scrambleIdx % Math.max(1, scramblePool.length)] || WORD_SCRAMBLE_BANK[0];
  const scrambledText = useMemo(
    () => scrambleWordDeterministic(activeScramble.word, scrambleIdx + (dailyMode ? 3 : 0)),
    [activeScramble.word, dailyMode, scrambleIdx]
  );

  const checkScramble = (e: React.FormEvent) => {
    e.preventDefault();
    if (scrambleInput.trim().toUpperCase() === activeScramble.word) {
      playGameSound('correct', true);
      const pts = difficulty === 'Difficult' ? 35 : difficulty === 'Medium' ? 25 : 15;
      setScrambleMsg({ ok: true, text: `Solved! ${activeScramble.word} (+${pts} pts)` });
      awardWordPoints(pts, dailyMode ? `Daily Word: ${activeScramble.word}` : `Word Scramble: ${activeScramble.word}`, dailyMode);
    } else {
      playGameSound('wrong', true);
      setScrambleMsg({ ok: false, text: 'Keep unscrambling — try revealing the hint.' });
    }
  };

  // ---------------- 2. WORD SEARCH ----------------
  const [searchThemeKey, setSearchThemeKey] = useState<keyof typeof WORD_SEARCH_POOLS>('nature');
  const [searchSeed, setSearchSeed] = useState<number>(101);
  const searchBoard = useMemo(() => {
    const pool = WORD_SEARCH_POOLS[searchThemeKey];
    return generateWordSearchBoard(pool.words, pool.gridSize, searchSeed);
  }, [searchSeed, searchThemeKey]);
  const [searchStartCell, setSearchStartCell] = useState<{ r: number; c: number } | null>(null);
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [searchHintCell, setSearchHintCell] = useState<string | null>(null);
  const [searchSeconds, setSearchSeconds] = useState(0);

  useEffect(() => {
    if (activeTab !== 'search' || foundWords.length >= searchBoard.placements.length) return;
    const t = window.setInterval(() => setSearchSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [activeTab, foundWords.length, searchBoard.placements.length]);

  const foundCellSet = useMemo(() => {
    const set = new Set<string>();
    searchBoard.placements.forEach((p) => {
      if (foundWords.includes(p.word)) {
        p.cells.forEach((cell) => set.add(`${cell.r},${cell.c}`));
      }
    });
    return set;
  }, [foundWords, searchBoard.placements]);

  const handleCellClick = (r: number, c: number) => {
    if (!searchStartCell) {
      setSearchStartCell({ r, c });
      return;
    }
    if (searchStartCell.r === r && searchStartCell.c === c) {
      setSearchStartCell(null);
      return;
    }
    const dr = r - searchStartCell.r;
    const dc = c - searchStartCell.c;
    const steps = Math.max(Math.abs(dr), Math.abs(dc));
    const isLine = dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc);
    if (isLine && steps >= 2) {
      const stepR = dr === 0 ? 0 : dr / Math.abs(dr);
      const stepC = dc === 0 ? 0 : dc / Math.abs(dc);
      let letters = '';
      for (let k = 0; k <= steps; k += 1) {
        letters += searchBoard.grid[searchStartCell.r + stepR * k][searchStartCell.c + stepC * k];
      }
      const reversed = letters.split('').reverse().join('');
      const match = searchBoard.placements.find(
        (p) => !foundWords.includes(p.word) && (p.word === letters || p.word === reversed)
      );
      if (match) {
        playGameSound('correct', true);
        const nextFound = [...foundWords, match.word];
        setFoundWords(nextFound);
        setSearchHintCell(null);
        awardWordPoints(20, `Word Search: ${match.word}`);
      } else {
        playGameSound('wrong', true);
      }
    }
    setSearchStartCell(null);
  };

  // ---------------- 3. WORD GUESSING (5-LETTER) ----------------
  const [guessTargetIdx, setGuessTargetIdx] = useState(0);
  const guessTarget = WORD_GUESS_5LETTER_ANSWERS[guessTargetIdx % WORD_GUESS_5LETTER_ANSWERS.length];
  const [guesses, setGuesses] = useState<string[]>([]);
  const [currentGuess, setCurrentGuess] = useState('');
  const [guessHintShown, setGuessHintShown] = useState(false);
  const [guessError, setGuessError] = useState<string | null>(null);

  const guessWon = guesses.includes(guessTarget);
  const guessLost = !guessWon && guesses.length >= 6;

  const submitWordGuess = useCallback(() => {
    if (guessWon || guessLost) return;
    if (currentGuess.length !== 5) {
      setGuessError('Enter a full 5-letter word.');
      return;
    }
    setGuessError(null);
    const upper = currentGuess.toUpperCase();
    const nextGuesses = [...guesses, upper];
    setGuesses(nextGuesses);
    setCurrentGuess('');
    if (upper === guessTarget) {
      playGameSound('win', true);
      const pts = Math.max(20, (7 - nextGuesses.length) * 20);
      awardWordPoints(pts, `Word Guessing: ${guessTarget}`);
    } else {
      playGameSound('flip', true);
    }
  }, [awardWordPoints, currentGuess, guessLost, guessTarget, guessWon, guesses]);

  const handleVirtualKey = useCallback(
    (key: string) => {
      if (guessWon || guessLost) return;
      if (key === 'ENTER') {
        submitWordGuess();
      } else if (key === 'BACK') {
        setCurrentGuess((prev) => prev.slice(0, -1));
      } else if (/^[A-Z]$/.test(key) && currentGuess.length < 5) {
        setCurrentGuess((prev) => prev + key);
      }
    },
    [currentGuess.length, guessLost, guessWon, submitWordGuess]
  );

  useEffect(() => {
    if (activeTab !== 'guessing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Enter') handleVirtualKey('ENTER');
      else if (e.key === 'Backspace') handleVirtualKey('BACK');
      else if (/^[a-zA-Z]$/.test(e.key)) handleVirtualKey(e.key.toUpperCase());
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, handleVirtualKey]);

  const keyBestMarks = useMemo(() => {
    const map = new Map<string, LetterGuessMark>();
    const rank: Record<LetterGuessMark, number> = { absent: 1, present: 2, correct: 3 };
    guesses.forEach((g) => {
      const marks = evaluateWordGuess(g, guessTarget);
      g.split('').forEach((ch, idx) => {
        const prev = map.get(ch);
        if (!prev || rank[marks[idx]] > rank[prev]) {
          map.set(ch, marks[idx]);
        }
      });
    });
    return map;
  }, [guessTarget, guesses]);

  // ---------------- 4. MISSING LETTERS ----------------
  const missingPool = useMemo(
    () => MISSING_LETTERS_BANK.filter((m) => m.difficulty === difficulty),
    [difficulty]
  );
  const [missingIdx, setMissingIdx] = useState(0);
  const [missingInput, setMissingInput] = useState('');
  const [missingResult, setMissingResult] = useState<{ ok: boolean; text: string } | null>(null);
  const activeMissing = missingPool[missingIdx % Math.max(1, missingPool.length)] || MISSING_LETTERS_BANK[0];

  // ---------------- 5. ANAGRAM CHALLENGE ----------------
  const anagramPool = useMemo(
    () => ANAGRAM_BANK.filter((a) => a.difficulty === difficulty),
    [difficulty]
  );
  const [anagramIdx, setAnagramIdx] = useState(0);
  const [anagramInput, setAnagramInput] = useState('');
  const [anagramFound, setAnagramFound] = useState<string[]>([]);
  const [anagramHint, setAnagramHint] = useState(false);
  const [anagramMsg, setAnagramMsg] = useState<string | null>(null);
  const activeAnagram = anagramPool[anagramIdx % Math.max(1, anagramPool.length)] || ANAGRAM_BANK[0];

  // ---------------- 6. WORD CHAIN ----------------
  const [chainHistory, setChainHistory] = useState<string[]>(['PLANET']);
  const [chainInput, setChainInput] = useState('');
  const [chainError, setChainError] = useState<string | null>(null);

  // ---------------- 7. SPELLING CHALLENGE ----------------
  const spellingPool = useMemo(
    () => SPELLING_CHALLENGE_BANK.filter((s) => s.difficulty === difficulty),
    [difficulty]
  );
  const [spellIdx, setSpellIdx] = useState(0);
  const [spellPicked, setSpellPicked] = useState<number | null>(null);
  const activeSpelling = spellingPool[spellIdx % Math.max(1, spellingPool.length)] || SPELLING_CHALLENGE_BANK[0];

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Top Score & Daily Challenge Banner */}
      <div className="grid gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setDailyMode((d) => !d);
            setActiveTab('scramble');
            setScrambleInput('');
            setScrambleMsg(null);
            setScrambleHint(false);
          }}
          className={`sm:col-span-2 rounded-2xl border p-4 text-left transition flex items-center justify-between gap-3 ${
            dailyMode
              ? 'border-blue-600 bg-blue-950/80 text-white'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <Sparkles className="h-5 w-5 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">
                {dailyMode ? 'Playing Daily Word Challenge' : 'Daily Word Challenge'}
              </div>
              <div className="text-xs opacity-75">
                {dailyWordDone ? 'Today completed — play any word game below' : `Solve ${todayKey} bonus word`}
              </div>
            </div>
          </div>
          {dailyWordDone && <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />}
        </button>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Session Score</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
            {score} pts
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Best Word Score</div>
          <div className="mt-1 flex items-center gap-1.5 text-xl font-bold font-mono tabular-nums">
            <Trophy className="h-4 w-4 text-amber-500" />
            <span>{Math.max(score, entertainmentProgress.wordBestScore)}</span>
          </div>
        </div>
      </div>

      {/* 7 Sub-Game Tabs + Difficulty */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {WORD_TABS.map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => {
                setActiveTab(tb.id);
                if (tb.id !== 'scramble') setDailyMode(false);
              }}
              className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold transition ${
                activeTab === tb.id
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
              }`}
            >
              {tb.label}
            </button>
          ))}
        </div>

        <div className="flex gap-1 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 self-start">
          {(['Easy', 'Medium', 'Difficult'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setDifficulty(lvl)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                difficulty === lvl
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {/* 1. WORD SCRAMBLE */}
      {activeTab === 'scramble' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Category: {activeScramble.category}</span>
            <span>{dailyMode ? `Daily (${todayKey})` : activeScramble.difficulty}</span>
          </div>
          <div className="rounded-2xl bg-slate-950 p-6 text-center">
            <div className="text-xs uppercase tracking-widest text-sky-400 mb-3">
              Unscramble These Letters
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {scrambledText.split('').map((ch, idx) => (
                <span
                  key={`${ch}-${idx}`}
                  className="h-12 w-11 rounded-xl bg-slate-900 border border-blue-500/40 text-white font-mono text-xl font-extrabold flex items-center justify-center"
                >
                  {ch}
                </span>
              ))}
            </div>
          </div>

          <form onSubmit={checkScramble} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={scrambleInput}
              onChange={(e) => setScrambleInput(e.target.value.toUpperCase())}
              placeholder="Type unscrambled word..."
              className="flex-1 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 font-mono text-base font-bold uppercase tracking-wider"
            />
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 px-6 text-sm font-semibold text-white"
            >
              Submit
            </button>
          </form>

          {scrambleHint && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 px-4 py-2.5 text-sm text-amber-800 dark:text-amber-300">
              Hint: {activeScramble.hint}
            </div>
          )}
          {scrambleMsg && (
            <div
              className={`rounded-xl px-4 py-2.5 text-sm font-semibold ${
                scrambleMsg.ok
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
              }`}
            >
              {scrambleMsg.text}
            </div>
          )}

          <div className="flex flex-wrap justify-between gap-2">
            <button
              type="button"
              onClick={() => setScrambleHint((v) => !v)}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs font-semibold"
            >
              <HelpCircle className="h-4 w-4 text-amber-500" /> Hint
            </button>
            <button
              type="button"
              onClick={() => {
                setDailyMode(false);
                setScrambleIdx((i) => i + 1);
                setScrambleInput('');
                setScrambleMsg(null);
                setScrambleHint(false);
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-4 text-xs font-semibold text-white"
            >
              <RotateCcw className="h-4 w-4" /> New Word
            </button>
          </div>
        </div>
      )}

      {/* 2. WORD SEARCH */}
      {activeTab === 'search' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(WORD_SEARCH_POOLS) as Array<keyof typeof WORD_SEARCH_POOLS>).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setSearchThemeKey(k);
                    setFoundWords([]);
                    setSearchStartCell(null);
                    setSearchSeconds(0);
                    setSearchSeed((s) => s + 7);
                  }}
                  className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold ${
                    searchThemeKey === k
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {WORD_SEARCH_POOLS[k].theme}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Clock className="h-3.5 w-3.5" /> {searchSeconds}s
              </span>
              <span className="font-bold text-blue-600 dark:text-blue-400">
                {foundWords.length}/{searchBoard.placements.length} found
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tap the first letter and then tap the last letter of any hidden horizontal, vertical, or diagonal word.
          </p>

          <div className="grid gap-6 lg:grid-cols-12 items-start">
            <div className="lg:col-span-8 flex justify-center">
              <div
                className="grid gap-1 bg-slate-950 p-3 rounded-2xl border border-slate-800 select-none w-full max-w-[420px]"
                style={{ gridTemplateColumns: `repeat(${searchBoard.size}, minmax(0, 1fr))` }}
              >
                {searchBoard.grid.map((row, r) =>
                  row.map((letter, c) => {
                    const key = `${r},${c}`;
                    const isStart = searchStartCell?.r === r && searchStartCell?.c === c;
                    const isFound = foundCellSet.has(key);
                    const isHint = searchHintCell === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleCellClick(r, c)}
                        className={`aspect-square rounded-lg font-mono text-xs sm:text-sm font-bold flex items-center justify-center transition ${
                          isStart
                            ? 'bg-blue-600 text-white ring-2 ring-sky-300'
                            : isFound
                              ? 'bg-emerald-600/80 text-white'
                              : isHint
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-slate-900 text-slate-200 hover:bg-slate-800'
                        }`}
                      >
                        {letter}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="lg:col-span-4 space-y-4">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Words to Find
                </div>
                <div className="flex flex-wrap gap-2">
                  {searchBoard.placements.map((p) => {
                    const done = foundWords.includes(p.word);
                    return (
                      <span
                        key={p.word}
                        className={`rounded-lg px-2.5 py-1 text-xs font-mono font-bold ${
                          done
                            ? 'bg-emerald-600/20 text-emerald-500 line-through'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {p.word}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const remaining = searchBoard.placements.find((p) => !foundWords.includes(p.word));
                    if (remaining) {
                      const first = remaining.cells[0];
                      setSearchHintCell(`${first.r},${first.c}`);
                    }
                  }}
                  className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  <HelpCircle className="h-4 w-4 text-amber-500" /> Hint Cell
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSearchSeed((s) => s + 13);
                    setFoundWords([]);
                    setSearchStartCell(null);
                    setSearchHintCell(null);
                    setSearchSeconds(0);
                  }}
                  className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1 rounded-xl bg-blue-600 text-xs font-semibold text-white"
                >
                  <RotateCcw className="h-4 w-4" /> New Grid
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. WORD GUESSING (5-LETTER) */}
      {activeTab === 'guessing' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold">5-Letter Word Guessing</h3>
              <p className="text-xs text-slate-500">Green = right spot · Amber = wrong spot · Slate = not in word</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setGuessHintShown(true)}
                className="min-h-[36px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold"
              >
                Hint Letter
              </button>
              <button
                type="button"
                onClick={() => {
                  setGuessTargetIdx((i) => i + 1);
                  setGuesses([]);
                  setCurrentGuess('');
                  setGuessHintShown(false);
                  setGuessError(null);
                }}
                className="min-h-[36px] rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white"
              >
                New Game
              </button>
            </div>
          </div>

          {guessHintShown && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 px-4 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
              Hint: Letter #1 is "{guessTarget[0]}"
            </div>
          )}

          {/* 6x5 Board */}
          <div className="grid gap-1.5 max-w-[290px] mx-auto">
            {Array.from({ length: 6 }).map((_, rowIdx) => {
              const rowGuess =
                rowIdx < guesses.length
                  ? guesses[rowIdx]
                  : rowIdx === guesses.length
                    ? currentGuess.padEnd(5, ' ')
                    : '     ';
              const evaluated =
                rowIdx < guesses.length ? evaluateWordGuess(rowGuess, guessTarget) : null;
              return (
                <div key={rowIdx} className="grid grid-cols-5 gap-1.5">
                  {rowGuess.split('').map((ch, colIdx) => {
                    let cls =
                      'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white';
                    if (evaluated) {
                      if (evaluated[colIdx] === 'correct') cls = 'border-emerald-600 bg-emerald-600 text-white';
                      else if (evaluated[colIdx] === 'present') cls = 'border-amber-500 bg-amber-500 text-slate-950';
                      else cls = 'border-slate-700 bg-slate-700 text-slate-200';
                    }
                    return (
                      <div
                        key={colIdx}
                        className={`aspect-square rounded-xl border-2 font-mono text-xl font-extrabold flex items-center justify-center ${cls}`}
                      >
                        {ch.trim()}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {guessError && <div className="text-center text-xs text-rose-500 font-semibold">{guessError}</div>}
          {guessWon && (
            <div className="text-center text-sm font-bold text-emerald-500">
              You guessed "{guessTarget}" in {guesses.length} tries!
            </div>
          )}
          {guessLost && (
            <div className="text-center text-sm font-bold text-rose-500">
              Out of guesses — the word was "{guessTarget}".
            </div>
          )}

          {/* On-Screen Keyboard */}
          <div className="space-y-1.5 max-w-lg mx-auto">
            {KEYBOARD_ROWS.map((row, rIdx) => (
              <div key={rIdx} className="flex justify-center gap-1">
                {row.map((key) => {
                  const mark = keyBestMarks.get(key);
                  let cls = 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white';
                  if (mark === 'correct') cls = 'bg-emerald-600 text-white';
                  else if (mark === 'present') cls = 'bg-amber-500 text-slate-950';
                  else if (mark === 'absent') cls = 'bg-slate-500 dark:bg-slate-950 text-slate-300';
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleVirtualKey(key)}
                      className={`min-h-[42px] px-2 sm:px-3 rounded-lg font-mono text-xs font-bold transition ${cls}`}
                    >
                      {key === 'BACK' ? '⌫' : key}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. MISSING LETTERS */}
      {activeTab === 'missing' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5">
          <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            Missing Letters · {activeMissing.difficulty}
          </div>
          <div className="rounded-2xl bg-slate-950 text-white p-6 text-center space-y-2">
            <div className="font-mono text-2xl sm:text-3xl font-extrabold tracking-[0.25em] text-sky-300">
              {activeMissing.masked}
            </div>
            <p className="text-xs text-slate-300">Clue: {activeMissing.clue}</p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (missingInput.trim().toUpperCase() === activeMissing.word) {
                playGameSound('correct', true);
                setMissingResult({ ok: true, text: `Correct! The full word is ${activeMissing.word} (+20 pts)` });
                awardWordPoints(20, `Missing Letters: ${activeMissing.word}`);
              } else {
                playGameSound('wrong', true);
                setMissingResult({ ok: false, text: 'Not quite — check the masked pattern and clue.' });
              }
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              value={missingInput}
              onChange={(e) => setMissingInput(e.target.value.toUpperCase())}
              placeholder="Type the complete word..."
              className="flex-1 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 font-mono text-sm font-bold uppercase"
            />
            <button type="submit" className="min-h-[44px] rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white">
              Verify Word
            </button>
          </form>
          {missingResult && (
            <div
              className={`rounded-xl px-4 py-2.5 text-sm font-semibold ${
                missingResult.ok ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'
              }`}
            >
              {missingResult.text}
            </div>
          )}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setMissingIdx((i) => i + 1);
                setMissingInput('');
                setMissingResult(null);
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-4 text-xs font-semibold text-white"
            >
              <RotateCcw className="h-4 w-4" /> Next Puzzle
            </button>
          </div>
        </div>
      )}

      {/* 5. ANAGRAM CHALLENGE */}
      {activeTab === 'anagram' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Rearrange all letters of "{activeAnagram.sourceWord}" into another valid word</span>
            <span className="font-mono">
              Found {anagramFound.length}/{activeAnagram.validAnagrams.length}
            </span>
          </div>

          <div className="rounded-2xl bg-slate-950 text-white p-6 text-center">
            <div className="font-mono text-3xl font-extrabold tracking-[0.25em] text-sky-400">
              {activeAnagram.sourceWord}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = anagramInput.trim().toUpperCase();
              if (activeAnagram.validAnagrams.includes(clean)) {
                if (!anagramFound.includes(clean)) {
                  playGameSound('correct', true);
                  setAnagramFound((prev) => [...prev, clean]);
                  setAnagramMsg(`Nice anagram! ${clean} (+25 pts)`);
                  awardWordPoints(25, `Anagram: ${clean}`);
                } else {
                  setAnagramMsg(`Already found ${clean}!`);
                }
              } else {
                playGameSound('wrong', true);
                setAnagramMsg(`"${clean || '?'}" is not one of the target anagrams for ${activeAnagram.sourceWord}.`);
              }
              setAnagramInput('');
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              value={anagramInput}
              onChange={(e) => setAnagramInput(e.target.value.toUpperCase())}
              placeholder="Enter anagram..."
              className="flex-1 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 font-mono text-sm font-bold uppercase"
            />
            <button type="submit" className="min-h-[44px] rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white">
              Check Anagram
            </button>
          </form>

          {anagramHint && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 px-4 py-2 text-xs text-amber-800 dark:text-amber-300">
              Hint: {activeAnagram.hint}
            </div>
          )}
          {anagramMsg && <div className="text-sm font-semibold text-blue-500">{anagramMsg}</div>}

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setAnagramHint((v) => !v)}
              className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs font-semibold"
            >
              Show Hint
            </button>
            <button
              type="button"
              onClick={() => {
                setAnagramIdx((i) => i + 1);
                setAnagramFound([]);
                setAnagramInput('');
                setAnagramHint(false);
                setAnagramMsg(null);
              }}
              className="min-h-[40px] rounded-xl bg-slate-800 px-4 text-xs font-semibold text-white"
            >
              Next Source Word
            </button>
          </div>
        </div>
      )}

      {/* 6. WORD CHAIN */}
      {activeTab === 'chain' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold flex items-center gap-2">
                <Link2 className="h-5 w-5 text-blue-500" /> Word Chain Challenge
              </h3>
              <p className="text-xs text-slate-500">
                Play a real word starting with the LAST letter of the previous word (no repeats!).
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const startWord =
                  WORD_CHAIN_DICTIONARY[
                    Math.floor(cryptoRandomFloat() * Math.min(20, WORD_CHAIN_DICTIONARY.length))
                  ];
                setChainHistory([startWord]);
                setChainError(null);
              }}
              className="min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 text-xs font-semibold"
            >
              Restart Chain
            </button>
          </div>

          <div className="rounded-2xl bg-slate-950 p-4 flex flex-wrap items-center gap-2">
            {chainHistory.map((w, idx) => (
              <span
                key={`${w}-${idx}`}
                className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold ${
                  idx === chainHistory.length - 1
                    ? 'bg-blue-600 text-white'
                    : idx % 2 === 0
                      ? 'bg-slate-800 text-sky-300'
                      : 'bg-emerald-900/60 text-emerald-300'
                }`}
              >
                {w}
              </span>
            ))}
          </div>

          <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            Next word must start with: "{chainHistory[chainHistory.length - 1].slice(-1)}"
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const prevWord = chainHistory[chainHistory.length - 1];
              const res = validateWordChainMove(chainInput, prevWord, chainHistory);
              if (res.ok === false) {
                playGameSound('wrong', true);
                setChainError(res.reason);
                return;
              }
              playGameSound('correct', true);
              setChainError(null);
              const nextList = res.botReply
                ? [...chainHistory, res.word, res.botReply]
                : [...chainHistory, res.word];
              setChainHistory(nextList);
              setChainInput('');
              awardWordPoints(15, `Word Chain: ${res.word}`);
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              value={chainInput}
              onChange={(e) => setChainInput(e.target.value.toUpperCase())}
              placeholder={`Word starting with ${chainHistory[chainHistory.length - 1].slice(-1)}...`}
              className="flex-1 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 font-mono text-sm font-bold uppercase"
            />
            <button type="submit" className="min-h-[44px] rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white">
              Play Word
            </button>
          </form>

          {chainError && <div className="text-xs font-semibold text-rose-500">{chainError}</div>}
        </div>
      )}

      {/* 7. SPELLING CHALLENGE */}
      {activeTab === 'spelling' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold text-blue-600 dark:text-blue-400 inline-flex items-center gap-1.5">
              <Type className="h-4 w-4" /> Spelling Challenge · {activeSpelling.difficulty}
            </span>
          </div>
          <h3 className="text-lg font-bold text-slate-950 dark:text-white">
            {activeSpelling.prompt}
          </h3>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {activeSpelling.options.map((opt, idx) => {
              let cls = 'border-slate-200 dark:border-slate-700 hover:border-blue-500';
              if (spellPicked !== null) {
                if (idx === activeSpelling.correctIndex) cls = 'border-emerald-600 bg-emerald-500/15 text-emerald-500';
                else if (idx === spellPicked) cls = 'border-rose-600 bg-rose-500/15 text-rose-500';
              }
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={spellPicked !== null}
                  onClick={() => {
                    setSpellPicked(idx);
                    if (idx === activeSpelling.correctIndex) {
                      playGameSound('correct', true);
                      awardWordPoints(20, `Spelling: ${opt}`);
                    } else {
                      playGameSound('wrong', true);
                    }
                  }}
                  className={`min-h-[48px] rounded-xl border px-4 text-left font-semibold text-sm ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {spellPicked !== null && (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-sm">
              <strong>Memory Tip:</strong> {activeSpelling.note}
            </div>
          )}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setSpellIdx((i) => i + 1);
                setSpellPicked(null);
              }}
              className="min-h-[40px] rounded-xl bg-blue-600 px-5 text-xs font-semibold text-white"
            >
              Next Spelling Item
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
