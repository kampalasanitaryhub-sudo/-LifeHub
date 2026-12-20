import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  Briefcase,
  CheckCircle2,
  Download,
  FileText,
  FolderOpen,
  GraduationCap,
  Languages,
  Layers,
  Lightbulb,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import type {
  ResumeDensity,
  ResumeDraft,
  ResumeExperienceEntry,
  ResumeFontFamily,
  ResumeLanguageEntry,
  ResumePageFormat,
  ResumePersonalDetails,
  ResumeTemplate,
  SavedCvRecord,
} from '../../types/career';
import {
  downloadCareerText,
  downloadCvPdf,
  packCareerEnvelope,
  sanitizeCareerId,
  unpackCareerRecords,
} from '../../utils/careerStorage';
import { consumePendingCareerItemLaunch } from '../../utils/workspaceStorage';

const ACCENT_OPTIONS = [
  { name: 'Royal Blue', hex: '#2563EB' },
  { name: 'Executive Navy', hex: '#0F172A' },
  { name: 'Deep Teal', hex: '#0F766E' },
  { name: 'Slate Indigo', hex: '#4338CA' },
  { name: 'Burgundy', hex: '#9F1239' },
  { name: 'Steel Sky', hex: '#0284C7' },
];

const STORAGE_KEY = 'lifehub_cv_resume_draft_v1';

const ROLE_PRESETS: Array<{ label: string; draft: Partial<ResumeDraft> }> = [
  {
    label: 'Operations Specialist',
    draft: {
      personal: {
        fullName: 'Jordan Taylor',
        headline: 'Operations & Product Specialist',
        email: 'jordan.taylor@example.com',
        phone: '+1 555 019 4200',
        location: 'Nairobi / Remote',
        website: 'linkedin.com/in/jordantaylor',
        summary:
          'Detail-oriented operations specialist with 5+ years leading cross-functional workflows, vendor coordination, and digital process improvements across distributed teams.',
      },
      experience: [
        {
          id: 'exp-1',
          role: 'Operations Coordinator',
          company: 'Northwind Logistics',
          location: 'Remote',
          startDate: 'Jan 2022',
          endDate: 'Present',
          current: true,
          highlights:
            'Reduced order fulfillment delays by 28% through automated weekly KPI dashboards.\nCoordinated 14 international vendor contracts and cut procurement turnaround time by 4 days.\nTrained 12 onboarding team members on standardized quality assurance checklists.',
        },
        {
          id: 'exp-2',
          role: 'Business Operations Associate',
          company: 'Harbor Commerce',
          location: 'Kampala',
          startDate: 'Jun 2020',
          endDate: 'Dec 2021',
          current: false,
          highlights:
            'Streamlined client invoicing and inventory reconciliation across three regional warehouses.\nBuilt weekly executive reporting packs tracking margin, stock turnover, and SLA compliance.',
        },
      ],
      education: [
        {
          id: 'edu-1',
          degree: 'B.Sc. Business Administration',
          school: 'Makerere University',
          year: '2020',
          details: 'Operations & Supply Chain Concentration',
        },
      ],
      skills:
        'Project Management, Supply Chain Operations, Financial Reporting, Excel & Sheets, Stakeholder Communication, Process Automation',
      certifications: 'Google Project Management Certificate (2023) · Lean Six Sigma Yellow Belt',
      languages: [
        { id: 'lang-1', language: 'English', proficiency: 'Fluent' },
        { id: 'lang-2', language: 'Swahili', proficiency: 'Professional' },
      ],
    },
  },
  {
    label: 'Software Engineer',
    draft: {
      personal: {
        fullName: 'Samira Patel',
        headline: 'Full-Stack Web Engineer',
        email: 'samira.patel@example.com',
        phone: '+44 20 7946 0821',
        location: 'London / Hybrid',
        website: 'github.com/samirapatel',
        summary:
          'Full-stack developer focused on resilient TypeScript web applications, accessible UI architecture, and reliable API integrations.',
      },
      experience: [
        {
          id: 'exp-se-1',
          role: 'Frontend & TypeScript Engineer',
          company: 'ClearPath Digital',
          location: 'London',
          startDate: 'Mar 2023',
          endDate: 'Present',
          current: true,
          highlights:
            'Built modular React + TypeScript workflows serving 40,000+ monthly users.\nImproved Lighthouse performance score from 74 to 96 by eliminating layout shift and optimizing bundle splits.\nPartnered with product designers and backend engineers to ship accessible self-service portals.',
        },
      ],
      education: [
        {
          id: 'edu-se-1',
          degree: 'B.Eng. Software Engineering',
          school: 'University of Leeds',
          year: '2022',
          details: 'First Class Honours',
        },
      ],
      skills: 'TypeScript, React, Node.js, PostgreSQL, REST APIs, Tailwind CSS, Automated Testing',
      certifications: 'AWS Certified Cloud Practitioner',
      languages: [{ id: 'lang-se-1', language: 'English', proficiency: 'Native' }],
    },
  },
  {
    label: 'Graduate / Entry Level',
    draft: {
      personal: {
        fullName: 'Daniela Mensah',
        headline: 'Business & Finance Graduate',
        email: 'daniela.mensah@example.com',
        phone: '+233 20 555 0144',
        location: 'Accra',
        website: 'linkedin.com/in/danielamensah',
        summary:
          'Motivated Business & Finance graduate with internship experience in financial analysis, client onboarding, and spreadsheet modeling, seeking an entry-level analyst role.',
      },
      experience: [
        {
          id: 'exp-grad-1',
          role: 'Finance & Accounting Intern',
          company: 'Atlantic Advisory Group',
          location: 'Accra',
          startDate: 'Jun 2025',
          endDate: 'Sep 2025',
          current: false,
          highlights:
            'Assisted senior analysts with monthly expense reconciliations and budget variance sheets.\nPrepared weekly summary decks for client review meetings with zero formatting errors.',
        },
      ],
      education: [
        {
          id: 'edu-grad-1',
          degree: 'B.Com Accounting & Finance',
          school: 'University of Ghana',
          year: '2025',
          details: 'Relevant coursework: Corporate Finance, Management Accounting, Business Statistics',
        },
      ],
      skills: 'Financial Modeling, Microsoft Excel, Bookkeeping, Data Presentation, Written Communication',
      certifications: 'Excel Essential Training · Financial Accounting Fundamentals',
      languages: [{ id: 'lang-grad-1', language: 'English', proficiency: 'Fluent' }],
    },
  },
];

const SAMPLE_DRAFT: ResumeDraft = {
  template: 'modern',
  fontFamily: 'sans',
  density: 'comfortable',
  accentHex: '#2563EB',
  pageFormat: 'a4',
  personal: ROLE_PRESETS[0].draft.personal!,
  experience: ROLE_PRESETS[0].draft.experience!,
  education: ROLE_PRESETS[0].draft.education!,
  skills: ROLE_PRESETS[0].draft.skills!,
  certifications: ROLE_PRESETS[0].draft.certifications!,
  languages: ROLE_PRESETS[0].draft.languages!,
  references: [],
  referencesOnRequest: true,
  customSections: [],
};

const EMPTY_DRAFT: ResumeDraft = {
  template: 'modern',
  fontFamily: 'sans',
  density: 'comfortable',
  accentHex: '#2563EB',
  pageFormat: 'a4',
  personal: {
    fullName: '',
    headline: '',
    email: '',
    phone: '',
    location: '',
    website: '',
    summary: '',
  },
  experience: [
    {
      id: 'exp-empty-1',
      role: '',
      company: '',
      location: '',
      startDate: '',
      endDate: '',
      current: false,
      highlights: '',
    },
  ],
  education: [
    {
      id: 'edu-empty-1',
      degree: '',
      school: '',
      year: '',
      details: '',
    },
  ],
  skills: '',
  certifications: '',
  languages: [],
  references: [],
  referencesOnRequest: true,
  customSections: [],
};

function normalizeDraft(raw: Partial<ResumeDraft> | null | undefined): ResumeDraft {
  if (!raw || typeof raw !== 'object') return SAMPLE_DRAFT;
  const tpl: ResumeTemplate =
    raw.template === 'executive' || raw.template === 'minimal' || raw.template === 'sidebar'
      ? raw.template
      : 'modern';
  const font: ResumeFontFamily =
    raw.fontFamily === 'serif' || raw.fontFamily === 'mono' ? raw.fontFamily : 'sans';
  const density: ResumeDensity = raw.density === 'compact' ? 'compact' : 'comfortable';
  const pageFormat: ResumePageFormat = raw.pageFormat === 'letter' ? 'letter' : 'a4';

  return {
    template: tpl,
    fontFamily: font,
    density,
    accentHex: typeof raw.accentHex === 'string' && raw.accentHex.startsWith('#') ? raw.accentHex : '#2563EB',
    pageFormat,
    personal: {
      fullName: String(raw.personal?.fullName ?? ''),
      headline: String(raw.personal?.headline ?? ''),
      email: String(raw.personal?.email ?? ''),
      phone: String(raw.personal?.phone ?? ''),
      location: String(raw.personal?.location ?? ''),
      website: String(raw.personal?.website ?? ''),
      summary: String(raw.personal?.summary ?? ''),
    },
    experience: Array.isArray(raw.experience) ? raw.experience : [],
    education: Array.isArray(raw.education) ? raw.education : [],
    skills: String(raw.skills ?? ''),
    certifications: String(raw.certifications ?? ''),
    languages: Array.isArray(raw.languages) ? raw.languages : [],
    references: Array.isArray(raw.references) ? raw.references : [],
    referencesOnRequest: raw.referencesOnRequest !== false,
    customSections: Array.isArray(raw.customSections) ? raw.customSections : [],
  };
}

const STRONG_ACTION_VERBS = [
  'Led',
  'Delivered',
  'Reduced',
  'Built',
  'Coordinated',
  'Improved',
  'Managed',
  'Designed',
  'Trained',
  'Launched',
];

export const CvResumeBuilder: React.FC = () => {
  const { careerItems, saveCareerItem, deleteCareerItem, user, pendingAiHandoff, clearAiHandoff } =
    useWorkspace();

  const [draft, setDraft] = useState<ResumeDraft>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<ResumeDraft>;
        if (parsed && parsed.personal) return normalizeDraft(parsed);
      }
    } catch {
      // ignore invalid storage
    }
    return SAMPLE_DRAFT;
  });

  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [cvTitle, setCvTitle] = useState('Primary CV');
  const [showTips, setShowTips] = useState(false);
  const [showSavedDrawer, setShowSavedDrawer] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [savingCv, setSavingCv] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const savedCvs = useMemo<SavedCvRecord[]>(
    () =>
      unpackCareerRecords<SavedCvRecord>(careerItems, 'cv', (parsed, env) => ({
        id: env.id,
        title: String(parsed.title || env.title || 'Saved CV'),
        draft: normalizeDraft(parsed.draft),
        createdAt: env.createdAt,
        updatedAt: env.updatedAt,
      })),
    [careerItems]
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // ignore quota errors
    }
  }, [draft]);

  useEffect(() => {
    if (savedCvs.length === 0) return;
    const pendingId = consumePendingCareerItemLaunch('cv');
    if (!pendingId) return;
    const match = savedCvs.find((c) => c.id === pendingId);
    if (match) {
      setDraft(normalizeDraft(match.draft));
      setActiveRecordId(match.id);
      setCvTitle(match.title);
      setStatusMsg(`Loaded "${match.title}" from Workspace.`);
    }
  }, [savedCvs]);

  const updatePersonal = <K extends keyof ResumePersonalDetails>(
    key: K,
    value: ResumePersonalDetails[K]
  ) => {
    setErrorMsg(null);
    setDraft((prev) => ({
      ...prev,
      personal: { ...prev.personal, [key]: value },
    }));
  };

  const formatPeriod = (exp: ResumeExperienceEntry) => {
    const start = exp.startDate.trim();
    const end = exp.current ? 'Present' : exp.endDate.trim();
    if (start && end) return `${start} – ${end}`;
    return start || end;
  };

  const contactItems = [
    draft.personal.email.trim(),
    draft.personal.phone.trim(),
    draft.personal.location.trim(),
    draft.personal.website.trim(),
  ].filter(Boolean);

  const skillList = draft.skills
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const handleSaveCvToWorkspace = async () => {
    if (!draft.personal.fullName.trim() && !cvTitle.trim()) {
      setErrorMsg('Please enter your Full Name or a CV Title before saving.');
      return;
    }
    setSavingCv(true);
    setErrorMsg(null);
    try {
      const recordId = sanitizeCareerId(
        activeRecordId || `cv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        'cv'
      );
      const label = cvTitle.trim() || `${draft.personal.fullName.trim() || 'My'} CV`;
      const payload: SavedCvRecord = {
        id: recordId,
        title: label,
        draft,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      const saved = await saveCareerItem(
        packCareerEnvelope({
          id: recordId,
          toolType: 'cv',
          title: label,
          status: draft.template,
          progress: 100,
          payload,
        })
      );
      setActiveRecordId(saved.id);
      setStatusMsg(
        user && user.emailVerified
          ? `Saved "${label}" to your cloud Career Workspace.`
          : `Saved "${label}" in browser storage.`
      );
    } catch {
      setErrorMsg('Could not save CV right now. Please try again.');
    } finally {
      setSavingCv(false);
    }
  };

  const handleLoadSavedCv = (rec: SavedCvRecord) => {
    setDraft(normalizeDraft(rec.draft));
    setActiveRecordId(rec.id);
    setCvTitle(rec.title);
    setShowSavedDrawer(false);
    setErrorMsg(null);
    setStatusMsg(`Loaded "${rec.title}".`);
  };

  const generatePdfResume = async () => {
    if (!draft.personal.fullName.trim()) {
      setErrorMsg('Please enter your Full Name under Personal Details before generating a PDF.');
      return;
    }
    setGeneratingPdf(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const { pageCount, sizeKb } = await downloadCvPdf(draft);
      setStatusMsg(
        `Downloaded ${draft.pageFormat.toUpperCase()} PDF resume (${pageCount} page${
          pageCount > 1 ? 's' : ''
        }, ${sizeKb} KB).`
      );
    } catch {
      setErrorMsg('Could not generate the PDF resume. Please check your entries and try again.');
    } finally {
      setGeneratingPdf(false);
    }
  };

  const downloadPlainText = () => {
    const sections = [
      draft.personal.fullName.trim().toUpperCase(),
      draft.personal.headline.trim(),
      contactItems.join(' | '),
      '',
      draft.personal.summary.trim() ? `PROFESSIONAL SUMMARY\n${draft.personal.summary.trim()}\n` : '',
      'WORK EXPERIENCE',
      ...draft.experience
        .filter((e) => e.role.trim() || e.company.trim())
        .map((e) => {
          const period = formatPeriod(e);
          const companyLoc = [e.company.trim(), e.location.trim()].filter(Boolean).join(', ');
          return `${e.role || 'Role'} — ${companyLoc}${period ? ` (${period})` : ''}\n${e.highlights}`;
        }),
      '',
      'EDUCATION',
      ...draft.education
        .filter((ed) => ed.degree.trim() || ed.school.trim())
        .map(
          (ed) =>
            `${ed.degree} — ${ed.school}${ed.year ? ` (${ed.year})` : ''}${
              ed.details ? `\n${ed.details}` : ''
            }`
        ),
      '',
      skillList.length > 0 ? `SKILLS\n${skillList.join(', ')}\n` : '',
      draft.languages.filter((l) => l.language.trim()).length > 0
        ? `LANGUAGES\n${draft.languages
            .filter((l) => l.language.trim())
            .map((l) => `${l.language} (${l.proficiency})`)
            .join(', ')}\n`
        : '',
      draft.certifications.trim() ? `CERTIFICATIONS & AWARDS\n${draft.certifications.trim()}\n` : '',
      ...draft.customSections
        .filter((s) => s.heading.trim() && s.content.trim())
        .map((s) => `${s.heading.trim().toUpperCase()}\n${s.content.trim()}\n`),
      draft.references.filter((r) => r.name.trim()).length > 0
        ? `REFERENCES\n${draft.references
            .filter((r) => r.name.trim())
            .map((r) => [r.name, r.roleOrCompany, r.contact].filter(Boolean).join(' — '))
            .join('\n')}`
        : draft.referencesOnRequest
          ? 'REFERENCES\nAvailable upon request.'
          : '',
    ].filter(Boolean);

    const slug = draft.personal.fullName.trim().toLowerCase().replace(/\s+/g, '-') || 'resume';
    downloadCareerText(sections.join('\n'), `${slug}-cv.txt`);
  };

  const moveItem = <T,>(arr: T[], idx: number, dir: -1 | 1): T[] => {
    const next = [...arr];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return arr;
    [next[idx], next[target]] = [next[target], next[idx]];
    return next;
  };

  const previewFontClass =
    draft.fontFamily === 'serif'
      ? 'font-serif'
      : draft.fontFamily === 'mono'
        ? 'font-mono'
        : 'font-sans';

  const padSheet = draft.density === 'compact' ? 'p-5 sm:p-7 space-y-4' : 'p-7 sm:p-9 space-y-6';

  return (
    <div className="space-y-4">
      {/* Saved CVs & Role Examples Top Bar */}
      <div className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
          <input
            type="text"
            value={cvTitle}
            onChange={(e) => setCvTitle(e.target.value)}
            placeholder="CV Version Name (e.g. Product Manager CV)"
            aria-label="CV Version Name"
            className="w-full sm:w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100"
          />
          <button
            type="button"
            disabled={savingCv}
            onClick={handleSaveCvToWorkspace}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition"
          >
            <Save className="h-3.5 w-3.5" />
            {activeRecordId ? 'Update Saved CV' : 'Save CV'}
          </button>
          <button
            type="button"
            onClick={() => setShowSavedDrawer((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
          >
            <FolderOpen className="h-3.5 w-3.5 text-blue-500" />
            Saved CVs ({savedCvs.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pendingAiHandoff &&
            (pendingAiHandoff.toolId === 'cv-resume-builder' ||
              pendingAiHandoff.toolId === 'career-cv-builder') && (
              <button
                type="button"
                onClick={() => {
                  updatePersonal('summary', pendingAiHandoff.promptText.slice(0, 1200));
                  clearAiHandoff();
                  setStatusMsg('Inserted LifeHub AI text into your Professional Summary.');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-3 py-2 text-xs font-semibold text-white hover:brightness-110 transition"
              >
                <Sparkles className="h-3.5 w-3.5" /> Apply AI Text to Summary
              </button>
            )}
          <button
            type="button"
            onClick={() => setShowTips((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              showTips
                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Lightbulb className="h-3.5 w-3.5" /> Role Examples &amp; Tips
          </button>
        </div>
      </div>

      {/* Saved CVs Library Panel */}
      {showSavedDrawer && (
        <div className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Saved CV Versions ({user && user.emailVerified ? 'Cloud Synced' : 'Saved Locally'})
            </h3>
            {activeRecordId && (
              <button
                type="button"
                onClick={() => {
                  setActiveRecordId(null);
                  setCvTitle('New CV Copy');
                }}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                + Save as New Copy
              </button>
            )}
          </div>
          {savedCvs.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No saved CVs yet. Name your CV above and click Save CV to reopen and tailor versions later.
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {savedCvs.map((rec) => (
                <div
                  key={rec.id}
                  className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                    activeRecordId === rec.id
                      ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/30'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleLoadSavedCv(rec)}
                    className="text-left min-w-0 flex-1"
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {rec.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {rec.draft.personal.fullName || 'Unnamed'} · {rec.draft.template} ·{' '}
                      {new Date(rec.updatedAt).toLocaleDateString()}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deleteCareerItem(rec.id);
                      if (activeRecordId === rec.id) setActiveRecordId(null);
                    }}
                    aria-label={`Delete ${rec.title}`}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Role Examples & Writing Suggestions Panel */}
      {showTips && (
        <div className="no-print rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-slate-900 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
              Load Role Starter Example (Fully Editable)
            </span>
            <div className="flex flex-wrap gap-2">
              {ROLE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setDraft((prev) => ({
                      ...prev,
                      ...preset.draft,
                    }));
                    setStatusMsg(`Loaded editable "${preset.label}" example.`);
                  }}
                  className="rounded-lg border border-blue-300 dark:border-blue-800 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-blue-600"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
            <p>
              <strong>Strong Resume Bullets:</strong> Start with an action verb, describe what you did, and include a real outcome or metric where accurate.
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500">Action verbs:</span>
              {STRONG_ACTION_VERBS.map((v) => (
                <span
                  key={v}
                  className="rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] font-medium"
                >
                  {v}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left Column: Structured Multi-Section Editor */}
        <div className="lg:col-span-5 space-y-4 no-print">
          {/* Style, Font, Density & Page Setup */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Template, Font &amp; Layout
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(SAMPLE_DRAFT);
                    setActiveRecordId(null);
                    setStatusMsg(null);
                    setErrorMsg(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-blue-500"
                >
                  <Sparkles className="h-3 w-3 text-blue-500" /> Sample
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(EMPTY_DRAFT);
                    setActiveRecordId(null);
                    setStatusMsg(null);
                    setErrorMsg(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-rose-600"
                >
                  <RotateCcw className="h-3 w-3" /> Blank
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'modern', label: 'Classic' },
                  { id: 'executive', label: 'Executive' },
                  { id: 'sidebar', label: 'Sidebar' },
                  { id: 'minimal', label: 'Minimal' },
                ] as const
              ).map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, template: tpl.id }))}
                  className={`rounded-lg border py-2 px-2 text-xs font-semibold transition ${
                    draft.template === tpl.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {tpl.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="block text-[11px] font-semibold text-slate-500 mb-1">Font Style</span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'sans', label: 'Sans' },
                      { id: 'serif', label: 'Serif' },
                      { id: 'mono', label: 'Mono' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, fontFamily: f.id }))}
                      className={`rounded-lg border py-1.5 text-[11px] font-semibold ${
                        draft.fontFamily === f.id
                          ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-semibold text-slate-500 mb-1">Spacing</span>
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: 'comfortable', label: 'Standard' },
                      { id: 'compact', label: 'Compact' },
                    ] as const
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, density: d.id }))}
                      className={`rounded-lg border py-1.5 text-[11px] font-semibold ${
                        draft.density === d.id
                          ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-500">Accent:</span>
                <div className="flex items-center gap-1.5">
                  {ACCENT_OPTIONS.map((opt) => (
                    <button
                      key={opt.hex}
                      type="button"
                      title={opt.name}
                      aria-label={opt.name}
                      onClick={() => setDraft((p) => ({ ...p, accentHex: opt.hex }))}
                      className={`h-6 w-6 rounded-full border transition ${
                        draft.accentHex === opt.hex
                          ? 'ring-2 ring-blue-500 ring-offset-2 dark:ring-offset-slate-900 border-white'
                          : 'border-black/20'
                      }`}
                      style={{ backgroundColor: opt.hex }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Custom accent color"
                    value={draft.accentHex}
                    onChange={(e) => setDraft((p) => ({ ...p, accentHex: e.target.value }))}
                    className="h-6 w-7 cursor-pointer rounded border border-slate-300 dark:border-slate-700 bg-transparent p-0"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {(['a4', 'letter'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, pageFormat: fmt }))}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold uppercase ${
                      draft.pageFormat === fmt
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 1. Personal Details */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              <User className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Personal Details</span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Full Name *
                </span>
                <input
                  type="text"
                  value={draft.personal.fullName}
                  onChange={(e) => updatePersonal('fullName', e.target.value)}
                  placeholder="e.g. Jordan Taylor"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Job Title / Headline
                </span>
                <input
                  type="text"
                  value={draft.personal.headline}
                  onChange={(e) => updatePersonal('headline', e.target.value)}
                  placeholder="e.g. Operations & Product Specialist"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Email</span>
                <input
                  type="email"
                  value={draft.personal.email}
                  onChange={(e) => updatePersonal('email', e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Phone</span>
                <input
                  type="tel"
                  value={draft.personal.phone}
                  onChange={(e) => updatePersonal('phone', e.target.value)}
                  placeholder="+1 555 019 4200"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Location
                </span>
                <input
                  type="text"
                  value={draft.personal.location}
                  onChange={(e) => updatePersonal('location', e.target.value)}
                  placeholder="City, Country"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Website / LinkedIn
                </span>
                <input
                  type="text"
                  value={draft.personal.website}
                  onChange={(e) => updatePersonal('website', e.target.value)}
                  placeholder="linkedin.com/in/name"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Professional Summary
                </span>
                <textarea
                  rows={3}
                  value={draft.personal.summary}
                  onChange={(e) => updatePersonal('summary', e.target.value)}
                  placeholder="Briefly describe your experience, strengths, and career focus…"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs leading-relaxed"
                />
              </label>
            </div>
          </div>

          {/* 2. Work Experience */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                <Briefcase className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>Work Experience</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    experience: [
                      ...p.experience,
                      {
                        id: `exp-${Date.now()}`,
                        role: '',
                        company: '',
                        location: '',
                        startDate: '',
                        endDate: '',
                        current: false,
                        highlights: '',
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950"
              >
                <Plus className="h-3.5 w-3.5" /> Add Role
              </button>
            </div>

            <div className="space-y-3">
              {draft.experience.map((exp, idx) => (
                <div
                  key={exp.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-500">
                      Position #{idx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          setDraft((p) => ({ ...p, experience: moveItem(p.experience, idx, -1) }))
                        }
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                        aria-label="Move role up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draft.experience.length - 1}
                        onClick={() =>
                          setDraft((p) => ({ ...p, experience: moveItem(p.experience, idx, 1) }))
                        }
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                        aria-label="Move role down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            experience: p.experience.filter((x) => x.id !== exp.id),
                          }))
                        }
                        className="p-1 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        aria-label="Remove role"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={exp.role}
                      placeholder="Job Title"
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          experience: p.experience.map((x) =>
                            x.id === exp.id ? { ...x, role: e.target.value } : x
                          ),
                        }))
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={exp.company}
                      placeholder="Company / Organization"
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          experience: p.experience.map((x) =>
                            x.id === exp.id ? { ...x, company: e.target.value } : x
                          ),
                        }))
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={exp.location}
                      placeholder="Location (optional)"
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          experience: p.experience.map((x) =>
                            x.id === exp.id ? { ...x, location: e.target.value } : x
                          ),
                        }))
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        value={exp.startDate}
                        placeholder="Start (e.g. Jan 2022)"
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            experience: p.experience.map((x) =>
                              x.id === exp.id ? { ...x, startDate: e.target.value } : x
                            ),
                          }))
                        }
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        disabled={exp.current}
                        value={exp.current ? 'Present' : exp.endDate}
                        placeholder="End (e.g. Dec 2025)"
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            experience: p.experience.map((x) =>
                              x.id === exp.id ? { ...x, endDate: e.target.value } : x
                            ),
                          }))
                        }
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={exp.current}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          experience: p.experience.map((x) =>
                            x.id === exp.id ? { ...x, current: e.target.checked } : x
                          ),
                        }))
                      }
                      className="rounded accent-blue-600"
                    />
                    <span>I currently work here</span>
                  </label>

                  <textarea
                    rows={3}
                    value={exp.highlights}
                    placeholder="Key responsibilities & achievements (one bullet per line)…"
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        experience: p.experience.map((x) =>
                          x.id === exp.id ? { ...x, highlights: e.target.value } : x
                        ),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs leading-relaxed"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 3. Education */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                <GraduationCap className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>Education</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    education: [
                      ...p.education,
                      { id: `edu-${Date.now()}`, degree: '', school: '', year: '', details: '' },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-950"
              >
                <Plus className="h-3.5 w-3.5" /> Add Education
              </button>
            </div>

            <div className="space-y-3">
              {draft.education.map((ed, idx) => (
                <div
                  key={ed.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-500">
                      Education #{idx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          setDraft((p) => ({ ...p, education: moveItem(p.education, idx, -1) }))
                        }
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                        aria-label="Move education up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draft.education.length - 1}
                        onClick={() =>
                          setDraft((p) => ({ ...p, education: moveItem(p.education, idx, 1) }))
                        }
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                        aria-label="Move education down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            education: p.education.filter((x) => x.id !== ed.id),
                          }))
                        }
                        className="p-1 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        aria-label="Remove education"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-12">
                    <input
                      type="text"
                      value={ed.degree}
                      placeholder="Degree / Certificate"
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          education: p.education.map((x) =>
                            x.id === ed.id ? { ...x, degree: e.target.value } : x
                          ),
                        }))
                      }
                      className="sm:col-span-6 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={ed.school}
                      placeholder="School / University"
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          education: p.education.map((x) =>
                            x.id === ed.id ? { ...x, school: e.target.value } : x
                          ),
                        }))
                      }
                      className="sm:col-span-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={ed.year}
                      placeholder="Year"
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          education: p.education.map((x) =>
                            x.id === ed.id ? { ...x, year: e.target.value } : x
                          ),
                        }))
                      }
                      className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs font-mono"
                    />
                  </div>

                  <input
                    type="text"
                    value={ed.details}
                    placeholder="Honors, GPA, or relevant focus (optional)"
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        education: p.education.map((x) =>
                          x.id === ed.id ? { ...x, details: e.target.value } : x
                        ),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 4. Skills & Certifications */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              <Award className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Skills &amp; Certifications</span>
            </div>
            <label className="block">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Skills (comma-separated)
              </span>
              <input
                type="text"
                value={draft.skills}
                onChange={(e) => setDraft((p) => ({ ...p, skills: e.target.value }))}
                placeholder="Project Management, Excel, TypeScript, Communication"
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Certifications &amp; Awards (optional)
              </span>
              <input
                type="text"
                value={draft.certifications}
                onChange={(e) => setDraft((p) => ({ ...p, certifications: e.target.value }))}
                placeholder="e.g. PMP Certified, AWS Solutions Architect"
                className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
              />
            </label>
          </div>

          {/* 5. Languages */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                <Languages className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>Languages</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    languages: [
                      ...p.languages,
                      { id: `lang-${Date.now()}`, language: '', proficiency: 'Fluent' },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300"
              >
                <Plus className="h-3.5 w-3.5" /> Add Language
              </button>
            </div>
            {draft.languages.length === 0 ? (
              <p className="text-xs text-slate-500">No languages added yet.</p>
            ) : (
              <div className="space-y-2">
                {draft.languages.map((lang) => (
                  <div key={lang.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={lang.language}
                      placeholder="Language (e.g. English)"
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          languages: p.languages.map((x) =>
                            x.id === lang.id ? { ...x, language: e.target.value } : x
                          ),
                        }))
                      }
                      className="col-span-6 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                    />
                    <select
                      value={lang.proficiency}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          languages: p.languages.map((x) =>
                            x.id === lang.id
                              ? {
                                  ...x,
                                  proficiency: e.target.value as ResumeLanguageEntry['proficiency'],
                                }
                              : x
                          ),
                        }))
                      }
                      className="col-span-5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1.5 text-xs"
                    >
                      {(['Native', 'Fluent', 'Professional', 'Intermediate', 'Basic'] as const).map(
                        (lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        )
                      )}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          languages: p.languages.filter((x) => x.id !== lang.id),
                        }))
                      }
                      className="col-span-1 p-1 text-rose-600"
                      aria-label="Remove language"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 6. Custom Sections */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                <Layers className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>Custom Sections</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    customSections: [
                      ...p.customSections,
                      {
                        id: `sec-${Date.now()}`,
                        heading: 'Projects & Volunteering',
                        content: '',
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300"
              >
                <Plus className="h-3.5 w-3.5" /> Add Section
              </button>
            </div>
            {draft.customSections.length === 0 ? (
              <p className="text-xs text-slate-500">
                Add optional sections like Key Projects, Publications, or Volunteer Work.
              </p>
            ) : (
              <div className="space-y-3">
                {draft.customSections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={sec.heading}
                        placeholder="Section Heading"
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            customSections: p.customSections.map((x) =>
                              x.id === sec.id ? { ...x, heading: e.target.value } : x
                            ),
                          }))
                        }
                        className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold"
                      />
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            customSections: moveItem(p.customSections, idx, -1),
                          }))
                        }
                        className="p-1 rounded disabled:opacity-30"
                        aria-label="Move section up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            customSections: p.customSections.filter((x) => x.id !== sec.id),
                          }))
                        }
                        className="p-1 text-rose-600"
                        aria-label="Remove custom section"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={sec.content}
                      placeholder="Details (one item per line)…"
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          customSections: p.customSections.map((x) =>
                            x.id === sec.id ? { ...x, content: e.target.value } : x
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 7. References */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>References</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    references: [
                      ...p.references,
                      { id: `ref-${Date.now()}`, name: '', roleOrCompany: '', contact: '' },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300"
              >
                <Plus className="h-3.5 w-3.5" /> Add Reference
              </button>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.referencesOnRequest}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, referencesOnRequest: e.target.checked }))
                }
                className="rounded accent-blue-600"
              />
              <span>Show &ldquo;References available upon request&rdquo; when no entries listed</span>
            </label>
            {draft.references.map((rf) => (
              <div
                key={rf.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={rf.name}
                    placeholder="Referee Name"
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        references: p.references.map((x) =>
                          x.id === rf.id ? { ...x, name: e.target.value } : x
                        ),
                      }))
                    }
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        references: p.references.filter((x) => x.id !== rf.id),
                      }))
                    }
                    className="p-1 text-rose-600"
                    aria-label="Remove reference"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={rf.roleOrCompany}
                    placeholder="Title & Company"
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        references: p.references.map((x) =>
                          x.id === rf.id ? { ...x, roleOrCompany: e.target.value } : x
                        ),
                      }))
                    }
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={rf.contact}
                    placeholder="Email / Phone"
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        references: p.references.map((x) =>
                          x.id === rf.id ? { ...x, contact: e.target.value } : x
                        ),
                      }))
                    }
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Live Printable Resume Document & Export Actions */}
        <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-20">
          {/* Action Bar */}
          <div className="flex flex-wrap items-center gap-3 no-print">
            <button
              type="button"
              disabled={generatingPdf}
              onClick={generatePdfResume}
              className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition shadow-sm"
            >
              <Download className="h-4 w-4" />
              {generatingPdf
                ? 'Building PDF Resume…'
                : `Download PDF (${draft.pageFormat.toUpperCase()})`}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              <Printer className="h-4 w-4" /> Print
            </button>
            <button
              type="button"
              onClick={downloadPlainText}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              <FileText className="h-4 w-4" /> .TXT
            </button>
          </div>

          {statusMsg && (
            <div className="no-print flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="no-print rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-xs font-medium text-rose-800 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {/* Printable Paper Document */}
          <div
            className={`print-sheet relative rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-md overflow-hidden ${previewFontClass}`}
          >
            {draft.template === 'sidebar' && (
              <div
                className="absolute inset-y-0 left-0 w-3"
                style={{ backgroundColor: draft.accentHex }}
              />
            )}

            {draft.template === 'executive' ? (
              <div
                className="bg-slate-900 text-white px-7 py-6 sm:px-9 sm:py-7 border-b-4 space-y-1.5"
                style={{ borderColor: draft.accentHex }}
              >
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  {draft.personal.fullName.trim() || 'Your Full Name'}
                </h2>
                {draft.personal.headline.trim() && (
                  <div className="text-sm sm:text-base font-semibold text-blue-300">
                    {draft.personal.headline}
                  </div>
                )}
                {contactItems.length > 0 && (
                  <div className="pt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-300">
                    {contactItems.map((item, i) => (
                      <span key={i}>
                        {i > 0 && <span className="mr-3 text-slate-500">|</span>}
                        {item}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div
                className={`px-7 pt-7 pb-5 sm:px-9 sm:pt-9 border-b space-y-1.5 ${
                  draft.template === 'sidebar' ? 'pl-9 sm:pl-11' : ''
                }`}
                style={{
                  borderColor:
                    draft.template === 'modern' || draft.template === 'sidebar'
                      ? draft.accentHex
                      : '#E2E8F0',
                  borderBottomWidth:
                    draft.template === 'modern' || draft.template === 'sidebar' ? '2px' : '1px',
                }}
              >
                {draft.template === 'minimal' && (
                  <div
                    className="h-1 w-10 rounded-full mb-2"
                    style={{ backgroundColor: draft.accentHex }}
                  />
                )}
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
                  {draft.personal.fullName.trim() || 'Your Full Name'}
                </h2>
                {draft.personal.headline.trim() && (
                  <div className="text-sm sm:text-base font-semibold" style={{ color: draft.accentHex }}>
                    {draft.personal.headline}
                  </div>
                )}
                {contactItems.length > 0 && (
                  <div className="pt-1 flex flex-wrap gap-x-2.5 gap-y-1 text-xs text-slate-500">
                    {contactItems.map((item, i) => (
                      <span key={i}>
                        {i > 0 && <span className="mr-2.5 text-slate-300">·</span>}
                        {item}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className={`${padSheet} ${draft.template === 'sidebar' ? 'pl-9 sm:pl-11' : ''}`}>
              {draft.personal.summary.trim() && (
                <section className="space-y-1.5">
                  <h3
                    className="text-[11px] font-bold uppercase tracking-widest border-b border-slate-200 pb-1"
                    style={{ color: draft.accentHex }}
                  >
                    Professional Summary
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-700">{draft.personal.summary}</p>
                </section>
              )}

              {draft.experience.some((e) => e.role.trim() || e.company.trim() || e.highlights.trim()) && (
                <section className="space-y-3">
                  <h3
                    className="text-[11px] font-bold uppercase tracking-widest border-b border-slate-200 pb-1"
                    style={{ color: draft.accentHex }}
                  >
                    Work Experience
                  </h3>
                  <div className="space-y-3.5">
                    {draft.experience
                      .filter((e) => e.role.trim() || e.company.trim() || e.highlights.trim())
                      .map((exp) => {
                        const bullets = exp.highlights
                          .split('\n')
                          .map((b) => b.replace(/^[•*-]\s*/, '').trim())
                          .filter(Boolean);
                        const period = formatPeriod(exp);
                        const companyLoc = [exp.company.trim(), exp.location.trim()]
                          .filter(Boolean)
                          .join(', ');

                        return (
                          <div key={exp.id} className="space-y-1">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className="text-sm font-bold text-slate-900">
                                {exp.role || 'Role'}
                              </span>
                              {period && (
                                <span className="text-xs font-mono text-slate-500">{period}</span>
                              )}
                            </div>
                            {companyLoc && (
                              <div className="text-xs font-medium italic text-slate-600">
                                {companyLoc}
                              </div>
                            )}
                            {bullets.length > 0 && (
                              <ul className="mt-1 space-y-1 text-xs sm:text-sm text-slate-700 list-disc pl-4 leading-relaxed">
                                {bullets.map((b, bIdx) => (
                                  <li key={bIdx}>{b}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </section>
              )}

              {draft.education.some((ed) => ed.degree.trim() || ed.school.trim() || ed.year.trim()) && (
                <section className="space-y-2.5">
                  <h3
                    className="text-[11px] font-bold uppercase tracking-widest border-b border-slate-200 pb-1"
                    style={{ color: draft.accentHex }}
                  >
                    Education
                  </h3>
                  <div className="space-y-2">
                    {draft.education
                      .filter((ed) => ed.degree.trim() || ed.school.trim() || ed.year.trim())
                      .map((ed) => (
                        <div key={ed.id} className="space-y-0.5">
                          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                            <span className="font-bold text-slate-900">
                              {ed.degree || 'Degree / Qualification'}
                            </span>
                            {ed.year && (
                              <span className="text-xs font-mono text-slate-500">{ed.year}</span>
                            )}
                          </div>
                          {ed.school && <div className="text-xs text-slate-700">{ed.school}</div>}
                          {ed.details && (
                            <div className="text-xs italic text-slate-500">{ed.details}</div>
                          )}
                        </div>
                      ))}
                  </div>
                </section>
              )}

              {skillList.length > 0 && (
                <section className="space-y-1.5">
                  <h3
                    className="text-[11px] font-bold uppercase tracking-widest border-b border-slate-200 pb-1"
                    style={{ color: draft.accentHex }}
                  >
                    Skills
                  </h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-700">
                    {skillList.join(' · ')}
                  </p>
                </section>
              )}

              {draft.languages.some((l) => l.language.trim()) && (
                <section className="space-y-1.5">
                  <h3
                    className="text-[11px] font-bold uppercase tracking-widest border-b border-slate-200 pb-1"
                    style={{ color: draft.accentHex }}
                  >
                    Languages
                  </h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-700">
                    {draft.languages
                      .filter((l) => l.language.trim())
                      .map((l) => `${l.language.trim()} (${l.proficiency})`)
                      .join(' · ')}
                  </p>
                </section>
              )}

              {draft.certifications.trim() && (
                <section className="space-y-1.5">
                  <h3
                    className="text-[11px] font-bold uppercase tracking-widest border-b border-slate-200 pb-1"
                    style={{ color: draft.accentHex }}
                  >
                    Certifications &amp; Awards
                  </h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-700">
                    {draft.certifications}
                  </p>
                </section>
              )}

              {draft.customSections
                .filter((s) => s.heading.trim() && s.content.trim())
                .map((sec) => (
                  <section key={sec.id} className="space-y-1.5">
                    <h3
                      className="text-[11px] font-bold uppercase tracking-widest border-b border-slate-200 pb-1"
                      style={{ color: draft.accentHex }}
                    >
                      {sec.heading}
                    </h3>
                    <div className="text-xs sm:text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                      {sec.content}
                    </div>
                  </section>
                ))}

              {(draft.references.some((r) => r.name.trim()) || draft.referencesOnRequest) && (
                <section className="space-y-1.5">
                  <h3
                    className="text-[11px] font-bold uppercase tracking-widest border-b border-slate-200 pb-1"
                    style={{ color: draft.accentHex }}
                  >
                    References
                  </h3>
                  {draft.references.some((r) => r.name.trim()) ? (
                    <div className="space-y-1 text-xs sm:text-sm text-slate-700">
                      {draft.references
                        .filter((r) => r.name.trim())
                        .map((rf) => (
                          <div key={rf.id}>
                            <strong className="text-slate-900">{rf.name}</strong>
                            {rf.roleOrCompany ? ` — ${rf.roleOrCompany}` : ''}
                            {rf.contact ? ` · ${rf.contact}` : ''}
                          </div>
                        ))}
                    </div>
                  ) : (
                    <p className="text-xs italic text-slate-500">References available upon request.</p>
                  )}
                </section>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
