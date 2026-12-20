import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Clock, Download, Edit3, Plus, Printer, Trash2 } from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import type { PriorityLevel, StudyTimetableSession, WeekDay } from '../../../types/study';

const DAYS: WeekDay[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

function getTodayWeekDay(date = new Date()): WeekDay {
  const idx = date.getDay(); // 0 = Sun
  return DAYS[(idx + 6) % 7];
}

export const StudyTimetableMakerTool: React.FC = () => {
  const { studyTimetable, saveTimetableSession, deleteTimetableSession } = useWorkspace();

  const [viewMode, setViewMode] = useState<'weekly' | 'daily'>('weekly');
  const [selectedDay, setSelectedDay] = useState<WeekDay>(() => getTodayWeekDay());
  const [nowMinutes, setNowMinutes] = useState<number>(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });
  const [todayDay, setTodayDay] = useState<WeekDay>(() => getTodayWeekDay());

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [subject, setSubject] = useState('');
  const [day, setDay] = useState<WeekDay>('Monday');
  const [startTime, setStartTime] = useState('16:00');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [priority, setPriority] = useState<PriorityLevel>('Medium');
  const [roomOrNote, setRoomOrNote] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => {
      const d = new Date();
      setNowMinutes(d.getHours() * 60 + d.getMinutes());
      setTodayDay(getTodayWeekDay(d));
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  const sessionsByDay = useMemo(() => {
    const map = new Map<WeekDay, StudyTimetableSession[]>();
    DAYS.forEach((d) => map.set(d, []));
    studyTimetable.forEach((item) => {
      const arr = map.get(item.day) ?? [];
      arr.push(item);
      map.set(item.day, arr);
    });
    for (const [d, list] of map.entries()) {
      list.sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
      map.set(d, list);
    }
    return map;
  }, [studyTimetable]);

  const totalWeeklyMinutes = useMemo(
    () => studyTimetable.reduce((sum, s) => sum + (s.durationMinutes || 0), 0),
    [studyTimetable]
  );

  const resetForm = () => {
    setEditingId(null);
    setSubject('');
    setDay('Monday');
    setStartTime('16:00');
    setDurationMinutes(45);
    setPriority('Medium');
    setRoomOrNote('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) return;
    await saveTimetableSession({
      id: editingId || `tt_${Date.now()}`,
      subject: subject.trim(),
      day,
      startTime: startTime || '09:00',
      durationMinutes: Math.max(10, Math.min(480, Math.round(durationMinutes || 45))),
      priority,
      roomOrNote: roomOrNote.trim(),
    });
    resetForm();
  };

  const startEdit = (s: StudyTimetableSession) => {
    setEditingId(s.id);
    setSubject(s.subject);
    setDay(s.day);
    setStartTime(s.startTime);
    setDurationMinutes(s.durationMinutes);
    setPriority(s.priority);
    setRoomOrNote(s.roomOrNote);
  };

  const exportCsv = () => {
    const rows = [
      ['Day', 'Start Time', 'Duration (min)', 'Subject', 'Priority', 'Room / Note'],
      ...DAYS.flatMap((d) =>
        (sessionsByDay.get(d) || []).map((s) => [
          s.day,
          s.startTime,
          String(s.durationMinutes),
          `"${s.subject.replace(/"/g, '""')}"`,
          s.priority,
          `"${(s.roomOrNote || '').replace(/"/g, '""')}"`,
        ])
      ),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lifehub-study-timetable.csv';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const renderSessionCard = (s: StudyTimetableSession) => {
    const startMin = timeToMinutes(s.startTime);
    const endMin = startMin + (s.durationMinutes || 0);
    const isLiveNow = s.day === todayDay && nowMinutes >= startMin && nowMinutes < endMin;

    return (
      <div
        key={s.id}
        className={`rounded-xl border p-3 space-y-2 transition ${
          isLiveNow
            ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
              {s.subject}
            </div>
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {s.startTime} · {s.durationMinutes} min
            </div>
          </div>
          <span
            className={`text-[11px] font-semibold shrink-0 ${
              s.priority === 'High'
                ? 'text-rose-600 dark:text-rose-400'
                : s.priority === 'Medium'
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-500'
            }`}
          >
            {s.priority}
          </span>
        </div>

        {s.roomOrNote && (
          <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
            {s.roomOrNote}
          </div>
        )}

        <div className="flex items-center justify-between pt-1">
          {isLiveNow ? (
            <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
              In Progress Now
            </span>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-1 no-print">
            <button
              type="button"
              onClick={() => startEdit(s)}
              aria-label="Edit session"
              className="p-1 rounded-md text-slate-500 hover:text-blue-600"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => deleteTimetableSession(s.id)}
              aria-label="Delete session"
              className="p-1 rounded-md text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3 text-xs">
          <CalendarDays className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {studyTimetable.length} scheduled sessions · {(totalWeeklyMinutes / 60).toFixed(1)} hrs/week
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                viewMode === 'weekly'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Weekly Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                viewMode === 'daily'
                  ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Daily View
            </button>
          </div>

          <button
            type="button"
            onClick={exportCsv}
            disabled={studyTimetable.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold"
          >
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Session Editor Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5 no-print"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              {editingId ? 'Edit Study Session' : 'Add Timetable Session'}
            </h2>
            {editingId && (
              <button type="button" onClick={resetForm} className="text-xs text-blue-600 hover:underline">
                Cancel
              </button>
            )}
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Subject / Topic</span>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Calculus Revision"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Day</span>
              <select
                value={day}
                onChange={(e) => setDay(e.target.value as WeekDay)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Start Time</span>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Duration (min)</span>
              <input
                type="number"
                min={10}
                max={480}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value) || 45)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs tabular-nums"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Priority</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Room or Note (optional)</span>
            <input
              type="text"
              value={roomOrNote}
              onChange={(e) => setRoomOrNote(e.target.value)}
              placeholder="e.g. Library Desk 4 / Past Papers"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </label>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-3.5 w-3.5" />
            {editingId ? 'Save Changes' : 'Add to Timetable'}
          </button>
        </form>

        {/* Timetable Schedule Display */}
        <div className="lg:col-span-8 space-y-4">
          {viewMode === 'weekly' ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {DAYS.map((d) => {
                const list = sessionsByDay.get(d) || [];
                const dayMinutes = list.reduce((sum, s) => sum + s.durationMinutes, 0);
                return (
                  <div
                    key={d}
                    className={`rounded-2xl border p-4 space-y-3 bg-white dark:bg-slate-900 ${
                      d === todayDay
                        ? 'border-blue-500/70'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                      <span className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                        {d} {d === todayDay ? '(Today)' : ''}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {dayMinutes}m
                      </span>
                    </div>
                    {list.length === 0 ? (
                      <p className="text-xs text-slate-400 py-2">No sessions scheduled.</p>
                    ) : (
                      <div className="space-y-2">{list.map(renderSessionCard)}</div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {DAYS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedDay(d)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                      selectedDay === d
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
              <div className="space-y-2.5">
                {(sessionsByDay.get(selectedDay) || []).length === 0 ? (
                  <div className="py-8 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
                    <Clock className="h-5 w-5 text-slate-400" />
                    <span>No study sessions on {selectedDay} yet.</span>
                  </div>
                ) : (
                  (sessionsByDay.get(selectedDay) || []).map(renderSessionCard)
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
