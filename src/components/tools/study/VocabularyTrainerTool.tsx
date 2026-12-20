import React, { useMemo, useState } from 'react';
import { Bookmark, CheckCircle2, Flag, Search, Volume2, X } from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { STUDY_VOCABULARY_BANK } from '../../../tools/studyContentBank';
import { getLocalDateKey } from '../../../utils/studyEngines';
import type { StudyLevel } from '../../../types/study';

type PracticeMode =
  | 'study'
  | 'matching'
  | 'meaning-mcq'
  | 'fill-blank'
  | 'sentence-completion'
  | 'spaced-revision';

function speakWord(text: string): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export const VocabularyTrainerTool: React.FC = () => {
  const { studyProgress, updateStudyProgress } = useWorkspace();

  const [levelFilter, setLevelFilter] = useState<'All' | StudyLevel>('All');
  const [queueFilter, setQueueFilter] = useState<'All' | 'Favorites' | 'Difficult' | 'Daily 4'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [mode, setMode] = useState<PracticeMode>('study');
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);

  // Interactive drill state
  const [drillIdx, setDrillIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [fillTyped, setFillTyped] = useState('');
  const [fillChecked, setFillChecked] = useState(false);
  const [matchPickedWord, setMatchPickedWord] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [spacedRevealed, setSpacedRevealed] = useState(false);

  const dailyFourIds = useMemo(() => {
    const key = getLocalDateKey();
    let hash = 0;
    for (let i = 0; i < key.length; i += 1) {
      hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
    }
    const ids: string[] = [];
    for (let offset = 0; offset < 4; offset += 1) {
      const entry = STUDY_VOCABULARY_BANK[(hash + offset * 5) % STUDY_VOCABULARY_BANK.length];
      if (entry && !ids.includes(entry.id)) ids.push(entry.id);
    }
    return ids;
  }, []);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return STUDY_VOCABULARY_BANK.filter((entry) => {
      if (levelFilter !== 'All' && entry.level !== levelFilter) return false;
      if (queueFilter === 'Favorites' && !studyProgress.vocabFavoriteIds.includes(entry.id)) return false;
      if (queueFilter === 'Difficult' && !studyProgress.vocabDifficultIds.includes(entry.id)) return false;
      if (queueFilter === 'Daily 4' && !dailyFourIds.includes(entry.id)) return false;
      if (!q) return true;
      return `${entry.word} ${entry.meaning} ${entry.synonyms.join(' ')}`.toLowerCase().includes(q);
    });
  }, [levelFilter, queueFilter, searchQuery, studyProgress, dailyFourIds]);

  const spacedQueue = useMemo(() => {
    const difficult = STUDY_VOCABULARY_BANK.filter((e) =>
      studyProgress.vocabDifficultIds.includes(e.id)
    );
    const unlearned = STUDY_VOCABULARY_BANK.filter(
      (e) =>
        !studyProgress.vocabLearnedIds.includes(e.id) &&
        !studyProgress.vocabDifficultIds.includes(e.id)
    );
    const combined = [...difficult, ...unlearned];
    return combined.length > 0 ? combined : STUDY_VOCABULARY_BANK;
  }, [studyProgress.vocabDifficultIds, studyProgress.vocabLearnedIds]);

  const toggleIdInProgress = (
    field: 'vocabLearnedIds' | 'vocabDifficultIds' | 'vocabFavoriteIds',
    id: string
  ) => {
    updateStudyProgress((prev) => {
      const list = prev[field];
      const exists = list.includes(id);
      return {
        ...prev,
        [field]: exists ? list.filter((x) => x !== id) : [...list, id],
      };
    });
  };

  const activePool = mode === 'spaced-revision' ? spacedQueue : filteredEntries.length > 0 ? filteredEntries : STUDY_VOCABULARY_BANK;
  const curWord = activePool[drillIdx % activePool.length] || STUDY_VOCABULARY_BANK[0];

  const mcqOptions = useMemo(() => {
    const distractors = STUDY_VOCABULARY_BANK.filter((e) => e.id !== curWord.id).slice(0, 3);
    const items = [curWord, ...distractors];
    // Deterministic shuffle based on curWord.id
    return [...items].sort((a, b) => a.meaning.localeCompare(b.meaning));
  }, [curWord]);

  const matchSet = useMemo(() => STUDY_VOCABULARY_BANK.slice(0, 5), []);
  const matchMeaningsShuffled = useMemo(
    () => [...matchSet].sort((a, b) => a.meaning.localeCompare(b.meaning)),
    [matchSet]
  );

  const advanceDrill = () => {
    setDrillIdx((i) => (i + 1) % activePool.length);
    setSelectedOpt(null);
    setFillTyped('');
    setFillChecked(false);
    setSpacedRevealed(false);
  };

  const handleSpeak = (wordText: string) => {
    const clean = wordText.split('/')[0].trim();
    const ok = speakWord(clean);
    if (!ok) {
      setSpeechNotice(`Pronunciation audio unavailable in this browser; read IPA ${curWord.ipa}.`);
    } else {
      setSpeechNotice(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Controls & 5 Practice Modes */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            Learned: <strong>{studyProgress.vocabLearnedIds.length}</strong> / {STUDY_VOCABULARY_BANK.length} ·
            Difficult queue: <strong>{studyProgress.vocabDifficultIds.length}</strong> ·
            Favorites: <strong>{studyProgress.vocabFavoriteIds.length}</strong>
          </div>

          <div className="flex flex-wrap gap-1 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
            {([
              ['study', 'Word Cards'],
              ['matching', 'Word Matching'],
              ['meaning-mcq', 'Meaning Selection'],
              ['fill-blank', 'Fill in Blanks'],
              ['sentence-completion', 'Sentence Completion'],
              ['spaced-revision', 'Spaced Revision'],
            ] as const).map(([mId, lbl]) => (
              <button
                key={mId}
                type="button"
                onClick={() => {
                  setMode(mId);
                  setDrillIdx(0);
                  setSelectedOpt(null);
                  setFillTyped('');
                  setFillChecked(false);
                  setSpacedRevealed(false);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  mode === mId
                    ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search words, meanings, or synonyms…"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-8 py-2 text-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                  levelFilter === lvl
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {lvl}
              </button>
            ))}
            {(['All', 'Daily 4', 'Favorites', 'Difficult'] as const).map((qf) => (
              <button
                key={qf}
                type="button"
                onClick={() => setQueueFilter(qf)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                  queueFilter === qf
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {qf}
              </button>
            ))}
          </div>
        </div>
      </div>

      {speechNotice && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-4 py-2 text-xs text-slate-600 dark:text-slate-300">
          {speechNotice}
        </div>
      )}

      {/* STUDY WORD CARDS MODE */}
      {mode === 'study' && (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredEntries.length === 0 ? (
            <div className="md:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500">
              No vocabulary words match your current filter.
            </div>
          ) : (
            filteredEntries.map((entry) => {
              const learned = studyProgress.vocabLearnedIds.includes(entry.id);
              const difficult = studyProgress.vocabDifficultIds.includes(entry.id);
              const fav = studyProgress.vocabFavoriteIds.includes(entry.id);

              return (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                        {entry.level} · {entry.partOfSpeech}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-0.5">
                        <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                          {entry.word}
                        </h3>
                        <span className="text-xs font-mono text-slate-500">{entry.ipa}</span>
                        <button
                          type="button"
                          onClick={() => handleSpeak(entry.word)}
                          aria-label={`Pronounce ${entry.word}`}
                          className="p-1 rounded-lg text-slate-500 hover:text-blue-600"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleIdInProgress('vocabFavoriteIds', entry.id)}
                        title="Bookmark word"
                        className={`p-1.5 rounded-lg border ${
                          fav
                            ? 'border-blue-600 text-blue-600 bg-blue-50 dark:bg-blue-950/40'
                            : 'border-slate-200 dark:border-slate-700 text-slate-400'
                        }`}
                      >
                        <Bookmark className={`h-3.5 w-3.5 ${fav ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleIdInProgress('vocabDifficultIds', entry.id)}
                        title="Flag difficult"
                        className={`p-1.5 rounded-lg border ${
                          difficult
                            ? 'border-rose-600 text-rose-600 bg-rose-50 dark:bg-rose-950/40'
                            : 'border-slate-200 dark:border-slate-700 text-slate-400'
                        }`}
                      >
                        <Flag className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleIdInProgress('vocabLearnedIds', entry.id)}
                        title="Mark learned"
                        className={`p-1.5 rounded-lg border ${
                          learned
                            ? 'border-emerald-600 text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
                            : 'border-slate-200 dark:border-slate-700 text-slate-400'
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-sm text-slate-800 dark:text-slate-200">{entry.meaning}</p>

                  {(entry.ukVariant || entry.usVariant) && (
                    <div className="text-xs text-blue-700 dark:text-blue-300 bg-blue-50/70 dark:bg-blue-950/30 rounded-lg px-3 py-1.5">
                      UK: <strong>{entry.ukVariant}</strong> · US: <strong>{entry.usVariant}</strong>
                    </div>
                  )}

                  <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    {entry.examples.map((ex, i) => (
                      <div key={i}>• {ex}</div>
                    ))}
                  </div>

                  <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                    <div>
                      <strong>Synonyms:</strong> {entry.synonyms.join(', ')} ·{' '}
                      <strong>Antonyms:</strong> {entry.antonyms.join(', ')}
                    </div>
                    <div>
                      <strong>Usage note:</strong> {entry.usageNote}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* MODE 1: WORD MATCHING */}
      {mode === 'matching' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Word-to-Meaning Matching
              </h3>
              <p className="text-xs text-slate-500">
                Select a word on the left, then select its matching definition on the right.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setMatchedIds([]);
                setMatchPickedWord(null);
              }}
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Reset Pairs
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              {matchSet.map((w) => {
                const done = matchedIds.includes(w.id);
                const active = matchPickedWord === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    disabled={done}
                    onClick={() => setMatchPickedWord(w.id)}
                    className={`w-full text-left rounded-xl border px-4 py-3 text-sm font-bold transition ${
                      done
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                        : active
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                          : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    {w.word}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              {matchMeaningsShuffled.map((m) => {
                const done = matchedIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={done || !matchPickedWord}
                    onClick={() => {
                      if (matchPickedWord === m.id) {
                        setMatchedIds((prev) => [...prev, m.id]);
                        setMatchPickedWord(null);
                      } else {
                        setMatchPickedWord(null);
                      }
                    }}
                    className={`w-full text-left rounded-xl border px-4 py-3 text-xs leading-snug transition ${
                      done
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-800 hover:border-blue-500'
                    }`}
                  >
                    {m.meaning}
                  </button>
                );
              })}
            </div>
          </div>
          {matchedIds.length === matchSet.length && (
            <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
              All {matchSet.length} pairs matched accurately!
            </p>
          )}
        </div>
      )}

      {/* MODE 2: MEANING SELECTION MCQ */}
      {mode === 'meaning-mcq' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 max-w-2xl">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Meaning Selection · {curWord.level}</span>
            <span className="font-mono tabular-nums">
              Word {(drillIdx % activePool.length) + 1} / {activePool.length}
            </span>
          </div>
          <h3 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
            {curWord.word} <span className="text-sm font-mono font-normal text-slate-500">{curWord.ipa}</span>
          </h3>
          <div className="space-y-2">
            {mcqOptions.map((opt) => {
              const right = opt.id === curWord.id;
              const picked = selectedOpt === opt.id;
              let cls = 'border-slate-200 dark:border-slate-800 hover:border-blue-500';
              if (selectedOpt) {
                if (right) cls = 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40';
                else if (picked) cls = 'border-rose-600 bg-rose-50 dark:bg-rose-950/40';
              }
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={Boolean(selectedOpt)}
                  onClick={() => {
                    setSelectedOpt(opt.id);
                    if (right && !studyProgress.vocabLearnedIds.includes(curWord.id)) {
                      toggleIdInProgress('vocabLearnedIds', curWord.id);
                    }
                  }}
                  className={`w-full text-left rounded-xl border px-4 py-3 text-xs font-medium ${cls}`}
                >
                  {opt.meaning}
                </button>
              );
            })}
          </div>
          {selectedOpt && (
            <button
              type="button"
              onClick={advanceDrill}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Next Word
            </button>
          )}
        </div>
      )}

      {/* MODE 3: FILL IN THE BLANKS */}
      {mode === 'fill-blank' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 max-w-2xl">
          <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            Fill in the Blank · Clue: {curWord.meaning}
          </div>
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {curWord.fillSentence}
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              disabled={fillChecked}
              value={fillTyped}
              onChange={(e) => setFillTyped(e.target.value)}
              placeholder="Type missing vocabulary word…"
              className="flex-1 min-w-0 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm"
            />
            {!fillChecked ? (
              <button
                type="button"
                disabled={!fillTyped.trim()}
                onClick={() => setFillChecked(true)}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-40"
              >
                Check
              </button>
            ) : (
              <button
                type="button"
                onClick={advanceDrill}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white"
              >
                Next Word
              </button>
            )}
          </div>
          {fillChecked && (
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Accepted form: <strong>{curWord.word}</strong> — {curWord.usageNote}
            </div>
          )}
        </div>
      )}

      {/* MODE 4: SENTENCE COMPLETION */}
      {mode === 'sentence-completion' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 max-w-2xl">
          <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            Sentence Completion · Choose the word that fits naturally
          </div>
          <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {curWord.fillSentence}
          </p>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {mcqOptions.map((opt) => {
              const right = opt.id === curWord.id;
              const picked = selectedOpt === opt.id;
              let cls = 'border-slate-200 dark:border-slate-800 hover:border-blue-500';
              if (selectedOpt) {
                if (right) cls = 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40';
                else if (picked) cls = 'border-rose-600 bg-rose-50 dark:bg-rose-950/40';
              }
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={Boolean(selectedOpt)}
                  onClick={() => setSelectedOpt(opt.id)}
                  className={`rounded-xl border px-4 py-3 text-sm font-bold text-left ${cls}`}
                >
                  {opt.word}
                </button>
              );
            })}
          </div>
          {selectedOpt && (
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-slate-600 dark:text-slate-300">
                {curWord.meaning}
              </span>
              <button
                type="button"
                onClick={advanceDrill}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {/* MODE 5: SPACED REVISION */}
      {mode === 'spaced-revision' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 max-w-2xl">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Spaced Revision Queue (Difficult & Unlearned Priority)</span>
            <span className="font-mono tabular-nums">
              {(drillIdx % activePool.length) + 1} / {activePool.length}
            </span>
          </div>
          <div className="space-y-1">
            <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              {curWord.level} · {curWord.partOfSpeech}
            </div>
            <h3 className="font-display text-2xl font-bold text-slate-950 dark:text-white">
              {curWord.word}
            </h3>
          </div>

          {!spacedRevealed ? (
            <button
              type="button"
              onClick={() => setSpacedRevealed(true)}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white"
            >
              Reveal Meaning & Examples
            </button>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {curWord.meaning}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">{curWord.examples[0]}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    updateStudyProgress((prev) => ({
                      ...prev,
                      vocabDifficultIds: [...new Set([...prev.vocabDifficultIds, curWord.id])],
                      vocabLearnedIds: prev.vocabLearnedIds.filter((id) => id !== curWord.id),
                    }));
                    advanceDrill();
                  }}
                  className="rounded-xl border border-rose-500 px-4 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400"
                >
                  Needs Review
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateStudyProgress((prev) => ({
                      ...prev,
                      vocabLearnedIds: [...new Set([...prev.vocabLearnedIds, curWord.id])],
                      vocabDifficultIds: prev.vocabDifficultIds.filter((id) => id !== curWord.id),
                    }));
                    advanceDrill();
                  }}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  Mastered — Next Word
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
