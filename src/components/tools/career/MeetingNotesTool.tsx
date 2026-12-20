import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import type { MeetingActionItem, MeetingNotesRecord } from '../../../types/career';
import { formatMeetingMinutesText } from '../../../utils/careerEngines';
import {
  copyCareerText,
  downloadCareerCsv,
  downloadCareerPdf,
  downloadCareerText,
  getTodayLocalIso,
  packCareerEnvelope,
  sanitizeCareerId,
  unpackCareerRecords,
} from '../../../utils/careerStorage';
import { consumePendingCareerItemLaunch } from '../../../utils/workspaceStorage';

function createEmptyMeeting(todayIso: string): MeetingNotesRecord {
  return {
    id: `mtg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: '',
    dateKey: todayIso,
    time: '10:00',
    location: '',
    participants: [],
    discussionPoints: [],
    decisions: [],
    actionItems: [],
    summaryNotes: '',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export const MeetingNotesTool: React.FC = () => {
  const { careerItems, saveCareerItem, deleteCareerItem, user } = useWorkspace();
  const todayIso = getTodayLocalIso();

  const savedMeetings = useMemo<MeetingNotesRecord[]>(
    () =>
      unpackCareerRecords<MeetingNotesRecord>(careerItems, 'meeting', (parsed, env) => ({
        id: env.id,
        title: String(parsed.title || env.title || 'Untitled Meeting'),
        dateKey: String(parsed.dateKey || env.dateKey || todayIso),
        time: String(parsed.time || ''),
        location: String(parsed.location || ''),
        participants: Array.isArray(parsed.participants) ? parsed.participants : [],
        discussionPoints: Array.isArray(parsed.discussionPoints) ? parsed.discussionPoints : [],
        decisions: Array.isArray(parsed.decisions) ? parsed.decisions : [],
        actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems : [],
        summaryNotes: String(parsed.summaryNotes || ''),
        createdAt: env.createdAt,
        updatedAt: env.updatedAt,
      })),
    [careerItems, todayIso]
  );

  const [meeting, setMeeting] = useState<MeetingNotesRecord>(() => createEmptyMeeting(todayIso));
  const [participantInput, setParticipantInput] = useState('');
  const [discussionInput, setDiscussionInput] = useState('');
  const [decisionInput, setDecisionInput] = useState('');
  const [actionTask, setActionTask] = useState('');
  const [actionAssignee, setActionAssignee] = useState('');
  const [actionDeadline, setActionDeadline] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const pendingLaunchIdRef = useRef<string | null>(consumePendingCareerItemLaunch('meeting'));

  useEffect(() => {
    const targetId = pendingLaunchIdRef.current;
    if (!targetId) return;
    const match = savedMeetings.find((m) => m.id === targetId);
    if (!match) return;
    pendingLaunchIdRef.current = null;
    setMeeting(match);
    setStatusMsg(`Loaded "${match.title}" from Workspace.`);
  }, [savedMeetings]);

  const handleSaveMeeting = async () => {
    if (!meeting.title.trim()) {
      setErrorMsg('Please enter a Meeting Title before saving.');
      return;
    }
    const cleanId = sanitizeCareerId(meeting.id, 'meeting');
    const doneActions = meeting.actionItems.filter((a) => a.completed).length;
    const pct =
      meeting.actionItems.length > 0
        ? Math.round((doneActions / meeting.actionItems.length) * 100)
        : 100;

    const saved = await saveCareerItem(
      packCareerEnvelope({
        id: cleanId,
        toolType: 'meeting',
        title: meeting.title.trim(),
        status: meeting.actionItems.some((a) => !a.completed) ? 'follow-up' : 'completed',
        dateKey: /^\d{4}-\d{2}-\d{2}$/.test(meeting.dateKey) ? meeting.dateKey : '',
        progress: pct,
        payload: { ...meeting, id: cleanId, title: meeting.title.trim() },
        createdAt: meeting.createdAt,
      })
    );
    setMeeting((prev) => ({ ...prev, id: saved.id }));
    setErrorMsg(null);
    setStatusMsg(
      user && user.emailVerified
        ? `Saved "${meeting.title.trim()}" to cloud.`
        : `Saved "${meeting.title.trim()}" locally.`
    );
  };

  const addActionItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionTask.trim()) return;
    const item: MeetingActionItem = {
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      task: actionTask.trim(),
      assignee: actionAssignee.trim() || 'Unassigned',
      deadline: actionDeadline,
      completed: false,
    };
    setMeeting((prev) => ({ ...prev, actionItems: [...prev.actionItems, item] }));
    setActionTask('');
    setActionAssignee('');
    setActionDeadline('');
  };

  const formattedText = useMemo(() => formatMeetingMinutesText(meeting), [meeting]);

  const filteredSaved = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return savedMeetings;
    return savedMeetings.filter((m) =>
      `${m.title} ${m.participants.join(' ')} ${m.discussionPoints.join(' ')} ${m.decisions.join(' ')}`
        .toLowerCase()
        .includes(q)
    );
  }, [savedMeetings, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left: Structured Meeting Editor */}
        <div className="lg:col-span-7 min-w-0 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Meeting Details
              </h3>
              <button
                type="button"
                onClick={() => {
                  setMeeting(createEmptyMeeting(todayIso));
                  setStatusMsg(null);
                  setErrorMsg(null);
                }}
                className="no-print inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold hover:border-blue-500"
              >
                <RotateCcw className="h-3 w-3" /> New Meeting
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-12">
              <input
                type="text"
                value={meeting.title}
                onChange={(e) => setMeeting((m) => ({ ...m, title: e.target.value }))}
                placeholder="Meeting Title (e.g. Weekly Operations Sync) *"
                className="sm:col-span-6 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={meeting.dateKey}
                onChange={(e) => setMeeting((m) => ({ ...m, dateKey: e.target.value }))}
                className="sm:col-span-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs font-mono"
              />
              <input
                type="time"
                value={meeting.time}
                onChange={(e) => setMeeting((m) => ({ ...m, time: e.target.value }))}
                className="sm:col-span-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs font-mono"
              />
              <input
                type="text"
                value={meeting.location}
                onChange={(e) => setMeeting((m) => ({ ...m, location: e.target.value }))}
                placeholder="Location / Video Link (optional)"
                className="sm:col-span-12 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
            </div>

            {/* Participants */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <Users className="h-3.5 w-3.5 text-blue-500" />
                <span>Participants ({meeting.participants.length})</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {meeting.participants.map((p, i) => (
                  <span
                    key={`${p}-${i}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium"
                  >
                    {p}
                    <button
                      type="button"
                      onClick={() =>
                        setMeeting((m) => ({
                          ...m,
                          participants: m.participants.filter((_, idx) => idx !== i),
                        }))
                      }
                      aria-label={`Remove participant ${p}`}
                      className="no-print text-slate-400 hover:text-rose-500"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="no-print flex gap-2">
                <input
                  type="text"
                  value={participantInput}
                  onChange={(e) => setParticipantInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && participantInput.trim()) {
                      e.preventDefault();
                      setMeeting((m) => ({
                        ...m,
                        participants: [...m.participants, participantInput.trim()],
                      }));
                      setParticipantInput('');
                    }
                  }}
                  placeholder="Add participant name…"
                  className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!participantInput.trim()) return;
                    setMeeting((m) => ({
                      ...m,
                      participants: [...m.participants, participantInput.trim()],
                    }));
                    setParticipantInput('');
                  }}
                  className="rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Add
                </button>
              </div>
            </div>
          </div>

          {/* Discussion Points & Decisions */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Discussion Points ({meeting.discussionPoints.length})
              </h4>
              <ul className="space-y-1.5 text-xs">
                {meeting.discussionPoints.map((pt, idx) => (
                  <li
                    key={idx}
                    className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 px-2.5 py-2"
                  >
                    <span>
                      {idx + 1}. {pt}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setMeeting((m) => ({
                          ...m,
                          discussionPoints: m.discussionPoints.filter((_, i) => i !== idx),
                        }))
                      }
                      className="no-print text-rose-500 shrink-0"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="no-print flex gap-1.5">
                <input
                  type="text"
                  value={discussionInput}
                  onChange={(e) => setDiscussionInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && discussionInput.trim()) {
                      e.preventDefault();
                      setMeeting((m) => ({
                        ...m,
                        discussionPoints: [...m.discussionPoints, discussionInput.trim()],
                      }));
                      setDiscussionInput('');
                    }
                  }}
                  placeholder="Add discussion point…"
                  className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!discussionInput.trim()) return;
                    setMeeting((m) => ({
                      ...m,
                      discussionPoints: [...m.discussionPoints, discussionInput.trim()],
                    }));
                    setDiscussionInput('');
                  }}
                  className="rounded-lg bg-blue-600 px-2.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Decisions Agreed ({meeting.decisions.length})
              </h4>
              <ul className="space-y-1.5 text-xs">
                {meeting.decisions.map((dec, idx) => (
                  <li
                    key={idx}
                    className="flex items-start justify-between gap-2 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/30 px-2.5 py-2"
                  >
                    <span>
                      {idx + 1}. {dec}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setMeeting((m) => ({
                          ...m,
                          decisions: m.decisions.filter((_, i) => i !== idx),
                        }))
                      }
                      className="no-print text-rose-500 shrink-0"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="no-print flex gap-1.5">
                <input
                  type="text"
                  value={decisionInput}
                  onChange={(e) => setDecisionInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && decisionInput.trim()) {
                      e.preventDefault();
                      setMeeting((m) => ({
                        ...m,
                        decisions: [...m.decisions, decisionInput.trim()],
                      }));
                      setDecisionInput('');
                    }
                  }}
                  placeholder="Add decision…"
                  className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!decisionInput.trim()) return;
                    setMeeting((m) => ({
                      ...m,
                      decisions: [...m.decisions, decisionInput.trim()],
                    }));
                    setDecisionInput('');
                  }}
                  className="rounded-lg bg-blue-600 px-2.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Action Items */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Action Items &amp; Owners ({meeting.actionItems.length})
            </h4>

            <form onSubmit={addActionItem} className="no-print grid gap-2 sm:grid-cols-12">
              <input
                type="text"
                value={actionTask}
                onChange={(e) => setActionTask(e.target.value)}
                placeholder="Follow-up action item…"
                className="sm:col-span-5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs"
              />
              <input
                type="text"
                value={actionAssignee}
                onChange={(e) => setActionAssignee(e.target.value)}
                placeholder="Assigned to"
                list="meeting-participants-list"
                className="sm:col-span-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs"
              />
              <datalist id="meeting-participants-list">
                {meeting.participants.map((p, idx) => (
                  <option key={idx} value={p} />
                ))}
              </datalist>
              <input
                type="date"
                value={actionDeadline}
                onChange={(e) => setActionDeadline(e.target.value)}
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-2 text-xs font-mono"
              />
              <button
                type="submit"
                className="sm:col-span-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Add Item
              </button>
            </form>

            {meeting.actionItems.length > 0 && (
              <div className="space-y-2">
                {meeting.actionItems.map((ai) => (
                  <div
                    key={ai.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3 py-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setMeeting((m) => ({
                          ...m,
                          actionItems: m.actionItems.map((x) =>
                            x.id === ai.id ? { ...x, completed: !x.completed } : x
                          ),
                        }))
                      }
                      className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                    >
                      <span
                        className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 ${
                          ai.completed
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {ai.completed && <Check className="h-3 w-3" />}
                      </span>
                      <span className={ai.completed ? 'line-through text-slate-400' : 'font-semibold'}>
                        {ai.task}
                      </span>
                      <span className="text-slate-500 shrink-0">
                        — {ai.assignee}
                        {ai.deadline ? ` (${ai.deadline})` : ''}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setMeeting((m) => ({
                          ...m,
                          actionItems: m.actionItems.filter((x) => x.id !== ai.id),
                        }))
                      }
                      className="no-print text-rose-500 p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <textarea
              rows={3}
              value={meeting.summaryNotes}
              onChange={(e) => setMeeting((m) => ({ ...m, summaryNotes: e.target.value }))}
              placeholder="Additional summary or next meeting agenda…"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 text-xs"
            />
          </div>
        </div>

        {/* Right: Actions, Minutes Preview & Saved Meetings History */}
        <div className="lg:col-span-5 min-w-0 space-y-4">
          <div className="no-print flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSaveMeeting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Save className="h-3.5 w-3.5" /> Save Minutes
            </button>
            <button
              type="button"
              onClick={async () => {
                if (await copyCareerText(formattedText)) {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1600);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-xs font-semibold hover:border-blue-500"
            >
              <Copy className="h-3.5 w-3.5" /> {copied ? 'Copied!' : 'Copy'}
            </button>
            <button
              type="button"
              onClick={() =>
                downloadCareerPdf(
                  meeting.title || 'Meeting Minutes',
                  formattedText,
                  `meeting-notes-${meeting.dateKey || todayIso}.pdf`
                )
              }
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-xs font-semibold hover:border-blue-500"
            >
              <Download className="h-3.5 w-3.5" /> PDF
            </button>
            <button
              type="button"
              onClick={() =>
                downloadCareerCsv(
                  ['Action Item', 'Assignee', 'Deadline', 'Status'],
                  meeting.actionItems.map((a) => [
                    a.task,
                    a.assignee,
                    a.deadline,
                    a.completed ? 'Done' : 'Open',
                  ]),
                  `meeting-actions-${meeting.dateKey || todayIso}.csv`
                )
              }
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-xs font-semibold hover:border-blue-500"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
            </button>
            <button
              type="button"
              onClick={() =>
                downloadCareerText(formattedText, `meeting-notes-${meeting.dateKey || todayIso}.txt`)
              }
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-xs font-semibold hover:border-blue-500"
            >
              <FileText className="h-3.5 w-3.5" /> .TXT
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-xs font-semibold hover:border-blue-500"
            >
              <Printer className="h-3.5 w-3.5" /> Print
            </button>
          </div>

          {statusMsg && (
            <div className="no-print flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2 text-xs text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="no-print rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2 text-xs text-rose-800 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          <div className="print-sheet rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Formatted Minutes Preview
            </div>
            <pre className="whitespace-pre-wrap break-words overflow-x-auto text-xs leading-relaxed text-slate-800 dark:text-slate-200 font-sans">
              {formattedText}
            </pre>
          </div>

          <div className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                <FolderOpen className="h-4 w-4 text-blue-500" />
                <span>Saved Meetings ({savedMeetings.length})</span>
              </div>
            </div>
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search past meetings…"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-3 py-1.5 text-xs"
              />
            </div>

            {filteredSaved.length === 0 ? (
              <p className="text-xs text-slate-500">No saved meetings found.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {filteredSaved.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${
                      meeting.id === item.id
                        ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setMeeting(item);
                        setStatusMsg(`Loaded "${item.title}".`);
                      }}
                      className="text-left min-w-0 flex-1"
                    >
                      <div className="text-xs font-bold truncate">{item.title}</div>
                      <div className="text-[11px] text-slate-500">
                        {item.dateKey} · {item.actionItems.length} action items
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCareerItem(item.id)}
                      aria-label={`Delete ${item.title}`}
                      className="p-1 text-rose-600 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
