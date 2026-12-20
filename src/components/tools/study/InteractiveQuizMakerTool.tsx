import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  Link2,
  Play,
  Plus,
  RotateCcw,
  Share2,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { SAMPLE_STUDY_QUIZZES } from '../../../tools/studyContentBank';
import { decodeShareableQuiz, encodeShareableQuiz } from '../../../utils/studyEngines';
import type {
  QuizQuestionItem,
  QuizQuestionType,
  StudyDifficulty,
  StudyQuiz,
} from '../../../types/study';

function normalizeAnswer(val: string): string {
  return val.trim().toLowerCase().replace(/\s+/g, ' ');
}

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const InteractiveQuizMakerTool: React.FC = () => {
  const { studyQuizzes, saveStudyQuiz, deleteStudyQuiz, updateStudyProgress } = useWorkspace();

  const [viewMode, setViewMode] = useState<'browse' | 'builder' | 'play'>('browse');
  const [subjectFilter, setSubjectFilter] = useState<string>('All');
  const [shareInput, setShareInput] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Builder state
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [quizTitle, setQuizTitle] = useState('');
  const [quizSubject, setQuizSubject] = useState('English');
  const [quizDifficulty, setQuizDifficulty] = useState<StudyDifficulty>('Medium');
  const [quizTimeMinutes, setQuizTimeMinutes] = useState(5);
  const [draftQuestions, setDraftQuestions] = useState<QuizQuestionItem[]>([]);

  // Question editor state
  const [qType, setQType] = useState<QuizQuestionType>('mcq');
  const [qPrompt, setQPrompt] = useState('');
  const [qOpts, setQOpts] = useState<[string, string, string, string]>(['', '', '', '']);
  const [qCorrectIdx, setQCorrectIdx] = useState(0);
  const [qCorrectText, setQCorrectText] = useState('');
  const [qExplanation, setQExplanation] = useState('');

  // Active Quiz Player state
  const [activeQuiz, setActiveQuiz] = useState<StudyQuiz | null>(null);
  const [playIndex, setPlayIndex] = useState(0);
  const [playAnswers, setPlayAnswers] = useState<Record<string, string>>({});
  const [typedInput, setTypedInput] = useState('');
  const [playFinished, setPlayFinished] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [timerActive, setTimerActive] = useState(false);
  const [recordedAttempt, setRecordedAttempt] = useState(false);

  // Check URL hash for shared quiz token (?q=...) on load
  useEffect(() => {
    const hash = window.location.hash;
    const qMatch = hash.match(/[?&]q=([^&]+)/);
    if (qMatch && qMatch[1]) {
      const decoded = decodeShareableQuiz(decodeURIComponent(qMatch[1]));
      if (decoded) {
        startQuiz(decoded);
        setNotice(`Loaded shared quiz "${decoded.title}".`);
      }
    }
  }, []);

  // Countdown timer effect when playing a timed quiz
  useEffect(() => {
    if (viewMode !== 'play' || !timerActive || playFinished) return;
    if (secondsLeft <= 0) {
      finishActiveQuiz(playAnswers);
      return;
    }
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [viewMode, timerActive, playFinished, secondsLeft]);

  const allQuizzes = useMemo(
    () => [...studyQuizzes, ...SAMPLE_STUDY_QUIZZES],
    [studyQuizzes]
  );

  const subjects = useMemo(() => {
    const set = new Set<string>(['All']);
    allQuizzes.forEach((q) => set.add(q.subject || 'General Knowledge'));
    return Array.from(set);
  }, [allQuizzes]);

  const visibleQuizzes = useMemo(
    () =>
      subjectFilter === 'All'
        ? allQuizzes
        : allQuizzes.filter((q) => q.subject === subjectFilter),
    [allQuizzes, subjectFilter]
  );

  const startQuiz = (quiz: StudyQuiz) => {
    setActiveQuiz(quiz);
    setPlayIndex(0);
    setPlayAnswers({});
    setTypedInput('');
    setPlayFinished(false);
    setRecordedAttempt(false);
    setSecondsLeft(quiz.timeLimitSeconds || 0);
    setTimerActive((quiz.timeLimitSeconds || 0) > 0);
    setViewMode('play');
    setErrorMsg(null);
  };

  const finishActiveQuiz = (finalAnswers: Record<string, string>) => {
    if (!activeQuiz) return;
    setPlayFinished(true);
    setTimerActive(false);
    if (!recordedAttempt && activeQuiz.questions.length > 0) {
      const score = activeQuiz.questions.reduce((acc, q) => {
        const userAns = normalizeAnswer(finalAnswers[q.id] || '');
        const expected = normalizeAnswer(q.correctAnswer);
        return acc + (userAns === expected ? 1 : 0);
      }, 0);
      const pct = Math.round((score / activeQuiz.questions.length) * 100);
      setRecordedAttempt(true);
      updateStudyProgress((prev) => ({
        ...prev,
        quizzesCompleted: prev.quizzesCompleted + 1,
        quizBestPercent: Math.max(prev.quizBestPercent, pct),
      }));
    }
  };

  const resetBuilder = () => {
    setEditingQuizId(null);
    setQuizTitle('');
    setQuizSubject('English');
    setQuizDifficulty('Medium');
    setQuizTimeMinutes(5);
    setDraftQuestions([]);
    setQType('mcq');
    setQPrompt('');
    setQOpts(['', '', '', '']);
    setQCorrectIdx(0);
    setQCorrectText('');
    setQExplanation('');
    setErrorMsg(null);
  };

  const openQuizInBuilder = (quiz: StudyQuiz) => {
    setEditingQuizId(quiz.isSample ? null : quiz.id);
    setQuizTitle(quiz.isSample ? `${quiz.title} (Copy)` : quiz.title);
    setQuizSubject(quiz.subject);
    setQuizDifficulty(quiz.difficulty);
    setQuizTimeMinutes(Math.round((quiz.timeLimitSeconds || 0) / 60));
    setDraftQuestions([...quiz.questions]);
    setViewMode('builder');
    setErrorMsg(null);
  };

  const handleAddDraftQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!qPrompt.trim()) {
      setErrorMsg('Enter a question prompt before adding.');
      return;
    }

    let options: string[] | undefined;
    let correctAnswer = '';

    if (qType === 'mcq') {
      const trimmed = qOpts.map((o) => o.trim());
      if (trimmed.some((o) => !o)) {
        setErrorMsg('Fill in all four multiple-choice options.');
        return;
      }
      options = trimmed;
      correctAnswer = trimmed[qCorrectIdx] || trimmed[0];
    } else if (qType === 'true-false') {
      options = ['True', 'False'];
      correctAnswer = qCorrectText === 'False' ? 'False' : 'True';
    } else {
      if (!qCorrectText.trim()) {
        setErrorMsg('Enter the expected answer for the fill-in-the-blank question.');
        return;
      }
      correctAnswer = qCorrectText.trim();
    }

    const nextItem: QuizQuestionItem = {
      id: `qq_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: qType,
      prompt: qPrompt.trim(),
      options,
      correctAnswer,
      explanation: qExplanation.trim() || `Correct answer: ${correctAnswer}`,
    };

    setDraftQuestions((prev) => [...prev, nextItem]);
    setQPrompt('');
    setQOpts(['', '', '', '']);
    setQCorrectIdx(0);
    setQCorrectText('');
    setQExplanation('');
  };

  const handleSaveQuiz = async () => {
    setErrorMsg(null);
    if (!quizTitle.trim()) {
      setErrorMsg('Give your quiz a title before saving.');
      return;
    }
    if (draftQuestions.length === 0) {
      setErrorMsg('Add at least one question before saving.');
      return;
    }

    const saved = await saveStudyQuiz({
      id: editingQuizId || `quiz_${Date.now()}`,
      title: quizTitle.trim(),
      subject: quizSubject,
      difficulty: quizDifficulty,
      timeLimitSeconds: Math.max(0, Math.min(120, quizTimeMinutes)) * 60,
      questions: draftQuestions,
    });
    resetBuilder();
    setViewMode('browse');
    setNotice(`Saved "${saved.title}" (${saved.questions.length} questions).`);
  };

  const handleCopyShareLink = async (quiz: StudyQuiz) => {
    const token = encodeShareableQuiz(quiz);
    const origin = window.location.origin;
    const shareUrl = `${origin}/#tool/quiz-maker?q=${encodeURIComponent(token)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setNotice(`Shareable link copied for "${quiz.title}".`);
    } catch {
      setNotice(`Shareable link ready: ${shareUrl}`);
    }
  };

  const handleImportShared = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const raw = shareInput.trim();
    if (!raw) return;
    let token = raw;
    const qMatch = raw.match(/[?&]q=([^&\s]+)/);
    if (qMatch && qMatch[1]) {
      token = decodeURIComponent(qMatch[1]);
    }
    const decoded = decodeShareableQuiz(token);
    if (!decoded) {
      setErrorMsg('Could not decode shared quiz link or token. Check the pasted value.');
      return;
    }
    setShareInput('');
    startQuiz(decoded);
    setNotice(`Imported shared quiz "${decoded.title}".`);
  };

  const handleExportQuizJson = (quiz: StudyQuiz) => {
    const blob = new Blob([JSON.stringify(quiz, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${quiz.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'quiz'}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-6">
      {/* Top Action Tabs */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
          <button
            type="button"
            onClick={() => {
              setTimerActive(false);
              setViewMode('browse');
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
              viewMode === 'browse'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Quiz Library ({allQuizzes.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTimerActive(false);
              resetBuilder();
              setViewMode('builder');
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
              viewMode === 'builder'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Create Custom Quiz
          </button>
          {activeQuiz && (
            <button
              type="button"
              onClick={() => setViewMode('play')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                viewMode === 'play'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Active Quiz
            </button>
          )}
        </div>

        <form onSubmit={handleImportShared} className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Link2 className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={shareInput}
              onChange={(e) => setShareInput(e.target.value)}
              placeholder="Paste shared quiz link or token…"
              aria-label="Import shared quiz link"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 shrink-0"
          >
            Open Shared
          </button>
        </form>
      </div>

      {notice && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 px-4 py-2.5 text-xs text-blue-800 dark:text-blue-200 flex items-center justify-between gap-3">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="font-semibold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* BROWSE MODE */}
      {viewMode === 'browse' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-1.5">
            {subjects.map((subj) => (
              <button
                key={subj}
                type="button"
                onClick={() => setSubjectFilter(subj)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  subjectFilter === subj
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                {subj}
              </button>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {visibleQuizzes.map((qz) => (
              <div
                key={qz.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-blue-600 dark:text-blue-400">{qz.subject}</span>
                    <span className="tabular-nums">
                      {qz.difficulty} · {qz.questions.length} Qs
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                    {qz.title}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Clock className="h-3.5 w-3.5" />
                    <span>
                      {qz.timeLimitSeconds > 0
                        ? `${Math.round(qz.timeLimitSeconds / 60)} min timer`
                        : 'Untimed'}
                    </span>
                    <span>·</span>
                    <span>{qz.isSample ? 'Built-in Sample' : 'Custom Quiz'}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => startQuiz(qz)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Play className="h-3.5 w-3.5" /> Start Quiz
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyShareLink(qz)}
                    title="Copy shareable link"
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-500"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openQuizInBuilder(qz)}
                    title={qz.isSample ? 'Duplicate & edit' : 'Edit quiz'}
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-500"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportQuizJson(qz)}
                    title="Download JSON"
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-500"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  {!qz.isSample && (
                    <button
                      type="button"
                      onClick={() => deleteStudyQuiz(qz.id)}
                      title="Delete custom quiz"
                      className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* BUILDER MODE */}
      {viewMode === 'builder' && (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              {editingQuizId ? 'Edit Custom Quiz' : 'Build New Interactive Quiz'}
            </h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="sm:col-span-2 block">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Quiz Title</span>
                <input
                  type="text"
                  value={quizTitle}
                  onChange={(e) => setQuizTitle(e.target.value)}
                  placeholder="e.g. Biology Cell Structure Check"
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Subject</span>
                <select
                  value={quizSubject}
                  onChange={(e) => setQuizSubject(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm"
                >
                  {['English', 'Mathematics', 'Science', 'Geography', 'History', 'General Knowledge'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Difficulty</span>
                  <select
                    value={quizDifficulty}
                    onChange={(e) => setQuizDifficulty(e.target.value as StudyDifficulty)}
                    className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2.5 text-sm"
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Difficult">Difficult</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Timer (min, 0=off)</span>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={quizTimeMinutes}
                    onChange={(e) => setQuizTimeMinutes(Number(e.target.value) || 0)}
                    className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm tabular-nums"
                  />
                </label>
              </div>
            </div>

            {/* Add Question Form */}
            <form onSubmit={handleAddDraftQuestion} className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Add Question
                </span>
                <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  {([
                    ['mcq', 'Multiple Choice'],
                    ['true-false', 'True / False'],
                    ['fill-blank', 'Fill in Blank'],
                  ] as const).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        setQType(val);
                        setQCorrectText(val === 'true-false' ? 'True' : '');
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                        qType === val
                          ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                rows={2}
                value={qPrompt}
                onChange={(e) => setQPrompt(e.target.value)}
                placeholder="Enter question prompt…"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm"
              />

              {qType === 'mcq' && (
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {qOpts.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="quiz-mcq-answer"
                        checked={qCorrectIdx === idx}
                        onChange={() => setQCorrectIdx(idx)}
                        aria-label={`Mark option ${idx + 1} as correct`}
                        className="accent-blue-600"
                      />
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const next: [string, string, string, string] = [...qOpts] as [string, string, string, string];
                          next[idx] = e.target.value;
                          setQOpts(next);
                        }}
                        placeholder={`Option ${idx + 1}`}
                        className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                      />
                    </div>
                  ))}
                </div>
              )}

              {qType === 'true-false' && (
                <div className="flex items-center gap-4 text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-300">Correct Answer:</span>
                  {['True', 'False'].map((val) => (
                    <label key={val} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="tf-answer"
                        checked={(qCorrectText || 'True') === val}
                        onChange={() => setQCorrectText(val)}
                        className="accent-blue-600"
                      />
                      <span className="font-semibold">{val}</span>
                    </label>
                  ))}
                </div>
              )}

              {qType === 'fill-blank' && (
                <input
                  type="text"
                  value={qCorrectText}
                  onChange={(e) => setQCorrectText(e.target.value)}
                  placeholder="Exact expected answer (case-insensitive check)"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-xs"
                />
              )}

              <input
                type="text"
                value={qExplanation}
                onChange={(e) => setQExplanation(e.target.value)}
                placeholder="Explanation shown after answering (recommended)"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-xs"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold hover:border-blue-500"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Question to Queue
                </button>
                <button
                  type="button"
                  onClick={handleSaveQuiz}
                  className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Save Quiz ({draftQuestions.length})
                </button>
              </div>
            </form>
          </div>

          {/* Queued Questions List */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Quiz Questions ({draftQuestions.length})
              </h3>
              {draftQuestions.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDraftQuestions([])}
                  className="text-xs text-rose-600 hover:underline"
                >
                  Clear Queue
                </button>
              )}
            </div>
            {draftQuestions.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
                No questions queued yet. Add Multiple Choice, True/False, or Fill-in-Blank items on the left.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                {draftQuestions.map((item, idx) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                        Q{idx + 1} · {item.type.toUpperCase()}
                      </div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {item.prompt}
                      </div>
                      <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
                        Answer: {item.correctAnswer}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDraftQuestions((prev) => prev.filter((q) => q.id !== item.id))
                      }
                      aria-label="Remove question"
                      className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PLAY MODE */}
      {viewMode === 'play' && activeQuiz && (
        <div className="max-w-3xl space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                {activeQuiz.subject} · {activeQuiz.difficulty}
              </div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                {activeQuiz.title}
              </h2>
            </div>

            <div className="flex items-center gap-3">
              {(activeQuiz.timeLimitSeconds || 0) > 0 && (
                <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-mono font-bold tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  {formatSeconds(secondsLeft)}
                </div>
              )}
              <button
                type="button"
                onClick={() => handleCopyShareLink(activeQuiz)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold"
              >
                <Copy className="h-3.5 w-3.5" /> Share Link
              </button>
            </div>
          </div>

          {!playFinished ? (
            (() => {
              const curQ = activeQuiz.questions[playIndex];
              if (!curQ) return null;
              const chosen = playAnswers[curQ.id];
              const isChecked = chosen !== undefined;

              const submitFillBlank = (e: React.FormEvent) => {
                e.preventDefault();
                if (!typedInput.trim()) return;
                const next = { ...playAnswers, [curQ.id]: typedInput.trim() };
                setPlayAnswers(next);
              };

              const pickOption = (opt: string) => {
                if (isChecked) return;
                setPlayAnswers((prev) => ({ ...prev, [curQ.id]: opt }));
              };

              const handleNext = () => {
                if (playIndex + 1 >= activeQuiz.questions.length) {
                  finishActiveQuiz(playAnswers);
                } else {
                  setPlayIndex((i) => i + 1);
                  setTypedInput('');
                }
              };

              const isCorrect =
                isChecked &&
                normalizeAnswer(chosen) === normalizeAnswer(curQ.correctAnswer);

              return (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
                  <div className="flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
                    <span>
                      Question {playIndex + 1} of {activeQuiz.questions.length}
                    </span>
                    <span>
                      Answered: {Object.keys(playAnswers).length} / {activeQuiz.questions.length}
                    </span>
                  </div>

                  <h3 className="text-lg font-semibold text-slate-950 dark:text-white leading-snug">
                    {curQ.prompt}
                  </h3>

                  {curQ.type === 'fill-blank' ? (
                    <form onSubmit={submitFillBlank} className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        disabled={isChecked}
                        value={isChecked ? chosen : typedInput}
                        onChange={(e) => setTypedInput(e.target.value)}
                        placeholder="Type your answer…"
                        className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm"
                      />
                      {!isChecked && (
                        <button
                          type="submit"
                          className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          Check Answer
                        </button>
                      )}
                    </form>
                  ) : (
                    <div className="space-y-2.5">
                      {(curQ.options || ['True', 'False']).map((opt) => {
                        const isThisCorrect =
                          normalizeAnswer(opt) === normalizeAnswer(curQ.correctAnswer);
                        const isThisPicked = isChecked && normalizeAnswer(chosen) === normalizeAnswer(opt);
                        let style =
                          'border-slate-200 dark:border-slate-800 hover:border-blue-500';
                        if (isChecked) {
                          if (isThisCorrect) {
                            style =
                              'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100';
                          } else if (isThisPicked) {
                            style =
                              'border-rose-600 bg-rose-50/70 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100';
                          }
                        }
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={isChecked}
                            onClick={() => pickOption(opt)}
                            className={`w-full text-left rounded-xl border px-4 py-3 text-sm font-medium transition flex items-center justify-between ${style}`}
                          >
                            <span>{opt}</span>
                            {isChecked && isThisCorrect && (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                            )}
                            {isChecked && !isThisCorrect && isThisPicked && (
                              <XCircle className="h-4 w-4 text-rose-600 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {isChecked && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
                      <div
                        className={`text-xs font-bold ${
                          isCorrect
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {isCorrect
                          ? 'Correct!'
                          : `Incorrect — Expected: ${curQ.correctAnswer}`}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {curQ.explanation}
                      </p>
                      <button
                        type="button"
                        onClick={handleNext}
                        className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        {playIndex + 1 >= activeQuiz.questions.length
                          ? 'Finish & View Score'
                          : 'Next Question'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })()
          ) : (
            (() => {
              const correctCount = activeQuiz.questions.reduce((acc, q) => {
                const userAns = normalizeAnswer(playAnswers[q.id] || '');
                return acc + (userAns === normalizeAnswer(q.correctAnswer) ? 1 : 0);
              }, 0);
              const pct = Math.round(
                (correctCount / Math.max(1, activeQuiz.questions.length)) * 100
              );
              return (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div>
                      <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                        Quiz Results
                      </div>
                      <h3 className="font-display text-2xl font-bold text-slate-950 dark:text-white tabular-nums">
                        {correctCount} / {activeQuiz.questions.length} ({pct}%)
                      </h3>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => startQuiz(activeQuiz)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Retry Quiz
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('browse')}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
                      >
                        Back to Library
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {activeQuiz.questions.map((q, idx) => {
                      const picked = playAnswers[q.id] || '(No answer submitted)';
                      const ok = normalizeAnswer(picked) === normalizeAnswer(q.correctAnswer);
                      return (
                        <div
                          key={q.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-slate-500">Question {idx + 1}</span>
                            <span className={ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                              {ok ? 'Correct' : 'Missed'}
                            </span>
                          </div>
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {q.prompt}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-300">
                            Your answer: <strong>{picked}</strong> · Expected: <strong>{q.correctAnswer}</strong>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{q.explanation}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()
          )}
        </div>
      )}
    </div>
  );
};
