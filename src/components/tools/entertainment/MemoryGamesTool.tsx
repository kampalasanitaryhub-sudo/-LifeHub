import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Anchor,
  Camera,
  CheckCircle2,
  Clock,
  Compass,
  Crown,
  Gem,
  Leaf,
  Moon,
  Music,
  Rocket,
  RotateCcw,
  Sparkles,
  Star,
  Sun,
  Trophy,
} from 'lucide-react';
import {
  fisherYatesShuffle,
  getDailyChallengeSet,
  getLocalIsoDate,
  makeDailyKey,
  playGameSound,
} from '../../../utils/entertainmentEngines';
import { useWorkspace } from '../../../context/WorkspaceContext';

type MemoryGameTab = 'picture' | 'card' | 'number' | 'sequence' | 'pattern';

const MEMORY_TABS: Array<{ id: MemoryGameTab; label: string }> = [
  { id: 'picture', label: 'Picture Matching' },
  { id: 'card', label: 'Card Matching' },
  { id: 'number', label: 'Number Memory' },
  { id: 'sequence', label: 'Sequence Memory' },
  { id: 'pattern', label: 'Pattern Memory' },
];

const PICTURE_ICONS = [
  { id: 'sun', label: 'Sun', Icon: Sun, color: 'text-amber-400' },
  { id: 'moon', label: 'Moon', Icon: Moon, color: 'text-sky-400' },
  { id: 'rocket', label: 'Rocket', Icon: Rocket, color: 'text-rose-400' },
  { id: 'leaf', label: 'Leaf', Icon: Leaf, color: 'text-emerald-400' },
  { id: 'gem', label: 'Gem', Icon: Gem, color: 'text-cyan-400' },
  { id: 'crown', label: 'Crown', Icon: Crown, color: 'text-yellow-400' },
  { id: 'anchor', label: 'Anchor', Icon: Anchor, color: 'text-indigo-400' },
  { id: 'compass', label: 'Compass', Icon: Compass, color: 'text-blue-400' },
  { id: 'music', label: 'Music', Icon: Music, color: 'text-fuchsia-400' },
  { id: 'camera', label: 'Camera', Icon: Camera, color: 'text-teal-400' },
];

const CARD_SYMBOLS = [
  { id: 'spade', glyph: '♠', name: 'Spades', tone: 'text-sky-300' },
  { id: 'heart', glyph: '♥', name: 'Hearts', tone: 'text-rose-400' },
  { id: 'diamond', glyph: '♦', name: 'Diamonds', tone: 'text-amber-400' },
  { id: 'club', glyph: '♣', name: 'Clubs', tone: 'text-emerald-400' },
  { id: 'star', glyph: '★', name: 'Star', tone: 'text-yellow-300' },
  { id: 'sun', glyph: '☀', name: 'Sunburst', tone: 'text-orange-400' },
  { id: 'moon', glyph: '☾', name: 'Crescent', tone: 'text-indigo-300' },
  { id: 'note', glyph: '♫', name: 'Harmony', tone: 'text-pink-400' },
];

const SEQUENCE_PADS = [
  { id: 0, label: 'Blue', idle: 'bg-blue-700', lit: 'bg-sky-400 ring-4 ring-white' },
  { id: 1, label: 'Emerald', idle: 'bg-emerald-700', lit: 'bg-emerald-300 ring-4 ring-white' },
  { id: 2, label: 'Amber', idle: 'bg-amber-600', lit: 'bg-amber-300 ring-4 ring-white' },
  { id: 3, label: 'Rose', idle: 'bg-rose-700', lit: 'bg-rose-300 ring-4 ring-white' },
];

export const MemoryGamesTool: React.FC = () => {
  const { entertainmentProgress, recordEntertainmentSession } = useWorkspace();
  const [activeTab, setActiveTab] = useState<MemoryGameTab>('picture');
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [dailyMode, setDailyMode] = useState(false);

  const todayKey = getLocalIsoDate();
  const dailyDone = entertainmentProgress.completedDailyKeys.includes(
    makeDailyKey(todayKey, 'memory')
  );
  const dailySeed = useMemo(() => getDailyChallengeSet(todayKey).memorySeed, [todayKey]);

  const recordMemoryClear = useCallback(
    (clearedLevel: number, pts: number, label: string) => {
      setScore((s) => s + pts);
      void recordEntertainmentSession({
        toolId: 'memory-games',
        label,
        points: pts,
        dailyKind: dailyMode ? 'memory' : undefined,
        statPatch: {
          memoryBestLevel: Math.max(entertainmentProgress.memoryBestLevel, clearedLevel),
        },
      });
    },
    [dailyMode, entertainmentProgress.memoryBestLevel, recordEntertainmentSession]
  );

  // ---------------- 1 & 2. MATCHING DECKS (PICTURE & CARD) ----------------
  const pairCount = Math.min(8, 3 + level); // Level 1=4 pairs (8 cards), up to 8 pairs (16 cards)
  const buildMatchingDeck = useCallback(
    (mode: 'picture' | 'card', lvl: number) => {
      const pairs = Math.min(mode === 'card' ? 8 : 10, 3 + lvl);
      const source =
        mode === 'picture' ? PICTURE_ICONS.slice(0, pairs) : CARD_SYMBOLS.slice(0, pairs);
      const duplicated = source.flatMap((item, idx) => [
        { uid: `${mode}_${idx}_a`, key: item.id },
        { uid: `${mode}_${idx}_b`, key: item.id },
      ]);
      return fisherYatesShuffle(duplicated);
    },
    []
  );

  const [matchDeck, setMatchDeck] = useState(() => buildMatchingDeck('picture', 1));
  const [flippedUids, setFlippedUids] = useState<string[]>([]);
  const [matchedKeys, setMatchedKeys] = useState<string[]>([]);
  const [matchAttempts, setMatchAttempts] = useState(0);
  const [matchTimer, setMatchTimer] = useState(0);
  const [matchLocked, setMatchLocked] = useState(false);

  const resetMatchingBoard = useCallback(
    (mode: 'picture' | 'card', targetLevel: number) => {
      setMatchDeck(buildMatchingDeck(mode, targetLevel));
      setFlippedUids([]);
      setMatchedKeys([]);
      setMatchAttempts(0);
      setMatchTimer(0);
      setMatchLocked(false);
    },
    [buildMatchingDeck]
  );

  const matchingComplete =
    (activeTab === 'picture' || activeTab === 'card') &&
    matchedKeys.length > 0 &&
    matchedKeys.length === matchDeck.length / 2;

  useEffect(() => {
    if ((activeTab !== 'picture' && activeTab !== 'card') || matchingComplete) return;
    const t = window.setInterval(() => setMatchTimer((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [activeTab, matchingComplete]);

  const handleFlipCard = (uid: string, key: string) => {
    if (matchLocked || flippedUids.includes(uid) || matchedKeys.includes(key)) return;
    playGameSound('flip', true);
    const nextFlipped = [...flippedUids, uid];
    setFlippedUids(nextFlipped);

    if (nextFlipped.length === 2) {
      setMatchAttempts((a) => a + 1);
      const firstCard = matchDeck.find((c) => c.uid === nextFlipped[0]);
      const secondCard = matchDeck.find((c) => c.uid === nextFlipped[1]);
      if (firstCard && secondCard && firstCard.key === secondCard.key) {
        playGameSound('correct', true);
        const nextMatched = [...matchedKeys, firstCard.key];
        setMatchedKeys(nextMatched);
        setFlippedUids([]);
        if (nextMatched.length === matchDeck.length / 2) {
          playGameSound('win', true);
          const pts = Math.max(25, level * 30 - matchAttempts * 2);
          recordMemoryClear(
            level,
            pts,
            `${activeTab === 'picture' ? 'Picture' : 'Card'} Matching Lv.${level}`
          );
        }
      } else {
        setMatchLocked(true);
        window.setTimeout(() => {
          setFlippedUids([]);
          setMatchLocked(false);
        }, 650);
      }
    }
  };

  // ---------------- 3. NUMBER MEMORY ----------------
  const [numPhase, setNumPhase] = useState<'memorize' | 'recall' | 'result'>('memorize');
  const [targetNumber, setTargetNumber] = useState<string>('');
  const [numberInput, setNumberInput] = useState('');
  const [numberMatched, setNumberMatched] = useState<boolean | null>(null);

  const startNumberLevel = useCallback(
    (targetLevel: number) => {
      const length = 3 + targetLevel; // Level 1 = 4 digits
      let digits = '';
      for (let i = 0; i < length; i += 1) {
        const d = dailyMode
          ? ((dailySeed + i * 7 + targetLevel * 3) % 10)
          : Math.floor(Math.random() * 10);
        digits += String(d);
      }
      setTargetNumber(digits);
      setNumberInput('');
      setNumberMatched(null);
      setNumPhase('memorize');
    },
    [dailyMode, dailySeed]
  );

  useEffect(() => {
    if (activeTab !== 'number' || numPhase !== 'memorize' || !targetNumber) return;
    const ms = Math.min(4500, 1400 + targetNumber.length * 420);
    const t = window.setTimeout(() => setNumPhase('recall'), ms);
    return () => window.clearTimeout(t);
  }, [activeTab, numPhase, targetNumber]);

  // ---------------- 4. SEQUENCE MEMORY (SIMON) ----------------
  const [seqSteps, setSeqSteps] = useState<number[]>([0, 2, 1]);
  const [seqUserIdx, setSeqUserIdx] = useState(0);
  const [seqPlayingBack, setSeqPlayingBack] = useState(false);
  const [seqLitPad, setSeqLitPad] = useState<number | null>(null);
  const [seqStatus, setSeqStatus] = useState<'idle' | 'playing' | 'won' | 'failed'>('idle');

  const playSequenceBack = useCallback((steps: number[]) => {
    setSeqPlayingBack(true);
    setSeqStatus('playing');
    steps.forEach((pad, idx) => {
      window.setTimeout(() => {
        setSeqLitPad(pad);
        playGameSound('tick', true);
      }, idx * 550);
      window.setTimeout(() => {
        setSeqLitPad(null);
        if (idx === steps.length - 1) {
          setSeqPlayingBack(false);
          setSeqUserIdx(0);
        }
      }, idx * 550 + 360);
    });
  }, []);

  const startSequenceLevel = useCallback(
    (targetLevel: number) => {
      const len = 2 + targetLevel;
      const steps = Array.from({ length: len }, () => Math.floor(Math.random() * 4));
      setSeqSteps(steps);
      setSeqUserIdx(0);
      playSequenceBack(steps);
    },
    [playSequenceBack]
  );

  const handlePadTap = (padId: number) => {
    if (seqPlayingBack || seqStatus !== 'playing') return;
    setSeqLitPad(padId);
    window.setTimeout(() => setSeqLitPad(null), 180);

    if (seqSteps[seqUserIdx] === padId) {
      playGameSound('flip', true);
      if (seqUserIdx + 1 >= seqSteps.length) {
        setSeqStatus('won');
        playGameSound('win', true);
        recordMemoryClear(level, level * 35, `Sequence Memory Lv.${level}`);
      } else {
        setSeqUserIdx((i) => i + 1);
      }
    } else {
      playGameSound('wrong', true);
      setSeqStatus('failed');
    }
  };

  // ---------------- 5. PATTERN MEMORY ----------------
  const patternGridSize = level >= 4 ? 5 : 4;
  const patternTargetCount = Math.min(10, 3 + level);
  const [patternTargets, setPatternTargets] = useState<number[]>([]);
  const [patternSelected, setPatternSelected] = useState<number[]>([]);
  const [patternPhase, setPatternPhase] = useState<'preview' | 'input' | 'won' | 'lost'>('preview');

  const startPatternLevel = useCallback(
    (targetLevel: number) => {
      const gSize = targetLevel >= 4 ? 5 : 4;
      const total = gSize * gSize;
      const count = Math.min(10, 3 + targetLevel);
      const chosen = fisherYatesShuffle(Array.from({ length: total }, (_, i) => i)).slice(0, count);
      setPatternTargets(chosen);
      setPatternSelected([]);
      setPatternPhase('preview');
    },
    []
  );

  useEffect(() => {
    if (activeTab !== 'pattern' || patternPhase !== 'preview' || patternTargets.length === 0) return;
    const t = window.setTimeout(() => setPatternPhase('input'), 1700);
    return () => window.clearTimeout(t);
  }, [activeTab, patternPhase, patternTargets.length]);

  const handlePatternCellTap = (idx: number) => {
    if (patternPhase !== 'input' || patternSelected.includes(idx)) return;
    if (!patternTargets.includes(idx)) {
      playGameSound('wrong', true);
      setPatternPhase('lost');
      return;
    }
    playGameSound('correct', true);
    const next = [...patternSelected, idx];
    setPatternSelected(next);
    if (next.length === patternTargets.length) {
      setPatternPhase('won');
      playGameSound('win', true);
      recordMemoryClear(level, level * 40, `Pattern Memory Lv.${level}`);
    }
  };

  // Initialize game whenever switching tabs cleanly
  const switchTab = (tab: MemoryGameTab) => {
    setActiveTab(tab);
    setLevel(1);
    if (tab === 'picture' || tab === 'card') resetMatchingBoard(tab, 1);
    else if (tab === 'number') startNumberLevel(1);
    else if (tab === 'sequence') setSeqStatus('idle');
    else if (tab === 'pattern') startPatternLevel(1);
  };

  const handleAdvanceLevel = () => {
    const nextLvl = level + 1;
    setLevel(nextLvl);
    if (activeTab === 'picture' || activeTab === 'card') resetMatchingBoard(activeTab, nextLvl);
    else if (activeTab === 'number') startNumberLevel(nextLvl);
    else if (activeTab === 'sequence') startSequenceLevel(nextLvl);
    else if (activeTab === 'pattern') startPatternLevel(nextLvl);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header Metrics + Daily Memory */}
      <div className="grid gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setDailyMode((d) => !d);
            switchTab('pattern');
          }}
          className={`sm:col-span-2 rounded-2xl border p-4 text-left transition flex items-center justify-between gap-3 ${
            dailyMode
              ? 'border-blue-600 bg-blue-950/80 text-white'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500'
          }`}
        >
          <div className="flex items-center gap-3">
            <Sparkles className="h-5 w-5 text-sky-400 shrink-0" />
            <div>
              <div className="text-sm font-bold">
                {dailyMode ? 'Playing Daily Memory Challenge' : 'Daily Memory Challenge'}
              </div>
              <div className="text-xs opacity-75">
                {dailyDone ? 'Today completed — clear any level to keep sharp' : 'Clear any game round today for your streak'}
              </div>
            </div>
          </div>
          {dailyDone && <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />}
        </button>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Session Score</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
            {score} pts
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Highest Level</div>
          <div className="mt-1 flex items-center gap-1.5 text-xl font-bold font-mono tabular-nums">
            <Trophy className="h-4 w-4 text-amber-500" />
            <span>Lv.{Math.max(level, entertainmentProgress.memoryBestLevel)}</span>
          </div>
        </div>
      </div>

      {/* 5 Memory Mode Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {MEMORY_TABS.map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => switchTab(tb.id)}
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

      {/* 1 & 2. PICTURE & CARD MATCHING */}
      {(activeTab === 'picture' || activeTab === 'card') && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
            <span className="font-bold text-blue-600 dark:text-blue-400">
              Level {level} ({pairCount} pairs)
            </span>
            <div className="flex items-center gap-4 text-slate-500">
              <span>Attempts: {matchAttempts}</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> {matchTimer}s
              </span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2.5 sm:gap-3 max-w-lg mx-auto">
            {matchDeck.map((card) => {
              const revealed =
                flippedUids.includes(card.uid) || matchedKeys.includes(card.key);
              const pic = PICTURE_ICONS.find((p) => p.id === card.key);
              const sym = CARD_SYMBOLS.find((c) => c.id === card.key);
              return (
                <button
                  key={card.uid}
                  type="button"
                  onClick={() => handleFlipCard(card.uid, card.key)}
                  className={`aspect-square rounded-2xl border-2 flex items-center justify-center transition transform ${
                    matchedKeys.includes(card.key)
                      ? 'border-emerald-500 bg-emerald-950/60 scale-95'
                      : revealed
                        ? 'border-blue-500 bg-slate-900'
                        : 'border-slate-700 bg-slate-950 hover:border-blue-500/70'
                  }`}
                >
                  {!revealed ? (
                    <Star className="h-5 w-5 text-slate-700" />
                  ) : activeTab === 'picture' && pic ? (
                    <pic.Icon className={`h-8 w-8 ${pic.color}`} />
                  ) : sym ? (
                    <span className={`text-3xl font-bold ${sym.tone}`}>{sym.glyph}</span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => resetMatchingBoard(activeTab, level)}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs font-semibold"
            >
              <RotateCcw className="h-4 w-4" /> Restart Level {level}
            </button>
            {matchingComplete && (
              <button
                type="button"
                onClick={handleAdvanceLevel}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 text-xs font-bold text-white"
              >
                Next Level (Lv.{level + 1}) →
              </button>
            )}
          </div>
        </div>
      )}

      {/* 3. NUMBER MEMORY */}
      {activeTab === 'number' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-6">
          <div className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400">
            Level {level} · Memorize {3 + level} Digits
          </div>

          {numPhase === 'memorize' && (
            <div className="rounded-2xl bg-slate-950 p-8 space-y-2 max-w-md mx-auto">
              <div className="text-xs text-slate-400">Memorize this number quickly!</div>
              <div className="font-mono text-4xl font-extrabold tracking-[0.25em] text-sky-400">
                {targetNumber}
              </div>
            </div>
          )}

          {numPhase === 'recall' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const ok = numberInput.trim() === targetNumber;
                setNumberMatched(ok);
                setNumPhase('result');
                if (ok) {
                  playGameSound('win', true);
                  recordMemoryClear(level, level * 30, `Number Memory Lv.${level}`);
                } else {
                  playGameSound('wrong', true);
                }
              }}
              className="max-w-sm mx-auto space-y-3"
            >
              <input
                type="text"
                inputMode="numeric"
                autoFocus
                value={numberInput}
                onChange={(e) => setNumberInput(e.target.value.replace(/\D/g, ''))}
                placeholder="Type the digits..."
                className="w-full min-h-[48px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 text-center font-mono text-2xl font-bold tracking-widest"
              />
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-blue-600 text-sm font-bold text-white"
              >
                Check Number
              </button>
            </form>
          )}

          {numPhase === 'result' && (
            <div className="space-y-4">
              <div className={`text-lg font-bold ${numberMatched ? 'text-emerald-500' : 'text-rose-500'}`}>
                {numberMatched ? `Exact Match! (${targetNumber})` : `Expected ${targetNumber}, entered ${numberInput || 'nothing'}`}
              </div>
              <div className="flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => startNumberLevel(1)}
                  className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs font-semibold"
                >
                  Restart Lv.1
                </button>
                {numberMatched && (
                  <button
                    type="button"
                    onClick={handleAdvanceLevel}
                    className="min-h-[42px] rounded-xl bg-emerald-600 px-5 text-xs font-bold text-white"
                  >
                    Next Level (Lv.{level + 1})
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. SEQUENCE MEMORY */}
      {activeTab === 'sequence' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="font-bold text-blue-600 dark:text-blue-400">
              Level {level} · Sequence Length {2 + level}
            </span>
            <span className="text-slate-500">
              {seqStatus === 'playing'
                ? seqPlayingBack
                  ? 'Watch carefully...'
                  : `Your turn (${seqUserIdx}/${seqSteps.length})`
                : seqStatus === 'won'
                  ? 'Level Cleared!'
                  : seqStatus === 'failed'
                    ? 'Missed step!'
                    : 'Press Start Sequence'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto">
            {SEQUENCE_PADS.map((pad) => (
              <button
                key={pad.id}
                type="button"
                onClick={() => handlePadTap(pad.id)}
                aria-label={pad.label}
                className={`aspect-square rounded-2xl transition ${
                  seqLitPad === pad.id ? pad.lit : pad.idle
                }`}
              />
            ))}
          </div>

          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => startSequenceLevel(level)}
              className="min-h-[42px] rounded-xl bg-blue-600 px-5 text-xs font-bold text-white"
            >
              {seqStatus === 'idle' ? 'Start Sequence' : `Replay Lv.${level}`}
            </button>
            {seqStatus === 'won' && (
              <button
                type="button"
                onClick={handleAdvanceLevel}
                className="min-h-[42px] rounded-xl bg-emerald-600 px-5 text-xs font-bold text-white"
              >
                Next Level (Lv.{level + 1})
              </button>
            )}
          </div>
        </div>
      )}

      {/* 5. PATTERN MEMORY */}
      {activeTab === 'pattern' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="font-bold text-blue-600 dark:text-blue-400">
              Level {level} · Memorize {patternTargetCount} Glowing Tiles
            </span>
            <span className="text-slate-500">
              {patternPhase === 'preview'
                ? 'Memorize tiles...'
                : patternPhase === 'input'
                  ? `Tap ${patternTargets.length - patternSelected.length} remaining`
                  : patternPhase === 'won'
                    ? 'Perfect Pattern!'
                    : 'Wrong tile — try again'}
            </span>
          </div>

          <div
            className="grid gap-2 max-w-xs mx-auto bg-slate-950 p-3 rounded-2xl"
            style={{ gridTemplateColumns: `repeat(${patternGridSize}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: patternGridSize * patternGridSize }).map((_, idx) => {
              const isTarget = patternTargets.includes(idx);
              const isPicked = patternSelected.includes(idx);
              const showLit =
                (patternPhase === 'preview' && isTarget) ||
                isPicked ||
                (patternPhase === 'lost' && isTarget);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handlePatternCellTap(idx)}
                  className={`aspect-square rounded-xl border transition ${
                    showLit
                      ? 'border-sky-300 bg-blue-500'
                      : 'border-slate-800 bg-slate-900 hover:bg-slate-800'
                  }`}
                />
              );
            })}
          </div>

          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => startPatternLevel(level)}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs font-semibold"
            >
              <RotateCcw className="h-4 w-4" /> Restart Lv.{level}
            </button>
            {patternPhase === 'won' && (
              <button
                type="button"
                onClick={handleAdvanceLevel}
                className="min-h-[42px] rounded-xl bg-emerald-600 px-5 text-xs font-bold text-white"
              >
                Next Level (Lv.{level + 1})
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
