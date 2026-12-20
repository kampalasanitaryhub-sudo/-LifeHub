import React, { useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, Volume2, XCircle } from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { SPELLING_PRACTICE_BANK } from '../../../tools/studyContentBank';
import type { StudyLevel } from '../../../types/study';

type SpellingMode = 'missing-letter' | 'correction' | 'typing';

function normalizeSpelling(val: string): string {
  return val.trim().toLowerCase();
}

export const SpellingPracticeTool: React.FC = () => {
  const { studyProgress, updateStudyProgress } = useWorkspace();

  const [levelFilter, setLevelFilter] = useState<'All' | StudyLevel>('All');
  const [difficultOnly, setDifficultOnly] = useState(false);
  const [mode, setMode] = useState<SpellingMode>('missing-letter');
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);

  const pool = useMemo(() => {
    let items =
      levelFilter === 'All'
        ? SPELLING_PRACTICE_BANK
        : SPELLING_PRACTICE_BANK.filter((w) => w.level === levelFilter);
    if (difficultOnly) {
      const diff = items.filter((w) => studyProgress.spellingDifficultIds.includes(w.id));
      if (diff.length > 0) items = diff;
    }
    return items;
  }, [levelFilter, difficultOnly, studyProgress.spellingDifficultIds]);

  const current = pool[index % Math.max(1, pool.length)] || SPELLING_PRACTICE_BANK[0];

  const isAnswerCorrect = (val: string): boolean => {
    const clean = normalizeSpelling(val);
    const matchesPrimary = clean === normalizeSpelling(current.word);
    const matchesUs = current.usVariant && clean === normalizeSpelling(current.usVariant);
    const matchesUk = current.ukVariant && clean === normalizeSpelling(current.ukVariant);
    return Boolean(matchesPrimary || matchesUs || matchesUk);
  };

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typed.trim() || submitted) return;
    const ok = isAnswerCorrect(typed);
    setSubmitted(true);

    updateStudyProgress((prev) => ({
      ...prev,
      spellingAttempted: prev.spellingAttempted + 1,
      spellingCorrect: prev.spellingCorrect + (ok ? 1 : 0),
      spellingDifficultIds: ok
        ? prev.spellingDifficultIds.filter((id) => id !== current.id)
        : prev.spellingDifficultIds.includes(current.id)
          ? prev.spellingDifficultIds
          : [...prev.spellingDifficultIds, current.id],
    }));
  };

  const nextWord = () => {
    setIndex((i) => (i + 1) % Math.max(1, pool.length));
    setTyped('');
    setSubmitted(false);
    setSpeechNotice(null);
  };

  const handleSpeak = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeechNotice('Audio speech is unavailable in this browser — use the definition cue below.');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(current.word);
      utter.rate = 0.88;
      window.speechSynthesis.speak(utter);
      setSpeechNotice(null);
    } catch {
      setSpeechNotice('Could not play spoken cue — use the definition below.');
    }
  };

  const accuracy =
    studyProgress.spellingAttempted > 0
      ? Math.round((studyProgress.spellingCorrect / studyProgress.spellingAttempted) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Header Filters */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            Spelling Accuracy & Difficult Word Queue
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            {studyProgress.spellingCorrect} / {studyProgress.spellingAttempted} correct ({accuracy}%) ·
            Retry Queue: {studyProgress.spellingDifficultIds.length} word(s)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
            {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setLevelFilter(lvl);
                  setIndex(0);
                  setTyped('');
                  setSubmitted(false);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                  levelFilter === lvl
                    ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={studyProgress.spellingDifficultIds.length === 0}
            onClick={() => {
              setDifficultOnly((d) => !d);
              setIndex(0);
              setTyped('');
              setSubmitted(false);
            }}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold disabled:opacity-40 ${
              difficultOnly
                ? 'border-rose-600 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            {difficultOnly ? 'Showing Difficult Words' : `Retry Difficult (${studyProgress.spellingDifficultIds.length})`}
          </button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-1.5">
        {([
          ['missing-letter', 'Missing Letters'],
          ['correction', 'Spot & Fix Mistake'],
          ['typing', 'Typing & Audio Challenge'],
        ] as const).map(([mId, lbl]) => (
          <button
            key={mId}
            type="button"
            onClick={() => {
              setMode(mId);
              setTyped('');
              setSubmitted(false);
            }}
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
              mode === mId
                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {/* Practice Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 max-w-2xl">
        <div className="flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
          <span>
            {current.level} · {current.partOfSpeech}
          </span>
          <span>
            Word {(index % pool.length) + 1} / {pool.length}
          </span>
        </div>

        <div className="space-y-2">
          <div className="text-sm text-slate-700 dark:text-slate-300">
            <strong>Definition:</strong> {current.definition}
          </div>

          {mode === 'missing-letter' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-center">
              <div className="text-[11px] text-slate-500 mb-1">Complete the full word:</div>
              <div className="font-mono text-2xl font-bold tracking-widest text-blue-600 dark:text-blue-400">
                {current.missingPattern}
              </div>
            </div>
          )}

          {mode === 'correction' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
              <div className="text-xs text-slate-500">Incorrect spelling to fix:</div>
              <div className="font-mono text-xl font-bold text-rose-600 dark:text-rose-400 mt-1">
                {current.misspelledForm}
              </div>
            </div>
          )}

          {mode === 'typing' && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleSpeak}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:border-blue-500"
              >
                <Volume2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                Hear Word Pronunciation
              </button>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Context: &ldquo;{current.exampleSentence.replace(new RegExp(current.word, 'gi'), '___')}&rdquo;
              </span>
            </div>
          )}

          {speechNotice && <p className="text-xs text-slate-500">{speechNotice}</p>}
        </div>

        {(current.ukVariant || current.usVariant) && (
          <div className="text-xs text-blue-700 dark:text-blue-300 bg-blue-50/70 dark:bg-blue-950/30 rounded-lg px-3 py-2">
            Both UK (<strong>{current.ukVariant}</strong>) and US (<strong>{current.usVariant}</strong>) spellings are accepted.
          </div>
        )}

        <form onSubmit={handleCheck} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            disabled={submitted}
            autoComplete="off"
            spellCheck={false}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Type the complete correctly spelled word…"
            className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm font-mono"
          />
          {!submitted ? (
            <button
              type="submit"
              disabled={!typed.trim()}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
            >
              Check Spelling
            </button>
          ) : (
            <button
              type="button"
              onClick={nextWord}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Next Word
            </button>
          )}
        </form>

        {submitted && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-bold">
              {isAnswerCorrect(typed) ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span className="text-emerald-700 dark:text-emerald-400">
                    Correct! &ldquo;{current.word}&rdquo;
                  </span>
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 text-rose-600" />
                  <span className="text-rose-700 dark:text-rose-400">
                    Correct spelling: {current.word}
                  </span>
                </>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Memory tip: {current.tip}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Example: {current.exampleSentence}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
