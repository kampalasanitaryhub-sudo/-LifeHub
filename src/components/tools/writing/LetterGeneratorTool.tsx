import React, { useEffect, useState } from 'react';
import { FileDown, Mail, Printer, RefreshCw } from 'lucide-react';
import type { LetterCategory } from '../../../types/writing';
import { generateFormalLetterLocal } from '../../../utils/writingEngines';
import { consumePendingWritingLaunch, downloadWritingPdf } from '../../../utils/writingStorage';
import { formatIntlDate } from '../../../i18n/translations';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { WritingWorkspaceBar } from './WritingWorkspaceBar';

const LETTER_CATEGORIES: Array<{
  id: LetterCategory;
  label: string;
  primaryLabel: string;
  secondaryLabel: string;
  defaultSubject: string;
  defaultPrimary: string;
  defaultSecondary: string;
}> = [
  {
    id: 'formal-request',
    label: 'Formal Request',
    primaryLabel: 'What are you requesting?',
    secondaryLabel: 'Supporting reason / dates',
    defaultSubject: 'Formal Request for Schedule Adjustment',
    defaultPrimary: 'an official leave of absence from 14–18 July',
    defaultSecondary: 'All ongoing tasks will be documented and handed over to the operations team prior to my departure.',
  },
  {
    id: 'apology',
    label: 'Apology Letter',
    primaryLabel: 'What happened / apology subject',
    secondaryLabel: 'Steps being taken to resolve',
    defaultSubject: 'Sincere Apology Regarding Delivery Delay',
    defaultPrimary: 'the two-day delay on order #4082',
    defaultSecondary: 'We have expedited dispatch and implemented an extra inspection step to prevent future delays.',
  },
  {
    id: 'complaint',
    label: 'Complaint Letter',
    primaryLabel: 'Issue or service problem',
    secondaryLabel: 'Requested resolution',
    defaultSubject: 'Formal Complaint — Billing Discrepancy',
    defaultPrimary: 'an unexpected duplicate charge on invoice #8821 dated last week',
    defaultSecondary: 'Please review the statement records and process a refund for the duplicate amount within 7 business days.',
  },
  {
    id: 'invitation',
    label: 'Invitation Letter',
    primaryLabel: 'Event name, date, and venue',
    secondaryLabel: 'Program highlights & RSVP details',
    defaultSubject: 'Invitation: Annual Community Design Showcase',
    defaultPrimary: 'our Annual Community Design Showcase on Friday at 6:00 PM at Harbor Hall',
    defaultSecondary: 'Light refreshments will be served following the keynote presentation. Please RSVP by Wednesday.',
  },
  {
    id: 'thank-you',
    label: 'Thank-You Letter',
    primaryLabel: 'What you are thanking them for',
    secondaryLabel: 'Personal note on impact',
    defaultSubject: 'Thank You for Your Guidance and Support',
    defaultPrimary: 'taking the time to mentor our project team throughout the spring quarter',
    defaultSecondary: 'Your practical feedback saved us weeks of guesswork and helped clarify our entire presentation.',
  },
  {
    id: 'resignation',
    label: 'Resignation Letter',
    primaryLabel: 'Last working day (or role + date)',
    secondaryLabel: 'Transition note',
    defaultSubject: 'Resignation Notice — Operations Coordinator',
    defaultPrimary: 'Friday, the 30th of this month',
    defaultSecondary: 'During my remaining two weeks, I will organize all handover guides and train the incoming lead.',
  },
  {
    id: 'permission',
    label: 'Permission Letter',
    primaryLabel: 'Activity / access requested',
    secondaryLabel: 'Dates, conditions & assurances',
    defaultSubject: 'Request for Permission to Use Conference Hall',
    defaultPrimary: 'hosting a student writing workshop in Room 204 next Saturday morning',
    defaultSecondary: 'Our volunteer team will oversee setup, attendance, and full cleanup immediately after the session.',
  },
  {
    id: 'recommendation',
    label: 'Recommendation Letter',
    primaryLabel: 'Candidate name & role/relationship',
    secondaryLabel: 'Observed strengths & contributions',
    defaultSubject: 'Letter of Recommendation — Jordan Lee',
    defaultPrimary: 'Jordan Lee, who worked directly with our editorial team for two years',
    defaultSecondary: 'Jordan consistently delivered thoroughly researched articles on tight deadlines and supported junior writers generously.',
  },
  {
    id: 'personal',
    label: 'Personal Letter',
    primaryLabel: 'Reason for writing / occasion',
    secondaryLabel: 'Personal update & message',
    defaultSubject: 'Warm Greetings & Catching Up',
    defaultPrimary: 'reconnecting before the summer holiday season begins',
    defaultSecondary: 'Things have been wonderfully busy here, and it would be great to plan a family dinner next month.',
  },
  {
    id: 'business',
    label: 'Business Letter',
    primaryLabel: 'Business proposal / partnership topic',
    secondaryLabel: 'Action items & next steps',
    defaultSubject: 'Quarterly Supply Agreement Renewal',
    defaultPrimary: 'renewing our quarterly packaging supply agreement for the upcoming cycle',
    defaultSecondary: 'We have enclosed our updated volume schedule and look forward to confirming pricing by Friday.',
  },
];

export const LetterGeneratorTool: React.FC = () => {
  const { dateFormat, writingDocuments } = useWorkspace();
  const [category, setCategory] = useState<LetterCategory>('formal-request');
  const [senderName, setSenderName] = useState('Alex Morgan');
  const [recipientName, setRecipientName] = useState('Samira Patel');
  const [organization, setOrganization] = useState('Meridian Services Ltd.');
  const [subject, setSubject] = useState(LETTER_CATEGORIES[0].defaultSubject);
  const [detailPrimary, setDetailPrimary] = useState(LETTER_CATEGORIES[0].defaultPrimary);
  const [detailSecondary, setDetailSecondary] = useState(LETTER_CATEGORIES[0].defaultSecondary);
  const [draft, setDraft] = useState('');
  const skipInitialBuildRef = React.useRef(false);

  const activeMeta = LETTER_CATEGORIES.find((c) => c.id === category) || LETTER_CATEGORIES[0];
  const formattedDate = formatIntlDate(new Date(), dateFormat);

  const rebuild = (
    cat = category,
    subj = subject,
    p1 = detailPrimary,
    p2 = detailSecondary
  ) => {
    setDraft(
      generateFormalLetterLocal({
        category: cat,
        senderName,
        recipientName,
        organization,
        subject: subj,
        detailPrimary: p1,
        detailSecondary: p2,
        dateFormatted: formattedDate,
      })
    );
  };

  useEffect(() => {
    const pending = consumePendingWritingLaunch('letter-generator');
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
    rebuild();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateFormat]);

  const handleSelectCategory = (nextCat: LetterCategory) => {
    const meta = LETTER_CATEGORIES.find((c) => c.id === nextCat) || LETTER_CATEGORIES[0];
    setCategory(nextCat);
    setSubject(meta.defaultSubject);
    setDetailPrimary(meta.defaultPrimary);
    setDetailSecondary(meta.defaultSecondary);
    rebuild(nextCat, meta.defaultSubject, meta.defaultPrimary, meta.defaultSecondary);
  };

  return (
    <div className="space-y-5">
      {/* 10 Letter Category Tabs */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 no-print">
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
          Select Letter Type (10 Categories)
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {LETTER_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleSelectCategory(cat.id)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition text-left ${
                category === cat.id
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5 no-print">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
              <Mail className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              {activeMeta.label} Details
            </span>
            <span className="text-[11px] font-mono text-slate-500">{formattedDate}</span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Your Name</span>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Recipient Name</span>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Organization / Company (Optional)
            </span>
            <input
              type="text"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Letter Subject</span>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {activeMeta.primaryLabel}
            </span>
            <textarea
              rows={2}
              value={detailPrimary}
              onChange={(e) => setDetailPrimary(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {activeMeta.secondaryLabel}
            </span>
            <textarea
              rows={3}
              value={detailSecondary}
              onChange={(e) => setDetailSecondary(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>

          <button
            type="button"
            onClick={() => rebuild()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <RefreshCw className="h-4 w-4" /> Update Formatted Letter
          </button>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 no-print">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Editable Letter Preview
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!draft.trim()}
                onClick={() =>
                  downloadWritingPdf(
                    subject || activeMeta.label,
                    draft,
                    `letter-${category}.pdf`,
                    `${activeMeta.label} · ${formattedDate}`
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
            rows={18}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 sm:p-5 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      <WritingWorkspaceBar
        toolId="letter-generator"
        defaultTitle={`${activeMeta.label}: ${subject.slice(0, 36)}`}
        defaultFolder="Emails & Letters"
        content={draft}
        downloadFilename={`letter-${category}.txt`}
        onLoadDraft={(saved) => setDraft(saved)}
      />
    </div>
  );
};
