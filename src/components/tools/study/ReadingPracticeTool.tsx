import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, RotateCcw } from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { READING_PASSAGES } from '../../../tools/studyContentBank';
import type { ReadingGenre, StudyLevel } from '../../../types/study';

const GENRES: Array<'All' | ReadingGenre> = [
  'All',
  'Short Stories',
  'Educational Articles',
  'Everyday Conversations',
  'Professional Passages',
];

export const ReadingPracticeTool: React.FC = () => {
  const { studyProgress, updateStudyProgress } = useWorkspace();

  const [levelFilter, setLevelFilter] = useState<'All' | StudyLevel>('All');
  const [genreFilter, setGenreFilter] = useState<'All' | ReadingGenre>('All');
  const [activeId, setActiveId] = useState(READING_PASSAGES[0].id);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checkedQuiz, setCheckedQuiz] = useState(false);

  // Reading speed timer (optional)
  const [readingTimerOn, setReadingTimerOn] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [measuredWpm, setMeasuredWpm] = useState<number | null>(null);

  useEffect(() => {
    if (!readingTimerOn) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [readingTimerOn]);

  const filtered = useMemo(() => {
    return READING_PASSAGES.filter((p) => {
      if (levelFilter !== 'All' && p.level !== levelFilter) return false;
      if (genreFilter !== 'All' && p.genre !== genreFilter) return false;
      return true;
    });
  }, [levelFilter, genreFilter]);

  const passage =
    filtered.find((p) => p.id === activeId) || filtered[0] || READING_PASSAGES[0];

  const openPassage = (id: string) => {
    setActiveId(id);
    setAnswers({});
    setCheckedQuiz(false);
    setReadingTimerOn(false);
    setElapsedSec(0);
    setMeasuredWpm(null);
  };

  const stopTimerAndMeasure = () => {
    setReadingTimerOn(false);
    if (elapsedSec > 0) {
      const minutes = Math.max(elapsedSec / 60, 0.1);
      setMeasuredWpm(Math.round(passage.wordCount / minutes));
    }
  };

  const handleSubmitComprehension = () => {
    setCheckedQuiz(true);
    if (!studyProgress.readingCompletedIds.includes(passage.id)) {
      updateStudyProgress((prev) => ({
        ...prev,
        readingCompletedIds: [...prev.readingCompletedIds, passage.id],
      }));
    }
  };

  const score = passage.questions.reduce(
    (sum, q) => sum + (answers[q.id] === q.correctAnswer ? 1 : 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Filters & Completion Status */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            Passages completed: <strong>{studyProgress.readingCompletedIds.length}</strong> / {READING_PASSAGES.length}
          </div>

          <div className="flex flex-wrap gap-1 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
            {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  levelFilter === lvl
                    ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {GENRES.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGenreFilter(g)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                genreFilter === g
                  ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Passage List */}
        <aside className="lg:col-span-4 min-w-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
            Reading Library ({filtered.length})
          </h3>
          {filtered.length === 0 ? (
            <p className="text-xs text-slate-500 p-3">No passages match those filters.</p>
          ) : (
            filtered.map((p) => {
              const active = p.id === passage.id;
              const done = studyProgress.readingCompletedIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => openPassage(p.id)}
                  className={`w-full text-left rounded-xl border p-3 transition flex items-start justify-between gap-2 ${
                    active
                      ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-800 hover:border-blue-500/50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {p.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {p.level} · {p.genre} · {p.wordCount} words
                    </div>
                  </div>
                  {done && <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />}
                </button>
              );
            })
          )}
        </aside>

        {/* Passage Reader + Vocabulary + Comprehension Questions */}
        <div className="lg:col-span-8 min-w-0 space-y-6">
          <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                  {passage.level} · {passage.genre} · {passage.wordCount} words (~{passage.estimatedMinutes} min)
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-950 dark:text-white mt-1">
                  {passage.title}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                {!readingTimerOn ? (
                  <button
                    type="button"
                    onClick={() => {
                      setElapsedSec(0);
                      setMeasuredWpm(null);
                      setReadingTimerOn(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:border-blue-500"
                  >
                    <Clock className="h-3.5 w-3.5 text-blue-600" />
                    {measuredWpm ? `Last Speed: ${measuredWpm} WPM · Retime` : 'Start Reading Timer'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopTimerAndMeasure}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white tabular-nums"
                  >
                    <Clock className="h-3.5 w-3.5" />
                    Finished Reading ({elapsedSec}s)
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-4 text-sm sm:text-base leading-relaxed text-slate-800 dark:text-slate-200">
              {passage.paragraphs.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>

            {passage.usUkNote && (
              <div className="rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/70 dark:bg-blue-950/30 p-3 text-xs text-blue-800 dark:text-blue-200">
                <strong>US &amp; UK English Note:</strong> {passage.usUkNote}
              </div>
            )}

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                <BookOpen className="h-3.5 w-3.5 text-blue-600" /> Key Vocabulary Notes
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {passage.vocabularyNotes.map((vn) => (
                  <div key={vn.term} className="text-xs text-slate-600 dark:text-slate-300">
                    <strong className="text-slate-900 dark:text-slate-100">{vn.term}:</strong> {vn.meaning}
                  </div>
                ))}
              </div>
            </div>
          </article>

          {/* Comprehension Questions */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Comprehension Questions ({passage.questions.length})
              </h3>
              {checkedQuiz && (
                <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                  Score: {score} / {passage.questions.length}
                </span>
              )}
            </div>

            <div className="space-y-4">
              {passage.questions.map((q, idx) => {
                const picked = answers[q.id];
                return (
                  <div key={q.id} className="space-y-2">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {idx + 1}. {q.question}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt) => {
                        const isPicked = picked === opt;
                        const isRight = opt === q.correctAnswer;
                        let cls = 'border-slate-200 dark:border-slate-800 hover:border-blue-500';
                        if (checkedQuiz) {
                          if (isRight) cls = 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40';
                          else if (isPicked) cls = 'border-rose-600 bg-rose-50 dark:bg-rose-950/40';
                        } else if (isPicked) {
                          cls = 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40';
                        }
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={checkedQuiz}
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                            className={`text-left rounded-xl border px-3.5 py-2.5 text-xs font-medium transition ${cls}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {checkedQuiz && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 rounded-lg px-3 py-2">
                        {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2">
              {!checkedQuiz ? (
                <button
                  type="button"
                  disabled={passage.questions.some((q) => !answers[q.id])}
                  onClick={handleSubmitComprehension}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
                >
                  Check Comprehension Answers
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAnswers({});
                    setCheckedQuiz(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Retry Questions
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
