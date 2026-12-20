import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  FileText,
  FolderOpen,
  Printer,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import type {
  ApplicationLetterInput,
  LetterStyle,
  SavedApplicationLetter,
} from '../../../types/career';
import { evaluateLetterInputs, generateApplicationLetter } from '../../../utils/careerEngines';
import {
  copyCareerText,
  downloadCareerPdf,
  downloadCareerText,
  getTodayLocalIso,
  packCareerEnvelope,
  sanitizeCareerId,
  unpackCareerRecords,
} from '../../../utils/careerStorage';
import { consumePendingCareerItemLaunch } from '../../../utils/workspaceStorage';

const INITIAL_INPUT: ApplicationLetterInput = {
  applicantName: '',
  applicantEmail: '',
  applicantPhone: '',
  applicantLocation: '',
  employerName: '',
  employerTitle: '',
  companyName: '',
  companyAddress: '',
  jobTitle: '',
  sourceFound: '',
  skills: '',
  qualifications: '',
  experienceSummary: '',
  availability: '',
  style: 'formal',
};

const SAMPLE_INPUT: ApplicationLetterInput = {
  applicantName: 'Grace Namukasa',
  applicantEmail: 'grace.namukasa@example.com',
  applicantPhone: '+256 772 555 018',
  applicantLocation: 'Kampala',
  employerName: 'Mr. David Kato',
  employerTitle: 'Human Resources Manager',
  companyName: 'EastLink Logistics Ltd',
  companyAddress: 'Plot 14 Industrial Area, Kampala',
  jobTitle: 'Operations Coordinator',
  sourceFound: 'LinkedIn',
  skills: 'Supply Chain Coordination, Vendor Negotiation, Excel Reporting, Quality Assurance',
  qualifications: 'B.Sc. Business Administration and Google Project Management Certificate',
  experienceSummary:
    'managed daily dispatch schedules for 18 regional routes and improved on-time delivery reporting by 24%',
  availability: 'immediately for an interview and ready to start on two weeks notice',
  style: 'formal',
};

export const JobApplicationLetterTool: React.FC = () => {
  const { careerItems, saveCareerItem, deleteCareerItem, user, pendingAiHandoff, clearAiHandoff } =
    useWorkspace();

  const [input, setInput] = useState<ApplicationLetterInput>(SAMPLE_INPUT);
  const [letterText, setLetterText] = useState<string>(() =>
    generateApplicationLetter(SAMPLE_INPUT, getTodayLocalIso())
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const savedLetters = useMemo<SavedApplicationLetter[]>(
    () =>
      unpackCareerRecords<SavedApplicationLetter>(careerItems, 'letter', (parsed, env) => ({
        id: env.id,
        title: String(parsed.title || env.title || 'Application Letter'),
        input: { ...INITIAL_INPUT, ...(parsed.input || {}) },
        letterText: String(parsed.letterText || ''),
        createdAt: env.createdAt,
        updatedAt: env.updatedAt,
      })),
    [careerItems]
  );

  useEffect(() => {
    if (savedLetters.length === 0) return;
    const pendingId = consumePendingCareerItemLaunch('letter');
    if (!pendingId) return;
    const match = savedLetters.find((l) => l.id === pendingId);
    if (match) {
      setInput({ ...INITIAL_INPUT, ...match.input });
      setLetterText(match.letterText);
      setActiveId(match.id);
      setStatusMsg(`Loaded "${match.title}" from Workspace.`);
    }
  }, [savedLetters]);

  const hints = useMemo(() => evaluateLetterInputs(input), [input]);

  const updateField = <K extends keyof ApplicationLetterInput>(
    key: K,
    val: ApplicationLetterInput[K]
  ) => {
    setErrorMsg(null);
    setInput((prev) => ({ ...prev, [key]: val }));
  };

  const handleGenerate = (overrideStyle?: LetterStyle) => {
    const nextInput = overrideStyle ? { ...input, style: overrideStyle } : input;
    if (overrideStyle) setInput(nextInput);
    const nextLetter = generateApplicationLetter(nextInput, getTodayLocalIso());
    setLetterText(nextLetter);
    setStatusMsg('Generated tailored job application letter from your entered details.');
    setErrorMsg(null);
  };

  const handleSave = async () => {
    if (!letterText.trim()) {
      setErrorMsg('Generate or write your application letter before saving.');
      return;
    }
    const id = sanitizeCareerId(
      activeId || `letter_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      'letter'
    );
    const title = [input.jobTitle.trim() || 'Job Application', input.companyName.trim()]
      .filter(Boolean)
      .join(' — ');
    const record: SavedApplicationLetter = {
      id,
      title,
      input,
      letterText,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    const saved = await saveCareerItem(
      packCareerEnvelope({
        id,
        toolType: 'letter',
        title,
        status: input.style,
        dateKey: getTodayLocalIso(),
        progress: 100,
        payload: record,
      })
    );
    setActiveId(saved.id);
    setStatusMsg(
      user && user.emailVerified
        ? `Saved "${title}" to cloud workspace.`
        : `Saved "${title}" locally in this browser.`
    );
  };

  const handleCopy = async () => {
    if (await copyCareerText(letterText)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownloadPdf = async () => {
    if (!letterText.trim()) {
      setErrorMsg('Cannot download an empty letter.');
      return;
    }
    const title = input.jobTitle.trim()
      ? `Application for ${input.jobTitle.trim()}`
      : 'Job Application Letter';
    const sub = [input.applicantName.trim(), input.companyName.trim()].filter(Boolean).join(' · ');
    await downloadCareerPdf(
      title,
      letterText,
      `${(input.jobTitle || 'application-letter').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`,
      sub
    );
    setStatusMsg('Downloaded printable PDF letter.');
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Form Inputs */}
        <div className="lg:col-span-5 space-y-4 no-print">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Letter Style &amp; Quick Fill
              </span>
              <div className="flex flex-wrap gap-2">
                {pendingAiHandoff?.toolId === 'job-application-letter-maker' && (
                  <button
                    type="button"
                    onClick={() => {
                      setLetterText(pendingAiHandoff.promptText);
                      clearAiHandoff();
                      setStatusMsg('Applied LifeHub AI draft into the letter editor.');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-2.5 py-1 text-xs font-semibold text-white hover:brightness-110"
                  >
                    <Sparkles className="h-3 w-3" /> Apply AI Draft
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setInput(SAMPLE_INPUT);
                    setLetterText(generateApplicationLetter(SAMPLE_INPUT, getTodayLocalIso()));
                    setActiveId(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium hover:border-blue-500"
                >
                  <Sparkles className="h-3 w-3 text-blue-500" /> Sample
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInput(INITIAL_INPUT);
                    setLetterText('');
                    setActiveId(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium hover:text-rose-600"
                >
                  <RotateCcw className="h-3 w-3" /> Clear
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'formal', label: 'Formal' },
                  { id: 'modern', label: 'Modern' },
                  { id: 'simple', label: 'Simple' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => handleGenerate(st.id)}
                  className={`rounded-lg border py-2 text-xs font-semibold transition ${
                    input.style === st.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Your Details
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={input.applicantName}
                onChange={(e) => updateField('applicantName', e.target.value)}
                placeholder="Your Full Name *"
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
              <input
                type="email"
                value={input.applicantEmail}
                onChange={(e) => updateField('applicantEmail', e.target.value)}
                placeholder="Email"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
              <input
                type="tel"
                value={input.applicantPhone}
                onChange={(e) => updateField('applicantPhone', e.target.value)}
                placeholder="Phone"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={input.applicantLocation}
                onChange={(e) => updateField('applicantLocation', e.target.value)}
                placeholder="City / Location"
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
            </div>

            <h3 className="pt-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Employer &amp; Role Details
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={input.jobTitle}
                onChange={(e) => updateField('jobTitle', e.target.value)}
                placeholder="Target Job Title *"
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={input.companyName}
                onChange={(e) => updateField('companyName', e.target.value)}
                placeholder="Company Name *"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={input.sourceFound}
                onChange={(e) => updateField('sourceFound', e.target.value)}
                placeholder="Where job was found (e.g. LinkedIn)"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={input.employerName}
                onChange={(e) => updateField('employerName', e.target.value)}
                placeholder="Hiring Manager Name (optional)"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={input.employerTitle}
                onChange={(e) => updateField('employerTitle', e.target.value)}
                placeholder="Employer Title (optional)"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={input.companyAddress}
                onChange={(e) => updateField('companyAddress', e.target.value)}
                placeholder="Company Address (optional)"
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
            </div>

            <h3 className="pt-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Qualifications &amp; Experience (Strictly Yours)
            </h3>
            <div className="space-y-2.5">
              <input
                type="text"
                value={input.qualifications}
                onChange={(e) => updateField('qualifications', e.target.value)}
                placeholder="Degree, diploma, or certifications"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={input.skills}
                onChange={(e) => updateField('skills', e.target.value)}
                placeholder="Key skills (comma-separated)"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
              <textarea
                rows={3}
                value={input.experienceSummary}
                onChange={(e) => updateField('experienceSummary', e.target.value)}
                placeholder="Relevant past experience & factual achievements…"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={input.availability}
                onChange={(e) => updateField('availability', e.target.value)}
                placeholder="Availability (e.g. immediately, or 2 weeks notice)"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
            </div>

            {hints.length > 0 && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-[11px] text-amber-800 dark:text-amber-300 space-y-1">
                {hints.map((h) => (
                  <div key={h}>• {h}</div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => handleGenerate()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition"
            >
              <Sparkles className="h-4 w-4" /> Generate Application Letter
            </button>
          </div>
        </div>

        {/* Editable Letter Output & Saved Vault */}
        <div className="lg:col-span-7 space-y-4">
          <div className="no-print flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 transition"
            >
              <Copy className="h-3.5 w-3.5" /> {copied ? 'Copied!' : 'Copy Letter'}
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-xs font-semibold hover:border-blue-500 transition"
            >
              <Save className="h-3.5 w-3.5 text-blue-500" /> {activeId ? 'Update Saved' : 'Save Letter'}
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-xs font-semibold hover:border-blue-500 transition"
            >
              <Download className="h-3.5 w-3.5" /> PDF
            </button>
            <button
              type="button"
              onClick={() =>
                downloadCareerText(
                  letterText,
                  `${(input.jobTitle || 'application-letter').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-xs font-semibold hover:border-blue-500 transition"
            >
              <FileText className="h-3.5 w-3.5" /> .TXT
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-xs font-semibold hover:border-blue-500 transition"
            >
              <Printer className="h-3.5 w-3.5" /> Print
            </button>
          </div>

          {statusMsg && (
            <div className="no-print flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="no-print rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-2 text-xs font-medium text-rose-800 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          <div className="print-sheet rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7 space-y-3">
            <div className="no-print flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold">Editable Application Letter Preview</span>
              <span className="tabular-nums">
                {letterText.trim() ? letterText.trim().split(/\s+/).length : 0} words
              </span>
            </div>
            <textarea
              rows={20}
              value={letterText}
              onChange={(e) => setLetterText(e.target.value)}
              aria-label="Editable Application Letter"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950 p-4 sm:p-5 text-sm leading-relaxed text-slate-900 dark:text-slate-100 font-serif focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          {/* Saved Letters List */}
          <div className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <FolderOpen className="h-4 w-4 text-blue-500" />
              <span>Saved Application Letters ({savedLetters.length})</span>
            </div>
            {savedLetters.length === 0 ? (
              <p className="text-xs text-slate-500">
                Save generated letters to keep role-specific versions ready to reopen and edit.
              </p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {savedLetters.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                      activeId === item.id
                        ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setInput(item.input);
                        setLetterText(item.letterText);
                        setActiveId(item.id);
                        setStatusMsg(`Loaded "${item.title}".`);
                      }}
                      className="text-left min-w-0 flex-1"
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {item.input.style} · {new Date(item.updatedAt).toLocaleDateString()}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        deleteCareerItem(item.id);
                        if (activeId === item.id) setActiveId(null);
                      }}
                      aria-label={`Delete ${item.title}`}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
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
