import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkCheck,
  Check,
  Download,
  FileSpreadsheet,
  FileText,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import type { ChecklistItem, ChecklistRecord } from '../../../types/career';
import { computeChecklistProgress, formatChecklistText } from '../../../utils/careerEngines';
import {
  downloadCareerCsv,
  downloadCareerPdf,
  downloadCareerText,
  getTodayLocalIso,
  packCareerEnvelope,
  sanitizeCareerId,
  unpackCareerRecords,
} from '../../../utils/careerStorage';

const BUILTIN_TEMPLATES: Array<{
  title: string;
  category: string;
  items: string[];
}> = [
  {
    title: 'Job Interview Preparation',
    category: 'Career',
    items: [
      'Research company mission, products & recent announcements',
      'Prepare 3 STAR achievement stories matching the job description',
      'Prepare 4 thoughtful questions for the interviewer',
      'Print or export updated PDF copy of CV',
      'Test audio, camera & quiet lighting (if remote)',
    ],
  },
  {
    title: 'Project Launch Readiness',
    category: 'Work',
    items: [
      'Verify final requirements & stakeholder sign-off',
      'Run end-to-end QA checklist across mobile and desktop',
      'Prepare launch announcement & documentation',
      'Confirm monitoring and rollback plan',
    ],
  },
  {
    title: 'Travel Packing Checklist',
    category: 'Travel',
    items: [
      'Passport / ID & boarding passes',
      'Phone charger, power bank & adapter',
      'Laptop & work essentials',
      'Medications & toiletries',
      'Weather-appropriate outfits',
    ],
  },
  {
    title: 'Event Coordination Checklist',
    category: 'Events',
    items: [
      'Confirm venue booking & seating capacity',
      'Send calendar invitations & final schedule',
      'Check microphones, projector & Wi-Fi',
      'Prepare attendee sign-in list',
    ],
  },
];

export const TaskChecklistTool: React.FC = () => {
  const { careerItems, saveCareerItem, deleteCareerItem } = useWorkspace();
  const todayIso = getTodayLocalIso();

  const checklists = useMemo<ChecklistRecord[]>(
    () =>
      unpackCareerRecords<ChecklistRecord>(careerItems, 'checklist', (parsed, env) => ({
        id: env.id,
        title: String(parsed.title || env.title || 'Checklist'),
        description: String(parsed.description || ''),
        category: String(parsed.category || 'General'),
        isTemplate: Boolean(parsed.isTemplate),
        items: Array.isArray(parsed.items) ? parsed.items : [],
        createdAt: env.createdAt,
        updatedAt: env.updatedAt,
      })),
    [careerItems]
  );

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Work');
  const [newItemText, setNewItemText] = useState('');

  const activeList = useMemo(
    () => checklists.find((c) => c.id === selectedId) || checklists[0] || null,
    [checklists, selectedId]
  );

  const customTemplates = useMemo(
    () => checklists.filter((c) => c.isTemplate),
    [checklists]
  );

  const persistChecklist = async (cl: ChecklistRecord) => {
    const { percent } = computeChecklistProgress(cl);
    const saved = await saveCareerItem(
      packCareerEnvelope({
        id: cl.id,
        toolType: 'checklist',
        title: cl.title,
        status: cl.isTemplate ? 'template' : percent === 100 && cl.items.length > 0 ? 'completed' : 'active',
        progress: percent,
        payload: cl,
        createdAt: cl.createdAt,
      })
    );
    return saved.id;
  };

  const createChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const now = Date.now();
    const id = sanitizeCareerId(`chk_${now}_${Math.random().toString(36).slice(2, 6)}`, 'checklist');
    const rec: ChecklistRecord = {
      id,
      title: newTitle.trim(),
      description: '',
      category: newCategory,
      isTemplate: false,
      items: [],
      createdAt: now,
      updatedAt: now,
    };
    const savedId = await persistChecklist(rec);
    setSelectedId(savedId);
    setNewTitle('');
  };

  const createFromTemplate = async (tpl: {
    title: string;
    category: string;
    items: string[];
  }) => {
    const now = Date.now();
    const id = sanitizeCareerId(`chk_${now}_${Math.random().toString(36).slice(2, 6)}`, 'checklist');
    const rec: ChecklistRecord = {
      id,
      title: tpl.title,
      description: `Created from ${tpl.title} template`,
      category: tpl.category,
      isTemplate: false,
      items: tpl.items.map((text, idx) => ({
        id: `ci_${now}_${idx}`,
        text,
        completed: false,
      })),
      createdAt: now,
      updatedAt: now,
    };
    const savedId = await persistChecklist(rec);
    setSelectedId(savedId);
  };

  const addItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeList || !newItemText.trim()) return;
    const nextItem: ChecklistItem = {
      id: `ci_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      text: newItemText.trim(),
      completed: false,
    };
    await persistChecklist({ ...activeList, items: [...activeList.items, nextItem] });
    setNewItemText('');
  };

  const moveItem = async (idx: number, dir: -1 | 1) => {
    if (!activeList) return;
    const next = [...activeList.items];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    await persistChecklist({ ...activeList, items: next });
  };

  const activeStats = activeList ? computeChecklistProgress(activeList) : { done: 0, total: 0, percent: 0 };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left Sidebar: Create Checklist + Saved Checklists + Starter Templates */}
        <div className="lg:col-span-4 space-y-4 no-print">
          <form
            onSubmit={createChecklist}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Create Custom Checklist
            </h3>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Checklist Name *"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
            />
            <div className="flex gap-2">
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs font-semibold"
              >
                {['Work', 'Career', 'Travel', 'Events', 'Personal', 'Launch'].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" /> Create
              </button>
            </div>
          </form>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Your Checklists ({checklists.length})
            </h3>
            {checklists.length === 0 ? (
              <p className="text-xs text-slate-500">
                Create a checklist above or launch one from a starter template below.
              </p>
            ) : (
              <div className="space-y-2">
                {checklists.map((cl) => {
                  const st = computeChecklistProgress(cl);
                  return (
                    <div
                      key={cl.id}
                      className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${
                        activeList?.id === cl.id
                          ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedId(cl.id)}
                        className="text-left min-w-0 flex-1"
                      >
                        <div className="text-xs font-bold truncate flex items-center gap-1.5">
                          <span>{cl.title}</span>
                          {cl.isTemplate && (
                            <span className="rounded bg-blue-100 dark:bg-blue-950 px-1.5 py-0.5 text-[10px] text-blue-700 dark:text-blue-300">
                              Template
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {cl.category} · {st.done}/{st.total} ({st.percent}%)
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCareerItem(cl.id)}
                        aria-label={`Delete ${cl.title}`}
                        className="p-1 text-rose-600 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Reusable Templates
            </h3>
            <div className="space-y-1.5">
              {BUILTIN_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.title}
                  type="button"
                  onClick={() => createFromTemplate(tpl)}
                  className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs hover:border-blue-500 transition flex items-center justify-between"
                >
                  <span className="font-semibold">{tpl.title}</span>
                  <span className="text-[11px] text-blue-600 dark:text-blue-400">
                    Use ({tpl.items.length})
                  </span>
                </button>
              ))}
              {customTemplates.map((ct) => (
                <button
                  key={`reuse-${ct.id}`}
                  type="button"
                  onClick={() =>
                    createFromTemplate({
                      title: `${ct.title} (Copy)`,
                      category: ct.category,
                      items: ct.items.map((i) => i.text),
                    })
                  }
                  className="w-full text-left rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 px-3 py-2 text-xs hover:border-blue-500 transition flex items-center justify-between"
                >
                  <span className="font-semibold truncate">{ct.title}</span>
                  <span className="text-[11px] text-blue-600 dark:text-blue-400 shrink-0">
                    Duplicate
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Workspace: Active Checklist Items & Export */}
        <div className="lg:col-span-8">
          {!activeList ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center text-sm text-slate-500">
              Select a checklist or launch a starter template from the left to begin checking off steps.
            </div>
          ) : (
            <div className="print-sheet rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="space-y-1 flex-1 min-w-[200px]">
                  <input
                    type="text"
                    value={activeList.title}
                    onChange={(e) => persistChecklist({ ...activeList, title: e.target.value })}
                    className="w-full bg-transparent font-display text-xl font-bold text-slate-900 dark:text-white focus:outline-none focus:underline"
                  />
                  <div className="text-xs text-slate-500 tabular-nums">
                    {activeList.category} · {activeStats.done} of {activeStats.total} completed (
                    {activeStats.percent}%)
                  </div>
                </div>

                <div className="no-print flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      persistChecklist({ ...activeList, isTemplate: !activeList.isTemplate })
                    }
                    className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold ${
                      activeList.isTemplate
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <BookmarkCheck className="h-3.5 w-3.5" />
                    {activeList.isTemplate ? 'Saved Template' : 'Save as Template'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      persistChecklist({
                        ...activeList,
                        items: activeList.items.map((i) => ({ ...i, completed: false })),
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:border-blue-500"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Uncheck All
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadCareerCsv(
                        ['Checklist', 'Item', 'Completed'],
                        activeList.items.map((i) => [
                          activeList.title,
                          i.text,
                          i.completed ? 'Yes' : 'No',
                        ]),
                        `checklist-${todayIso}.csv`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs font-semibold hover:border-blue-500"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" /> CSV
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadCareerText(
                        formatChecklistText(activeList),
                        `${activeList.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs font-semibold hover:border-blue-500"
                  >
                    <FileText className="h-3.5 w-3.5" /> .TXT
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadCareerPdf(
                        activeList.title,
                        formatChecklistText(activeList),
                        `${activeList.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs font-semibold hover:border-blue-500"
                  >
                    <Download className="h-3.5 w-3.5" /> PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs font-semibold hover:border-blue-500"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print
                  </button>
                </div>
              </div>

              <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    activeStats.percent === 100 && activeStats.total > 0
                      ? 'bg-emerald-500'
                      : 'bg-blue-600'
                  }`}
                  style={{ width: `${activeStats.percent}%` }}
                />
              </div>

              <form onSubmit={addItem} className="no-print flex gap-2">
                <input
                  type="text"
                  value={newItemText}
                  onChange={(e) => setNewItemText(e.target.value)}
                  placeholder="Add a checklist item…"
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Plus className="h-4 w-4" /> Add Item
                </button>
              </form>

              {activeList.items.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  No items yet. Add your first checklist step above.
                </p>
              ) : (
                <div className="space-y-2">
                  {activeList.items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          persistChecklist({
                            ...activeList,
                            items: activeList.items.map((x) =>
                              x.id === item.id ? { ...x, completed: !x.completed } : x
                            ),
                          })
                        }
                        className="flex items-center gap-3 text-left min-w-0 flex-1"
                      >
                        <span
                          className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 ${
                            item.completed
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {item.completed && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <span
                          className={`text-sm ${
                            item.completed ? 'line-through text-slate-400' : ''
                          }`}
                        >
                          {item.text}
                        </span>
                      </button>

                      <div className="no-print flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveItem(idx, -1)}
                          aria-label="Move item up"
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === activeList.items.length - 1}
                          onClick={() => moveItem(idx, 1)}
                          aria-label="Move item down"
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            persistChecklist({
                              ...activeList,
                              items: activeList.items.filter((x) => x.id !== item.id),
                            })
                          }
                          aria-label={`Delete ${item.text}`}
                          className="p-1 text-rose-600 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
