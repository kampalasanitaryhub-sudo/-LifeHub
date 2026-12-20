import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { formatIntlDate } from '../../../i18n/translations';
import type { CalendarEventCategory, CalendarEventRecord } from '../../../types/everyday';
import { formatIsoDateParts, todayLocalIsoDate } from '../../../utils/everydayEngines';

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const EVENT_CATEGORIES: CalendarEventCategory[] = [
  'Personal',
  'Work',
  'Appointment',
  'Birthday',
  'Reminder',
];

const REMINDER_OPTIONS: Array<{ value: number; label: string }> = [
  { value: -1, label: 'No reminder' },
  { value: 0, label: 'At event time' },
  { value: 10, label: '10 minutes before' },
  { value: 30, label: '30 minutes before' },
  { value: 60, label: '1 hour before' },
  { value: 1440, label: '1 day before' },
];

const CATEGORY_COLORS: Record<CalendarEventCategory, string> = {
  Personal: 'border-blue-500/40 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300',
  Work: 'border-indigo-500/40 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300',
  Appointment: 'border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300',
  Birthday: 'border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300',
  Reminder: 'border-rose-500/40 bg-rose-50/70 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300',
};

function getWeekDatesAround(isoDate: string): string[] {
  const [y, m, d] = isoDate.split('-').map(Number);
  const anchor = new Date(Date.UTC(y, m - 1, d));
  const dow = anchor.getUTCDay();
  const startUtc = anchor.getTime() - dow * 86_400_000;
  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(startUtc + i * 86_400_000);
    return formatIsoDateParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  });
}

function shiftIsoDays(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) + deltaDays * 86_400_000);
  return formatIsoDateParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export const CalendarTool: React.FC = () => {
  const {
    calendarEvents,
    saveCalendarEvent,
    deleteCalendarEvent,
    calendarNotes,
    deleteCalendarNote,
    dateFormat,
    user,
  } = useWorkspace();

  const todayKey = useMemo(() => todayLocalIsoDate(), []);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [viewMode, setViewMode] = useState<'month' | 'week' | 'day'>('month');

  const [cursorYear, setCursorYear] = useState<number>(() => Number(todayKey.slice(0, 4)));
  const [cursorMonth, setCursorMonth] = useState<number>(() => Number(todayKey.slice(5, 7)) - 1);

  // Add / Edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleInput, setTitleInput] = useState<string>('');
  const [dateInput, setDateInput] = useState<string>(todayKey);
  const [startTimeInput, setStartTimeInput] = useState<string>('09:00');
  const [endTimeInput, setEndTimeInput] = useState<string>('10:00');
  const [reminderMinutes, setReminderMinutes] = useState<number>(30);
  const [category, setCategory] = useState<CalendarEventCategory>('Personal');
  const [notesInput, setNotesInput] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Active in-browser reminder banner
  const [dueAlertEvents, setDueAlertEvents] = useState<CalendarEventRecord[]>([]);
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>([]);

  useEffect(() => {
    const checkReminders = () => {
      const nowMs = Date.now();
      const due = calendarEvents.filter((ev) => {
        if (ev.reminderMinutes < 0 || dismissedAlertIds.includes(ev.id)) return false;
        const timePart = ev.startTime || '09:00';
        const targetMs = new Date(`${ev.dateKey}T${timePart}:00`).getTime();
        if (!Number.isFinite(targetMs)) return false;
        const triggerMs = targetMs - ev.reminderMinutes * 60_000;
        return nowMs >= triggerMs && nowMs <= targetMs + 3_600_000;
      });
      setDueAlertEvents(due);
    };
    checkReminders();
    const id = window.setInterval(checkReminders, 30_000);
    return () => window.clearInterval(id);
  }, [calendarEvents, dismissedAlertIds]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventRecord[]>();
    calendarEvents.forEach((ev) => {
      const list = map.get(ev.dateKey) || [];
      list.push(ev);
      map.set(ev.dateKey, list);
    });
    map.forEach((list) =>
      list.sort((a, b) => (a.startTime || '99:99').localeCompare(b.startTime || '99:99'))
    );
    return map;
  }, [calendarEvents]);

  const legacyNotesByDate = useMemo(() => {
    const map = new Map<string, typeof calendarNotes>();
    calendarNotes.forEach((n) => {
      const list = map.get(n.dateKey) || [];
      list.push(n);
      map.set(n.dateKey, list);
    });
    return map;
  }, [calendarNotes]);

  const monthCells = useMemo(() => {
    const firstDow = new Date(Date.UTC(cursorYear, cursorMonth, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(cursorYear, cursorMonth + 1, 0)).getUTCDate();
    const cells: Array<{ dateKey: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstDow; i += 1) {
      cells.push({ dateKey: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        dateKey: formatIsoDateParts(cursorYear, cursorMonth + 1, d),
        dayNum: d,
      });
    }
    return cells;
  }, [cursorMonth, cursorYear]);

  const weekDates = useMemo(() => getWeekDatesAround(selectedDateKey), [selectedDateKey]);

  const selectedDayEvents = useMemo(
    () => eventsByDate.get(selectedDateKey) || [],
    [eventsByDate, selectedDateKey]
  );
  const selectedDayLegacyNotes = useMemo(
    () => legacyNotesByDate.get(selectedDateKey) || [],
    [legacyNotesByDate, selectedDateKey]
  );

  const upcomingEvents = useMemo(() => {
    return calendarEvents
      .filter((ev) => ev.dateKey >= todayKey)
      .sort((a, b) => {
        const cmp = a.dateKey.localeCompare(b.dateKey);
        return cmp !== 0 ? cmp : (a.startTime || '99:99').localeCompare(b.startTime || '99:99');
      })
      .slice(0, 12);
  }, [calendarEvents, todayKey]);

  const selectDateAndSyncCursor = (dateKey: string) => {
    setSelectedDateKey(dateKey);
    if (!editingId) {
      setDateInput(dateKey);
    }
    setCursorYear(Number(dateKey.slice(0, 4)));
    setCursorMonth(Number(dateKey.slice(5, 7)) - 1);
  };

  const handlePrevPeriod = () => {
    if (viewMode === 'month') {
      if (cursorMonth === 0) {
        setCursorMonth(11);
        setCursorYear((y) => y - 1);
      } else {
        setCursorMonth((m) => m - 1);
      }
    } else if (viewMode === 'week') {
      selectDateAndSyncCursor(shiftIsoDays(selectedDateKey, -7));
    } else {
      selectDateAndSyncCursor(shiftIsoDays(selectedDateKey, -1));
    }
  };

  const handleNextPeriod = () => {
    if (viewMode === 'month') {
      if (cursorMonth === 11) {
        setCursorMonth(0);
        setCursorYear((y) => y + 1);
      } else {
        setCursorMonth((m) => m + 1);
      }
    } else if (viewMode === 'week') {
      selectDateAndSyncCursor(shiftIsoDays(selectedDateKey, 7));
    } else {
      selectDateAndSyncCursor(shiftIsoDays(selectedDateKey, 1));
    }
  };

  const handleJumpToday = () => {
    const nowKey = todayLocalIsoDate();
    selectDateAndSyncCursor(nowKey);
  };

  const resetForm = (targetDate = selectedDateKey) => {
    setEditingId(null);
    setTitleInput('');
    setDateInput(targetDate);
    setStartTimeInput('09:00');
    setEndTimeInput('10:00');
    setReminderMinutes(30);
    setCategory('Personal');
    setNotesInput('');
    setFormError(null);
  };

  const handleStartEdit = (ev: CalendarEventRecord) => {
    setEditingId(ev.id);
    setTitleInput(ev.title);
    setDateInput(ev.dateKey);
    setStartTimeInput(ev.startTime);
    setEndTimeInput(ev.endTime);
    setReminderMinutes(ev.reminderMinutes);
    setCategory(ev.category);
    setNotesInput(ev.notes);
    setFormError(null);
  };

  const handleSubmitEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = titleInput.trim();
    if (!cleanTitle) {
      setFormError('Enter an event title.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
      setFormError('Select a valid event date.');
      return;
    }
    setFormError(null);
    setBusy(true);
    try {
      await saveCalendarEvent({
        id: editingId || `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: cleanTitle,
        dateKey: dateInput,
        startTime: startTimeInput,
        endTime: endTimeInput,
        reminderMinutes,
        category,
        notes: notesInput.trim(),
      });
      selectDateAndSyncCursor(dateInput);
      resetForm(dateInput);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save event.');
    } finally {
      setBusy(false);
    }
  };

  const yearOptions = useMemo(() => {
    const base = new Date().getFullYear();
    const list: number[] = [];
    for (let y = base - 10; y <= base + 10; y += 1) {
      list.push(y);
    }
    if (!list.includes(cursorYear)) list.push(cursorYear);
    return list.sort((a, b) => a - b);
  }, [cursorYear]);

  return (
    <div className="space-y-6">
      {/* Active Due Reminder Banner */}
      {dueAlertEvents.length > 0 && (
        <div
          role="status"
          className="rounded-2xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <Bell className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-amber-900 dark:text-amber-200">
                Upcoming Reminder ({dueAlertEvents.length})
              </div>
              <div className="text-xs text-amber-800 dark:text-amber-300">
                {dueAlertEvents
                  .map(
                    (ev) =>
                      `${ev.title} (${formatIntlDate(ev.dateKey, dateFormat)}${
                        ev.startTime ? ` at ${ev.startTime}` : ''
                      })`
                  )
                  .join(' · ')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              setDismissedAlertIds((prev) => [...prev, ...dueAlertEvents.map((e) => e.id)])
            }
            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-200 shrink-0"
          >
            <X className="h-3.5 w-3.5" />
            Dismiss
          </button>
        </div>
      )}

      {/* Top Controls Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-label="Previous period"
            onClick={handlePrevPeriod}
            className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:border-blue-500"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <select
            aria-label="Select month"
            value={cursorMonth}
            onChange={(e) => {
              const nextM = Number(e.target.value);
              setCursorMonth(nextM);
              setViewMode('month');
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100"
          >
            {MONTH_NAMES.map((mName, idx) => (
              <option key={mName} value={idx}>
                {mName}
              </option>
            ))}
          </select>

          <select
            aria-label="Select year"
            value={cursorYear}
            onChange={(e) => {
              setCursorYear(Number(e.target.value));
              setViewMode('month');
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs sm:text-sm font-mono font-bold text-slate-900 dark:text-slate-100"
          >
            {yearOptions.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <button
            type="button"
            aria-label="Next period"
            onClick={handleNextPeriod}
            className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:border-blue-500"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleJumpToday}
            className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 px-3 py-2 text-xs font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60"
          >
            Today
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 p-1">
            {(
              [
                { id: 'month', label: 'Monthly' },
                { id: 'week', label: 'Weekly' },
                { id: 'day', label: 'Daily' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  viewMode === m.id
                    ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {user?.emailVerified ? 'Private Cloud Sync' : 'Local Browser Storage'}
          </span>
        </div>
      </div>

      {/* Main Layout: Calendar Canvas + Selected Day / Add Event / Upcoming */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left: Monthly / Weekly / Daily Grid */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          {viewMode === 'month' && (
            <>
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-500 dark:text-slate-400">
                {WEEKDAY_SHORT.map((d) => (
                  <div key={d} className="py-1.5">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {monthCells.map((cell, idx) => {
                  if (!cell.dateKey || cell.dayNum === null) {
                    return <div key={`blank_${idx}`} className="min-h-14 sm:min-h-20 rounded-xl" />;
                  }
                  const evs = eventsByDate.get(cell.dateKey) || [];
                  const legacy = legacyNotesByDate.get(cell.dateKey) || [];
                  const isToday = cell.dateKey === todayKey;
                  const isSelected = cell.dateKey === selectedDateKey;
                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      onClick={() => selectDateAndSyncCursor(cell.dateKey!)}
                      className={`min-h-14 sm:min-h-20 rounded-xl border p-1.5 text-left flex flex-col justify-between transition ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 ring-1 ring-blue-600'
                          : isToday
                            ? 'border-cyan-500 bg-cyan-50/40 dark:bg-cyan-950/20'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950 hover:border-blue-400'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span
                          className={`font-mono text-xs font-bold tabular-nums ${
                            isToday
                              ? 'text-blue-600 dark:text-blue-400'
                              : 'text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {cell.dayNum}
                        </span>
                        {(evs.length > 0 || legacy.length > 0) && (
                          <span className="font-mono text-[10px] font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                            {evs.length + legacy.length}
                          </span>
                        )}
                      </div>
                      <div className="space-y-0.5 w-full overflow-hidden">
                        {evs.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            className="truncate rounded px-1 py-0.5 text-[10px] font-medium bg-blue-600/10 text-blue-800 dark:text-blue-200"
                          >
                            {ev.title}
                          </div>
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {viewMode === 'week' && (
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                Week of {formatIntlDate(weekDates[0], dateFormat)} –{' '}
                {formatIntlDate(weekDates[6], dateFormat)}
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {weekDates.map((dKey, idx) => {
                  const evs = eventsByDate.get(dKey) || [];
                  const legacy = legacyNotesByDate.get(dKey) || [];
                  const isToday = dKey === todayKey;
                  const isSelected = dKey === selectedDateKey;
                  return (
                    <div
                      key={dKey}
                      onClick={() => selectDateAndSyncCursor(dKey)}
                      className={`p-3 rounded-xl cursor-pointer transition flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-blue-50/70 dark:bg-blue-950/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-950'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-10 text-xs font-bold ${
                            isToday ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500'
                          }`}
                        >
                          {WEEKDAY_SHORT[idx]}
                        </span>
                        <span className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                          {formatIntlDate(dKey, dateFormat)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {evs.length === 0 && legacy.length === 0 ? (
                          <span className="text-xs text-slate-400">No events</span>
                        ) : (
                          evs.map((ev) => (
                            <span
                              key={ev.id}
                              className={`rounded-lg border px-2 py-0.5 text-xs font-medium ${CATEGORY_COLORS[ev.category]}`}
                            >
                              {ev.startTime ? `${ev.startTime} ` : ''}
                              {ev.title}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === 'day' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                  {formatIntlDate(selectedDateKey, dateFormat)}
                  {selectedDateKey === todayKey ? ' (Today)' : ''}
                </h3>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {selectedDayEvents.length} event{selectedDayEvents.length === 1 ? '' : 's'}
                </span>
              </div>

              {selectedDayEvents.length === 0 && selectedDayLegacyNotes.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Nothing scheduled for this day yet. Add an event using the panel on the right.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {selectedDayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className={`rounded-xl border p-3.5 space-y-1.5 ${CATEGORY_COLORS[ev.category]}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-bold">{ev.title}</div>
                          <div className="text-xs opacity-85 font-mono">
                            {ev.category}
                            {ev.startTime ? ` · ${ev.startTime}` : ''}
                            {ev.endTime ? `–${ev.endTime}` : ''}
                            {ev.reminderMinutes >= 0
                              ? ` · Reminder ${ev.reminderMinutes}m prior`
                              : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(ev)}
                            aria-label={`Edit ${ev.title}`}
                            className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteCalendarEvent(ev.id)}
                            aria-label={`Delete ${ev.title}`}
                            className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      {ev.notes && <p className="text-xs opacity-90">{ev.notes}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Selected Date Details below Month/Week views */}
          {viewMode !== 'day' && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Schedule for {formatIntlDate(selectedDateKey, dateFormat)}
                </h3>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {selectedDayEvents.length} event{selectedDayEvents.length === 1 ? '' : 's'}
                  {selectedDayLegacyNotes.length > 0
                    ? ` · ${selectedDayLegacyNotes.length} saved note`
                    : ''}
                </span>
              </div>

              {selectedDayEvents.length === 0 && selectedDayLegacyNotes.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No events recorded on {formatIntlDate(selectedDateKey, dateFormat)}.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedDayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 flex items-start justify-between gap-2"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                          {ev.title}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {ev.category}
                          {ev.startTime ? ` · ${ev.startTime}` : ''}
                          {ev.endTime ? `–${ev.endTime}` : ''}
                          {ev.reminderMinutes >= 0 ? ` · Reminder ${ev.reminderMinutes}m` : ''}
                        </div>
                        {ev.notes && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 pt-0.5">
                            {ev.notes}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(ev)}
                          aria-label={`Edit ${ev.title}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCalendarEvent(ev.id)}
                          aria-label={`Delete ${ev.title}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}

                  {selectedDayLegacyNotes.map((note) => (
                    <div
                      key={note.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-slate-700 dark:text-slate-300">
                        Quick Note: {note.text}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteCalendarNote(note.id)}
                        aria-label="Delete saved quick note"
                        className="text-slate-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Event Editor + Upcoming Events */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleSubmitEvent}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarIcon className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  {editingId ? 'Edit Event' : 'Add Calendar Event'}
                </h3>
              </div>
              {editingId && (
                <button
                  type="button"
                  onClick={() => resetForm()}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Event Title
              </span>
              <input
                type="text"
                required
                maxLength={120}
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="e.g. Dentist appointment or project call"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Date</span>
                <input
                  type="date"
                  value={dateInput}
                  onChange={(e) => setDateInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Category</span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CalendarEventCategory)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100"
                >
                  {EVENT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Start Time (optional)
                </span>
                <input
                  type="time"
                  value={startTimeInput}
                  onChange={(e) => setStartTimeInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  End Time (optional)
                </span>
                <input
                  type="time"
                  value={endTimeInput}
                  onChange={(e) => setEndTimeInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">Reminder</span>
              <select
                value={reminderMinutes}
                onChange={(e) => setReminderMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                {REMINDER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Notes (optional)
              </span>
              <textarea
                rows={2}
                maxLength={500}
                value={notesInput}
                onChange={(e) => setNotesInput(e.target.value)}
                placeholder="Location, link, or extra details..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>

            {formError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
              >
                {formError}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50 transition"
            >
              <Plus className="h-3.5 w-3.5" />
              {busy ? 'Saving...' : editingId ? 'Update Event' : 'Save Event'}
            </button>
          </form>

          {/* Upcoming Events Sidebar */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                Upcoming Events ({upcomingEvents.length})
              </h3>
            </div>

            {upcomingEvents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                No upcoming events scheduled from today onward.
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {upcomingEvents.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      selectDateAndSyncCursor(ev.dateKey);
                      setViewMode('day');
                    }}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5 text-left hover:border-blue-500 transition flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {ev.title}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {formatIntlDate(ev.dateKey, dateFormat)}
                        {ev.startTime ? ` · ${ev.startTime}` : ''} · {ev.category}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
