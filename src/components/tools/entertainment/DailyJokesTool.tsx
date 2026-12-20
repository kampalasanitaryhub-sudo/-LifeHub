import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Flag,
  Heart,
  RotateCcw,
  Share2,
  Shuffle,
  Smile,
  Sparkles,
} from 'lucide-react';
import { CLEAN_JOKES_BANK } from '../../../tools/entertainmentContentBank';
import type { CleanJokeItem } from '../../../types/entertainment';
import {
  cryptoRandomFloat,
  getDailyChallengeSet,
  getLocalIsoDate,
} from '../../../utils/entertainmentEngines';
import { useWorkspace } from '../../../context/WorkspaceContext';

const CATEGORIES: Array<'All' | 'Favorites' | CleanJokeItem['category']> = [
  'All',
  'Favorites',
  'Everyday',
  'Science & Space',
  'Tech & Coding',
  'Wordplay',
  'Animals',
  'School & Work',
];

export const DailyJokesTool: React.FC = () => {
  const { entertainmentProgress, updateEntertainmentProgress } = useWorkspace();
  const [category, setCategory] = useState<'All' | 'Favorites' | CleanJokeItem['category']>('All');
  const [index, setIndex] = useState(0);
  const [showPunchline, setShowPunchline] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const todayKey = getLocalIsoDate();
  const dailyJoke = useMemo(() => getDailyChallengeSet(todayKey).joke, [todayKey]);

  const reportedSet = useMemo(
    () => new Set(entertainmentProgress.reportedJokeIds),
    [entertainmentProgress.reportedJokeIds]
  );
  const favoriteSet = useMemo(
    () => new Set(entertainmentProgress.favoriteJokeIds),
    [entertainmentProgress.favoriteJokeIds]
  );

  const visibleJokes = useMemo(() => {
    return CLEAN_JOKES_BANK.filter((j) => {
      if (reportedSet.has(j.id)) return false;
      if (category === 'Favorites') return favoriteSet.has(j.id);
      if (category !== 'All' && j.category !== category) return false;
      return true;
    });
  }, [category, favoriteSet, reportedSet]);

  const activeJoke =
    visibleJokes.length > 0 ? visibleJokes[index % visibleJokes.length] : null;

  const handleRandomJoke = () => {
    if (visibleJokes.length <= 1) return;
    let next = Math.floor(cryptoRandomFloat() * visibleJokes.length);
    if (next === index % visibleJokes.length) {
      next = (next + 1) % visibleJokes.length;
    }
    setIndex(next);
    setShowPunchline(false);
    setStatusNote(null);
  };

  const handleToggleFavorite = (jokeId: string) => {
    void updateEntertainmentProgress((prev) => {
      const exists = prev.favoriteJokeIds.includes(jokeId);
      const nextFavs = exists
        ? prev.favoriteJokeIds.filter((id) => id !== jokeId)
        : [jokeId, ...prev.favoriteJokeIds].slice(0, 150);
      return { ...prev, favoriteJokeIds: nextFavs };
    });
  };

  const handleReportJoke = (jokeId: string) => {
    void updateEntertainmentProgress((prev) => ({
      ...prev,
      reportedJokeIds: prev.reportedJokeIds.includes(jokeId)
        ? prev.reportedJokeIds
        : [jokeId, ...prev.reportedJokeIds].slice(0, 100),
      favoriteJokeIds: prev.favoriteJokeIds.filter((id) => id !== jokeId),
    }));
    setStatusNote('Item flagged and hidden from your joke feed.');
  };

  const handleRestoreReported = () => {
    void updateEntertainmentProgress((prev) => ({
      ...prev,
      reportedJokeIds: [],
    }));
    setStatusNote('Hidden flags cleared.');
  };

  const copyJoke = (joke: CleanJokeItem) => {
    const fullText = `${joke.setup} ${joke.punchline}`;
    navigator.clipboard?.writeText(fullText).catch(() => {});
    setCopiedId(joke.id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const shareJoke = async (joke: CleanJokeItem) => {
    const fullText = `${joke.setup}\n${joke.punchline}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'LifeHub Clean Joke', text: fullText });
        return;
      } catch {
        // Fallback to copy
      }
    }
    copyJoke(joke);
    setStatusNote('Joke copied to clipboard so you can paste & share anywhere.');
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Daily Rotating Spotlight */}
      <div className="rounded-3xl border border-blue-500/30 bg-gradient-to-br from-slate-900 to-blue-950 text-white p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-sky-300">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Sparkles className="h-4 w-4" /> Joke of the Day ({todayKey})
          </span>
          <span>{dailyJoke.category}</span>
        </div>
        <p className="text-base sm:text-lg font-semibold leading-relaxed">
          {dailyJoke.setup} <span className="text-sky-300">{dailyJoke.punchline}</span>
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => copyJoke(dailyJoke)}
            className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 text-xs font-semibold"
          >
            {copiedId === dailyJoke.id ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedId === dailyJoke.id ? 'Copied' : 'Copy Daily Joke'}
          </button>
          <button
            type="button"
            onClick={() => shareJoke(dailyJoke)}
            className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-3.5 text-xs font-semibold"
          >
            <Share2 className="h-3.5 w-3.5" /> Share
          </button>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              setCategory(c);
              setIndex(0);
              setStatusNote(null);
            }}
            className={`min-h-[36px] rounded-xl px-3.5 text-xs font-semibold transition ${
              category === c
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
            }`}
          >
            {c}
            {c === 'Favorites' ? ` (${entertainmentProgress.favoriteJokeIds.length})` : ''}
          </button>
        ))}
      </div>

      {statusNote && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2">
          <span>{statusNote}</span>
          {entertainmentProgress.reportedJokeIds.length > 0 && (
            <button
              type="button"
              onClick={handleRestoreReported}
              className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
            >
              Restore flagged ({entertainmentProgress.reportedJokeIds.length})
            </button>
          )}
        </div>
      )}

      {/* Main Joke Browser Card */}
      {!activeJoke ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {category === 'Favorites'
              ? 'You have not starred any favorite jokes yet.'
              : 'All jokes in this category are currently hidden.'}
          </p>
          <button
            type="button"
            onClick={() => setCategory('All')}
            className="min-h-[40px] rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white"
          >
            Show All Clean Jokes
          </button>
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-semibold text-blue-600 dark:text-blue-400">
              <Smile className="h-4 w-4" /> {activeJoke.category}
            </span>
            <span className="font-mono tabular-nums">
              {(index % visibleJokes.length) + 1} of {visibleJokes.length}
            </span>
          </div>

          <div className="space-y-4">
            <p className="text-xl sm:text-2xl font-bold leading-snug text-slate-900 dark:text-white">
              {activeJoke.setup}
            </p>
            {showPunchline ? (
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-base sm:text-lg font-semibold text-blue-700 dark:text-sky-300">
                {activeJoke.punchline}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowPunchline(true)}
                className="min-h-[42px] rounded-xl border border-blue-500/50 bg-blue-50/70 dark:bg-blue-950/30 px-4 text-xs font-semibold text-blue-700 dark:text-blue-300"
              >
                Reveal Punchline
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleRandomJoke}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 text-xs font-semibold text-white"
              >
                <Shuffle className="h-4 w-4" /> Random Joke
              </button>
              <button
                type="button"
                onClick={() => {
                  setIndex((i) => (i + 1) % visibleJokes.length);
                  setShowPunchline(true);
                }}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-4 w-4" /> Next Joke
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleToggleFavorite(activeJoke.id)}
                className={`min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition ${
                  favoriteSet.has(activeJoke.id)
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Heart className={`h-4 w-4 ${favoriteSet.has(activeJoke.id) ? 'fill-current' : ''}`} />
                {favoriteSet.has(activeJoke.id) ? 'Saved' : 'Favorite'}
              </button>
              <button
                type="button"
                onClick={() => copyJoke(activeJoke)}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {copiedId === activeJoke.id ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                {copiedId === activeJoke.id ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => shareJoke(activeJoke)}
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Share2 className="h-4 w-4" /> Share
              </button>
              <button
                type="button"
                onClick={() => handleReportJoke(activeJoke.id)}
                title="Flag & hide inappropriate content"
                className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-500 hover:text-rose-600 hover:border-rose-400"
              >
                <Flag className="h-3.5 w-3.5" /> Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
