import React, { useMemo, useState } from 'react';
import { Award, Calendar, CheckCircle2, Flame, HelpCircle, RotateCcw, Sparkles } from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { DAILY_CHALLENGE_POOL } from '../../../tools/studyContentBank';
import {
  getLocalDateKey,
  getYesterdayDateKey,
  selectDailyChallengesForDate,
} from '../../../utils/studyEngines';

function normalize(val: string): string {
  return val.trim().toLowerCase().replace(/\s+/g, ' ');
}

export const DailyLearningChallengesTool: React.FC = () => {
  const { studyProgress, updateStudyProgress } = useWorkspace();

  const todayKey = getLocalDateKey();
  const yesterdayKey = getYesterdayDateKey();
  const alreadyCompletedToday = studyProgress.completedChallengeDates.includes(todayKey);

  const todaysChallenges = useMemo(
    () => selectDailyChallengesForDate(DAILY_CHALLENGE_POOL, todayKey),
    [todayKey]
  );

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [hintsOpen, setHintsOpen] = useState<Record<string, boolean>>({});

  const answeredCount = todaysChallenges.filter((item) => checked[item.id]).length;
  const correctToday = todaysChallenges.filter(
    (item) =>
      checked[item.id] &&
      normalize(answers[item.id] || '') === normalize(item.correctAnswer)
  ).length;
  const todayEarnedPoints = todaysChallenges.reduce((sum, item) => {
    if (
      checked[item.id] &&
      normalize(answers[item.id] || '') === normalize(item.correctAnswer)
    ) {
      return sum + item.points;
    }
    return sum;
  }, 0);

  const handleCheckItem = (id: string) => {
    const val = (answers[id] || '').trim();
    if (!val) return;
    const nextChecked = { ...checked, [id]: true };
    setChecked(nextChecked);

    const allDoneNow = todaysChallenges.every((item) => nextChecked[item.id]);
    if (allDoneNow && !alreadyCompletedToday) {
      const earned = todaysChallenges.reduce((sum, item) => {
        const u = normalize(answers[item.id] || '');
        return sum + (u === normalize(item.correctAnswer) ? item.points : 5);
      }, 0);
      updateStudyProgress((prev) => {
        if (prev.completedChallengeDates.includes(todayKey)) return prev;
        const nextStreak =
          prev.lastChallengeDate === yesterdayKey ? prev.dailyStreak + 1 : 1;
        return {
          ...prev,
          dailyPoints: prev.dailyPoints + earned,
          dailyStreak: nextStreak,
          lastChallengeDate: todayKey,
          completedChallengeDates: [todayKey, ...prev.completedChallengeDates].slice(0, 120),
        };
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Real Daily Stats Banner */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid gap-4 sm:grid-cols-4">
        <div className="space-y-1">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" /> Today&apos;s Date
          </div>
          <div className="font-mono text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {todayKey}
          </div>
        </div>

        <div className="space-y-1">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Flame className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" /> Current Streak
          </div>
          <div className="font-mono text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {studyProgress.dailyStreak} day{studyProgress.dailyStreak === 1 ? '' : 's'}
          </div>
        </div>

        <div className="space-y-1">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Award className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" /> Total Challenge Points
          </div>
          <div className="font-mono text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {studyProgress.dailyPoints} pts
          </div>
        </div>

        <div className="space-y-1">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" /> Today&apos;s Set
          </div>
          <div className="font-mono text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {alreadyCompletedToday
              ? 'Completed'
              : `${answeredCount} / ${todaysChallenges.length} answered`}
          </div>
        </div>
      </section>

      {alreadyCompletedToday && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-900 dark:text-emerald-200">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>
              You completed today&apos;s 7-subject challenge set! You can still practice below anytime without duplicating points.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setAnswers({});
              setChecked({});
              setHintsOpen({});
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 dark:border-emerald-700 px-3 py-1.5 font-semibold"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Replay Set
          </button>
        </div>
      )}

      {/* Today's 7 Challenges */}
      <div className="grid gap-4 lg:grid-cols-2">
        {todaysChallenges.map((item, idx) => {
          const isSubmitted = Boolean(checked[item.id]);
          const userAnswer = answers[item.id] || '';
          const isCorrect =
            isSubmitted && normalize(userAnswer) === normalize(item.correctAnswer);

          return (
            <div
              key={item.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-blue-600 dark:text-blue-400">
                    {idx + 1}. {item.subject}
                  </span>
                  <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    +{item.points} pts
                  </span>
                </div>

                {item.passage && (
                  <blockquote className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {item.passage}
                  </blockquote>
                )}

                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                  {item.prompt}
                </h3>

                {item.options ? (
                  <div className="space-y-2">
                    {item.options.map((opt) => {
                      const picked = userAnswer === opt;
                      const right = opt === item.correctAnswer;
                      let cls = 'border-slate-200 dark:border-slate-800 hover:border-blue-500';
                      if (isSubmitted) {
                        if (right) {
                          cls = 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100';
                        } else if (picked) {
                          cls = 'border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100';
                        }
                      } else if (picked) {
                        cls = 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40';
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={isSubmitted}
                          onClick={() => setAnswers((prev) => ({ ...prev, [item.id]: opt }))}
                          className={`w-full text-left rounded-xl border px-3.5 py-2.5 text-xs font-medium transition ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <input
                    type="text"
                    disabled={isSubmitted}
                    value={userAnswer}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="Type your answer…"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-xs"
                  />
                )}
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setHintsOpen((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-blue-600"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    {hintsOpen[item.id] ? 'Hide Hint' : 'Show Hint'}
                  </button>

                  {!isSubmitted && (
                    <button
                      type="button"
                      disabled={!userAnswer.trim()}
                      onClick={() => handleCheckItem(item.id)}
                      className="rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
                    >
                      Check Answer
                    </button>
                  )}
                </div>

                {hintsOpen[item.id] && (
                  <p className="text-xs text-blue-700 dark:text-blue-300 bg-blue-50/60 dark:bg-blue-950/30 rounded-lg px-3 py-2">
                    Hint: {item.hint}
                  </p>
                )}

                {isSubmitted && (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                    <div
                      className={`text-xs font-bold ${
                        isCorrect
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {isCorrect
                        ? `Correct (+${item.points} pts)`
                        : `Answer: ${item.correctAnswer}`}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{item.explanation}</p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Session Score & History */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Session Summary & Completed Dates
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Current session: {correctToday} / {todaysChallenges.length} correct ({todayEarnedPoints} pts) · Total days completed: {studyProgress.completedChallengeDates.length}
          </p>
        </div>
        {studyProgress.completedChallengeDates.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {studyProgress.completedChallengeDates.slice(0, 7).map((dateStr) => (
              <span
                key={dateStr}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-300"
              >
                {dateStr}
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
