import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  GraduationCap,
  Sparkles,
} from 'lucide-react';
import type { CategoryDefinition, ToolDefinition } from '../../../types/tools';
import { TOOLS } from '../../../tools/registry';
import { ENGLISH_LESSONS, READING_PASSAGES, STUDY_VOCABULARY_BANK } from '../../../tools/studyContentBank';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { computeEarnedAchievements, getLocalDateKey } from '../../../utils/studyEngines';
import { ToolCard } from '../../ToolCard';
import { AdUnit } from '../../ads/AdUnit';
import { AdUnit } from '../../ads/AdUnit';
import {
  CategoryHeroShell,
  sortCategoryTools,
  type CategorySortMode,
} from '../../categories/CategoryMarketplaceShared';

interface StudyToolsHubProps {
  category: CategoryDefinition;
  onBackHome: () => void;
  onBrowseCategories?: () => void;
  onOpenTool: (toolId: string) => void;
}

const STUDY_GROUPS: Array<{
  id: 'all' | 'english' | 'math-testing' | 'organization';
  label: string;
  ids: string[];
}> = [
  { id: 'all', label: 'All Study Tools (12)', ids: [] },
  {
    id: 'english',
    label: 'English & Literacy',
    ids: [
      'english-learning-centre',
      'english-vocab-grammar',
      'vocabulary-trainer',
      'spelling-practice',
      'reading-practice',
    ],
  },
  {
    id: 'math-testing',
    label: 'Math, Flashcards & Testing',
    ids: ['math-calculator', 'flashcards', 'quiz-maker', 'daily-learning-challenges'],
  },
  {
    id: 'organization',
    label: 'Study Organization',
    ids: ['timetable-maker', 'study-planner', 'exam-countdown'],
  },
];

export const StudyToolsHub: React.FC<StudyToolsHubProps> = ({
  category,
  onBackHome,
  onBrowseCategories,
  onOpenTool,
}) => {
  const { favorites, recentTools, studyProgress, user, language } = useWorkspace();
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<
    'all' | 'english' | 'math-testing' | 'organization'
  >('all');
  const [sortMode, setSortMode] = useState<CategorySortMode>('default');

  const todayKey = getLocalDateKey();
  const completedToday = studyProgress.completedChallengeDates.includes(todayKey);
  const achievements = useMemo(
    () => computeEarnedAchievements(studyProgress),
    [studyProgress]
  );
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  const allStudyTools = useMemo(() => TOOLS.filter((t) => t.category === 'study'), []);

  const toolMap = useMemo(() => {
    const map = new Map<string, ToolDefinition>();
    allStudyTools.forEach((t) => map.set(t.id, t));
    return map;
  }, [allStudyTools]);

  const favoriteStudyTools = useMemo(
    () => favorites.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [favorites, toolMap]
  );

  const recentStudyTools = useMemo(
    () => recentTools.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [recentTools, toolMap]
  );

  const bookmarkedLessons = useMemo(
    () => ENGLISH_LESSONS.filter((l) => studyProgress.favoriteLessonIds.includes(l.id)),
    [studyProgress.favoriteLessonIds]
  );

  const filteredTools = useMemo(() => {
    const grp = STUDY_GROUPS.find((g) => g.id === groupFilter);
    const q = searchQuery.trim().toLowerCase();
    const filtered = allStudyTools.filter((tool) => {
      if (groupFilter !== 'all' && grp && !grp.ids.includes(tool.id)) return false;
      if (!q) return true;
      const haystack = `${tool.name} ${tool.shortDescription} ${tool.keywords.join(' ')}`.toLowerCase();
      return q
        .split(/\s+/)
        .filter(Boolean)
        .every((tok) => haystack.includes(tok));
    });
    return sortCategoryTools(filtered, sortMode, recentTools, language);
  }, [allStudyTools, groupFilter, language, recentTools, searchQuery, sortMode]);

  const matchingLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return ENGLISH_LESSONS.filter((l) =>
      `${l.title} ${l.topic} ${l.level} ${l.summary}`.toLowerCase().includes(q)
    ).slice(0, 4);
  }, [searchQuery]);

  const grammarAccuracy =
    studyProgress.grammarAttempted > 0
      ? Math.round((studyProgress.grammarCorrect / studyProgress.grammarAttempted) * 100)
      : 0;

  const spellingAccuracy =
    studyProgress.spellingAttempted > 0
      ? Math.round((studyProgress.spellingCorrect / studyProgress.spellingAttempted) * 100)
      : 0;

  return (
    <div className="space-y-10">
      <CategoryHeroShell
        category={category}
        toolCount={allStudyTools.length}
        statusNote={user?.emailVerified ? 'Private Cloud Sync Active' : 'Saved Locally in Browser'}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search study tools or English lessons (e.g. tenses, fractions, flashcards, timetable)..."
        searchAriaLabel="Search Education & Study Tools"
        groups={STUDY_GROUPS}
        activeGroup={groupFilter}
        onGroupChange={(id) =>
          setGroupFilter(id as 'all' | 'english' | 'math-testing' | 'organization')
        }
        sortMode={sortMode}
        onSortChange={setSortMode}
        onBackHome={onBackHome}
        onBrowseCategories={onBrowseCategories}
      >
        {matchingLessons.length > 0 && (
          <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/90 p-4 space-y-2">
            <div className="text-xs font-bold text-slate-500 dark:text-[#AFC4E8] uppercase tracking-wider">
              Matching English Learning Centre Lessons
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {matchingLessons.map((lesson) => (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => onOpenTool('english-learning-centre')}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-left text-xs hover:border-[#2878FF]"
                >
                  <span className="truncate font-semibold text-slate-900 dark:text-white">
                    {lesson.level} · {lesson.title}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#2878FF] dark:text-[#66A3FF] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}
      </CategoryHeroShell>

      {/* Daily Learning Challenge Spotlight */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400">
            <Sparkles className="h-4 w-4" />
            <span>Daily 7-Subject Challenge ({todayKey})</span>
          </div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            {completedToday
              ? 'Today’s 7-Subject Challenge is Completed'
              : 'Ready for Today’s Vocabulary, Grammar, Math, Science & Reading Challenge'}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
            Current Streak: <strong>{studyProgress.dailyStreak}</strong> day(s) ·
            Total Challenge Points: <strong>{studyProgress.dailyPoints}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenTool('daily-learning-challenges')}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 shrink-0"
        >
          <Flame className="h-4 w-4" />
          {completedToday ? 'Review Today’s Set' : 'Open Daily Challenges'}
        </button>
      </section>

      {/* Favorites, Recent & Bookmarked Lessons */}
      {(favoriteStudyTools.length > 0 ||
        recentStudyTools.length > 0 ||
        bookmarkedLessons.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-3">
          {favoriteStudyTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Bookmark className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Favorite Study Tools
                </h2>
              </div>
              <div className="space-y-2">
                {favoriteStudyTools.slice(0, 4).map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => onOpenTool(tool.id)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-left hover:border-blue-500 transition flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                        <span className="text-xs font-semibold truncate">{tool.name}</span>
                      </div>
                      <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {recentStudyTools.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Recently Used
                </h2>
              </div>
              <div className="space-y-2">
                {recentStudyTools.slice(0, 4).map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => onOpenTool(tool.id)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-left hover:border-blue-500 transition flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className="h-4 w-4 text-slate-500 shrink-0" />
                        <span className="text-xs font-semibold truncate">{tool.name}</span>
                      </div>
                      <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {bookmarkedLessons.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                  Bookmarked English Lessons
                </h2>
              </div>
              <div className="space-y-2">
                {bookmarkedLessons.slice(0, 4).map((lesson) => (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => onOpenTool('english-learning-centre')}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-left hover:border-blue-500 transition flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-semibold truncate">
                      {lesson.level} · {lesson.title}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Main 12 Study Tools Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            {STUDY_GROUPS.find((g) => g.id === groupFilter)?.label || 'Education & Study Tools'}
          </h2>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {filteredTools.length} tools
          </span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} onOpen={onOpenTool} />
          ))}
        </div>
      </section>

      <AdUnit placement="educationContent" variant="horizontal" />

      {/* Personal Learning Progress & Earned Achievements (Zero Fake Stats) */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400">
              <GraduationCap className="h-4 w-4" />
              <span>Personal Learning Progress</span>
            </div>
            <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white mt-1">
              Your Study Activity &amp; Earned Achievements
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {unlockedCount} / {achievements.length} milestones unlocked
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: 'English Lessons Done',
              value: `${studyProgress.completedLessonIds.length} / ${ENGLISH_LESSONS.length}`,
            },
            {
              label: 'Grammar Accuracy',
              value: `${grammarAccuracy}% (${studyProgress.grammarCorrect}/${studyProgress.grammarAttempted})`,
            },
            {
              label: 'Math Problems Solved',
              value: `${studyProgress.mathCorrect} / ${studyProgress.mathAttempted}`,
            },
            {
              label: 'Quizzes Completed',
              value: `${studyProgress.quizzesCompleted} (Best ${studyProgress.quizBestPercent}%)`,
            },
            {
              label: 'Vocabulary Learned',
              value: `${studyProgress.vocabLearnedIds.length} / ${STUDY_VOCABULARY_BANK.length}`,
            },
            {
              label: 'Spelling Accuracy',
              value: `${spellingAccuracy}% (${studyProgress.spellingCorrect}/${studyProgress.spellingAttempted})`,
            },
            {
              label: 'Reading Passages Done',
              value: `${studyProgress.readingCompletedIds.length} / ${READING_PASSAGES.length}`,
            },
            {
              label: 'Logged Focus Time',
              value: `${studyProgress.studyMinutesTotal} min`,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5"
            >
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {stat.label}
              </div>
              <div className="font-mono text-base font-bold text-slate-950 dark:text-white tabular-nums mt-1">
                {stat.value}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
            <Award className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>Study Milestones</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {achievements.map((ach) => (
              <div
                key={ach.id}
                className={`rounded-xl border p-3.5 flex items-start gap-2.5 ${
                  ach.unlocked
                    ? 'border-emerald-500/70 bg-emerald-50/60 dark:bg-emerald-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/60 opacity-75'
                }`}
              >
                <CheckCircle2
                  className={`h-4 w-4 shrink-0 mt-0.5 ${
                    ach.unlocked ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                  }`}
                />
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {ach.title}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                    {ach.description}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
