import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Medal,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { TRIVIA_BANK } from '../../../tools/entertainmentContentBank';
import type { TriviaDifficulty, TriviaQuestionItem, TriviaTopic } from '../../../types/entertainment';
import {
  advanceLocalTurn,
  createLocalTurnSession,
  fisherYatesShuffle,
  getDailyChallengeSet,
  getLocalIsoDate,
  makeDailyKey,
  playGameSound,
  type LocalTurnSessionState,
} from '../../../utils/entertainmentEngines';
import { useWorkspace } from '../../../context/WorkspaceContext';

const TOPICS: Array<'All' | TriviaTopic> = [
  'All',
  'Geography',
  'History',
  'Science',
  'Sports',
  'Technology',
  'Entertainment',
  'General Knowledge',
];
const DIFFICULTIES: TriviaDifficulty[] = ['Easy', 'Medium', 'Hard'];
const QUESTION_TIMER_SECONDS = 20;

export const TriviaGamesTool: React.FC = () => {
  const {
    user,
    entertainmentProgress,
    recordEntertainmentSession,
    triviaLeaderboard,
    submitVerifiedTriviaScore,
  } = useWorkspace();

  const [topic, setTopic] = useState<'All' | TriviaTopic>('All');
  const [difficulty, setDifficulty] = useState<TriviaDifficulty>('Medium');
  const [dailyMode, setDailyMode] = useState(false);
  const [passAndPlay, setPassAndPlay] = useState(false);
  const [player1Name, setPlayer1Name] = useState('Player 1');
  const [player2Name, setPlayer2Name] = useState('Player 2');

  const [roundQuestions, setRoundQuestions] = useState<TriviaQuestionItem[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [timeLeft, setTimeLeft] = useState(QUESTION_TIMER_SECONDS);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [phase, setPhase] = useState<'setup' | 'playing' | 'summary'>('setup');
  const [turnSession, setTurnSession] = useState<LocalTurnSessionState | null>(null);
  const [lbFilter, setLbFilter] = useState<'All' | TriviaDifficulty>('All');
  const [submitState, setSubmitState] = useState<string | null>(null);
  const [submittingLb, setSubmittingLb] = useState(false);

  const todayKey = getLocalIsoDate();
  const dailyTriviaSet = useMemo(() => getDailyChallengeSet(todayKey).dailyTrivia, [todayKey]);
  const dailyDone = entertainmentProgress.completedDailyKeys.includes(
    makeDailyKey(todayKey, 'trivia')
  );

  const startRound = useCallback(
    (useDaily: boolean) => {
      setDailyMode(useDaily);
      setSubmitState(null);
      let pool: TriviaQuestionItem[];
      if (useDaily) {
        pool = dailyTriviaSet;
      } else {
        pool = TRIVIA_BANK.filter(
          (q) =>
            (topic === 'All' || q.topic === topic) &&
            q.difficulty === difficulty
        );
        if (pool.length < 5) {
          // Fill smoothly from chosen topic or difficulty so rounds always have rich playable sets
          const extra = TRIVIA_BANK.filter(
            (q) =>
              !pool.some((p) => p.id === q.id) &&
              (topic === 'All' ? true : q.topic === topic || q.difficulty === difficulty)
          );
          pool = [...pool, ...fisherYatesShuffle(extra)].slice(0, 7);
        } else {
          pool = fisherYatesShuffle(pool).slice(0, 7);
        }
      }
      setRoundQuestions(pool);
      setQIndex(0);
      setPicked(null);
      setTimedOut(false);
      setTimeLeft(QUESTION_TIMER_SECONDS);
      setScore(0);
      setCorrectCount(0);
      setTurnSession(passAndPlay && !useDaily ? createLocalTurnSession([player1Name, player2Name]) : null);
      setPhase('playing');
    },
    [dailyTriviaSet, difficulty, passAndPlay, player1Name, player2Name, topic]
  );

  useEffect(() => {
    if (phase !== 'playing' || picked !== null || timedOut) return;
    if (timeLeft <= 0) {
      setTimedOut(true);
      playGameSound('wrong', true);
      if (turnSession) {
        setTurnSession((prev) => (prev ? advanceLocalTurn(prev, 0) : null));
      }
      return;
    }
    const t = window.setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [phase, picked, timeLeft, timedOut, turnSession]);

  const currentQuestion = roundQuestions[qIndex];

  const handleAnswer = (idx: number) => {
    if (picked !== null || timedOut || !currentQuestion) return;
    setPicked(idx);
    const isCorrect = idx === currentQuestion.correctIndex;
    const diffMult = difficulty === 'Hard' ? 1.5 : difficulty === 'Medium' ? 1.2 : 1;
    const earned = isCorrect ? Math.round((100 + timeLeft * 5) * diffMult) : 0;

    if (isCorrect) {
      playGameSound('correct', true);
      setCorrectCount((c) => c + 1);
      setScore((s) => s + earned);
    } else {
      playGameSound('wrong', true);
    }

    if (turnSession) {
      setTurnSession((prev) => (prev ? advanceLocalTurn(prev, earned) : null));
    }
  };

  const handleNext = () => {
    if (qIndex + 1 >= roundQuestions.length) {
      setPhase('summary');
      playGameSound('win', true);
      void recordEntertainmentSession({
        toolId: 'trivia-games',
        label: dailyMode
          ? `Daily Trivia (${correctCount}/${roundQuestions.length})`
          : `Trivia (${difficulty} · ${topic})`,
        points: score,
        dailyKind: dailyMode ? 'trivia' : undefined,
        statPatch: {
          triviaBestScore: Math.max(entertainmentProgress.triviaBestScore, score),
        },
      });
    } else {
      setQIndex((i) => i + 1);
      setPicked(null);
      setTimedOut(false);
      setTimeLeft(QUESTION_TIMER_SECONDS);
    }
  };

  const handleSubmitLeaderboard = async () => {
    setSubmittingLb(true);
    const acc = roundQuestions.length > 0 ? Math.round((correctCount / roundQuestions.length) * 100) : 0;
    const res = await submitVerifiedTriviaScore({
      difficulty: dailyMode ? 'Medium' : difficulty,
      score,
      accuracyPercent: acc,
      questionsCount: roundQuestions.length,
    });
    setSubmittingLb(false);
    if (res.submitted) {
      setSubmitState('Verified score submitted to the Trivia Leaderboard!');
    } else {
      setSubmitState(res.reason || 'Could not submit score.');
    }
  };

  const filteredLeaderboard = useMemo(() => {
    return lbFilter === 'All'
      ? triviaLeaderboard
      : triviaLeaderboard.filter((e) => e.difficulty === lbFilter);
  }, [lbFilter, triviaLeaderboard]);

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      {/* Main Trivia Arena */}
      <div className="lg:col-span-8 space-y-5">
        {phase === 'setup' && (
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                  Configure Trivia Round
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  20 seconds per question · speed bonus · factual explanations
                </p>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-500">Personal Best</div>
                <div className="text-lg font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
                  {entertainmentProgress.triviaBestScore} pts
                </div>
              </div>
            </div>

            {/* Daily Challenge Banner */}
            <button
              type="button"
              onClick={() => startRound(true)}
              className="w-full rounded-2xl border border-blue-500/40 bg-gradient-to-r from-slate-900 to-blue-950 text-white p-4 text-left flex items-center justify-between gap-3 hover:border-blue-400 transition"
            >
              <div className="flex items-center gap-3">
                <Sparkles className="h-5 w-5 text-sky-400 shrink-0" />
                <div>
                  <div className="text-sm font-bold">Play Today’s Daily Trivia ({todayKey})</div>
                  <div className="text-xs text-sky-200/80">
                    {dailyDone ? 'Completed today — replay for fun' : '5 mixed-topic questions for your daily streak'}
                  </div>
                </div>
              </div>
              {dailyDone ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
              ) : (
                <span className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold shrink-0">
                  Start Daily
                </span>
              )}
            </button>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Topic</div>
              <div className="flex flex-wrap gap-1.5">
                {TOPICS.map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => setTopic(tp)}
                    className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold transition ${
                      topic === tp
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tp}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Difficulty</div>
              <div className="grid grid-cols-3 gap-2">
                {DIFFICULTIES.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDifficulty(lvl)}
                    className={`min-h-[42px] rounded-xl border text-xs font-bold transition ${
                      difficulty === lvl
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            {/* Pass & Play Turn Mode */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Users className="h-4 w-4 text-blue-500" />
                  2-Player Local Pass & Play Mode
                </span>
                <input
                  type="checkbox"
                  checked={passAndPlay}
                  onChange={(e) => setPassAndPlay(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
              </label>
              {passAndPlay && (
                <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
                  <input
                    type="text"
                    value={player1Name}
                    onChange={(e) => setPlayer1Name(e.target.value)}
                    placeholder="Player 1 name"
                    className="min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                  />
                  <input
                    type="text"
                    value={player2Name}
                    onChange={(e) => setPlayer2Name(e.target.value)}
                    placeholder="Player 2 name"
                    className="min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs"
                  />
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => startRound(false)}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-600 hover:bg-blue-700 text-sm font-bold text-white transition"
            >
              <Play className="h-4 w-4" /> Start Trivia Round
            </button>
          </div>
        )}

        {phase === 'playing' && currentQuestion && (
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5">
            {turnSession && (
              <div className="rounded-xl bg-slate-950 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-sky-400">
                  Turn: {turnSession.players[turnSession.activePlayerIndex]}
                </span>
                <div className="flex items-center gap-3 font-mono tabular-nums">
                  {turnSession.players.map((p, i) => (
                    <span key={p}>
                      {p}: {turnSession.scores[i]}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-blue-600 dark:text-blue-400">
                <span>{currentQuestion.topic}</span>
                <span>·</span>
                <span>{currentQuestion.difficulty}</span>
              </div>
              <div className="flex items-center gap-4 font-mono tabular-nums">
                <span
                  className={`inline-flex items-center gap-1 font-bold ${
                    timeLeft <= 5 ? 'text-rose-500' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" /> {timeLeft}s
                </span>
                <span className="font-bold text-slate-900 dark:text-white">Score: {score}</span>
                <span className="text-slate-500">
                  {qIndex + 1}/{roundQuestions.length}
                </span>
              </div>
            </div>

            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  timeLeft <= 5 ? 'bg-rose-500' : 'bg-blue-600'
                }`}
                style={{ width: `${(timeLeft / QUESTION_TIMER_SECONDS) * 100}%` }}
              />
            </div>

            <h3 className="text-lg sm:text-xl font-bold text-slate-950 dark:text-white leading-snug">
              {currentQuestion.question}
            </h3>

            <div className="space-y-2.5">
              {currentQuestion.options.map((opt, idx) => {
                let cls =
                  'border-slate-200 dark:border-slate-700 hover:border-blue-500 bg-white dark:bg-slate-950';
                if (picked !== null || timedOut) {
                  if (idx === currentQuestion.correctIndex) {
                    cls =
                      'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200';
                  } else if (idx === picked) {
                    cls =
                      'border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200';
                  }
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={picked !== null || timedOut}
                    onClick={() => handleAnswer(idx)}
                    className={`w-full min-h-[48px] rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${cls}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {(picked !== null || timedOut) && (
              <div className="space-y-3 pt-1">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-sm text-slate-700 dark:text-slate-300">
                  {timedOut && <strong className="text-rose-500 block mb-1">Time expired!</strong>}
                  {currentQuestion.explanation}
                </div>
                <button
                  type="button"
                  onClick={handleNext}
                  className="min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 px-6 text-sm font-semibold text-white"
                >
                  {qIndex + 1 >= roundQuestions.length ? 'Finish Round' : 'Next Question'}
                </button>
              </div>
            )}
          </div>
        )}

        {phase === 'summary' && (
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-5">
            <div className="h-14 w-14 mx-auto rounded-2xl bg-blue-600/15 text-blue-500 flex items-center justify-center">
              <Trophy className="h-8 w-8" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-extrabold text-slate-950 dark:text-white">
                {dailyMode ? 'Daily Trivia Complete' : 'Trivia Round Complete'}
              </h2>
              <div className="text-3xl font-extrabold font-mono tabular-nums text-blue-600 dark:text-blue-400">
                {score} pts
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Accuracy: {correctCount}/{roundQuestions.length} (
                {roundQuestions.length > 0 ? Math.round((correctCount / roundQuestions.length) * 100) : 0}
                %)
              </p>
            </div>

            {turnSession && (
              <div className="rounded-2xl bg-slate-950 text-white p-4 max-w-md mx-auto grid grid-cols-2 gap-3 text-sm">
                {turnSession.players.map((p, i) => (
                  <div key={p} className="rounded-xl bg-white/5 p-3">
                    <div className="text-xs text-slate-400">{p}</div>
                    <div className="text-lg font-bold font-mono tabular-nums text-sky-400">
                      {turnSession.scores[i]} pts
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Verified Leaderboard Submission */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 max-w-md mx-auto space-y-2.5">
              {user && user.emailVerified ? (
                <>
                  <button
                    type="button"
                    disabled={submittingLb}
                    onClick={handleSubmitLeaderboard}
                    className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-4 text-xs font-semibold text-white"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {submittingLb ? 'Submitting...' : 'Submit Verified Score to Leaderboard'}
                  </button>
                  {submitState && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">{submitState}</p>
                  )}
                </>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Your best score saves locally. Sign in with a verified Google account to publish verified scores to the community leaderboard.
                </p>
              )}
            </div>

            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => startRound(dailyMode)}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-5 text-sm font-semibold text-white"
              >
                <RotateCcw className="h-4 w-4" /> Replay
              </button>
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-5 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Change Settings
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Verified Leaderboard Sidebar */}
      <aside className="lg:col-span-4 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Medal className="h-5 w-5 text-amber-500" />
            <h3 className="font-display text-base font-bold text-slate-950 dark:text-white">
              Verified Leaderboard
            </h3>
          </div>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
            Real Scores Only
          </span>
        </div>

        <div className="flex gap-1">
          {(['All', 'Easy', 'Medium', 'Hard'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLbFilter(lvl)}
              className={`flex-1 min-h-[32px] rounded-lg text-xs font-semibold transition ${
                lbFilter === lvl
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>

        {!user ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center space-y-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sign in with Google to view verified community leaderboard standings and submit your personal bests.
            </p>
            <div className="text-xs font-mono font-semibold text-blue-600 dark:text-blue-400">
              Local Personal Best: {entertainmentProgress.triviaBestScore} pts
            </div>
          </div>
        ) : filteredLeaderboard.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center space-y-1.5">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              No verified scores posted yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Complete a Trivia round and submit your score to claim the #1 verified spot.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredLeaderboard.slice(0, 10).map((entry, idx) => (
              <div key={entry.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-5 text-center font-mono font-bold text-slate-400">
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white truncate">
                      {entry.displayName}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {entry.difficulty} · {entry.accuracyPercent}% acc
                    </div>
                  </div>
                </div>
                <span className="font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                  {entry.score}
                </span>
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
};
