import React, { useEffect, useState } from 'react';
import { FileDown, Printer, RefreshCw, ShieldCheck } from 'lucide-react';
import type { CoverLetterStyle } from '../../../types/writing';
import { generateCoverLetterLocal } from '../../../utils/writingEngines';
import { consumePendingWritingLaunch, downloadWritingPdf } from '../../../utils/writingStorage';
import { formatIntlDate } from '../../../i18n/translations';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { WritingWorkspaceBar } from './WritingWorkspaceBar';

const STYLES: Array<{ id: CoverLetterStyle; label: string }> = [
  { id: 'executive', label: 'Executive Formal' },
  { id: 'modern', label: 'Modern Clear' },
  { id: 'enthusiastic', label: 'Warm & Engaged' },
  { id: 'concise', label: 'Concise Direct' },
];

export const CoverLetterTool: React.FC = () => {
  const { dateFormat, writingDocuments } = useWorkspace();
  const [fullName, setFullName] = useState('Taylor Bennett');
  const [email, setEmail] = useState('taylor.bennett@example.com');
  const [phone, setPhone] = useState('+1 555 014 8892');
  const [location, setLocation] = useState('Nairobi / Remote');
  const [jobTitle, setJobTitle] = useState('Operations Coordinator');
  const [company, setCompany] = useState('Northstar Logistics');
  const [hiringManager, setHiringManager] = useState('Hiring Manager');
  const [qualifications, setQualifications] = useState(
    'a Bachelor’s degree in Business Administration and hands-on scheduling coordination experience'
  );
  const [skills, setSkills] = useState('inventory planning, vendor follow-up, spreadsheet reporting, and client support');
  const [experience, setExperience] = useState(
    'coordinating daily dispatch rosters and reducing order turnaround delays through clearer documentation'
  );
  const [style, setStyle] = useState<CoverLetterStyle>('modern');
  const [draft, setDraft] = useState('');
  const skipInitialBuildRef = React.useRef(false);

  const formattedDate = formatIntlDate(new Date(), dateFormat);

  const buildDraft = () => {
    const generated = generateCoverLetterLocal({
      fullName,
      email,
      phone,
      location,
      jobTitle,
      company,
      hiringManager,
      qualifications,
      skills,
      experience,
      style,
      dateFormatted: formattedDate,
    });
    setDraft(generated);
  };

  useEffect(() => {
    const pending = consumePendingWritingLaunch('cover-letter-maker');
    if (pending?.content) {
      skipInitialBuildRef.current = true;
      setDraft(pending.content);
      return;
    }
    if (pending?.documentId) {
      const found = writingDocuments.find((d) => d.id === pending.documentId);
      if (found) {
        skipInitialBuildRef.current = true;
        setDraft(found.content);
      }
    }
  }, [writingDocuments]);

  useEffect(() => {
    if (skipInitialBuildRef.current) {
      skipInitialBuildRef.current = false;
      return;
    }
    buildDraft();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [style, dateFormat]);

  return (
    <div className="space-y-5">
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5 no-print">
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 text-xs text-emerald-800 dark:text-emerald-200">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              <strong>Strict Non-Fabrication:</strong> Only the qualifications, skills, and experience you enter appear in your letter. Empty fields are cleanly omitted—nothing is ever invented.
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Full Name</span>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Phone</span>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Location</span>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Target Job Title</span>
              <input
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Company Name</span>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Hiring Manager / Salutation</span>
            <input
              type="text"
              value={hiringManager}
              onChange={(e) => setHiringManager(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Your Real Qualifications</span>
            <textarea
              rows={2}
              value={qualifications}
              onChange={(e) => setQualifications(e.target.value)}
              placeholder="Leave blank if not applicable"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Relevant Skills</span>
            <textarea
              rows={2}
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              placeholder="Leave blank if not applicable"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Work Experience Highlights</span>
            <textarea
              rows={2}
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              placeholder="Leave blank if not applicable"
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>

          <div>
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Writing Style
            </span>
            <div className="grid grid-cols-2 gap-2">
              {STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStyle(st.id)}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
                    style === st.id
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={buildDraft}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <RefreshCw className="h-4 w-4" /> Rebuild Cover Letter
          </button>
        </div>

        {/* Editable Letter */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 no-print">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Editable Cover Letter Draft
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!draft.trim()}
                onClick={() =>
                  downloadWritingPdf(
                    `Cover Letter — ${jobTitle || 'Application'}`,
                    draft,
                    `cover-letter-${(company || 'application').toLowerCase().replace(/\s+/g, '-')}.pdf`,
                    `${fullName} · ${formattedDate}`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
              >
                <FileDown className="h-3.5 w-3.5" /> Download PDF
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:border-blue-500"
              >
                <Printer className="h-3.5 w-3.5" /> Print
              </button>
            </div>
          </div>

          <textarea
            rows={20}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 sm:p-5 text-sm leading-relaxed font-sans text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      <WritingWorkspaceBar
        toolId="cover-letter-maker"
        defaultTitle={`Cover Letter: ${jobTitle || 'Role'} at ${company || 'Company'}`}
        defaultFolder="Career & Applications"
        content={draft}
        downloadFilename="cover-letter.txt"
        onLoadDraft={(saved) => setDraft(saved)}
      />
    </div>
  );
};
