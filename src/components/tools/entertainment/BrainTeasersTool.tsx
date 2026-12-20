import React, { useEffect, useMemo, useState } from 'react';
import { Brain, CheckCircle2, Clock, HelpCircle, RefreshCw, Sparkles } from 'lucide-react';
import { BRAIN_TEASERS_BANK } from '../../../tools/entertainmentContentBank';
import type { BrainTeaserItem, EntertainmentDifficulty } from '../../../types/entertainment';
import {
  fisherYatesShuffle,
  getDailyChallengeSet,
  getLocalIsoDate,
  makeDailyKey,
  playGameSound,
} from '../../../utils/entertainmentEngines';
import { useWorkspace } from '../../../context/WorkspaceContext';

const KINDS: Array<{ id: 'all' | BrainTeaserItem['kind']; label: string }> = [
  { id: 'all', label: 'All Types' },
  { id: 'logic', label: 'Logic' },
  { id: 'number', label: 'Number Puzzles' },
  { id: 'visual', label: 'Visual Puzzles' },
  { id: 'reasoning', label: 'Reasoning' },
];

export const BrainTeasersTool: React.FC = () => {
  const { entertainmentProgress, recordEntertainmentSession } = useWorkspace();
  const [kindFilter, setKindFilter] = useState<'all' | BrainTeaserItem['kind']>('all');
  const [difficulty, setDifficulty] = useState<'All' | EntertainmentDifficulty>('All');
  const [dailyMode, setDailyMode] = useState(false);
  const [seenIds, setSeenIds] = useState<string[]>([]);
  const [currentId, setCurrentId] = useState<string>(BRAIN_TEASERS_BANK[0].id);
  const [picked, setPicked] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [sessionScore, setSessionScore] = useState(0);
  const [lastCompletionTime, setLastCompletionTime] = useState<number | null>(null);

  const todayKey = getLocalIsoDate();
  const dailyTeaser = useMemo(() => getDailyChallengeSet(todayKey).teaser, [todayKey]);
  const dailyCompleted = entertainmentProgress.completedDailyKeys.includes(
    makeDailyKey(todayKey, 'brain-teaser')
  );

  const filteredPool = useMemo(() => {
    return BRAIN_TEASERS_BANK.filter((item) => {
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (difficulty !== 'All' && item.difficulty !== difficulty) return false;
      return true;
    });
  }, [difficulty, kindFilter]);

  const activeItem = useMemo(() => {
    if (dailyMode) return dailyTeaser;
    return (
      filteredPool.find((b) => b.id === currentId) ||
      filteredPool[0] ||
      BRAIN_TEASERS_BANK[0]
    );
  }, [currentId, dailyMode, dailyTeaser, filteredPool]);

  // Live completion timer paused once answered
  useEffect(() => {
    if (picked !== null) return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [picked, activeItem.id]);

  const loadFreshChallenge = (overridePool?: BrainTeaserItem[]) => {
    const pool = overridePool ?? filteredPool;
    if (pool.length === 0) return;
    const unseen = pool.filter((item) => item.id !== activeItem.id && !seenIds.includes(item.id));
    let nextItem: BrainTeaserItem;
    if (unseen.length > 0) {
      nextItem = fisherYatesShuffle(unseen)[0];
    } else {
      const others = pool.filter((item) => item.id !== activeItem.id);
      nextItem = others.length > 0 ? fisherYatesShuffle(others)[0] : pool[0];
      setSeenIds([]);
    }
    setCurrentId(nextItem.id);
    setPicked(null);
    setShowHint(false);
    setElapsedSec(0);
    setLastCompletionTime(null);
  };

  const handleSelectOption = (idx: number) => {
    if (picked !== null) return;
    setPicked(idx);
    setLastCompletionTime(elapsedSec);
    setSeenIds((prev) => (prev.includes(activeItem.id) ? prev : [...prev, activeItem.id]));

    const correct = idx === activeItem.correctIndex;
    if (correct) {
      playGameSound('correct', true);
      const speedBonus = elapsedSec <= 15 ? 10 : elapsedSec <= 30 ? 5 : 0;
      const basePts =
        activeItem.difficulty === 'Difficult' ? 40 : activeItem.difficulty === 'Medium' ? 25 : 15;
      const earned = Math.max(5, basePts + speedBonus - (showHint ? 5 : 0));
      setSessionScore((s) => s + earned);
      void recordEntertainmentSession({
        toolId: 'brain-teasers',
        label: dailyMode ? `Daily Teaser: ${activeItem.title}` : `Brain Teaser: ${activeItem.title}`,
        points: earned,
        dailyKind: dailyMode ? 'brain-teaser' : undefined,
        statPatch: {
          teasersSolved: entertainmentProgress.teasersSolved + 1,
        },
      });
    } else {
      playGameSound('wrong', true);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header Metrics */}
      <div className="grid gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setDailyMode((d) => !d);
            setPicked(null);
            setShowHint(false);
            setElapsedSec(0);
            setLastCompletionTime(null);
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
                {dailyMode ? 'Playing Daily Brain Teaser' : 'Daily Brain Teaser'}
              </div>
              <div className="text-xs opacity-75">
                {dailyCompleted ? 'Today completed — play archive challenges anytime' : 'Solve today’s rotating puzzle'}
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
          <div className="text-xs text-slate-500 dark:text-slate-400">Timer</div>
          <div className="mt-1 flex items-center gap-1.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            <Clock className="h-4 w-4 text-blue-500" />
            <span>{elapsedSec}s</span>
          </div>
        </div>
      </div>

      {/* Filters */}
      {!dailyMode && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => {
                  setKindFilter(k.id);
                  const nextPool = BRAIN_TEASERS_BANK.filter((item) => {
                    if (k.id !== 'all' && item.kind !== k.id) return false;
                    if (difficulty !== 'All' && item.difficulty !== difficulty) return false;
                    return true;
                  });
                  loadFreshChallenge(nextPool);
                }}
                className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold transition ${
                  kindFilter === k.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['All', 'Easy', 'Medium', 'Difficult'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setDifficulty(lvl);
                  const nextPool = BRAIN_TEASERS_BANK.filter((item) => {
                    if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
                    if (lvl !== 'All' && item.difficulty !== lvl) return false;
                    return true;
                  });
                  loadFreshChallenge(nextPool);
                }}
                className={`min-h-[34px] rounded-lg border px-2.5 text-xs font-medium ${
                  difficulty === lvl
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Active Brain Teaser Card */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2 font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">
            <Brain className="h-4 w-4" />
            <span>
              {activeItem.kind} · {activeItem.difficulty}
            </span>
          </div>
          <span>Total Teasers Solved: {entertainmentProgress.teasersSolved}</span>
        </div>

        <div className="space-y-3">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-950 dark:text-white">
            {activeItem.title}
          </h2>
          <p className="text-base leading-relaxed text-slate-700 dark:text-slate-200">
            {activeItem.prompt}
          </p>
        </div>

        {activeItem.visualGrid && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-sky-200 p-5 font-mono text-center space-y-2 text-lg sm:text-xl tracking-wider">
            {activeItem.visualGrid.map((row, idx) => (
              <div key={idx}>{row}</div>
            ))}
          </div>
        )}

        <div className="grid gap-2.5 sm:grid-cols-2">
          {activeItem.options.map((opt, idx) => {
            let style =
              'border-slate-200 dark:border-slate-700 hover:border-blue-500 bg-white dark:bg-slate-950';
            if (picked !== null) {
              if (idx === activeItem.correctIndex) {
                style =
                  'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200';
              } else if (idx === picked) {
                style = 'border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200';
              }
            }
            return (
              <button
                key={opt}
                type="button"
                disabled={picked !== null}
                onClick={() => handleSelectOption(idx)}
                className={`min-h-[48px] rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${style}`}
              >
                {opt}
              </button>
            );
          })}
        </div>

        {showHint && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
            <strong>Hint:</strong> {activeItem.hint}
          </div>
        )}

        {picked !== null && (
          <div
            className={`rounded-2xl border p-4 space-y-1.5 ${
              picked === activeItem.correctIndex
                ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30'
                : 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
              <span>
                {picked === activeItem.correctIndex ? 'Correct Solution!' : 'Not quite right'}
              </span>
              {lastCompletionTime !== null && (
                <span className="font-mono text-xs tabular-nums">Solved in {lastCompletionTime}s</span>
              )}
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {activeItem.explanation}
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setShowHint((h) => !h)}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <HelpCircle className="h-4 w-4 text-amber-500" />
            {showHint ? 'Hide Hint' : 'Show Hint'}
          </button>

          {!dailyMode ? (
            <button
              type="button"
              onClick={() => loadFreshChallenge()}
              className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-5 text-xs font-semibold text-white"
            >
              <RefreshCw className="h-4 w-4" /> New Challenge
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDailyMode(false);
                loadFreshChallenge();
              }}
              className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-slate-800 px-5 text-xs font-semibold text-white"
            >
              Play Full Brain Teaser Library
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
