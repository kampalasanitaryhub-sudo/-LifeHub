import React, { useEffect, useMemo, useState } from 'react';
import { AlarmClock, CheckSquare, Edit3, Plus, Square, Trash2, X } from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { computeExamCountdownParts } from '../../../utils/studyEngines';
import type { ExamMilestone, StudyExamItem } from '../../../types/study';

function defaultFutureExamIso(): string {
  const d = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}T09:00`;
}

export const ExamCountdownTool: React.FC = () => {
  const { studyExams, saveStudyExam, deleteStudyExam } = useWorkspace();
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [examName, setExamName] = useState('');
  const [subject, setSubject] = useState('');
  const [examDateTime, setExamDateTime] = useState(defaultFutureExamIso);
  const [notes, setNotes] = useState('');
  const [milestoneInput, setMilestoneInput] = useState('');
  const [draftMilestones, setDraftMilestones] = useState<ExamMilestone[]>([]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const sortedExams = useMemo(() => {
    return [...studyExams].sort((a, b) => {
      const ta = new Date(a.examDateTime).getTime() || 0;
      const tb = new Date(b.examDateTime).getTime() || 0;
      return ta - tb;
    });
  }, [studyExams]);

  const resetForm = () => {
    setEditingId(null);
    setExamName('');
    setSubject('');
    setExamDateTime(defaultFutureExamIso());
    setNotes('');
    setMilestoneInput('');
    setDraftMilestones([]);
  };

  const addMilestone = () => {
    if (!milestoneInput.trim()) return;
    setDraftMilestones((prev) => [
      ...prev,
      { id: `ms_${Date.now()}_${prev.length}`, title: milestoneInput.trim(), done: false },
    ]);
    setMilestoneInput('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examName.trim() || !examDateTime) return;
    await saveStudyExam({
      id: editingId || `exam_${Date.now()}`,
      examName: examName.trim(),
      subject: subject.trim() || 'General',
      examDateTime,
      milestones: draftMilestones,
      notes: notes.trim(),
    });
    resetForm();
  };

  const handleToggleMilestone = async (exam: StudyExamItem, milestoneId: string) => {
    await saveStudyExam({
      ...exam,
      milestones: exam.milestones.map((m) =>
        m.id === milestoneId ? { ...m, done: !m.done } : m
      ),
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      {/* Add / Edit Exam Form */}
      <form
        onSubmit={handleSave}
        className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            {editingId ? 'Edit Exam' : 'Add Exam Countdown'}
          </h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs text-blue-600 hover:underline">
              Cancel
            </button>
          )}
        </div>

        <label className="block">
          <span className="text-xs font-medium text-slate-500">Exam Name</span>
          <input
            type="text"
            required
            value={examName}
            onChange={(e) => setExamName(e.target.value)}
            placeholder="e.g. Final Mathematics Paper 1"
            className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-slate-500">Subject</span>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g. Mathematics"
            className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-slate-500">Exam Date & Local Time</span>
          <input
            type="datetime-local"
            required
            value={examDateTime}
            onChange={(e) => setExamDateTime(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
          />
        </label>

        <div className="space-y-2 pt-1">
          <span className="text-xs font-medium text-slate-500">Revision Milestones</span>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={milestoneInput}
              onChange={(e) => setMilestoneInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addMilestone();
                }
              }}
              placeholder="e.g. Finish Past Paper 2024"
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={addMilestone}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:border-blue-500"
            >
              Add
            </button>
          </div>
          {draftMilestones.length > 0 && (
            <div className="space-y-1">
              {draftMilestones.map((ms) => (
                <div
                  key={ms.id}
                  className="flex items-center justify-between text-xs bg-slate-50 dark:bg-slate-950 rounded-lg px-2.5 py-1.5"
                >
                  <span className="truncate">{ms.title}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftMilestones((prev) => prev.filter((x) => x.id !== ms.id))
                    }
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <label className="block">
          <span className="text-xs font-medium text-slate-500">Exam Venue / Notes</span>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Hall B, bring scientific calculator…"
            className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
          />
        </label>

        <button
          type="submit"
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-3.5 w-3.5" />
          {editingId ? 'Save Exam Updates' : 'Save Exam Countdown'}
        </button>
      </form>

      {/* Live Countdown Cards */}
      <div className="lg:col-span-8 space-y-4">
        {sortedExams.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
            <AlarmClock className="h-7 w-7 text-blue-600 dark:text-blue-400 mx-auto" />
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              No exams scheduled yet
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Add an upcoming exam on the left to start a live days, hours, minutes, and seconds countdown with revision milestones.
            </p>
          </div>
        ) : (
          sortedExams.map((exam) => {
            const cd = computeExamCountdownParts(exam.examDateTime, nowMs);
            const doneMs = exam.milestones.filter((m) => m.done).length;

            return (
              <div
                key={exam.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                      {exam.subject} · {exam.examDateTime.replace('T', ' ')}
                    </div>
                    <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                      {exam.examName}
                    </h3>
                    {exam.notes && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">{exam.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(exam.id);
                        setExamName(exam.examName);
                        setSubject(exam.subject);
                        setExamDateTime(exam.examDateTime);
                        setNotes(exam.notes);
                        setDraftMilestones(exam.milestones || []);
                      }}
                      aria-label="Edit exam"
                      className="p-2 rounded-lg text-slate-500 hover:text-blue-600"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteStudyExam(exam.id)}
                      aria-label="Delete exam"
                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {cd.isPast ? (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs font-semibold text-slate-500">
                    Scheduled exam date has passed.
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-2.5 text-center">
                    {[
                      ['Days', cd.days],
                      ['Hours', cd.hours],
                      ['Minutes', cd.minutes],
                      ['Seconds', cd.seconds],
                    ].map(([label, val]) => (
                      <div
                        key={String(label)}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 py-3 px-2"
                      >
                        <div className="font-mono text-2xl sm:text-3xl font-extrabold text-blue-600 dark:text-blue-400 tabular-nums">
                          {String(val).padStart(2, '0')}
                        </div>
                        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                          {label}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {exam.milestones.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-semibold">Revision Checklist</span>
                      <span className="font-mono tabular-nums">
                        {doneMs} / {exam.milestones.length} complete
                      </span>
                    </div>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {exam.milestones.map((ms) => (
                        <button
                          key={ms.id}
                          type="button"
                          onClick={() => handleToggleMilestone(exam, ms.id)}
                          className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-left text-xs"
                        >
                          {ms.done ? (
                            <CheckSquare className="h-4 w-4 text-emerald-600 shrink-0" />
                          ) : (
                            <Square className="h-4 w-4 text-slate-400 shrink-0" />
                          )}
                          <span className={ms.done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}>
                            {ms.title}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
