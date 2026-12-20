import React, { useMemo, useState } from 'react';
import { Award, Info, RotateCcw, Sparkles } from 'lucide-react';
import { FUN_QUIZZES_BANK } from '../../../tools/entertainmentContentBank';
import type { FunQuizGenre } from '../../../types/entertainment';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { playGameSound } from '../../../utils/entertainmentEngines';

const GENRES: Array<'All' | FunQuizGenre> = [
  'All',
  'Personality Fun',
  'Entertainment',
  'Science',
  'Lifestyle',
  'General Knowledge',
  'Fun Challenge',
];

export const FunQuizzesTool: React.FC = () => {
  const { entertainmentProgress, recordEntertainmentSession } = useWorkspace();
  const [genre, setGenre] = useState<'All' | FunQuizGenre>('All');
  const [activeQuizId, setActiveQuizId] = useState<string>(FUN_QUIZZES_BANK[0].id);
  const [qIndex, setQIndex] = useState(0);
  const [selectedOptIdx, setSelectedOptIdx] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [traitTally, setTraitTally] = useState<Record<string, number>>({});
  const [finished, setFinished] = useState(false);

  const visibleQuizzes = useMemo(
    () =>
      genre === 'All' ? FUN_QUIZZES_BANK : FUN_QUIZZES_BANK.filter((q) => q.genre === genre),
    [genre]
  );

  const activeQuiz = useMemo(
    () => FUN_QUIZZES_BANK.find((q) => q.id === activeQuizId) ?? FUN_QUIZZES_BANK[0],
    [activeQuizId]
  );

  const startQuiz = (id: string) => {
    setActiveQuizId(id);
    setQIndex(0);
    setSelectedOptIdx(null);
    setCorrectCount(0);
    setTraitTally({});
    setFinished(false);
  };

  const currentQuestion = activeQuiz.questions[qIndex];

  const handleChooseOption = (idx: number) => {
    if (selectedOptIdx !== null) return;
    setSelectedOptIdx(idx);
    const opt = currentQuestion.options[idx];

    if (activeQuiz.mode === 'scored') {
      if (opt.isCorrect) {
        playGameSound('correct', true);
        setCorrectCount((c) => c + 1);
      } else {
        playGameSound('wrong', true);
      }
    } else if (opt.traitKey) {
      playGameSound('flip', true);
      setTraitTally((prev) => ({
        ...prev,
        [opt.traitKey!]: (prev[opt.traitKey!] ?? 0) + 1,
      }));
    }
  };

  const handleNext = () => {
    if (qIndex + 1 >= activeQuiz.questions.length) {
      setFinished(true);
      playGameSound('win', true);
      const pts = activeQuiz.mode === 'scored' ? Math.max(15, correctCount * 20) : 25;
      void recordEntertainmentSession({
        toolId: 'fun-quizzes',
        label: `Fun Quiz: ${activeQuiz.title}`,
        points: pts,
        statPatch: {
          quizzesCompleted: entertainmentProgress.quizzesCompleted + 1,
        },
      });
    } else {
      setQIndex((i) => i + 1);
      setSelectedOptIdx(null);
    }
  };

  const topTraitKey = useMemo(() => {
    const entries = Object.entries(traitTally);
    if (entries.length === 0) return Object.keys(activeQuiz.personalityOutcomes || {})[0] || 'creator';
    entries.sort((a, b) => b[1] - a[1]);
    return entries[0][0];
  }, [activeQuiz.personalityOutcomes, traitTally]);

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Genre Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {GENRES.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGenre(g)}
              className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold transition ${
                genre === g
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
        <div className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
          Quizzes Completed: {entertainmentProgress.quizzesCompleted}
        </div>
      </div>

      {/* Quiz Selector Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visibleQuizzes.map((qz) => {
          const isCurrent = qz.id === activeQuiz.id;
          return (
            <button
              key={qz.id}
              type="button"
              onClick={() => startQuiz(qz.id)}
              className={`rounded-2xl border p-4 text-left transition ${
                isCurrent
                  ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500'
              }`}
            >
              <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                {qz.genre}
              </div>
              <div className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
                {qz.title}
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                {qz.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Active Quiz Panel */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
        {activeQuiz.disclaimer && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{activeQuiz.disclaimer}</span>
          </div>
        )}

        {finished ? (
          <div className="text-center space-y-5 py-4">
            <div className="h-14 w-14 mx-auto rounded-2xl bg-blue-600/15 text-blue-500 flex items-center justify-center">
              <Award className="h-8 w-8" />
            </div>

            {activeQuiz.mode === 'personality' && activeQuiz.personalityOutcomes ? (
              <div className="space-y-3 max-w-xl mx-auto">
                <div className="text-xs uppercase tracking-wider font-semibold text-slate-500">
                  Playful Result (For Fun Only)
                </div>
                <h2
                  className={`font-display text-2xl sm:text-3xl font-extrabold ${
                    activeQuiz.personalityOutcomes[topTraitKey]?.badgeColor || 'text-blue-500'
                  }`}
                >
                  {activeQuiz.personalityOutcomes[topTraitKey]?.title}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                  {activeQuiz.personalityOutcomes[topTraitKey]?.summary}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-xs uppercase tracking-wider font-semibold text-slate-500">
                  Quiz Complete
                </div>
                <h2 className="font-display text-3xl font-extrabold font-mono tabular-nums text-blue-600 dark:text-blue-400">
                  {correctCount} / {activeQuiz.questions.length} Correct
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Earned +{Math.max(15, correctCount * 20)} Entertainment Points!
                </p>
              </div>
            )}

            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => startQuiz(activeQuiz.id)}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-5 text-sm font-semibold text-white"
              >
                <RotateCcw className="h-4 w-4" /> Replay Quiz
              </button>
              <button
                type="button"
                onClick={() => {
                  const idx = FUN_QUIZZES_BANK.findIndex((q) => q.id === activeQuiz.id);
                  const nextQuiz = FUN_QUIZZES_BANK[(idx + 1) % FUN_QUIZZES_BANK.length];
                  startQuiz(nextQuiz.id);
                }}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-5 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Sparkles className="h-4 w-4 text-blue-500" /> Try Next Quiz
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-blue-600 dark:text-blue-400">
                {activeQuiz.title}
              </span>
              <span className="font-mono tabular-nums">
                Question {qIndex + 1} / {activeQuiz.questions.length}
              </span>
            </div>

            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-300"
                style={{ width: `${((qIndex + 1) / activeQuiz.questions.length) * 100}%` }}
              />
            </div>

            <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-snug">
              {currentQuestion.prompt}
            </h3>

            <div className="space-y-2.5">
              {currentQuestion.options.map((opt, idx) => {
                let cls =
                  'border-slate-200 dark:border-slate-700 hover:border-blue-500 bg-white dark:bg-slate-950';
                if (selectedOptIdx !== null) {
                  if (activeQuiz.mode === 'scored') {
                    if (opt.isCorrect) {
                      cls =
                        'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200';
                    } else if (idx === selectedOptIdx) {
                      cls =
                        'border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200';
                    }
                  } else if (idx === selectedOptIdx) {
                    cls = 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-200';
                  }
                }
                return (
                  <button
                    key={opt.label}
                    type="button"
                    disabled={selectedOptIdx !== null}
                    onClick={() => handleChooseOption(idx)}
                    className={`w-full min-h-[48px] rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${cls}`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {selectedOptIdx !== null && (
              <div className="space-y-4">
                {currentQuestion.explanation && (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-sm text-slate-700 dark:text-slate-300">
                    {currentQuestion.explanation}
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleNext}
                  className="min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 px-6 text-sm font-semibold text-white"
                >
                  {qIndex + 1 >= activeQuiz.questions.length ? 'View Result' : 'Next Question'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
