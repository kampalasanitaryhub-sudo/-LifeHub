import React, { useEffect, useState } from 'react';
import { Check, Download, Plus, Printer, Trash2 } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { formatIntlDate } from '../../i18n/translations';

export type StudentExtendedToolId = 'timetable-maker' | 'study-planner' | 'exam-countdown';

interface TimetableEntry {
  id: string;
  day: string;
  time: string;
  subject: string;
  room: string;
}

interface StudyTask {
  id: string;
  subject: string;
  topic: string;
  dueDate: string;
  minutes: number;
  done: boolean;
}

interface ExamItem {
  id: string;
  subject: string;
  dateTime: string;
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function downloadText(content: string, filename: string, mime = 'text/csv') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const StudentExtendedTools: React.FC<{ toolId: StudentExtendedToolId }> = ({ toolId }) => {
  const { dateFormat } = useWorkspace();

  // Timetable state
  const [timetable, setTimetable] = useState<TimetableEntry[]>(() => {
    try {
      const saved = localStorage.getItem('lifehub_timetable');
      return saved
        ? (JSON.parse(saved) as TimetableEntry[])
        : [
            { id: '1', day: 'Monday', time: '09:00', subject: 'Mathematics', room: 'Room 204' },
            { id: '2', day: 'Tuesday', time: '11:00', subject: 'English Literature', room: 'Hall B' },
          ];
    } catch {
      return [];
    }
  });
  const [ttDay, setTtDay] = useState('Monday');
  const [ttTime, setTtTime] = useState('10:00');
  const [ttSubject, setTtSubject] = useState('');
  const [ttRoom, setTtRoom] = useState('');

  // Study Planner state
  const [tasks, setTasks] = useState<StudyTask[]>(() => {
    try {
      const saved = localStorage.getItem('lifehub_study_tasks');
      return saved
        ? (JSON.parse(saved) as StudyTask[])
        : [
            {
              id: '1',
              subject: 'Biology',
              topic: 'Review Cellular Respiration Notes',
              dueDate: new Date().toISOString().slice(0, 10),
              minutes: 45,
              done: false,
            },
          ];
    } catch {
      return [];
    }
  });
  const [stSubj, setStSubj] = useState('');
  const [stTopic, setStTopic] = useState('');
  const [stDue, setStDue] = useState(() => new Date().toISOString().slice(0, 10));
  const [stMins, setStMins] = useState(30);

  // Exam Countdown state
  const [exams, setExams] = useState<ExamItem[]>(() => {
    try {
      const saved = localStorage.getItem('lifehub_exams');
      if (saved) return JSON.parse(saved) as ExamItem[];
      const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16);
      return [{ id: '1', subject: 'Final Mathematics Exam', dateTime: nextWeek }];
    } catch {
      return [];
    }
  });
  const [exSubj, setExSubj] = useState('');
  const [exDate, setExDate] = useState(() =>
    new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 16)
  );
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (toolId !== 'exam-countdown') return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [toolId]);

  const saveTimetable = (next: TimetableEntry[]) => {
    setTimetable(next);
    try {
      localStorage.setItem('lifehub_timetable', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const saveTasks = (next: StudyTask[]) => {
    setTasks(next);
    try {
      localStorage.setItem('lifehub_study_tasks', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const saveExams = (next: ExamItem[]) => {
    setExams(next);
    try {
      localStorage.setItem('lifehub_exams', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  if (toolId === 'timetable-maker') {
    return (
      <div className="space-y-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!ttSubject.trim()) return;
            saveTimetable([
              ...timetable,
              {
                id: String(Date.now()),
                day: ttDay,
                time: ttTime,
                subject: ttSubject.trim(),
                room: ttRoom.trim() || 'TBD',
              },
            ]);
            setTtSubject('');
            setTtRoom('');
          }}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid gap-3 sm:grid-cols-12 items-end no-print"
        >
          <label className="sm:col-span-3 block text-xs">
            <span>Day</span>
            <select
              value={ttDay}
              onChange={(e) => setTtDay(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs"
            >
              {DAYS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </label>
          <label className="sm:col-span-2 block text-xs">
            <span>Time</span>
            <input
              type="time"
              value={ttTime}
              onChange={(e) => setTtTime(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs font-mono"
            />
          </label>
          <label className="sm:col-span-4 block text-xs">
            <span>Class / Subject</span>
            <input
              type="text"
              required
              value={ttSubject}
              onChange={(e) => setTtSubject(e.target.value)}
              placeholder="e.g. Physics 101"
              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs"
            />
          </label>
          <label className="sm:col-span-2 block text-xs">
            <span>Room</span>
            <input
              type="text"
              value={ttRoom}
              onChange={(e) => setTtRoom(e.target.value)}
              placeholder="Room 12"
              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs"
            />
          </label>
          <button
            type="submit"
            className="sm:col-span-1 rounded-lg bg-blue-600 py-2 text-white flex items-center justify-center hover:bg-blue-700"
            aria-label="Add class"
          >
            <Plus className="h-4 w-4" />
          </button>
        </form>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DAYS.map((day) => {
            const items = timetable
              .filter((t) => t.day === day)
              .sort((a, b) => a.time.localeCompare(b.time));
            return (
              <div
                key={day}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
              >
                <div className="font-display text-sm font-bold border-b border-slate-100 dark:border-slate-800 pb-2">
                  {day}
                </div>
                {items.length === 0 ? (
                  <div className="text-xs text-slate-400">No classes scheduled</div>
                ) : (
                  <div className="space-y-2">
                    {items.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {c.subject}
                          </div>
                          <div className="font-mono text-slate-500">
                            {c.time} · {c.room}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => saveTimetable(timetable.filter((x) => x.id !== c.id))}
                          className="text-rose-600 p-1 no-print"
                          aria-label="Delete class"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex gap-3 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Printer className="h-4 w-4" /> Print Timetable
          </button>
          <button
            type="button"
            onClick={() =>
              downloadText(
                ['Day,Time,Subject,Room', ...timetable.map((t) => `${t.day},${t.time},"${t.subject}","${t.room}"`)].join('\n'),
                'timetable-lifehub.csv'
              )
            }
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
        </div>
      </div>
    );
  }

  if (toolId === 'study-planner') {
    const completed = tasks.filter((t) => t.done).length;
    const totalMinutes = tasks.filter((t) => !t.done).reduce((s, t) => s + t.minutes, 0);

    return (
      <div className="space-y-5 max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-sm">
          <div>
            Progress: <strong className="font-mono tabular-nums">{completed}/{tasks.length}</strong> tasks completed
          </div>
          <div className="font-mono tabular-nums text-blue-600 dark:text-blue-400">
            {totalMinutes} mins remaining
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!stSubj.trim() || !stTopic.trim()) return;
            saveTasks([
              {
                id: String(Date.now()),
                subject: stSubj.trim(),
                topic: stTopic.trim(),
                dueDate: stDue,
                minutes: Math.max(5, stMins),
                done: false,
              },
              ...tasks,
            ]);
            setStTopic('');
          }}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid gap-3 sm:grid-cols-12 items-end"
        >
          <input
            type="text"
            required
            placeholder="Subject"
            value={stSubj}
            onChange={(e) => setStSubj(e.target.value)}
            className="sm:col-span-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
          />
          <input
            type="text"
            required
            placeholder="Topic / Chapter"
            value={stTopic}
            onChange={(e) => setStTopic(e.target.value)}
            className="sm:col-span-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
          />
          <input
            type="date"
            value={stDue}
            onChange={(e) => setStDue(e.target.value)}
            className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs"
          />
          <input
            type="number"
            min={5}
            step={5}
            value={stMins}
            onChange={(e) => setStMins(Number(e.target.value) || 15)}
            className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs font-mono"
          />
          <button
            type="submit"
            className="sm:col-span-1 rounded-lg bg-blue-600 py-2 text-white flex items-center justify-center"
            aria-label="Add study session"
          >
            <Plus className="h-4 w-4" />
          </button>
        </form>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {tasks.map((task) => (
            <div key={task.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <button
                type="button"
                onClick={() =>
                  saveTasks(tasks.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)))
                }
                className="flex items-center gap-3 text-left flex-1 min-w-0"
              >
                <span
                  className={`h-5 w-5 rounded border flex items-center justify-center shrink-0 ${
                    task.done
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {task.done && <Check className="h-3.5 w-3.5" />}
                </span>
                <div className="min-w-0">
                  <div className={`font-medium truncate ${task.done ? 'line-through text-slate-400' : ''}`}>
                    {task.subject}: {task.topic}
                  </div>
                  <div className="text-xs text-slate-500 font-mono tabular-nums">
                    Due {formatIntlDate(task.dueDate, dateFormat)} · {task.minutes}m
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => saveTasks(tasks.filter((t) => t.id !== task.id))}
                className="text-rose-600 p-1"
                aria-label="Delete study task"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() =>
            downloadText(
              ['Subject,Topic,DueDate,Minutes,Completed', ...tasks.map((t) => `"${t.subject}","${t.topic}",${t.dueDate},${t.minutes},${t.done}`)].join('\n'),
              'study-plan.csv'
            )
          }
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Download className="h-4 w-4" /> Export Study Plan CSV
        </button>
      </div>
    );
  }

  // Exam Countdown
  return (
    <div className="space-y-5 max-w-3xl">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!exSubj.trim()) return;
          saveExams([...exams, { id: String(Date.now()), subject: exSubj.trim(), dateTime: exDate }]);
          setExSubj('');
        }}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid gap-3 sm:grid-cols-12 items-end"
      >
        <label className="sm:col-span-6 block text-xs">
          <span>Exam Name</span>
          <input
            type="text"
            required
            value={exSubj}
            onChange={(e) => setExSubj(e.target.value)}
            placeholder="e.g. Organic Chemistry Midterm"
            className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
          />
        </label>
        <label className="sm:col-span-4 block text-xs">
          <span>Exam Date & Time</span>
          <input
            type="datetime-local"
            required
            value={exDate}
            onChange={(e) => setExDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
          />
        </label>
        <button
          type="submit"
          className="sm:col-span-2 rounded-lg bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          Add Exam
        </button>
      </form>

      <div className="grid gap-4 sm:grid-cols-2">
        {exams.map((ex) => {
          const target = new Date(ex.dateTime).getTime();
          const diff = Math.max(0, target - nowMs);
          const days = Math.floor(diff / 86400000);
          const hrs = Math.floor((diff % 86400000) / 3600000);
          const mins = Math.floor((diff % 3600000) / 60000);
          const secs = Math.floor((diff % 60000) / 1000);

          return (
            <div
              key={ex.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold">{ex.subject}</h3>
                  <div className="text-xs text-slate-500">
                    {formatIntlDate(ex.dateTime, dateFormat)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => saveExams(exams.filter((x) => x.id !== ex.id))}
                  className="text-rose-600 p-1"
                  aria-label="Delete exam"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              {diff === 0 ? (
                <div className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                  Exam time reached!
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2 text-center font-mono tabular-nums">
                  {[
                    { label: 'Days', val: days },
                    { label: 'Hrs', val: hrs },
                    { label: 'Min', val: mins },
                    { label: 'Sec', val: secs },
                  ].map((u) => (
                    <div
                      key={u.label}
                      className="rounded-xl bg-slate-50 dark:bg-slate-800 py-2.5"
                    >
                      <div className="text-xl font-bold text-blue-600 dark:text-blue-400">
                        {String(u.val).padStart(2, '0')}
                      </div>
                      <div className="text-[10px] text-slate-500">{u.label}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
