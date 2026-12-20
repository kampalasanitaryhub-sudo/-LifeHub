import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  HelpCircle,
  Search,
  Star,
  Volume2,
} from 'lucide-react';
import type { VocabLevel, VocabularyWord } from '../../../types/writing';
import {
  getDailyVocabularyChallengeWords,
  VOCABULARY_BANK,
} from '../../../tools/vocabularyBank';
import { getTodayIsoDate } from '../../../utils/writingStorage';
import { useWorkspace } from '../../../context/WorkspaceContext';

type VocabTab = 'explore' | 'daily' | 'quiz';

export const VocabularyBuilderTool: React.FC = () => {
  const { writingVocabProgress, updateWritingVocabProgress } = useWorkspace();
  const [activeTab, setActiveTab] = useState<VocabTab>('explore');
  const [levelFilter, setLevelFilter] = useState<'all' | VocabLevel | 'favorites'>('all');
  const [search, setSearch] = useState('');
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);

  // Quiz state
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizMode, setQuizMode] = useState<'multiple-choice' | 'fill-blank'>('multiple-choice');
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [typedBlank, setTypedBlank] = useState('');
  const [quizChecked, setQuizChecked] = useState(false);

  const todayKey = getTodayIsoDate();
  const dailyWords = useMemo(() => getDailyVocabularyChallengeWords(todayKey), [todayKey]);

  const favoriteSet = useMemo(
    () => new Set(writingVocabProgress.favoriteWords),
    [writingVocabProgress.favoriteWords]
  );
  const masteredSet = useMemo(
    () => new Set(writingVocabProgress.masteredWords),
    [writingVocabProgress.masteredWords]
  );

  const filteredWords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return VOCABULARY_BANK.filter((item) => {
      if (levelFilter === 'favorites' && !favoriteSet.has(item.id)) return false;
      if (levelFilter !== 'all' && levelFilter !== 'favorites' && item.level !== levelFilter) {
        return false;
      }
      if (!q) return true;
      return `${item.word} ${item.definition} ${item.synonyms.join(' ')}`.toLowerCase().includes(q);
    });
  }, [favoriteSet, levelFilter, search]);

  const quizDeck = useMemo(() => VOCABULARY_BANK, []);
  const currentQuizWord = quizDeck[quizIndex % quizDeck.length];

  const multipleChoiceOptions = useMemo(() => {
    const distractors = VOCABULARY_BANK.filter((w) => w.id !== currentQuizWord.id)
      .slice((quizIndex * 3) % (VOCABULARY_BANK.length - 4), ((quizIndex * 3) % (VOCABULARY_BANK.length - 4)) + 3);
    const list = [currentQuizWord, ...distractors];
    // Deterministic rotate so correct option isn't always first
    const shift = quizIndex % list.length;
    return [...list.slice(shift), ...list.slice(0, shift)];
  }, [currentQuizWord, quizIndex]);

  const speakWord = (word: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeechNotice('Browser speech playback is unavailable here; phonetic IPA & syllable guides remain ready.');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(word);
      utter.lang = 'en-US';
      utter.rate = 0.9;
      window.speechSynthesis.speak(utter);
      setSpeechNotice(null);
    } catch {
      setSpeechNotice('Speech playback was blocked by browser settings.');
    }
  };

  const toggleFavorite = (id: string) => {
    updateWritingVocabProgress((prev) => ({
      ...prev,
      favoriteWords: prev.favoriteWords.includes(id)
        ? prev.favoriteWords.filter((x) => x !== id)
        : [...prev.favoriteWords, id],
    }));
  };

  const toggleMastered = (id: string) => {
    updateWritingVocabProgress((prev) => ({
      ...prev,
      masteredWords: prev.masteredWords.includes(id)
        ? prev.masteredWords.filter((x) => x !== id)
        : [...prev.masteredWords, id],
    }));
  };

  const completeDailyChallenge = () => {
    updateWritingVocabProgress((prev) => ({
      ...prev,
      masteredWords: Array.from(new Set([...prev.masteredWords, ...dailyWords.map((w) => w.id)])),
      dailyChallengeDate: todayKey,
      dailyChallengeCompleted: true,
    }));
  };

  const submitQuizAnswer = (chosenWordId?: string) => {
    if (quizChecked) return;
    const correct =
      quizMode === 'multiple-choice'
        ? chosenWordId === currentQuizWord.id
        : typedBlank.trim().toLowerCase() === currentQuizWord.word.toLowerCase();

    if (chosenWordId) setSelectedChoice(chosenWordId);
    setQuizChecked(true);

    updateWritingVocabProgress((prev) => ({
      ...prev,
      quizCorrect: prev.quizCorrect + (correct ? 1 : 0),
      quizTotal: prev.quizTotal + 1,
      masteredWords:
        correct && !prev.masteredWords.includes(currentQuizWord.id)
          ? [...prev.masteredWords, currentQuizWord.id]
          : prev.masteredWords,
    }));
  };

  const nextQuizQuestion = () => {
    setQuizIndex((i) => (i + 1) % quizDeck.length);
    setSelectedChoice(null);
    setTypedBlank('');
    setQuizChecked(false);
  };

  const renderWordCard = (item: VocabularyWord) => {
    const isFav = favoriteSet.has(item.id);
    const isMastered = masteredSet.has(item.id);
    return (
      <div
        key={item.id}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3 flex flex-col justify-between"
      >
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                  {item.word}
                </h3>
                <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600 dark:text-slate-300">
                  {item.level} · {item.partOfSpeech}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono">{item.phonetic}</span>
                <span>·</span>
                <span>{item.syllables}</span>
                <button
                  type="button"
                  onClick={() => speakWord(item.word)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:border-blue-500"
                >
                  <Volume2 className="h-3 w-3" /> Listen
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => toggleFavorite(item.id)}
                aria-label={`Favorite ${item.word}`}
                className={`p-1.5 rounded-lg border ${
                  isFav
                    ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-500'
                    : 'border-slate-200 dark:border-slate-700 text-slate-400'
                }`}
              >
                <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => toggleMastered(item.id)}
                aria-label={`Mark ${item.word} mastered`}
                className={`p-1.5 rounded-lg border ${
                  isMastered
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600'
                    : 'border-slate-200 dark:border-slate-700 text-slate-400'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
            {item.definition}
          </p>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3 text-xs italic text-slate-700 dark:text-slate-300">
            “{item.example}”
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2 text-[11px]">
          <div>
            <span className="font-semibold text-slate-500 block">Synonyms</span>
            <span className="text-slate-800 dark:text-slate-200">{item.synonyms.join(', ')}</span>
          </div>
          <div>
            <span className="font-semibold text-slate-500 block">Antonyms</span>
            <span className="text-slate-800 dark:text-slate-200">{item.antonyms.join(', ')}</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Progress Overview + Tabs */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
            <div className="text-[11px] text-slate-500">Curated Bank</div>
            <div className="text-lg font-bold font-mono text-slate-900 dark:text-slate-100">
              {VOCABULARY_BANK.length} words
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
            <div className="text-[11px] text-slate-500">Mastered</div>
            <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">
              {masteredSet.size} / {VOCABULARY_BANK.length}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
            <div className="text-[11px] text-slate-500">Favorite Words</div>
            <div className="text-lg font-bold font-mono text-amber-600 dark:text-amber-400">
              {favoriteSet.size}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
            <div className="text-[11px] text-slate-500">Quiz Score</div>
            <div className="text-lg font-bold font-mono text-blue-600 dark:text-blue-400">
              {writingVocabProgress.quizCorrect} / {writingVocabProgress.quizTotal}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {(
            [
              { id: 'explore', label: 'Word Library (90 Words)', icon: BookOpen },
              { id: 'daily', label: 'Daily 5-Word Challenge', icon: Calendar },
              { id: 'quiz', label: 'Practice Quiz & Fill-in-Blank', icon: HelpCircle },
            ] as Array<{ id: VocabTab; label: string; icon: typeof BookOpen }>
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  activeTab === tab.id
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {tab.label}
              </button>
            );
          })}
        </div>

        {speechNotice && (
          <div className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 rounded-lg px-3 py-2">
            {speechNotice}
          </div>
        )}
      </div>

      {activeTab === 'explore' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'All Levels (90)' },
                  { id: 'beginner', label: 'Beginner (30)' },
                  { id: 'intermediate', label: 'Intermediate (30)' },
                  { id: 'advanced', label: 'Advanced (30)' },
                  { id: 'favorites', label: `Favorites (${favoriteSet.size})` },
                ] as const
              ).map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setLevelFilter(lvl.id)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    levelFilter === lvl.id
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {lvl.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search word, synonym..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-8 pr-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredWords.map(renderWordCard)}
          </div>
        </div>
      )}

      {activeTab === 'daily' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Today’s 5-Word Vocabulary Set ({todayKey})
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Study the 5 daily words across Beginner, Intermediate, and Advanced levels, listen to pronunciation, and mark the set mastered.
              </p>
            </div>
            <button
              type="button"
              disabled={writingVocabProgress.dailyChallengeCompleted && writingVocabProgress.dailyChallengeDate === todayKey}
              onClick={completeDailyChallenge}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:bg-emerald-600"
            >
              {writingVocabProgress.dailyChallengeCompleted && writingVocabProgress.dailyChallengeDate === todayKey
                ? 'Today’s Challenge Completed ✅'
                : 'Mark Daily Set Completed'}
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {dailyWords.map(renderWordCard)}
          </div>
        </div>
      )}

      {activeTab === 'quiz' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5 max-w-3xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setQuizMode('multiple-choice');
                  setQuizChecked(false);
                  setSelectedChoice(null);
                }}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                  quizMode === 'multiple-choice'
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                Multiple Choice
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuizMode('fill-blank');
                  setQuizChecked(false);
                  setTypedBlank('');
                }}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                  quizMode === 'fill-blank'
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                Fill-in-the-Blank
              </button>
            </div>
            <span className="text-xs font-mono text-slate-500">
              Card {(quizIndex % quizDeck.length) + 1} / {quizDeck.length} ({currentQuizWord.level})
            </span>
          </div>

          {quizMode === 'multiple-choice' ? (
            <div className="space-y-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Which word matches this meaning?
                </div>
                <p className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
                  “{currentQuizWord.definition}”
                </p>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {multipleChoiceOptions.map((opt) => {
                  const isCorrect = opt.id === currentQuizWord.id;
                  const isChosen = selectedChoice === opt.id;
                  let styleCls =
                    'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 hover:border-blue-500';
                  if (quizChecked) {
                    if (isCorrect) styleCls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300';
                    else if (isChosen) styleCls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300';
                  }
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={quizChecked}
                      onClick={() => submitQuizAnswer(opt.id)}
                      className={`rounded-xl border p-3.5 text-left transition ${styleCls}`}
                    >
                      <div className="text-sm font-bold">{opt.word}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                        {opt.phonetic} · {opt.partOfSpeech}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Complete the sentence
                </div>
                <p className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {currentQuizWord.fillInSentence}
                </p>
                <p className="text-xs text-slate-500">
                  Hint ({currentQuizWord.partOfSpeech}): {currentQuizWord.definition}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  disabled={quizChecked}
                  value={typedBlank}
                  onChange={(e) => setTypedBlank(e.target.value)}
                  placeholder="Type the missing word..."
                  className="flex-1 min-w-[200px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm"
                />
                <button
                  type="button"
                  disabled={quizChecked || !typedBlank.trim()}
                  onClick={() => submitQuizAnswer()}
                  className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
                >
                  Check Answer
                </button>
              </div>
            </div>
          )}

          {quizChecked && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 text-xs">
                <div className="font-bold text-slate-900 dark:text-slate-100">
                  Answer: {currentQuizWord.word} ({currentQuizWord.phonetic})
                </div>
                <div className="text-slate-600 dark:text-slate-300">
                  Example: “{currentQuizWord.example}”
                </div>
              </div>
              <button
                type="button"
                onClick={nextQuizQuestion}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Next Question →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
