import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Flame,
  HelpCircle,
  Lightbulb,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { RIDDLES_BANK } from '../../../tools/entertainmentContentBank';
import type { EntertainmentDifficulty, RiddleItem } from '../../../types/entertainment';
import {
  getDailyChallengeSet,
  getLocalIsoDate,
  makeDailyKey,
  playGameSound,
} from '../../../utils/entertainmentEngines';
import { useWorkspace } from '../../../context/WorkspaceContext';

const DIFFICULTIES: Array<'All' | EntertainmentDifficulty> = ['All', 'Easy', 'Medium', 'Difficult'];
const TOPICS: Array<'All' | RiddleItem['topic']> = ['All', 'Nature', 'Objects', 'Wordplay', 'Everyday', 'Logic'];

export const RiddlesTool: React.FC = () => {
  const { entertainmentProgress, recordEntertainmentSession } = useWorkspace();
  const [difficulty, setDifficulty] = useState<'All' | EntertainmentDifficulty>('All');
  const [topic, setTopic] = useState<'All' | RiddleItem['topic']>('All');
  const [dailyMode, setDailyMode] = useState(false);
  const [index, setIndex] = useState(0);
  const [guessInput, setGuessInput] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [sessionScore, setSessionScore] = useState(0);

  const todayKey = getLocalIsoDate();
  const dailyRiddle = useMemo(() => getDailyChallengeSet(todayKey).riddle, [todayKey]);
  const dailyCompleted = entertainmentProgress.completedDailyKeys.includes(
    makeDailyKey(todayKey, 'riddle')
  );

  const filteredRiddles = useMemo(() => {
    return RIDDLES_BANK.filter((r) => {
      if (difficulty !== 'All' && r.difficulty !== difficulty) return false;
      if (topic !== 'All' && r.topic !== topic) return false;
      return true;
    });
  }, [difficulty, topic]);

  const activeList = dailyMode ? [dailyRiddle] : filteredRiddles;
  const safeIndex = activeList.length > 0 ? index % activeList.length : 0;
  const current = activeList[safeIndex] ?? RIDDLES_BANK[0];
  const alreadySolvedCurrent = solvedIds.includes(current.id);

  const resetCardState = () => {
    setGuessInput('');
    setShowHint(false);
    setRevealed(false);
    setFeedback(null);
  };

  const awardSolved = (pts: number, isDaily: boolean) => {
    if (!alreadySolvedCurrent) {
      setSolvedIds((prev) => [...prev, current.id]);
      setSessionScore((s) => s + pts);
      void recordEntertainmentSession({
        toolId: 'riddles',
        label: isDaily ? `Daily Riddle (${current.topic})` : `Riddle: ${current.difficulty}`,
        points: pts,
        dailyKind: isDaily ? 'riddle' : undefined,
        statPatch: {
          riddlesSolved: entertainmentProgress.riddlesSolved + 1,
        },
      });
    }
  };

  const handleCheckGuess = (e: React.FormEvent) => {
    e.preventDefault();
    const norm = guessInput
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!norm) return;
    const isMatch = current.acceptedAnswers.some((acc) => {
      const cleanAcc = acc.toLowerCase().trim();
      return norm === cleanAcc || norm.includes(cleanAcc);
    });
    if (isMatch) {
      playGameSound('correct', true);
      const pts =
        current.difficulty === 'Difficult'
          ? showHint
            ? 25
            : 40
          : current.difficulty === 'Medium'
            ? showHint
              ? 18
              : 25
            : showHint
              ? 10
              : 15;
      setRevealed(true);
      setFeedback({ ok: true, text: `Spot on! Answer: ${current.answer} (+${pts} pts)` });
      awardSolved(pts, dailyMode);
    } else {
      playGameSound('wrong', true);
      setFeedback({
        ok: false,
        text: 'Not quite that — try another guess, reveal a hint, or view the answer.',
      });
    }
  };

  const handlePrev = () => {
    if (activeList.length <= 1) return;
    setIndex((i) => (i - 1 + activeList.length) % activeList.length);
    resetCardState();
  };

  const handleNext = () => {
    if (activeList.length <= 1) return;
    setIndex((i) => (i + 1) % activeList.length);
    resetCardState();
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Top Mode & Stats Bar */}
      <div className="grid gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setDailyMode((d) => !d);
            setIndex(0);
            resetCardState();
          }}
          className={`sm:col-span-2 rounded-2xl border p-4 text-left transition flex items-center justify-between gap-3 ${
            dailyMode
              ? 'border-blue-600 bg-blue-950/70 text-white'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-blue-600/20 text-blue-500 flex items-center justify-center shrink-0">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold truncate">
                {dailyMode ? 'Playing Daily Riddle' : 'Daily Riddle Challenge'}
              </div>
              <div className="text-xs opacity-75">
                {dailyCompleted ? 'Today completed — replay anytime' : 'Bonus streak challenge for today'}
              </div>
            </div>
          </div>
          {dailyCompleted && <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />}
        </button>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Session Score</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
            {sessionScore} pts
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Solved</div>
          <div className="mt-1 flex items-center gap-2 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            <span>{entertainmentProgress.riddlesSolved}</span>
            <span className="text-xs font-sans font-medium text-amber-500 inline-flex items-center gap-1">
              <Flame className="h-3.5 w-3.5" /> {entertainmentProgress.dailyStreak}d
            </span>
          </div>
        </div>
      </div>

      {/* Filters (hidden in Daily mode) */}
      {!dailyMode && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {DIFFICULTIES.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setDifficulty(lvl);
                  setIndex(0);
                  resetCardState();
                }}
                className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold transition ${
                  difficulty === lvl
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {TOPICS.map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => {
                  setTopic(tp);
                  setIndex(0);
                  resetCardState();
                }}
                className={`min-h-[34px] rounded-lg border px-2.5 text-xs font-medium transition ${
                  topic === tp
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                {tp}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Riddle Card */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3 font-medium">
            <span className="text-blue-600 dark:text-blue-400 font-semibold">{current.difficulty}</span>
            <span>·</span>
            <span>Topic: {current.topic}</span>
            {dailyMode && (
              <>
                <span>·</span>
                <span className="text-amber-500 font-semibold">Daily Edition ({todayKey})</span>
              </>
            )}
          </div>
          <div className="font-mono tabular-nums">
            Riddle {safeIndex + 1} of {activeList.length}
          </div>
        </div>

        <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex items-start gap-3">
            <Lightbulb className="h-6 w-6 text-amber-500 shrink-0 mt-0.5" />
            <p className="text-lg sm:text-xl font-semibold leading-relaxed text-slate-900 dark:text-slate-100">
              {current.question}
            </p>
          </div>
        </div>

        {/* Typed Answer Form */}
        <form onSubmit={handleCheckGuess} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={guessInput}
            onChange={(e) => setGuessInput(e.target.value)}
            placeholder="Type your answer to earn points..."
            aria-label="Your riddle answer"
            className="flex-1 min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <button
            type="submit"
            className="min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 px-5 text-sm font-semibold text-white transition"
          >
            Check Answer
          </button>
        </form>

        {feedback && (
          <div
            className={`rounded-xl px-4 py-3 text-sm font-medium ${
              feedback.ok
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900'
                : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {showHint && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
            <strong>Hint:</strong> {current.hint}
          </div>
        )}

        {revealed && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 px-4 py-3 space-y-2">
            <div className="text-sm font-bold text-emerald-800 dark:text-emerald-300">
              Answer: {current.answer}
            </div>
            {!alreadySolvedCurrent && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <span>Did you guess it mentally before revealing?</span>
                <button
                  type="button"
                  onClick={() => {
                    playGameSound('correct', true);
                    awardSolved(10, dailyMode);
                  }}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1 font-semibold text-white"
                >
                  Mark Correct (+10 pts)
                </button>
              </div>
            )}
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <HelpCircle className="h-4 w-4 text-amber-500" />
              {showHint ? 'Hide Hint' : 'Reveal Hint'}
            </button>
            <button
              type="button"
              onClick={() => setRevealed((v) => !v)}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Eye className="h-4 w-4 text-blue-500" />
              {revealed ? 'Hide Answer' : 'Reveal Answer'}
            </button>
          </div>

          {!dailyMode ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrev}
                className="min-h-[42px] inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="min-h-[42px] inline-flex items-center gap-1 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 text-xs font-semibold text-white"
              >
                Next Riddle <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDailyMode(false);
                resetCardState();
              }}
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-4 text-xs font-semibold text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Browse Full Riddles Library
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
