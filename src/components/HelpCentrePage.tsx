import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Compass,
  HelpCircle,
  LifeBuoy,
  Mail,
  MessageSquarePlus,
  Search,
  Send,
  Wrench,
  X,
} from 'lucide-react';
import {
  useWorkspace,
  type SupportFeedbackCategory,
} from '../context/WorkspaceContext';
import {
  GETTING_STARTED_STEPS,
  HELP_FAQS,
  POPULAR_HELP_TOPICS,
  TOOL_TUTORIALS,
  TROUBLESHOOTING_GUIDES,
  TUTORIAL_CATEGORIES,
  type FaqCategory,
  type ToolTutorial,
  type TutorialCategoryId,
} from '../data/helpCentreData';
import { getCategoryById, getToolById } from '../tools/registry';
import { getLocalizedCategory, getLocalizedTool } from '../i18n/catalogTranslations';
import { LifeHubLogo } from './LifeHubLogo';
import { safeParseApiJson } from '../utils/safeApiJson';
import { AdUnit } from './ads/AdUnit';
import { AdUnit } from './ads/AdUnit';

export type HelpTab =
  | 'all'
  | 'getting-started'
  | 'tutorials'
  | 'troubleshooting'
  | 'faq'
  | 'support';

interface HelpCentrePageProps {
  onBack: () => void;
  onOpenTool: (toolId: string) => void;
  onNavigateHash: (hash: string) => void;
  initialTab?: HelpTab;
}

const COMPLETED_TUTORIALS_STORAGE_KEY = 'lifehub_help_completed_tutorials_v1';

interface IssueCategoryOption {
  id: 'technical' | 'account' | 'tool' | 'feature' | 'feedback';
  label: string;
  supportKind: SupportFeedbackCategory;
}

const ISSUE_CATEGORIES: IssueCategoryOption[] = [
  { id: 'technical', label: 'Technical Problem', supportKind: 'bug' },
  { id: 'account', label: 'Account Problem', supportKind: 'assistance' },
  { id: 'tool', label: 'Tool Problem', supportKind: 'bug' },
  { id: 'feature', label: 'Feature Suggestion', supportKind: 'feature' },
  { id: 'feedback', label: 'General Feedback', supportKind: 'feedback' },
];

interface SupportStatusInfo {
  emailDeliveryConfigured: boolean;
  firebaseSupportCollection: string;
  configurationNeeded?: string[];
}

function loadCompletedTutorials(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(COMPLETED_TUTORIALS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function saveCompletedTutorials(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(COMPLETED_TUTORIALS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore quota errors
  }
}

const TutorialDiagram: React.FC<{ steps: [string, string, string] }> = ({ steps }) => {
  const gradId = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 600 96"
      className="w-full h-auto rounded-xl border border-slate-200/80 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#081426]"
      role="img"
      aria-label={`Workflow diagram: ${steps.join(' to ')}`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2878FF" />
          <stop offset="100%" stopColor="#7654E8" />
        </linearGradient>
      </defs>
      {[0, 1, 2].map((idx) => {
        const x = 18 + idx * 196;
        return (
          <g key={idx}>
            <rect
              x={x}
              y={16}
              width={168}
              height={64}
              rx={12}
              fill="currentColor"
              className="text-white dark:text-[#102442]"
              stroke="#2878FF"
              strokeOpacity={0.35}
              strokeWidth={1.5}
            />
            <circle cx={x + 22} cy={48} r={12} fill={`url(#${gradId})`} />
            <text
              x={x + 22}
              y={52}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="11"
              fontWeight="700"
              fontFamily="sans-serif"
            >
              {idx + 1}
            </text>
            <text
              x={x + 42}
              y={52}
              fill="currentColor"
              className="text-slate-800 dark:text-white"
              fontSize="11.5"
              fontWeight="600"
              fontFamily="sans-serif"
            >
              {steps[idx]}
            </text>
            {idx < 2 && (
              <path
                d={`M ${x + 173} 48 L ${x + 190} 48 M ${x + 185} 43 L ${x + 191} 48 L ${x + 185} 53`}
                stroke="#2878FF"
                strokeWidth={2}
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
};

interface UnifiedSearchResult {
  key: string;
  sectionLabel: string;
  title: string;
  snippet: string;
  onSelect: () => void;
}

export const HelpCentrePage: React.FC<HelpCentrePageProps> = ({
  onBack,
  onOpenTool,
  onNavigateHash,
  initialTab = 'all',
}) => {
  const { user, userProfile, supportFeedbackList, submitSupportFeedback, t, language } = useWorkspace();

  const [activeTab, setActiveTab] = useState<HelpTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');

  // Tutorials State
  const [selectedTutorialCat, setSelectedTutorialCat] = useState<TutorialCategoryId>('all');
  const [completionFilter, setCompletionFilter] = useState<'all' | 'uncompleted' | 'completed'>('all');
  const [selectedTutorialId, setSelectedTutorialId] = useState<string | null>(null);
  const [completedTutorials, setCompletedTutorials] = useState<string[]>(() => loadCompletedTutorials());

  // FAQs State
  const [selectedFaqCat, setSelectedFaqCat] = useState<FaqCategory | 'All'>('All');
  const [openFaqId, setOpenFaqId] = useState<string | null>(HELP_FAQS[0]?.id ?? null);

  // Troubleshooting highlight
  const [highlightedTsId, setHighlightedTsId] = useState<string | null>(null);

  // Contact & Support Form State
  const [supportStatusInfo, setSupportStatusInfo] = useState<SupportStatusInfo | null>(null);
  const [senderName, setSenderName] = useState(
    () => userProfile.displayName || user?.displayName || ''
  );
  const [contactEmail, setContactEmail] = useState(() => user?.email || '');
  const [issueCatId, setIssueCatId] = useState<IssueCategoryOption['id']>('technical');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [formErrors, setFormErrors] = useState<{
    senderName?: string;
    contactEmail?: string;
    subject?: string;
    message?: string;
  }>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<{
    ok: boolean;
    syncedToCloud: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
    if (initialTab !== 'tutorials') {
      setSelectedTutorialId(null);
    }
  }, [initialTab]);

  useEffect(() => {
    if (!senderName && (userProfile.displayName || user?.displayName)) {
      setSenderName(userProfile.displayName || user?.displayName || '');
    }
  }, [senderName, user?.displayName, userProfile.displayName]);

  useEffect(() => {
    if (!contactEmail && user?.email) {
      setContactEmail(user.email);
    }
  }, [contactEmail, user?.email]);

  useEffect(() => {
    let active = true;
    fetch('/api/support/status')
      .then((res) => (res.ok ? safeParseApiJson<SupportStatusInfo>(res) : null))
      .then((parsed) => {
        if (active && parsed && parsed.ok) {
          setSupportStatusInfo(parsed.data);
        }
      })
      .catch(() => {
        // fallback cleanly when backend endpoint unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleTutorialCompleted = (tutorialId: string) => {
    setCompletedTutorials((prev) => {
      const exists = prev.includes(tutorialId);
      const next = exists ? prev.filter((id) => id !== tutorialId) : [...prev, tutorialId];
      saveCompletedTutorials(next);
      return next;
    });
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredTutorials = useMemo(() => {
    return TOOL_TUTORIALS.filter((tut) => {
      const catOk = selectedTutorialCat === 'all' || tut.category === selectedTutorialCat;
      if (!catOk) return false;
      const isDone = completedTutorials.includes(tut.id);
      if (completionFilter === 'completed' && !isDone) return false;
      if (completionFilter === 'uncompleted' && isDone) return false;
      if (!normalizedQuery) return true;
      return (
        tut.title.toLowerCase().includes(normalizedQuery) ||
        tut.categoryLabel.toLowerCase().includes(normalizedQuery) ||
        tut.summary.toLowerCase().includes(normalizedQuery) ||
        tut.whatItDoes.toLowerCase().includes(normalizedQuery) ||
        tut.keywords.some((kw) => kw.toLowerCase().includes(normalizedQuery)) ||
        tut.steps.some((step) => step.toLowerCase().includes(normalizedQuery))
      );
    });
  }, [completedTutorials, completionFilter, normalizedQuery, selectedTutorialCat]);

  const filteredFaqs = useMemo(() => {
    return HELP_FAQS.filter((item) => {
      const catOk = selectedFaqCat === 'All' || item.category === selectedFaqCat;
      if (!catOk) return false;
      if (!normalizedQuery) return true;
      return (
        item.q.toLowerCase().includes(normalizedQuery) ||
        item.a.toLowerCase().includes(normalizedQuery) ||
        item.category.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [normalizedQuery, selectedFaqCat]);

  const filteredTroubleshooting = useMemo(() => {
    if (!normalizedQuery) return TROUBLESHOOTING_GUIDES;
    return TROUBLESHOOTING_GUIDES.filter(
      (item) =>
        item.issue.toLowerCase().includes(normalizedQuery) ||
        item.summary.toLowerCase().includes(normalizedQuery) ||
        item.causes.some((c) => c.toLowerCase().includes(normalizedQuery)) ||
        item.steps.some((s) => s.toLowerCase().includes(normalizedQuery)) ||
        item.keywords.some((k) => k.toLowerCase().includes(normalizedQuery))
    );
  }, [normalizedQuery]);

  const filteredGettingStarted = useMemo(() => {
    if (!normalizedQuery) return GETTING_STARTED_STEPS;
    return GETTING_STARTED_STEPS.filter(
      (step) =>
        step.title.toLowerCase().includes(normalizedQuery) ||
        step.summary.toLowerCase().includes(normalizedQuery) ||
        step.instructions.some((line) => line.toLowerCase().includes(normalizedQuery))
    );
  }, [normalizedQuery]);

  // Unified Instant Search Results when searchQuery is non-empty
  const unifiedResults = useMemo<UnifiedSearchResult[]>(() => {
    if (!normalizedQuery) return [];
    const results: UnifiedSearchResult[] = [];

    for (const tut of TOOL_TUTORIALS) {
      const hay = `${tut.title} ${tut.categoryLabel} ${tut.summary} ${tut.whatItDoes} ${tut.keywords.join(' ')}`.toLowerCase();
      if (hay.includes(normalizedQuery)) {
        results.push({
          key: `tut-${tut.id}`,
          sectionLabel: `Tutorial · ${tut.categoryLabel}`,
          title: tut.title,
          snippet: tut.summary,
          onSelect: () => {
            setActiveTab('tutorials');
            setSelectedTutorialCat('all');
            setCompletionFilter('all');
            setSelectedTutorialId(tut.id);
          },
        });
      }
    }

    for (const faq of HELP_FAQS) {
      const hay = `${faq.q} ${faq.a} ${faq.category}`.toLowerCase();
      if (hay.includes(normalizedQuery)) {
        results.push({
          key: `faq-${faq.id}`,
          sectionLabel: `FAQ · ${faq.category}`,
          title: faq.q,
          snippet: faq.a,
          onSelect: () => {
            setActiveTab('faq');
            setSelectedFaqCat('All');
            setOpenFaqId(faq.id);
          },
        });
      }
    }

    for (const ts of TROUBLESHOOTING_GUIDES) {
      const hay = `${ts.issue} ${ts.summary} ${ts.causes.join(' ')} ${ts.steps.join(' ')} ${ts.keywords.join(' ')}`.toLowerCase();
      if (hay.includes(normalizedQuery)) {
        results.push({
          key: `ts-${ts.id}`,
          sectionLabel: 'Troubleshooting Guide',
          title: ts.issue,
          snippet: ts.summary,
          onSelect: () => {
            setActiveTab('troubleshooting');
            setHighlightedTsId(ts.id);
          },
        });
      }
    }

    for (const gs of GETTING_STARTED_STEPS) {
      const hay = `${gs.title} ${gs.summary} ${gs.instructions.join(' ')}`.toLowerCase();
      if (hay.includes(normalizedQuery)) {
        results.push({
          key: `gs-${gs.stepNumber}`,
          sectionLabel: `Getting Started · Step ${gs.stepNumber}`,
          title: gs.title,
          snippet: gs.summary,
          onSelect: () => {
            setActiveTab('getting-started');
          },
        });
      }
    }

    return results;
  }, [normalizedQuery]);

  const selectedTutorial: ToolTutorial | null = useMemo(
    () => TOOL_TUTORIALS.find((t) => t.id === selectedTutorialId) ?? null,
    [selectedTutorialId]
  );

  const selectedIssueOption = useMemo(
    () => ISSUE_CATEGORIES.find((c) => c.id === issueCatId) ?? ISSUE_CATEGORIES[0],
    [issueCatId]
  );

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: typeof formErrors = {};
    const trimmedName = senderName.trim();
    const trimmedEmail = contactEmail.trim();
    const trimmedSubject = subject.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2) {
      nextErrors.senderName = 'Please enter your name (at least 2 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.contactEmail = 'Please enter a valid email address.';
    }
    if (trimmedSubject.length < 3) {
      nextErrors.subject = 'Please enter a clear subject (at least 3 characters).';
    }
    if (trimmedMessage.length < 10) {
      nextErrors.message = 'Please describe your question or issue (at least 10 characters).';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      setSubmitStatus({
        ok: false,
        syncedToCloud: false,
        message: 'Please correct the highlighted fields below before submitting.',
      });
      return;
    }

    setFormErrors({});
    setSubmitting(true);
    setSubmitStatus(null);
    const res = await submitSupportFeedback({
      category: selectedIssueOption.supportKind,
      issueLabel: selectedIssueOption.label,
      senderName: trimmedName,
      subject: trimmedSubject,
      message: trimmedMessage,
      contactEmail: trimmedEmail,
    });
    setSubmitStatus(res);
    setSubmitting(false);
    if (res.ok) {
      setSubject('');
      setMessage('');
    }
  };

  const faqCategories: Array<FaqCategory | 'All'> = [
    'All',
    'Account & Sign-In',
    'Getting Started',
    'Using Tools',
    'Saving & Workspace',
    'Cloud Synchronization',
    'Support & Privacy',
  ];

  const showSection = (section: Exclude<HelpTab, 'all'>) =>
    activeTab === 'all' || activeTab === section;

  const totalCompletedCount = completedTutorials.filter((id) =>
    TOOL_TUTORIALS.some((t) => t.id === id)
  ).length;

  return (
    <div className="space-y-8 pb-12">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#102442] px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-[#E2EBFA] hover:border-[#2878FF] transition-colors"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          {t.backHome}
        </button>

        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-[#AFC4E8]">
          <LifeHubLogo variant="compact" />
          <span>{t.navHelp}</span>
        </div>
      </div>

      {/* Hero Search Header */}
      <section className="lh-card rounded-3xl border border-slate-200/90 dark:border-[#2878FF]/30 bg-white/95 dark:bg-[#102442]/95 p-6 sm:p-8 shadow-sm space-y-5">
        <div className="max-w-3xl space-y-3.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-[#66A3FF]">
            <LifeBuoy className="h-4 w-4" />
            <span>{t.navHelp}</span>
          </div>

          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {t.helpTitle}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-[#AFC4E8] leading-relaxed">
            {t.helpSubtitle}
          </p>

          <div className="relative">
            <Search className="pointer-events-none absolute start-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 dark:text-[#AFC4E8]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.helpSearchPlaceholder}
              aria-label={t.helpSearchPlaceholder}
              className="w-full min-h-[48px] rounded-2xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#081426] ps-11 pe-11 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#AFC4E8]/70 focus:border-[#2878FF] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t.commonClear}
                className="absolute end-3 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 dark:text-[#AFC4E8] dark:hover:bg-[#172C49]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-100 dark:border-[#2878FF]/20">
          {(
            [
              { id: 'all', label: t.helpTabOverview },
              { id: 'getting-started', label: `${t.helpTabGettingStarted} (${GETTING_STARTED_STEPS.length})` },
              { id: 'tutorials', label: `${t.helpTabTutorials} (${TOOL_TUTORIALS.length})` },
              { id: 'troubleshooting', label: `${t.helpTabTroubleshoot} (${TROUBLESHOOTING_GUIDES.length})` },
              { id: 'faq', label: `${t.helpTabFaq} (${HELP_FAQS.length})` },
              { id: 'support', label: t.helpTabContact },
            ] as Array<{ id: HelpTab; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                if (tab.id !== 'tutorials') setSelectedTutorialId(null);
              }}
              className={`min-h-[38px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors tabular-nums ${
                activeTab === tab.id
                  ? 'border-[#2878FF] lh-accent-bg text-white shadow-sm'
                  : 'border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#081426]/65 text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Live Unified Search Results */}
      {normalizedQuery !== '' && (
        <section
          aria-label="Help Centre search results"
          className="lh-card rounded-2xl border border-[#2878FF]/35 bg-white/95 dark:bg-[#102442] p-5 sm:p-6 space-y-4 shadow-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                {t.searchResultsTitle}: “{searchQuery.trim()}” ({unifiedResults.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
                {t.helpSubtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="rounded-xl border border-slate-200 dark:border-[#2878FF]/30 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#E2EBFA] hover:border-[#2878FF]"
            >
              {t.commonClear}
            </button>
          </div>

          {unifiedResults.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#081426] p-6 text-center space-y-3">
              <p className="text-sm font-semibold text-slate-800 dark:text-white">
                {t.helpNoResults}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF]"
                >
                  {t.commonClear}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveTab('support');
                  }}
                  className="rounded-xl lh-accent-bg px-4 py-2 text-xs font-semibold text-white"
                >
                  {t.helpTabContact}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {unifiedResults.slice(0, 12).map((res) => (
                <button
                  key={res.key}
                  type="button"
                  onClick={res.onSelect}
                  className="text-start rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50/85 dark:bg-[#172C49]/85 p-4 hover:border-[#2878FF] transition space-y-1.5 flex flex-col justify-between"
                >
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-[#66A3FF]">
                      {res.sectionLabel}
                    </div>
                    <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {res.title}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-[#AFC4E8] line-clamp-2">
                      {res.snippet}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-blue-600 dark:text-[#66A3FF]">
                    <span>{t.commonOpen}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Popular Help Topics (on Overview / All tab when not filtering) */}
      {activeTab === 'all' && !normalizedQuery && (
        <section className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {t.helpTabOverview}
            </h2>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {POPULAR_HELP_TOPICS.map((topic) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => {
                  setActiveTab(topic.tab);
                  setSelectedTutorialId(null);
                }}
                className="lh-card text-start rounded-2xl border border-slate-200/90 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/85 p-5 hover:border-[#2878FF] transition space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    {topic.title}
                  </h3>
                  <ArrowUpRight className="h-4 w-4 text-[#2878FF] dark:text-[#66A3FF] shrink-0 rtl:-scale-x-100" />
                </div>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8] leading-relaxed">
                  {topic.description}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Beginner-Friendly 10-Step Getting Started Guide */}
      {showSection('getting-started') && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Compass className="h-5 w-5 text-blue-600 dark:text-[#66A3FF]" />
                <span>{t.helpTabGettingStarted}</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8]">
                A 10-step walkthrough covering navigation, categories, search, Favourites, Workspace, and LifeHub AI.
              </p>
            </div>
          </div>

          {filteredGettingStarted.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#102442] p-5 text-sm text-slate-600 dark:text-[#AFC4E8]">
              {t.helpNoResults}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredGettingStarted.map((step) => (
                <article
                  key={step.stepNumber}
                  className="lh-card rounded-2xl border border-slate-200/90 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/85 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl lh-accent-bg font-mono text-xs font-bold text-white tabular-nums">
                        {step.stepNumber}
                      </span>
                      <div>
                        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                          {step.title}
                        </h3>
                        <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8] leading-relaxed">
                          {step.summary}
                        </p>
                      </div>
                    </div>

                    <ul className="space-y-1.5 ps-11 text-xs text-slate-700 dark:text-[#CBD8F0]">
                      {step.instructions.map((line, idx) => (
                        <li key={idx} className="leading-relaxed">
                          • {line}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="ps-11 pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigateHash(step.targetHash)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-blue-200 dark:border-[#2878FF]/35 bg-blue-50/70 dark:bg-[#102442] px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-[#66A3FF] hover:border-[#2878FF] transition-colors"
                    >
                      <span>{step.actionLabel}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'all' && !normalizedQuery && (
        <AdUnit placement="educationContent" variant="horizontal" />
      )}

      {/* Step-by-Step Tool Tutorials (32 Verified Tools + Interactive Detail Reader) */}
      {showSection('tutorials') && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-blue-600 dark:text-[#66A3FF]" />
                <span>{t.helpTabTutorials}</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8]">
                Practical guides for {TOOL_TUTORIALS.length} real LifeHub tools with live launch links and progress tracking.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-[#E2EBFA] tabular-nums">
              {totalCompletedCount} / {TOOL_TUTORIALS.length} {t.wsTaskCompletedLabel}
            </div>
          </div>

          {selectedTutorial ? (
            /* Tutorial Detail Reader */
            <article className="lh-card rounded-3xl border border-slate-200/90 dark:border-[#2878FF]/30 bg-white/95 dark:bg-[#102442]/95 p-6 sm:p-8 space-y-6 shadow-md">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-[#2878FF]/20 pb-4">
                <button
                  type="button"
                  onClick={() => setSelectedTutorialId(null)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#172C49] px-3.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF]"
                >
                  <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
                  <span>{t.commonBack}</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleTutorialCompleted(selectedTutorial.id)}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      completedTutorials.includes(selectedTutorial.id)
                        ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#172C49] text-slate-700 dark:text-[#E2EBFA] hover:border-[#2878FF]'
                    }`}
                  >
                    {completedTutorials.includes(selectedTutorial.id) ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        <span>{t.wsTaskCompletedLabel}</span>
                      </>
                    ) : (
                      <>
                        <Circle className="h-4 w-4" />
                        <span>{t.wsTaskCompletedLabel}</span>
                      </>
                    )}
                  </button>

                  {(() => {
                    const matchedTool = getToolById(selectedTutorial.toolId);
                    if (!matchedTool) return null;
                    const localizedTool = getLocalizedTool(matchedTool, language);
                    return (
                      <button
                        type="button"
                        onClick={() => onOpenTool(selectedTutorial.toolId)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl lh-accent-bg px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:brightness-110 transition"
                      >
                        <span>
                          {t.openToolLabel} · {localizedTool.name}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
                      </button>
                    );
                  })()}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-[#66A3FF]">
                  {selectedTutorial.categoryLabel}
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                  {selectedTutorial.title}
                </h3>
                <p className="text-sm sm:text-base text-slate-600 dark:text-[#AFC4E8] max-w-3xl">
                  {selectedTutorial.summary}
                </p>
              </div>

              <TutorialDiagram steps={selectedTutorial.diagramSteps} />

              <div className="grid gap-4 md:grid-cols-3">
                <div className="rounded-2xl border border-slate-200/80 dark:border-[#2878FF]/20 bg-slate-50/80 dark:bg-[#172C49]/75 p-4 space-y-1.5">
                  <h4 className="font-display text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-[#66A3FF]">
                    1. What the Tool Does
                  </h4>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-[#E2EBFA]">
                    {selectedTutorial.whatItDoes}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 dark:border-[#2878FF]/20 bg-slate-50/80 dark:bg-[#172C49]/75 p-4 space-y-1.5">
                  <h4 className="font-display text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-[#66A3FF]">
                    2. When to Use It
                  </h4>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-[#E2EBFA]">
                    {selectedTutorial.whenToUse}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 dark:border-[#2878FF]/20 bg-slate-50/80 dark:bg-[#172C49]/75 p-4 space-y-1.5">
                  <h4 className="font-display text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-[#66A3FF]">
                    3. How to Open It
                  </h4>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-[#E2EBFA]">
                    {selectedTutorial.howToOpen}
                  </p>
                </div>
              </div>

              <div className="grid gap-5 lg:grid-cols-12">
                <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-[#2878FF]/25 bg-white dark:bg-[#081426]/65 p-5 space-y-3">
                  <h4 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    4. Step-by-Step Instructions
                  </h4>
                  <ol className="space-y-3 text-xs sm:text-sm text-slate-700 dark:text-[#E2EBFA]">
                    {selectedTutorial.steps.map((step, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg lh-accent-bg font-mono text-xs font-bold text-white tabular-nums">
                          {idx + 1}
                        </span>
                        <span className="leading-relaxed">{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="lg:col-span-5 space-y-4">
                  <div className="rounded-2xl border border-slate-200/80 dark:border-[#2878FF]/25 bg-slate-50/80 dark:bg-[#172C49]/75 p-4 space-y-1.5">
                    <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      5. How to Save or Download
                    </h4>
                    <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-[#AFC4E8]">
                      {selectedTutorial.howToSave}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-800/50 bg-emerald-50/70 dark:bg-emerald-950/25 p-4 space-y-1.5">
                    <h4 className="font-display text-sm font-bold text-emerald-800 dark:text-emerald-300">
                      Helpful Tips
                    </h4>
                    {selectedTutorial.tips.map((tip, i) => (
                      <p key={i} className="text-xs leading-relaxed text-emerald-900/90 dark:text-emerald-200">
                        • {tip}
                      </p>
                    ))}
                  </div>

                  <div className="rounded-2xl border border-amber-200/80 dark:border-amber-800/50 bg-amber-50/70 dark:bg-amber-950/25 p-4 space-y-1">
                    <h4 className="font-display text-sm font-bold text-amber-800 dark:text-amber-300">
                      Watch Out For
                    </h4>
                    <p className="text-xs leading-relaxed text-amber-900/90 dark:text-amber-200">
                      {selectedTutorial.warning}
                    </p>
                  </div>
                </div>
              </div>

              {selectedTutorial.relatedIds.length > 0 && (
                <div className="border-t border-slate-100 dark:border-[#2878FF]/20 pt-4 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#AFC4E8]">
                    Related Tutorials
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selectedTutorial.relatedIds.map((rid) => {
                      const rel = TOOL_TUTORIALS.find((t) => t.id === rid);
                      if (!rel) return null;
                      return (
                        <button
                          key={rel.id}
                          type="button"
                          onClick={() => setSelectedTutorialId(rel.id)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#172C49] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-white hover:border-[#2878FF]"
                        >
                          <span>{rel.title}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-[#2878FF]" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </article>
          ) : (
            /* Tutorials Directory & Filters */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {TUTORIAL_CATEGORIES.map((cat) => {
                    const rawCat = cat.id !== 'all' ? getCategoryById(cat.id as never) : undefined;
                    const matchedCat = rawCat ? getLocalizedCategory(rawCat, language) : undefined;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedTutorialCat(cat.id)}
                        className={`min-h-[34px] rounded-xl border px-3 py-1 text-xs font-semibold transition-colors ${
                          selectedTutorialCat === cat.id
                            ? 'border-[#2878FF] bg-blue-50 dark:bg-[#2878FF]/25 text-blue-700 dark:text-white'
                            : 'border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442] text-slate-600 dark:text-[#AFC4E8] hover:border-[#2878FF]'
                        }`}
                      >
                        {cat.id === 'all' ? t.commonAll : matchedCat?.name || cat.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: t.commonAll },
                      { id: 'uncompleted', label: t.wsTaskPendingLabel },
                      { id: 'completed', label: t.wsTaskCompletedLabel },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setCompletionFilter(f.id)}
                      className={`min-h-[34px] rounded-xl border px-3 py-1 text-xs font-semibold transition-colors ${
                        completionFilter === f.id
                          ? 'border-[#7654E8] bg-violet-50 dark:bg-[#7654E8]/25 text-violet-700 dark:text-white'
                          : 'border-slate-200 dark:border-[#2878FF]/20 text-slate-600 dark:text-[#AFC4E8]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredTutorials.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#102442] p-6 text-center space-y-2">
                  <p className="text-sm text-slate-600 dark:text-[#AFC4E8]">
                    {t.helpNoResults}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTutorialCat('all');
                      setCompletionFilter('all');
                      setSearchQuery('');
                    }}
                    className="rounded-xl border border-slate-200 dark:border-[#2878FF]/30 px-3.5 py-1.5 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF]"
                  >
                    {t.commonClear}
                  </button>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredTutorials.map((tut) => {
                    const isDone = completedTutorials.includes(tut.id);
                    const matchedTool = getToolById(tut.toolId);
                    const localizedTool = matchedTool ? getLocalizedTool(matchedTool, language) : null;
                    const rawCat = matchedTool ? getCategoryById(matchedTool.category) : undefined;
                    const localizedCat = rawCat ? getLocalizedCategory(rawCat, language) : undefined;
                    return (
                      <article
                        key={tut.id}
                        className="lh-card rounded-2xl border border-slate-200/90 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/85 p-5 flex flex-col justify-between gap-4 shadow-sm"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-[#66A3FF]">
                              {localizedCat?.name || tut.categoryLabel}
                            </span>
                            {isDone && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>{t.wsTaskCompletedLabel}</span>
                              </span>
                            )}
                          </div>
                          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                            {localizedTool?.name || tut.title}
                          </h3>
                          <p className="text-xs leading-relaxed text-slate-600 dark:text-[#AFC4E8]">
                            {tut.summary}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#2878FF]/20">
                          <button
                            type="button"
                            onClick={() => setSelectedTutorialId(tut.id)}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl lh-accent-bg px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110 transition"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            <span>{t.commonPreview}</span>
                          </button>

                          {matchedTool && (
                            <button
                              type="button"
                              onClick={() => onOpenTool(tut.toolId)}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#102442] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#E2EBFA] hover:border-[#2878FF]"
                            >
                              <span>{t.openToolLabel}</span>
                              <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Troubleshooting Section (8 Practical Guides) */}
      {showSection('troubleshooting') && (
        <section className="lh-card rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/85 p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Wrench className="h-5 w-5 text-blue-600 dark:text-[#66A3FF]" />
              <span>{t.helpTabTroubleshoot}</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8]">
              Practical diagnostics and clear steps when something does not work as expected.
            </p>
          </div>

          {filteredTroubleshooting.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-[#AFC4E8]">
              {t.helpNoResults}
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredTroubleshooting.map((item) => {
                const isHighlighted = highlightedTsId === item.id;
                return (
                  <article
                    key={item.id}
                    className={`rounded-2xl border p-4 sm:p-5 space-y-3 transition-colors ${
                      isHighlighted
                        ? 'border-[#2878FF] bg-blue-50/70 dark:bg-[#102442]'
                        : 'border-slate-200/80 dark:border-[#2878FF]/20 bg-slate-50/85 dark:bg-[#102442]'
                    }`}
                  >
                    <div className="space-y-1">
                      <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-start gap-2">
                        <AlertCircle className="h-4.5 w-4.5 text-amber-500 shrink-0 mt-0.5" />
                        <span>{item.issue}</span>
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-[#AFC4E8] ps-6">
                        {item.summary}
                      </p>
                    </div>

                    <div className="ps-6 space-y-2.5 text-xs">
                      <div>
                        <div className="font-bold text-slate-800 dark:text-[#E2EBFA] mb-1">
                          Likely Causes
                        </div>
                        <ul className="space-y-1 text-slate-600 dark:text-[#AFC4E8]">
                          {item.causes.map((cause, idx) => (
                            <li key={idx}>• {cause}</li>
                          ))}
                        </ul>
                      </div>

                      <div>
                        <div className="font-bold text-slate-800 dark:text-[#E2EBFA] mb-1">
                          How to Fix It
                        </div>
                        <ol className="space-y-1 text-slate-700 dark:text-[#CBD8F0]">
                          {item.steps.map((step, idx) => (
                            <li key={idx}>
                              <span className="font-semibold text-blue-600 dark:text-[#66A3FF]">
                                {idx + 1}.
                              </span>{' '}
                              {step}
                            </li>
                          ))}
                        </ol>
                      </div>

                      {item.actionLabel && item.targetHash && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => onNavigateHash(item.targetHash!)}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-xl border border-blue-200 dark:border-[#2878FF]/35 bg-white dark:bg-[#172C49] px-3 py-1 text-xs font-semibold text-blue-700 dark:text-[#66A3FF] hover:border-[#2878FF]"
                          >
                            <span>{item.actionLabel}</span>
                            <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'all' && !normalizedQuery && (
        <AdUnit placement="infoContent" variant="rectangle" />
      )}

      {/* Categorized & Searchable FAQs */}
      {showSection('faq') && (
        <section className="lh-card rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/85 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-blue-600 dark:text-[#66A3FF]" />
                <span>{t.helpTabFaq}</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8]">
                Clear answers about accounts, sign-in, themes, languages, Workspace saving, cloud sync, and support.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {faqCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedFaqCat(cat)}
                className={`min-h-[34px] rounded-xl border px-3 py-1 text-xs font-semibold transition-colors ${
                  selectedFaqCat === cat
                    ? 'border-[#2878FF] bg-blue-50 dark:bg-[#2878FF]/25 text-blue-700 dark:text-white'
                    : 'border-slate-200 dark:border-[#2878FF]/20 text-slate-600 dark:text-[#AFC4E8] hover:border-[#2878FF]'
                }`}
              >
                {cat === 'All' ? t.commonAll : cat}
              </button>
            ))}
          </div>

          <div className="divide-y divide-slate-200 dark:divide-[#2878FF]/20 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#102442] overflow-hidden">
            {filteredFaqs.length === 0 ? (
              <p className="p-4 text-sm text-slate-500 dark:text-[#AFC4E8]">
                {t.helpNoResults}
              </p>
            ) : (
              filteredFaqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div key={faq.id}>
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-3 p-4 text-start hover:bg-slate-50 dark:hover:bg-[#172C49]/60 transition-colors"
                    >
                      <div className="space-y-0.5">
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-[#66A3FF]">
                          {faq.category}
                        </span>
                        <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          {faq.q}
                        </span>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 space-y-2.5 text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-[#AFC4E8]">
                        <p>{faq.a}</p>
                        {faq.actionLabel && faq.targetHash && (
                          <button
                            type="button"
                            onClick={() => onNavigateHash(faq.targetHash!)}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-xl border border-blue-200 dark:border-[#2878FF]/35 bg-blue-50/70 dark:bg-[#172C49] px-3 py-1 text-xs font-semibold text-blue-700 dark:text-[#66A3FF] hover:border-[#2878FF]"
                          >
                            <span>{faq.actionLabel}</span>
                            <ArrowUpRight className="h-3.5 w-3.5 rtl:-scale-x-100" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* Contact & Feedback Section */}
      {showSection('support') && (
        <section className="grid gap-5 lg:grid-cols-5">
          <div className="lg:col-span-3 lh-card rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/85 p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-2.5">
              <MessageSquarePlus className="h-5 w-5 text-blue-600 dark:text-[#66A3FF] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {t.helpFeedbackTitle}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8]">
                  {t.helpTabContact}
                </p>
              </div>
            </div>

            {/* Honest Destination & Configuration Disclosure */}
            <div className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#081426]/80 p-3.5 text-xs text-slate-600 dark:text-[#AFC4E8] space-y-1">
              <div className="font-semibold text-slate-800 dark:text-white">
                Where your submission goes:
              </div>
              <p className="leading-relaxed">
                {user && user.emailVerified
                  ? `Signed-in verified account: saved directly to your encrypted Firebase Cloud log (${supportStatusInfo?.firebaseSupportCollection || 'users/{uid}/supportFeedback'}).`
                  : 'Guest mode: saved locally in this browser’s Support History. Sign in with Google to sync submissions to Firebase.'}
              </p>
              {supportStatusInfo && !supportStatusInfo.emailDeliveryConfigured && (
                <p className="leading-relaxed text-amber-700 dark:text-amber-300">
                  Automated email forwarding is not configured on this server (requires SMTP or
                  Resend credentials). Use &ldquo;Open Email Draft&rdquo; below if you want to
                  send an email directly from your mail app.
                </p>
              )}
            </div>

            {submitStatus && (
              <div
                role="status"
                className={`rounded-xl border p-3.5 text-xs sm:text-sm flex items-start gap-2.5 ${
                  submitStatus.ok
                    ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                    : 'border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
                }`}
              >
                {submitStatus.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                )}
                <span>{submitStatus.ok ? t.helpFeedbackSuccess : submitStatus.message}</span>
              </div>
            )}

            <form noValidate onSubmit={(e) => void handleSupportSubmit(e)} className="space-y-3.5">
              <div>
                <span className="block text-xs font-semibold text-slate-700 dark:text-[#E2EBFA] mb-1.5">
                  {t.helpFeedbackTopic}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {ISSUE_CATEGORIES.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setIssueCatId(opt.id)}
                      className={`min-h-[38px] rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors text-start sm:text-center ${
                        issueCatId === opt.id
                          ? 'border-[#2878FF] bg-blue-50 dark:bg-[#2878FF]/25 text-blue-700 dark:text-white'
                          : 'border-slate-200 dark:border-[#2878FF]/20 text-slate-600 dark:text-[#AFC4E8] hover:border-[#2878FF]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-semibold text-slate-700 dark:text-[#E2EBFA]">
                    {t.helpFeedbackName} *
                  </span>
                  <input
                    type="text"
                    maxLength={80}
                    value={senderName}
                    onChange={(e) => {
                      setSenderName(e.target.value);
                      if (formErrors.senderName) {
                        setFormErrors((prev) => ({ ...prev, senderName: undefined }));
                      }
                    }}
                    placeholder={t.helpFeedbackName}
                    className="mt-1 w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#081426] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#2878FF] focus:outline-none"
                  />
                  {formErrors.senderName && (
                    <span className="mt-1 block text-xs text-rose-600 dark:text-rose-400">
                      {formErrors.senderName}
                    </span>
                  )}
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-slate-700 dark:text-[#E2EBFA]">
                    {t.helpFeedbackEmail} *
                  </span>
                  <input
                    type="email"
                    maxLength={120}
                    value={contactEmail}
                    onChange={(e) => {
                      setContactEmail(e.target.value);
                      if (formErrors.contactEmail) {
                        setFormErrors((prev) => ({ ...prev, contactEmail: undefined }));
                      }
                    }}
                    placeholder="you@example.com"
                    className="mt-1 w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#081426] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#2878FF] focus:outline-none"
                  />
                  {formErrors.contactEmail && (
                    <span className="mt-1 block text-xs text-rose-600 dark:text-rose-400">
                      {formErrors.contactEmail}
                    </span>
                  )}
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-semibold text-slate-700 dark:text-[#E2EBFA]">
                  Subject *
                </span>
                <input
                  type="text"
                  maxLength={120}
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    if (formErrors.subject) {
                      setFormErrors((prev) => ({ ...prev, subject: undefined }));
                    }
                  }}
                  placeholder={t.helpFeedbackTopic}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#081426] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#2878FF] focus:outline-none"
                />
                {formErrors.subject && (
                  <span className="mt-1 block text-xs text-rose-600 dark:text-rose-400">
                    {formErrors.subject}
                  </span>
                )}
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-700 dark:text-[#E2EBFA]">
                  {t.helpFeedbackMessage} *
                </span>
                <textarea
                  rows={4}
                  maxLength={1900}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (formErrors.message) {
                      setFormErrors((prev) => ({ ...prev, message: undefined }));
                    }
                  }}
                  placeholder={t.helpFeedbackMessage}
                  className="mt-1 w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#081426] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#2878FF] focus:outline-none"
                />
                {formErrors.message && (
                  <span className="mt-1 block text-xs text-rose-600 dark:text-rose-400">
                    {formErrors.message}
                  </span>
                )}
              </label>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl lh-accent-bg px-5 py-2 text-sm font-semibold text-white shadow-sm disabled:opacity-60 hover:brightness-110 transition"
                >
                  <Send className="h-4 w-4" />
                  <span>{submitting ? t.commonLoading : t.helpFeedbackSubmit}</span>
                </button>

                <a
                  href={`mailto:lifehub256@gmail.com?subject=${encodeURIComponent(
                    `[${selectedIssueOption.label}] ${subject || 'LifeHub Support Request'}`
                  )}&body=${encodeURIComponent(
                    `Name: ${senderName || 'Visitor'}\nReply Email: ${contactEmail || user?.email || 'N/A'}\nCategory: ${selectedIssueOption.label}\n\n${message || '(Write your message here)'}`
                  )}`}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442] px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-[#E2EBFA] hover:border-[#2878FF]"
                >
                  <Mail className="h-4 w-4" />
                  <span>Open Email Draft</span>
                </a>
              </div>
            </form>
          </div>

          {/* Support History Log */}
          <div className="lg:col-span-2 lh-card rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/85 p-5 sm:p-6 space-y-3">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white tabular-nums">
              {t.wsNavRecent} ({supportFeedbackList.length})
            </h3>
            {supportFeedbackList.length === 0 ? (
              <p className="text-xs leading-relaxed text-slate-500 dark:text-[#AFC4E8]">
                {t.helpNoResults}
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[400px] overflow-y-auto pe-1">
                {supportFeedbackList.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200/80 dark:border-[#2878FF]/20 bg-slate-50 dark:bg-[#102442] p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold uppercase tracking-wider text-blue-600 dark:text-[#66A3FF]">
                        {item.issueLabel || item.category}
                      </span>
                      <span className="text-slate-500 dark:text-[#AFC4E8]">
                        {item.status === 'submitted' ? t.wsSyncStatusSynced : t.wsSyncStatusLocal}
                      </span>
                    </div>
                    <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                      {item.subject}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-[#AFC4E8] line-clamp-2">
                      {item.message}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {new Date(item.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
