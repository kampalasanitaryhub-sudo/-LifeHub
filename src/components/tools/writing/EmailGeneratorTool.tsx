import React, { useEffect, useState } from 'react';
import { Check, Copy, Mail, RefreshCw } from 'lucide-react';
import type { EmailTone } from '../../../types/writing';
import { generateEmailLocal } from '../../../utils/writingEngines';
import { consumePendingWritingLaunch } from '../../../utils/writingStorage';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { WritingWorkspaceBar } from './WritingWorkspaceBar';

const TONES: Array<{ id: EmailTone; label: string }> = [
  { id: 'formal', label: 'Formal' },
  { id: 'business', label: 'Business' },
  { id: 'polite', label: 'Polite' },
  { id: 'friendly', label: 'Friendly' },
];

export const EmailGeneratorTool: React.FC = () => {
  const { writingDocuments } = useWorkspace();
  const [recipientRole, setRecipientRole] = useState('Operations Manager');
  const [recipientName, setRecipientName] = useState('Jordan');
  const [senderName, setSenderName] = useState('Alex Morgan');
  const [purpose, setPurpose] = useState('Quarterly Vendor Review Schedule');
  const [details, setDetails] = useState(
    'I would like to propose two 30-minute meeting windows next Tuesday or Thursday morning to review delivery timelines and confirm our updated service terms.'
  );
  const [tone, setTone] = useState<EmailTone>('business');

  const [subjects, setSubjects] = useState<string[]>([]);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [bodyDraft, setBodyDraft] = useState('');
  const [copiedFull, setCopiedFull] = useState(false);
  const skipInitialToneBuildRef = React.useRef(false);

  const regenerate = () => {
    const generated = generateEmailLocal({
      recipientRole,
      recipientName,
      senderName,
      purpose,
      details,
      tone,
    });
    setSubjects(generated.subjects);
    setSelectedSubject(generated.subjects[0] || '');
    setBodyDraft(generated.body);
  };

  useEffect(() => {
    const pending = consumePendingWritingLaunch('professional-email-generator');
    if (pending?.content) {
      skipInitialToneBuildRef.current = true;
      const lines = pending.content.split(/\r?\n/);
      const firstSubj = lines.find((l) => /^subject\s*:/i.test(l.trim()));
      if (firstSubj) {
        const cleanSubj = firstSubj.replace(/^subject\s*:/i, '').trim();
        setSubjects([cleanSubj]);
        setSelectedSubject(cleanSubj);
        setBodyDraft(lines.filter((l) => l !== firstSubj).join('\n').trim());
      } else {
        setBodyDraft(pending.content);
      }
      return;
    }
    if (pending?.documentId) {
      const found = writingDocuments.find((d) => d.id === pending.documentId);
      if (found) {
        skipInitialToneBuildRef.current = true;
        setBodyDraft(found.content);
        return;
      }
    }
  }, [writingDocuments]);

  useEffect(() => {
    if (skipInitialToneBuildRef.current) {
      skipInitialToneBuildRef.current = false;
      return;
    }
    regenerate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tone]);

  const fullEmail = `Subject: ${selectedSubject}\n\n${bodyDraft}`;

  const copyFullEmail = async () => {
    if (!fullEmail.trim()) return;
    try {
      await navigator.clipboard.writeText(fullEmail);
      setCopiedFull(true);
      window.setTimeout(() => setCopiedFull(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form Inputs */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Email Composition Inputs
            </span>
            <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Structured Template Engine
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Recipient Name</span>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Recipient Role</span>
              <input
                type="text"
                value={recipientRole}
                onChange={(e) => setRecipientRole(e.target.value)}
                placeholder="Client, Manager, HR"
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>
          </div>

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
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Purpose / Topic</span>
            <input
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Key Message Details</span>
            <textarea
              rows={4}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>

          <div>
            <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
              Tone
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {TONES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTone(t.id)}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
                    tone === t.id
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={regenerate}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <RefreshCw className="h-4 w-4" /> Generate Email Draft
          </button>
        </div>

        {/* Editable Output */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                <Mail className="h-4 w-4 text-blue-600 dark:text-blue-400" /> Subject Line Suggestions
              </span>
              <button
                type="button"
                onClick={copyFullEmail}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                {copiedFull ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedFull ? 'Copied Email' : 'Copy Complete Email'}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {subjects.map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setSelectedSubject(sub)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium text-left transition ${
                    selectedSubject === sub
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {sub}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              aria-label="Editable email subject"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm font-semibold"
            />
          </div>

          <label className="block">
            <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Editable Email Draft
            </span>
            <textarea
              rows={13}
              value={bodyDraft}
              onChange={(e) => setBodyDraft(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>
        </div>
      </div>

      <WritingWorkspaceBar
        toolId="professional-email-generator"
        defaultTitle={`Email: ${purpose.slice(0, 40) || 'Draft'}`}
        defaultFolder="Emails & Letters"
        content={fullEmail}
        downloadFilename="professional-email.txt"
        onLoadDraft={(draft) => setBodyDraft(draft)}
      />
    </div>
  );
};
