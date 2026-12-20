import React, { useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, Sparkles, XCircle } from 'lucide-react';
import { GRAMMAR_QUESTIONS } from '../../../tools/studyContentBank';
import { useWorkspace } from '../../../context/WorkspaceContext';
import type {
  GrammarExerciseFormat,
  GrammarTopic,
  StudyDifficulty,
} from '../../../types/study';

const ALL_GRAMMAR_TOPICS: GrammarTopic[] = [
  'Nouns',
  'Pronouns',
  'Verbs',
  'Adjectives',
  'Adverbs',
  'Prepositions',
  'Conjunctions',
  'Articles',
  'Sentence structure',
  'Punctuation',
  'Tenses',
  'Active & passive voice',
  'Direct & indirect speech',
  'Subject-verb agreement',
];

export const EnglishGrammarExercisesTool: React.FC = () => {
  const { studyProgress, updateStudyProgress } = useWorkspace();
  const [topicFilter, setTopicFilter] = useState<'All' | GrammarTopic>('All');
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | StudyDifficulty>('All');
  const [formatFilter, setFormatFilter] = useState<'All' | GrammarExerciseFormat>('All');

  const [index, setIndex] = useState(0);
  const [typedInput, setTypedInput] = useState('');
  const [selectedOption, setSelectedOption] = useState('');
  const [checked, setChecked] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [sessionScore, setSessionScore] = useState({ correct: 0, total: 0 });

  const pool = useMemo(() => {
    return GRAMMAR_QUESTIONS.filter((q) => {
      if (topicFilter !== 'All' && q.topic !== topicFilter) return false;
      if (difficultyFilter !== 'All' && q.difficulty !== difficultyFilter) return false;
      if (formatFilter !== 'All' && q.format !== formatFilter) return false;
      return true;
    });
  }, [difficultyFilter, formatFilter, topicFilter]);

  const current = pool[index % Math.max(1, pool.length)];

  const resetQuestion = (nextIdx: number) => {
    setIndex(nextIdx);
    setTypedInput('');
    setSelectedOption('');
    setChecked(false);
    setIsCorrect(false);
  };

  const normalizeText = (s: string) =>
    s
      .trim()
      .toLowerCase()
      .replace(/[’‘]/g, "'")
      .replace(/\s+/g, ' ');

  const handleSubmit = () => {
    if (!current || checked) return;
    const rawUser = current.format === 'mcq' ? selectedOption : typedInput;
    if (!rawUser.trim()) return;

    const accepted = current.acceptedAnswers?.length
      ? current.acceptedAnswers
      : [current.correctAnswer];

    const matched = accepted.some((ans) => normalizeText(ans) === normalizeText(rawUser));
    setIsCorrect(matched);
    setChecked(true);
    setSessionScore((prev) => ({
      correct: prev.correct + (matched ? 1 : 0),
      total: prev.total + 1,
    }));

    updateStudyProgress((prev) => ({
      ...prev,
      grammarCorrect: prev.grammarCorrect + (matched ? 1 : 0),
      grammarAttempted: prev.grammarAttempted + 1,
    }));
  };

  const accuracy =
    studyProgress.grammarAttempted > 0
      ? Math.round((studyProgress.grammarCorrect / studyProgress.grammarAttempted) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Filters & Score Summary */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            Session Score: <strong>{sessionScore.correct} / {sessionScore.total}</strong> · Cumulative Accuracy:{' '}
            <strong>{accuracy}%</strong> ({studyProgress.grammarCorrect}/{studyProgress.grammarAttempted})
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {pool.length} matching exercises
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs space-y-1">
            <span className="font-semibold text-slate-600 dark:text-slate-400">Grammar Topic (14)</span>
            <select
              value={topicFilter}
              onChange={(e) => {
                setTopicFilter(e.target.value as 'All' | GrammarTopic);
                resetQuestion(0);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
            >
              <option value="All">All 14 Topics</option>
              {ALL_GRAMMAR_TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs space-y-1">
            <span className="font-semibold text-slate-600 dark:text-slate-400">Difficulty</span>
            <select
              value={difficultyFilter}
              onChange={(e) => {
                setDifficultyFilter(e.target.value as 'All' | StudyDifficulty);
                resetQuestion(0);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
            >
              <option value="All">All Levels</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Difficult">Difficult</option>
            </select>
          </label>

          <label className="text-xs space-y-1">
            <span className="font-semibold text-slate-600 dark:text-slate-400">Exercise Format</span>
            <select
              value={formatFilter}
              onChange={(e) => {
                setFormatFilter(e.target.value as 'All' | GrammarExerciseFormat);
                resetQuestion(0);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
            >
              <option value="All">All Formats</option>
              <option value="mcq">Multiple-Choice</option>
              <option value="fill-blank">Fill in the Gap</option>
              <option value="correction">Sentence Correction</option>
            </select>
          </label>
        </div>
      </div>

      {/* Exercise Card */}
      {!current ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No exercises match this exact filter combination.
          </p>
          <button
            type="button"
            onClick={() => {
              setTopicFilter('All');
              setDifficultyFilter('All');
              setFormatFilter('All');
              resetQuestion(0);
            }}
            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-blue-600 dark:text-blue-400">
              {current.topic} · {current.difficulty} ·{' '}
              {current.format === 'mcq'
                ? 'Multiple-Choice'
                : current.format === 'fill-blank'
                  ? 'Fill in the Gap'
                  : 'Sentence Correction'}
            </span>
            <span className="font-mono tabular-nums">
              Question {(index % pool.length) + 1} of {pool.length}
            </span>
          </div>

          <h2 className="font-display text-lg sm:text-xl font-bold text-slate-950 dark:text-white leading-snug">
            {current.prompt}
          </h2>

          {current.format === 'mcq' && current.options ? (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {current.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  disabled={checked}
                  onClick={() => setSelectedOption(opt)}
                  className={`text-left rounded-xl border px-4 py-3 text-sm font-medium transition ${
                    selectedOption === opt
                      ? checked
                        ? opt === current.correctAnswer
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                          : 'border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                        : 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                      : checked && opt === current.correctAnswer
                        ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-blue-500'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              <input
                type="text"
                disabled={checked}
                value={typedInput}
                onChange={(e) => setTypedInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSubmit();
                }}
                placeholder={
                  current.format === 'fill-blank'
                    ? 'Type the missing word or punctuation...'
                    : 'Rewrite the corrected full sentence...'
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          )}

          {checked && (
            <div
              className={`rounded-xl border p-4 space-y-1.5 text-xs sm:text-sm ${
                isCorrect
                  ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                  : 'border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
              }`}
            >
              <div className="flex items-center gap-2 font-bold">
                {isCorrect ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Correct!
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4 text-rose-600" /> Answer: {current.correctAnswer}
                  </>
                )}
              </div>
              <p className="leading-relaxed">{current.explanation}</p>
              {current.usUkNote && (
                <p className="text-xs opacity-90 pt-1">
                  <strong>US/UK Note:</strong> {current.usUkNote}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => resetQuestion((index + 1) % pool.length)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold hover:border-blue-500"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Next Exercise
            </button>

            {!checked ? (
              <button
                type="button"
                disabled={current.format === 'mcq' ? !selectedOption : !typedInput.trim()}
                onClick={handleSubmit}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
              >
                <Sparkles className="h-3.5 w-3.5" /> Submit Answer
              </button>
            ) : (
              <button
                type="button"
                onClick={() => resetQuestion((index + 1) % pool.length)}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Continue →
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
