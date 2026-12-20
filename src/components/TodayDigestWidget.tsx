import React, { useMemo } from 'react';
import {
  ArrowUpRight,
  Calendar,
  CheckSquare,
  Flame,
  GraduationCap,
  Wallet,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

interface TodayDigestWidgetProps {
  heading: string;
  onOpenTool: (toolId: string) => void;
  onOpenWorkspace: () => void;
}

export const TodayDigestWidget: React.FC<TodayDigestWidgetProps> = ({
  heading,
  onOpenTool,
  onOpenWorkspace,
}) => {
  const {
    calendarEvents,
    calendarNotes,
    studyExams,
    studyPlans,
    careerItems,
    expenseEntries,
    currency,
    t,
  } = useWorkspace();

  const todayIso = new Date().toISOString().slice(0, 10);

  const summary = useMemo(() => {
    const todaysEvents = calendarEvents.filter((e) => e.dateKey === todayIso);
    const todaysNotes = calendarNotes.filter((n) => n.dateKey === todayIso);
    const upcomingExams = studyExams
      .filter((ex) => ex.examDateTime >= todayIso)
      .sort((a, b) => a.examDateTime.localeCompare(b.examDateTime));
    const activeStudyTasks = studyPlans.filter((p) => !p.completed);
    const activeCareerCount = careerItems.filter((c) => c.status !== 'Completed').length;
    const totalExpense = expenseEntries.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    return {
      todayItemsCount: todaysEvents.length + todaysNotes.length,
      nextEventTitle: todaysEvents[0]?.title || todaysNotes[0]?.text || null,
      nextExam: upcomingExams[0] || null,
      activeStudyCount: activeStudyTasks.length,
      activeCareerCount,
      totalExpense,
      expenseCount: expenseEntries.length,
    };
  }, [calendarEvents, calendarNotes, careerItems, expenseEntries, studyExams, studyPlans, todayIso]);

  return (
    <section className="rounded-2xl border border-slate-200/90 dark:border-[#2878FF]/25 bg-white/85 dark:bg-[#102442]/85 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Flame className="h-4 w-4 text-blue-600 dark:text-[#2878FF]" />
          <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            {heading}
          </h2>
          <span className="text-xs font-mono text-slate-400 dark:text-[#AFC4E8]/80 tabular-nums">{todayIso}</span>
        </div>
        <button
          type="button"
          onClick={onOpenWorkspace}
          className="text-xs font-semibold text-blue-600 dark:text-[#66A3FF] hover:underline inline-flex items-center gap-1"
        >
          {t.workspaceTitle} <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onOpenTool('calendar-planner')}
          className="text-start rounded-xl border border-slate-200/80 dark:border-[#2878FF]/25 bg-slate-50/80 dark:bg-[#172C49]/90 p-3.5 hover:border-[#2878FF]/60 transition"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#AFC4E8]">
            <span>{t.dateFormatLabel}</span>
            <Calendar className="h-4 w-4 text-[#2878FF]" />
          </div>
          <div className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
            {summary.todayItemsCount > 0 ? summary.todayItemsCount : t.commonOpen}
          </div>
          <div className="text-xs text-slate-500 dark:text-[#AFC4E8] truncate">
            {summary.nextEventTitle || t.wsNavOverview}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenTool(summary.nextExam ? 'exam-countdown' : 'study-planner')}
          className="text-start rounded-xl border border-slate-200/80 dark:border-[#2878FF]/25 bg-slate-50/80 dark:bg-[#172C49]/90 p-3.5 hover:border-[#2878FF]/60 transition"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#AFC4E8]">
            <span>{t.aiTopicStudy}</span>
            <GraduationCap className="h-4 w-4 text-[#7654E8]" />
          </div>
          <div className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums truncate">
            {summary.nextExam ? summary.nextExam.examName : summary.activeStudyCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-[#AFC4E8] truncate">
            {summary.nextExam ? summary.nextExam.examDateTime.slice(0, 10) : t.digestTasksLabel}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenTool('habit-tracker')}
          className="text-start rounded-xl border border-slate-200/80 dark:border-[#2878FF]/25 bg-slate-50/80 dark:bg-[#172C49]/90 p-3.5 hover:border-[#2878FF]/60 transition"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#AFC4E8]">
            <span>{t.digestProjectsLabel}</span>
            <CheckSquare className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
            {summary.activeCareerCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-[#AFC4E8] truncate">
            {t.digestTasksLabel}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenTool('expense-tracker')}
          className="text-start rounded-xl border border-slate-200/80 dark:border-[#2878FF]/25 bg-slate-50/80 dark:bg-[#172C49]/90 p-3.5 hover:border-[#2878FF]/60 transition"
        >
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#AFC4E8]">
            <span>{t.currencyLabel}</span>
            <Wallet className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
            {summary.expenseCount > 0
              ? `${currency} ${summary.totalExpense.toLocaleString(undefined, { maximumFractionDigits: 0 })}`
              : currency}
          </div>
          <div className="text-xs text-slate-500 dark:text-[#AFC4E8] truncate">
            {summary.expenseCount}
          </div>
        </button>
      </div>
    </section>
  );
};
