import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  HelpCircle,
  Sparkles,
} from 'lucide-react';
import { ENGLISH_LESSONS } from '../../../tools/studyContentBank';
import { useWorkspace } from '../../../context/WorkspaceContext';
import type { StudyLevel } from '../../../types/study';

export const EnglishLearningCentreTool: React.FC = () => {
  const { studyProgress, updateStudyProgress } = useWorkspace();
  const [levelFilter, setLevelFilter] = useState<'All' | StudyLevel>('All');
  const [activeLessonId, setActiveLessonId] = useState<string>(ENGLISH_LESSONS[0].id);

  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [submittedExercises, setSubmittedExercises] = useState<Record<string, boolean>>({});
  const [writingDraft, setWritingDraft] = useState('');
  const [showWritingModel, setShowWritingModel] = useState(false);

  const filteredLessons = useMemo(() => {
    if (levelFilter === 'All') return ENGLISH_LESSONS;
    return ENGLISH_LESSONS.filter((l) => l.level === levelFilter);
  }, [levelFilter]);

  const activeIndex = useMemo(() => {
    const idx = filteredLessons.findIndex((l) => l.id === activeLessonId);
    return idx >= 0 ? idx : 0;
  }, [activeLessonId, filteredLessons]);

  const lesson = filteredLessons[activeIndex] || ENGLISH_LESSONS[0];
  const isCompleted = studyProgress.completedLessonIds.includes(lesson.id);
  const isFavorite = studyProgress.favoriteLessonIds.includes(lesson.id);

  const openLesson = (lessonId: string) => {
    setActiveLessonId(lessonId);
    setSelectedAnswers({});
    setSubmittedExercises({});
    setWritingDraft('');
    setShowWritingModel(false);
    updateStudyProgress((prev) => ({
      ...prev,
      recentLessonIds: [lessonId, ...prev.recentLessonIds.filter((id) => id !== lessonId)].slice(
        0,
        30
      ),
    }));
  };

  const toggleCompleteLesson = () => {
    updateStudyProgress((prev) => {
      const exists = prev.completedLessonIds.includes(lesson.id);
      return {
        ...prev,
        completedLessonIds: exists
          ? prev.completedLessonIds.filter((id) => id !== lesson.id)
          : [...prev.completedLessonIds, lesson.id],
        recentLessonIds: [
          lesson.id,
          ...prev.recentLessonIds.filter((id) => id !== lesson.id),
        ].slice(0, 30),
      };
    });
  };

  const toggleFavoriteLesson = () => {
    updateStudyProgress((prev) => {
      const exists = prev.favoriteLessonIds.includes(lesson.id);
      return {
        ...prev,
        favoriteLessonIds: exists
          ? prev.favoriteLessonIds.filter((id) => id !== lesson.id)
          : [...prev.favoriteLessonIds, lesson.id],
      };
    });
  };

  const checkExercise = (exId: string) => {
    if (!selectedAnswers[exId]) return;
    setSubmittedExercises((prev) => ({ ...prev, [exId]: true }));
  };

  const allExercisesCorrect =
    lesson.exercises.length > 0 &&
    lesson.exercises.every(
      (ex) => submittedExercises[ex.id] && selectedAnswers[ex.id] === ex.correctAnswer
    );

  const paths = useMemo(() => {
    const map = new Map<string, typeof filteredLessons>();
    filteredLessons.forEach((l) => {
      const list = map.get(l.pathTitle) ?? [];
      list.push(l);
      map.set(l.pathTitle, list);
    });
    return Array.from(map.entries());
  }, [filteredLessons]);

  return (
    <div className="space-y-6">
      {/* Progress & Level Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
            <GraduationCap className="h-4 w-4" />
            <span>Structured Learning Paths</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {studyProgress.completedLessonIds.length} of {ENGLISH_LESSONS.length} lessons completed · Beginner, Intermediate & Advanced
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
          {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => {
                setLevelFilter(lvl);
                const first =
                  lvl === 'All'
                    ? ENGLISH_LESSONS[0]
                    : ENGLISH_LESSONS.find((item) => item.level === lvl) || ENGLISH_LESSONS[0];
                openLesson(first.id);
              }}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition ${
                levelFilter === lvl
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Sidebar: Structured Learning Paths */}
        <aside className="lg:col-span-4 min-w-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-5">
          {paths.map(([pathTitle, items]) => (
            <div key={pathTitle} className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
                {pathTitle}
              </h3>
              <div className="space-y-1.5">
                {items.map((item) => {
                  const active = item.id === lesson.id;
                  const done = studyProgress.completedLessonIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openLesson(item.id)}
                      className={`w-full text-left rounded-xl border px-3 py-2.5 transition flex items-start justify-between gap-2 ${
                        active
                          ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                          : 'border-slate-200 dark:border-slate-800 hover:border-blue-500/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {item.order}. {item.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {item.level} · {item.topic}
                        </div>
                      </div>
                      {done && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </aside>

        {/* Active Lesson Workspace */}
        <div className="lg:col-span-8 min-w-0 space-y-6">
          <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="space-y-1">
                <div className="text-xs font-medium text-blue-600 dark:text-blue-400">
                  {lesson.pathTitle} · {lesson.level} · {lesson.topic}
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-950 dark:text-white">
                  {lesson.order}. {lesson.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">{lesson.summary}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={toggleFavoriteLesson}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    isFavorite
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500'
                  }`}
                >
                  <Bookmark className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
                  {isFavorite ? 'Bookmarked' : 'Bookmark'}
                </button>
                <button
                  type="button"
                  onClick={toggleCompleteLesson}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    isCompleted
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isCompleted ? 'Completed' : 'Mark Complete'}
                </button>
              </div>
            </div>

            {/* Clear Explanations */}
            <section className="space-y-2.5">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" /> Key Explanation
              </h3>
              <div className="space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {lesson.explanation.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            </section>

            {/* Examples */}
            <section className="space-y-2.5">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Annotated Examples
              </h3>
              <div className="grid gap-3">
                {lesson.examples.map((ex, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-1"
                  >
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {ex.sentence}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{ex.note}</div>
                  </div>
                ))}
              </div>
            </section>

            {/* US/UK + Pronunciation notes */}
            {(lesson.usUkNote || lesson.pronunciationTip) && (
              <div className="grid gap-3 sm:grid-cols-2">
                {lesson.usUkNote && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs space-y-1">
                    <div className="font-bold text-blue-600 dark:text-blue-400">
                      US vs. UK English Note
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      {lesson.usUkNote}
                    </p>
                  </div>
                )}
                {lesson.pronunciationTip && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs space-y-1">
                    <div className="font-bold text-blue-600 dark:text-blue-400">
                      Pronunciation Guidance
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      {lesson.pronunciationTip}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Writing Exercise */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" /> Guided Writing Practice
                </h3>
                <button
                  type="button"
                  onClick={() => setShowWritingModel((s) => !s)}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {showWritingModel ? 'Hide Sample Answer' : 'View Sample Answer'}
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">{lesson.writingPrompt}</p>
              <textarea
                rows={3}
                value={writingDraft}
                onChange={(e) => setWritingDraft(e.target.value)}
                placeholder="Write your practice response here..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {showWritingModel && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/30 p-3 text-xs text-slate-700 dark:text-slate-200 whitespace-pre-line">
                  <strong className="block text-emerald-700 dark:text-emerald-400 mb-1">
                    Model Response:
                  </strong>
                  {lesson.writingModel}
                </div>
              )}
            </section>

            {/* Practice Exercises */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <HelpCircle className="h-4 w-4 text-blue-600 dark:text-blue-400" /> Practice Check ({lesson.exercises.length} questions)
                </h3>
                {allExercisesCorrect && !isCompleted && (
                  <button
                    type="button"
                    onClick={toggleCompleteLesson}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Save Lesson Complete
                  </button>
                )}
              </div>

              <div className="space-y-4">
                {lesson.exercises.map((ex, idx) => {
                  const chosen = selectedAnswers[ex.id] || '';
                  const isSub = Boolean(submittedExercises[ex.id]);
                  const isCorrect = chosen === ex.correctAnswer;
                  return (
                    <div
                      key={ex.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                    >
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {idx + 1}. {ex.question}
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {ex.options.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            disabled={isSub}
                            onClick={() =>
                              setSelectedAnswers((prev) => ({ ...prev, [ex.id]: opt }))
                            }
                            className={`text-left rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
                              chosen === opt
                                ? isSub
                                  ? opt === ex.correctAnswer
                                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                    : 'border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                                  : 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                                : isSub && opt === ex.correctAnswer
                                  ? 'border-emerald-500/70 bg-emerald-50/40 dark:bg-emerald-950/20'
                                  : 'border-slate-200 dark:border-slate-800 hover:border-blue-500'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {!isSub ? (
                          <button
                            type="button"
                            disabled={!chosen}
                            onClick={() => checkExercise(ex.id)}
                            className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                          >
                            Check Answer
                          </button>
                        ) : (
                          <div
                            className={`text-xs leading-relaxed ${
                              isCorrect
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            <strong>{isCorrect ? 'Correct:' : `Correct answer: ${ex.correctAnswer}.`}</strong>{' '}
                            {ex.explanation}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Previous / Next Lesson Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 pt-4">
              <button
                type="button"
                disabled={activeIndex === 0}
                onClick={() => openLesson(filteredLessons[activeIndex - 1].id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold disabled:opacity-40 hover:border-blue-500"
              >
                <ChevronLeft className="h-4 w-4" /> Previous Lesson
              </button>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {activeIndex + 1} / {filteredLessons.length}
              </span>
              <button
                type="button"
                disabled={activeIndex >= filteredLessons.length - 1}
                onClick={() => openLesson(filteredLessons[activeIndex + 1].id)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-40 hover:bg-blue-700"
              >
                Next Lesson <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
};
