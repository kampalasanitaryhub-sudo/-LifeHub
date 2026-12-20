import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FileDown,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useNotifications } from '../../../context/NotificationContext';
import type {
  CalendarContentType,
  CalendarPlatform,
  CalendarPostStatus,
  SocialCalendarPost,
} from '../../../types/social';
import {
  buildCalendarCsv,
  buildCalendarSummaryText,
  computePostingConsistency,
} from '../../../utils/socialEngines';
import {
  consumePendingSocialLaunch,
  downloadSocialPdf,
  downloadSocialTextFile,
} from '../../../utils/socialStorage';

const PLATFORMS: CalendarPlatform[] = [
  'Instagram',
  'TikTok',
  'YouTube',
  'X / Twitter',
  'LinkedIn',
  'Facebook',
  'Threads',
];

const CONTENT_TYPES: CalendarContentType[] = [
  'Reel / Short',
  'Carousel',
  'Single Post',
  'Story',
  'Video',
  'Thread / Text',
  'Live',
];

const STATUSES: CalendarPostStatus[] = ['scheduled', 'published', 'draft', 'cancelled'];

const STATUS_COLORS: Record<CalendarPostStatus, string> = {
  scheduled: 'bg-blue-600/15 text-blue-600 dark:text-blue-400 border-blue-600/30',
  published: 'bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 border-emerald-600/30',
  draft: 'bg-amber-600/15 text-amber-600 dark:text-amber-400 border-amber-600/30',
  cancelled: 'bg-slate-500/15 text-slate-500 dark:text-slate-400 border-slate-500/30',
};

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function formatMonthTitle(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

function getMonthGridDates(year: number, monthIndex: number): string[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startDow = firstDay.getDay(); // 0..6
  const start = new Date(year, monthIndex, 1 - startDow);
  const cells: string[] = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    cells.push(
      `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
        dt.getDate()
      ).padStart(2, '0')}`
    );
  }
  return cells;
}

function getWeekDates(anchorDateKey: string): string[] {
  const [y, m, d] = anchorDateKey.split('-').map(Number);
  const anchor = new Date(y, (m || 1) - 1, d || 1);
  const dow = anchor.getDay();
  const sunday = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - dow);
  const days: string[] = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + i);
    days.push(
      `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
        dt.getDate()
      ).padStart(2, '0')}`
    );
  }
  return days;
}

export const ContentCalendarTool: React.FC = () => {
  const {
    user,
    socialCalendarPosts,
    saveSocialCalendarPost,
    deleteSocialCalendarPost,
  } = useWorkspace();
  const { notify } = useNotifications();

  const [viewMode, setViewMode] = useState<'monthly' | 'weekly' | 'daily'>('monthly');
  const [selectedDate, setSelectedDate] = useState<string>(() => todayIso());
  const [cursorYear, setCursorYear] = useState<number>(() => new Date().getFullYear());
  const [cursorMonth, setCursorMonth] = useState<number>(() => new Date().getMonth());

  const [platformFilter, setPlatformFilter] = useState<'all' | CalendarPlatform>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | CalendarPostStatus>('all');

  // Post composer modal / inline drawer
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formPlatform, setFormPlatform] = useState<CalendarPlatform>('Instagram');
  const [formType, setFormType] = useState<CalendarContentType>('Reel / Short');
  const [formDate, setFormDate] = useState<string>(() => todayIso());
  const [formTime, setFormTime] = useState<string>('10:00');
  const [formStatus, setFormStatus] = useState<CalendarPostStatus>('scheduled');
  const [formFolder, setFormFolder] = useState<string>('Campaigns');
  const [formNotes, setFormNotes] = useState<string>('');

  useEffect(() => {
    const launch = consumePendingSocialLaunch('content-calendar-maker');
    if (launch) {
      setEditingId(null);
      setFormTitle(launch.title || '');
      setFormDesc(launch.content || '');
      setFormPlatform(launch.platform || 'Instagram');
      setFormType(launch.contentType || 'Reel / Short');
      setFormDate(launch.dateKey || todayIso());
      setFormTime('10:00');
      setFormStatus('scheduled');
      setFormNotes(launch.notes || '');
      setComposerOpen(true);
    }
  }, []);

  const filteredPosts = useMemo(() => {
    return socialCalendarPosts.filter((p) => {
      if (platformFilter !== 'all' && p.platform !== platformFilter) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      return true;
    });
  }, [platformFilter, socialCalendarPosts, statusFilter]);

  const postsByDate = useMemo(() => {
    const map = new Map<string, SocialCalendarPost[]>();
    for (const p of filteredPosts) {
      const list = map.get(p.dateKey) || [];
      list.push(p);
      map.set(p.dateKey, list);
    }
    return map;
  }, [filteredPosts]);

  const stats = useMemo(
    () => computePostingConsistency(socialCalendarPosts, todayIso()),
    [socialCalendarPosts]
  );

  const openNewComposer = (dateKey = selectedDate) => {
    setEditingId(null);
    setFormTitle('');
    setFormDesc('');
    setFormPlatform('Instagram');
    setFormType('Reel / Short');
    setFormDate(dateKey);
    setFormTime('10:00');
    setFormStatus('scheduled');
    setFormFolder('Campaigns');
    setFormNotes('');
    setComposerOpen(true);
  };

  const openEditComposer = (post: SocialCalendarPost) => {
    setEditingId(post.id);
    setFormTitle(post.title);
    setFormDesc(post.description);
    setFormPlatform(post.platform);
    setFormType(post.contentType);
    setFormDate(post.dateKey);
    setFormTime(post.time);
    setFormStatus(post.status);
    setFormFolder(post.folder);
    setFormNotes(post.notes);
    setComposerOpen(true);
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      notify({
        title: 'Title required',
        message: 'Enter a post title or topic before saving.',
        type: 'warning',
      });
      return;
    }

    await saveSocialCalendarPost({
      id: editingId || undefined,
      title: formTitle.trim(),
      description: formDesc.trim(),
      platform: formPlatform,
      contentType: formType,
      dateKey: formDate,
      time: formTime,
      status: formStatus,
      folder: formFolder.trim() || 'Campaigns',
      notes: formNotes.trim(),
    });
    setSelectedDate(formDate);
    setComposerOpen(false);
    notify({
      title: editingId ? 'Post updated' : 'Post scheduled',
      message: `${formPlatform} post for ${formDate} saved${user?.emailVerified ? ' & synced' : ' locally'}.`,
      type: 'success',
    });
  };

  const handleQuickStatus = async (post: SocialCalendarPost, status: CalendarPostStatus) => {
    await saveSocialCalendarPost({ ...post, status });
  };

  const handleExportCsv = () => {
    const csv = buildCalendarCsv(filteredPosts);
    downloadSocialTextFile(csv, `lifehub-content-calendar-${todayIso()}.csv`, 'text/csv;charset=utf-8');
  };

  const handleExportPdf = async () => {
    const label = formatMonthTitle(cursorYear, cursorMonth);
    const body = buildCalendarSummaryText(filteredPosts, label);
    await downloadSocialPdf(
      'Social Media Content Calendar',
      body,
      `lifehub-content-calendar-${todayIso()}.pdf`,
      `Exported ${todayIso()} · ${filteredPosts.length} post(s)`
    );
  };

  const stepCalendar = (dir: -1 | 1) => {
    if (viewMode === 'monthly') {
      const next = new Date(cursorYear, cursorMonth + dir, 1);
      setCursorYear(next.getFullYear());
      setCursorMonth(next.getMonth());
    } else if (viewMode === 'weekly') {
      const [y, m, d] = selectedDate.split('-').map(Number);
      const next = new Date(y, (m || 1) - 1, (d || 1) + dir * 7);
      const key = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(
        next.getDate()
      ).padStart(2, '0')}`;
      setSelectedDate(key);
      setCursorYear(next.getFullYear());
      setCursorMonth(next.getMonth());
    } else {
      const [y, m, d] = selectedDate.split('-').map(Number);
      const next = new Date(y, (m || 1) - 1, (d || 1) + dir);
      const key = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(
        next.getDate()
      ).padStart(2, '0')}`;
      setSelectedDate(key);
      setCursorYear(next.getFullYear());
      setCursorMonth(next.getMonth());
    }
  };

  const monthCells = useMemo(
    () => getMonthGridDates(cursorYear, cursorMonth),
    [cursorMonth, cursorYear]
  );
  const weekDays = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const selectedDayPosts = postsByDate.get(selectedDate) || [];
  const monthPrefix = `${cursorYear}-${String(cursorMonth + 1).padStart(2, '0')}`;

  return (
    <div className="space-y-6">
      {/* Consistency Metrics Row */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'This Week', value: stats.thisWeekCount },
          { label: 'Last 30 Days', value: stats.last30DaysCount },
          { label: 'Scheduled', value: stats.scheduledCount },
          { label: 'Published', value: stats.publishedCount },
          { label: 'Drafts', value: stats.draftCount },
          { label: 'Best Streak (Days)', value: stats.longestStreakDays },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
          >
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {metric.label}
            </div>
            <div className="mt-1 font-display text-2xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
              {metric.value}
            </div>
          </div>
        ))}
      </div>

      {/* Controls Toolbar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-1">
            {(['monthly', 'weekly', 'daily'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  viewMode === mode
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-2 py-1">
            <button
              type="button"
              onClick={() => stepCalendar(-1)}
              aria-label="Previous period"
              className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 px-2 tabular-nums">
              {viewMode === 'monthly' ? formatMonthTitle(cursorYear, cursorMonth) : selectedDate}
            </span>
            <button
              type="button"
              onClick={() => stepCalendar(1)}
              aria-label="Next period"
              className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as 'all' | CalendarPlatform)}
            aria-label="Filter by platform"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-semibold"
          >
            <option value="all">All Platforms</option>
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | CalendarPostStatus)}
            aria-label="Filter by status"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs font-semibold"
          >
            <option value="all">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:border-blue-500 transition"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:border-blue-500 transition"
          >
            <FileDown className="h-3.5 w-3.5" /> PDF
          </button>

          <button
            type="button"
            onClick={() => openNewComposer(selectedDate)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition"
          >
            <Plus className="h-3.5 w-3.5" /> Schedule Post
          </button>
        </div>
      </div>

      {/* Composer Panel */}
      {composerOpen && (
        <form
          onSubmit={handleSavePost}
          className="rounded-2xl border-2 border-blue-600/60 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              {editingId ? 'Edit Scheduled Post' : 'New Scheduled Post'}
            </h3>
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              aria-label="Close post form"
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Post Title / Topic
              </label>
              <input
                type="text"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                maxLength={120}
                required
                placeholder="e.g. Behind the scenes Reel"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Platform
              </label>
              <select
                value={formPlatform}
                onChange={(e) => setFormPlatform(e.target.value as CalendarPlatform)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Content Format
              </label>
              <select
                value={formType}
                onChange={(e) => setFormType(e.target.value as CalendarContentType)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
              >
                {CONTENT_TYPES.map((ct) => (
                  <option key={ct} value={ct}>
                    {ct}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Publish Date
              </label>
              <input
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Time
              </label>
              <input
                type="time"
                value={formTime}
                onChange={(e) => setFormTime(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Status
              </label>
              <select
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value as CalendarPostStatus)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold capitalize"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Folder / Campaign
              </label>
              <input
                type="text"
                value={formFolder}
                onChange={(e) => setFormFolder(e.target.value)}
                maxLength={50}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Caption / Script / Description
              </label>
              <textarea
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
                rows={3}
                maxLength={2500}
                placeholder="Paste your caption, brief, or talking points..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Hashtags / Production Notes
              </label>
              <textarea
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                rows={3}
                maxLength={500}
                placeholder="Hashtags, visual props, or shoot reminders..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              {editingId ? 'Save Changes' : 'Save to Calendar'}
            </button>
          </div>
        </form>
      )}

      {/* Calendar Views */}
      {viewMode === 'monthly' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-[11px] font-bold text-slate-500 dark:text-slate-400 text-center">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-2.5">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {monthCells.map((dateKey) => {
              const inMonth = dateKey.startsWith(monthPrefix);
              const isSelected = dateKey === selectedDate;
              const isToday = dateKey === todayIso();
              const dayPosts = postsByDate.get(dateKey) || [];
              const dayNum = Number(dateKey.slice(8, 10));

              return (
                <div
                  key={dateKey}
                  onClick={() => setSelectedDate(dateKey)}
                  className={`min-h-[86px] sm:min-h-[104px] border-r border-b border-slate-200/70 dark:border-slate-800/80 p-1.5 sm:p-2 cursor-pointer transition ${
                    isSelected
                      ? 'bg-blue-50/70 dark:bg-blue-950/30'
                      : inMonth
                        ? 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        : 'bg-slate-50/50 dark:bg-slate-950/40 opacity-55'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
                        isToday
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {dayNum}
                    </span>
                    {dayPosts.length > 0 && (
                      <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                        {dayPosts.length}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 space-y-1">
                    {dayPosts.slice(0, 2).map((p) => (
                      <div
                        key={p.id}
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold truncate ${
                          STATUS_COLORS[p.status]
                        }`}
                      >
                        {p.time} {p.platform.slice(0, 2)} · {p.title}
                      </div>
                    ))}
                    {dayPosts.length > 2 && (
                      <div className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 px-1">
                        +{dayPosts.length - 2} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {viewMode === 'weekly' && (
        <div className="grid gap-3 md:grid-cols-7">
          {weekDays.map((dKey) => {
            const list = postsByDate.get(dKey) || [];
            const isSel = dKey === selectedDate;
            return (
              <div
                key={dKey}
                onClick={() => setSelectedDate(dKey)}
                className={`rounded-2xl border p-3 space-y-2.5 cursor-pointer ${
                  isSel
                    ? 'border-blue-600 bg-white dark:bg-slate-900'
                    : 'border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70'
                }`}
              >
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                  <span className="text-xs font-bold font-mono text-slate-800 dark:text-slate-100">
                    {dKey}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openNewComposer(dKey);
                    }}
                    aria-label={`Add post on ${dKey}`}
                    className="p-1 rounded-md text-blue-600 dark:text-blue-400 hover:bg-blue-500/10"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                {list.length === 0 ? (
                  <p className="text-[11px] text-slate-400 py-3">No posts</p>
                ) : (
                  <div className="space-y-2">
                    {list.map((p) => (
                      <div
                        key={p.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditComposer(p);
                        }}
                        className={`rounded-xl border p-2 text-[11px] space-y-1 ${STATUS_COLORS[p.status]}`}
                      >
                        <div className="font-bold truncate">{p.title}</div>
                        <div className="opacity-80">
                          {p.time} · {p.platform}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Selected Day Agenda (Always Visible in Monthly/Daily/Weekly) */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Agenda for <span className="font-mono">{selectedDate}</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {selectedDayPosts.length} post(s) on this date · Auto-saved{' '}
              {user?.emailVerified ? '& synced to your account' : 'locally in browser'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openNewComposer(selectedDate)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition"
          >
            <Plus className="h-3.5 w-3.5" /> Add Post to {selectedDate}
          </button>
        </div>

        {selectedDayPosts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Nothing scheduled on {selectedDate}. Click "Add Post" above or click any day in the calendar to plan ahead.
          </div>
        ) : (
          <div className="space-y-3">
            {selectedDayPosts.map((post) => (
              <div
                key={post.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                      {post.time}
                    </span>
                    <span className="font-semibold text-blue-600 dark:text-blue-400">
                      {post.platform}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600 dark:text-slate-300">{post.contentType}</span>
                    <span className="text-slate-400">·</span>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${
                        STATUS_COLORS[post.status]
                      }`}
                    >
                      {post.status}
                    </span>
                  </div>

                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    {post.title}
                  </h4>

                  {post.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                      {post.description}
                    </p>
                  )}

                  {post.notes && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-semibold">Notes: </span>
                      {post.notes}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <select
                    value={post.status}
                    onChange={(e) =>
                      handleQuickStatus(post, e.target.value as CalendarPostStatus)
                    }
                    aria-label="Update post status"
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold capitalize"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => openEditComposer(post)}
                    aria-label="Edit post"
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteSocialCalendarPost(post.id)}
                    aria-label="Delete post"
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-500 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
