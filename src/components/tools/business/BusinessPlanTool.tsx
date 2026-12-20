import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FolderOpen,
  Printer,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { buildBusinessPlanPdfBlob } from '../../../utils/businessPdf';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useNotifications } from '../../../context/NotificationContext';
import { clampNonNegative } from '../../../utils/businessMath';
import { packCareerEnvelope, sanitizeCareerId, unpackCareerRecords } from '../../../utils/careerStorage';
import { consumePendingCareerItemLaunch } from '../../../utils/workspaceStorage';
import { downloadBlob, downloadText, formatMoney } from './businessUi';

interface PlanSection {
  id: string;
  heading: string;
  body: string;
}

interface SavedBusinessPlan {
  id: string;
  savedAt: string;
  businessName: string;
  industry: string;
  location: string;
  description: string;
  targetCustomers: string;
  productsServices: string;
  startupCapital: number;
  marketingStrategy: string;
  businessGoals: string;
  estMonthlyRevenue: number;
  estMonthlyExpenses: number;
  sections: PlanSection[];
}

const PLAN_STORAGE_KEY = 'lifehub_saved_business_plans_v1';

function readSavedPlans(): SavedBusinessPlan[] {
  try {
    const raw = localStorage.getItem(PLAN_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedBusinessPlan[]) : [];
  } catch {
    return [];
  }
}

function buildTwelveSections(input: {
  businessName: string;
  industry: string;
  location: string;
  description: string;
  targetCustomers: string;
  productsServices: string;
  startupCapital: number;
  marketingStrategy: string;
  businessGoals: string;
  estMonthlyRevenue: number;
  estMonthlyExpenses: number;
  currency: string;
}): PlanSection[] {
  const name = input.businessName.trim() || '[Business Name]';
  const ind = input.industry.trim() || '[Industry]';
  const loc = input.location.trim() || '[Location]';
  const capital = formatMoney(clampNonNegative(input.startupCapital), input.currency);
  const mRev = clampNonNegative(input.estMonthlyRevenue);
  const mExp = clampNonNegative(input.estMonthlyExpenses);
  const mNet = mRev - mExp;

  return [
    {
      id: 's1',
      heading: '1. Executive Summary',
      body: `${name} is a ${ind} venture based in ${loc}. ${
        input.description.trim() ||
        'Describe the core mission, problem solved, and value proposition of the business.'
      }\nPrimary Objectives: ${
        input.businessGoals.trim() || 'State measurable milestones for the first 12–24 months.'
      }`,
    },
    {
      id: 's2',
      heading: '2. Business Overview',
      body: `Business Name: ${name}\nIndustry: ${ind}\nPrimary Location: ${loc}\nOverview: ${
        input.description.trim() ||
        'Outline legal structure, ownership, founding background, and operational scope.'
      }`,
    },
    {
      id: 's3',
      heading: '3. Products & Services',
      body:
        input.productsServices.trim() ||
        'List your flagship products or services, pricing tiers, delivery format, and customer benefits.',
    },
    {
      id: 's4',
      heading: '4. Market Analysis Template',
      body: `Industry Context (${ind} in ${loc}):\n• Local Demand Drivers: [Fill in observed customer demand and seasonal trends]\n• Regulatory & Licensing Requirements: [List required permits or registrations in ${loc}]\n• Distribution Channels: [Note direct retail, online, or wholesale channels]`,
    },
    {
      id: 's5',
      heading: '5. Target Audience',
      body:
        input.targetCustomers.trim() ||
        'Define primary customer segments, purchasing power, key pain points, and buying frequency.',
    },
    {
      id: 's6',
      heading: '6. Competitor Analysis Worksheet',
      body: `Direct Competitors: [List 2–4 comparable businesses serving ${loc}]\nIndirect Alternatives: [List substitute ways customers currently solve this problem]\nDifferentiation Edge: [Specify quality, price, convenience, or service advantages for ${name}]`,
    },
    {
      id: 's7',
      heading: '7. Marketing Strategy',
      body:
        input.marketingStrategy.trim() ||
        'Detail customer acquisition channels, referral partnerships, local outreach, and digital presence.',
    },
    {
      id: 's8',
      heading: '8. Operations Plan',
      body: `Daily Operations in ${loc}: Outline supplier sourcing, fulfillment workflow, quality checks, staffing needs, and core tools/software required to serve customers reliably.`,
    },
    {
      id: 's9',
      heading: '9. Startup Costs',
      body: `Planned Initial Startup Capital: ${capital}\nRecommended Allocation Checklist:\n• Equipment, inventory & initial setup\n• Licenses, branding & workspace deposit\n• Working capital reserve (3–6 months of fixed overhead)`,
    },
    {
      id: 's10',
      heading: '10. Revenue Projections',
      body:
        mRev > 0
          ? `Based on your entered monthly revenue estimate of ${formatMoney(mRev, input.currency)}:\n• Quarterly Projected Revenue (3 mo): ${formatMoney(mRev * 3, input.currency)}\n• Annualized Run-Rate (12 mo): ${formatMoney(mRev * 12, input.currency)}\n(Adjust units sold and pricing assumptions in the editor as your pipeline grows.)`
          : 'Enter an estimated monthly revenue figure in the Financial Assumptions panel or outline unit sales targets per month.',
    },
    {
      id: 's11',
      heading: '11. Financial Planning',
      body: `Estimated Monthly Revenue: ${formatMoney(mRev, input.currency)}\nEstimated Monthly Operating Expenses: ${formatMoney(mExp, input.currency)}\nEstimated Monthly Net Cash Flow: ${formatMoney(mNet, input.currency)}\nStartup Capital Entered: ${capital}\nTrack actual receipts and expenses weekly to compare against these baseline assumptions.`,
    },
    {
      id: 's12',
      heading: '12. Growth Strategy',
      body: `Long-Term Goals: ${
        input.businessGoals.trim() || 'Expand recurring revenue, improve unit margins, and scale proven channels.'
      }\nNext Milestones: Validate early customer retention, reinvest net cash flow into highest-margin offerings, and review KPIs quarterly.`,
    },
  ];
}

export const BusinessPlanTool: React.FC = () => {
  const {
    user,
    currency,
    careerItems,
    saveCareerItem,
    deleteCareerItem,
    pendingAiHandoff,
    clearAiHandoff,
  } = useWorkspace();
  const { notify } = useNotifications();

  const [planId, setPlanId] = useState(() => sanitizeCareerId(`bp_${Date.now()}`, 'business-plan'));
  const [businessName, setBusinessName] = useState('');
  const [industry, setIndustry] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [targetCustomers, setTargetCustomers] = useState('');
  const [productsServices, setProductsServices] = useState('');
  const [startupCapital, setStartupCapital] = useState(5000);
  const [marketingStrategy, setMarketingStrategy] = useState('');
  const [businessGoals, setBusinessGoals] = useState('');
  const [estMonthlyRevenue, setEstMonthlyRevenue] = useState(3500);
  const [estMonthlyExpenses, setEstMonthlyExpenses] = useState(2100);

  const [sections, setSections] = useState<PlanSection[]>(() =>
    buildTwelveSections({
      businessName: '',
      industry: '',
      location: '',
      description: '',
      targetCustomers: '',
      productsServices: '',
      startupCapital: 5000,
      marketingStrategy: '',
      businessGoals: '',
      estMonthlyRevenue: 3500,
      estMonthlyExpenses: 2100,
      currency,
    })
  );

  const [legacyPlans, setLegacyPlans] = useState<SavedBusinessPlan[]>(() => readSavedPlans());
  const migratedLegacyRef = useRef(false);
  const pendingLaunchIdRef = useRef<string | null>(consumePendingCareerItemLaunch('business-plan'));
  const [showSaved, setShowSaved] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [copied, setCopied] = useState(false);

  const workspacePlans = useMemo<SavedBusinessPlan[]>(
    () =>
      unpackCareerRecords<SavedBusinessPlan>(careerItems, 'business-plan', (parsed, env) => ({
        id: env.id,
        savedAt:
          typeof parsed.savedAt === 'string' && parsed.savedAt
            ? parsed.savedAt
            : new Date(env.updatedAt || Date.now()).toISOString(),
        businessName: String(parsed.businessName || env.title || 'Untitled Business Plan'),
        industry: String(parsed.industry || ''),
        location: String(parsed.location || ''),
        description: String(parsed.description || ''),
        targetCustomers: String(parsed.targetCustomers || ''),
        productsServices: String(parsed.productsServices || ''),
        startupCapital: Number(parsed.startupCapital || 0),
        marketingStrategy: String(parsed.marketingStrategy || ''),
        businessGoals: String(parsed.businessGoals || ''),
        estMonthlyRevenue: Number(parsed.estMonthlyRevenue || 0),
        estMonthlyExpenses: Number(parsed.estMonthlyExpenses || 0),
        sections: Array.isArray(parsed.sections) ? (parsed.sections as PlanSection[]) : [],
      })),
    [careerItems]
  );

  const savedPlans = useMemo<SavedBusinessPlan[]>(() => {
    const byId = new Map<string, SavedBusinessPlan>();
    for (const wp of workspacePlans) byId.set(wp.id, wp);
    for (const lp of legacyPlans) {
      const clean = sanitizeCareerId(lp.id, 'business-plan');
      if (!byId.has(clean)) byId.set(clean, { ...lp, id: clean });
    }
    return Array.from(byId.values()).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  }, [legacyPlans, workspacePlans]);

  // One-time seamless import of any older local-only business plans into Workspace careerItems
  useEffect(() => {
    if (migratedLegacyRef.current || legacyPlans.length === 0) return;
    migratedLegacyRef.current = true;
    const existingIds = new Set(workspacePlans.map((w) => w.id));
    for (const lp of legacyPlans) {
      const cleanId = sanitizeCareerId(lp.id, 'business-plan');
      if (existingIds.has(cleanId)) continue;
      void saveCareerItem(
        packCareerEnvelope({
          id: cleanId,
          toolType: 'business-plan',
          title: lp.businessName || 'Business Plan',
          status: 'saved',
          progress: 100,
          payload: { ...lp, id: cleanId },
        })
      );
    }
  }, [legacyPlans, saveCareerItem, workspacePlans]);

  // Load business plan when opened from Workspace -> My Documents
  useEffect(() => {
    const targetId = pendingLaunchIdRef.current;
    if (!targetId) return;
    const match = savedPlans.find((p) => p.id === targetId);
    if (!match) return;
    pendingLaunchIdRef.current = null;
    setPlanId(match.id);
    setBusinessName(match.businessName);
    setIndustry(match.industry);
    setLocation(match.location);
    setDescription(match.description);
    setTargetCustomers(match.targetCustomers);
    setProductsServices(match.productsServices);
    setStartupCapital(match.startupCapital);
    setMarketingStrategy(match.marketingStrategy);
    setBusinessGoals(match.businessGoals);
    setEstMonthlyRevenue(match.estMonthlyRevenue);
    setEstMonthlyExpenses(match.estMonthlyExpenses);
    if (match.sections.length > 0) setSections(match.sections);
  }, [savedPlans]);

  const handleRebuildTemplate = () => {
    setSections(
      buildTwelveSections({
        businessName,
        industry,
        location,
        description,
        targetCustomers,
        productsServices,
        startupCapital,
        marketingStrategy,
        businessGoals,
        estMonthlyRevenue,
        estMonthlyExpenses,
        currency,
      })
    );
    notify({
      title: '12-section plan generated',
      message: 'Updated all 12 editable plan sections from your inputs.',
      type: 'success',
    });
  };

  const updateSectionBody = (id: string, body: string) => {
    setSections((prev) => prev.map((s) => (s.id === id ? { ...s, body } : s)));
  };

  const fullMarkdown = [
    `# ${businessName.trim() || 'Business Plan'}`,
    `*${industry.trim() || 'Industry'} · ${location.trim() || 'Location'}*`,
    '',
    ...sections.flatMap((s) => [`## ${s.heading}`, s.body, '']),
  ].join('\n');

  const handleSavePlan = async () => {
    const cleanId = sanitizeCareerId(planId, 'business-plan');
    const title = businessName.trim() || 'Untitled Business Plan';
    const record: SavedBusinessPlan = {
      id: cleanId,
      savedAt: new Date().toISOString(),
      businessName: title,
      industry,
      location,
      description,
      targetCustomers,
      productsServices,
      startupCapital,
      marketingStrategy,
      businessGoals,
      estMonthlyRevenue,
      estMonthlyExpenses,
      sections,
    };
    const saved = await saveCareerItem(
      packCareerEnvelope({
        id: cleanId,
        toolType: 'business-plan',
        title,
        status: 'saved',
        progress: 100,
        payload: record,
      })
    );
    setPlanId(saved.id);
    const nextLegacy = [record, ...legacyPlans.filter((p) => sanitizeCareerId(p.id, 'business-plan') !== cleanId)].slice(0, 30);
    setLegacyPlans(nextLegacy);
    try {
      localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(nextLegacy));
    } catch {
      // ignore quota error
    }
    notify({
      title: 'Business plan saved',
      message:
        user && user.emailVerified
          ? `Saved "${record.businessName}" to your Workspace & Cloud.`
          : `Saved "${record.businessName}" to My Documents on this device.`,
      type: 'success',
    });
  };

  const handleLoadPlan = (p: SavedBusinessPlan) => {
    setPlanId(p.id);
    setBusinessName(p.businessName);
    setIndustry(p.industry);
    setLocation(p.location);
    setDescription(p.description);
    setTargetCustomers(p.targetCustomers);
    setProductsServices(p.productsServices);
    setStartupCapital(p.startupCapital);
    setMarketingStrategy(p.marketingStrategy);
    setBusinessGoals(p.businessGoals);
    setEstMonthlyRevenue(p.estMonthlyRevenue);
    setEstMonthlyExpenses(p.estMonthlyExpenses);
    if (p.sections.length > 0) setSections(p.sections);
    setShowSaved(false);
  };

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    try {
      const blob = await buildBusinessPlanPdfBlob({
        businessName: businessName.trim() || 'Business Plan',
        industry: industry.trim() || 'General Business',
        location: location.trim() || 'Worldwide',
        sections,
      });
      const slug = (businessName.trim() || 'business-plan').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      downloadBlob(blob, `${slug}.pdf`);
    } finally {
      setExportingPdf(false);
    }
  };

  const handleReset = () => {
    setPlanId(`bp_${Date.now()}`);
    setBusinessName('');
    setIndustry('');
    setLocation('');
    setDescription('');
    setTargetCustomers('');
    setProductsServices('');
    setStartupCapital(0);
    setMarketingStrategy('');
    setBusinessGoals('');
    setEstMonthlyRevenue(0);
    setEstMonthlyExpenses(0);
    setSections(
      buildTwelveSections({
        businessName: '',
        industry: '',
        location: '',
        description: '',
        targetCustomers: '',
        productsServices: '',
        startupCapital: 0,
        marketingStrategy: '',
        businessGoals: '',
        estMonthlyRevenue: 0,
        estMonthlyExpenses: 0,
        currency,
      })
    );
  };

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3">
        <div className="flex flex-wrap items-center gap-2">
          {pendingAiHandoff?.toolId === 'business-plan-generator' && (
            <button
              type="button"
              onClick={() => {
                const text = pendingAiHandoff.promptText;
                setDescription(text.slice(0, 800));
                setSections((prev) =>
                  prev.map((sec, idx) => (idx === 0 ? { ...sec, body: text } : sec))
                );
                clearAiHandoff();
                notify({
                  title: 'AI draft applied',
                  message: 'Inserted LifeHub AI outline into your Business Overview and Executive Summary.',
                  type: 'success',
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110"
            >
              Apply AI Draft to Plan
            </button>
          )}
          <button
            type="button"
            onClick={handleRebuildTemplate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Generate 12-Section Plan
          </button>
          <button
            type="button"
            onClick={() => setShowSaved((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
          >
            <FolderOpen className="w-3.5 h-3.5" /> Saved Plans ({savedPlans.length})
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSavePlan}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
          >
            <Save className="w-3.5 h-3.5" /> Save
          </button>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(fullMarkdown).catch(() => {});
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            Copy
          </button>
          <button
            type="button"
            onClick={() => downloadText(fullMarkdown, 'business-plan.md')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" /> .MD
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={exportingPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" /> {exportingPdf ? 'Generating PDF...' : 'Download PDF'}
          </button>
        </div>
      </div>

      {showSaved && (
        <div className="no-print rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Saved Business Plans</h3>
            <button type="button" onClick={() => setShowSaved(false)} className="p-1 text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          {savedPlans.length === 0 ? (
            <p className="text-xs text-slate-500">No saved plans yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {savedPlans.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 bg-slate-50 dark:bg-slate-950"
                >
                  <button type="button" onClick={() => handleLoadPlan(p)} className="text-left min-w-0 flex-1">
                    <div className="text-xs font-semibold truncate">{p.businessName}</div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {p.industry || 'General'} · {p.savedAt.slice(0, 10)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void deleteCareerItem(p.id);
                      const nextLegacy = legacyPlans.filter(
                        (x) => sanitizeCareerId(x.id, 'business-plan') !== p.id
                      );
                      setLegacyPlans(nextLegacy);
                      try {
                        localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(nextLegacy));
                      } catch {
                        // ignore
                      }
                    }}
                    aria-label={`Delete ${p.businessName}`}
                    className="p-1 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Structured Inputs */}
        <div className="no-print lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Business Inputs & Assumptions
          </h3>
          <input
            type="text"
            placeholder="Business Name"
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              placeholder="Industry (e.g. Retail, SaaS)"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Location (City / Country)"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <textarea
            rows={2}
            placeholder="Business Description & Value Proposition"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Target Customers"
            value={targetCustomers}
            onChange={(e) => setTargetCustomers(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Products & Services"
            value={productsServices}
            onChange={(e) => setProductsServices(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Marketing Strategy"
            value={marketingStrategy}
            onChange={(e) => setMarketingStrategy(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
          />
          <textarea
            rows={2}
            placeholder="Business Goals"
            value={businessGoals}
            onChange={(e) => setBusinessGoals(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Startup Capital ({currency})
              </label>
              <input
                type="number"
                min={0}
                value={startupCapital}
                onChange={(e) => setStartupCapital(clampNonNegative(Number(e.target.value)))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Est. Monthly Rev ({currency})
              </label>
              <input
                type="number"
                min={0}
                value={estMonthlyRevenue}
                onChange={(e) => setEstMonthlyRevenue(clampNonNegative(Number(e.target.value)))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Est. Monthly Exp ({currency})
              </label>
              <input
                type="number"
                min={0}
                value={estMonthlyExpenses}
                onChange={(e) => setEstMonthlyExpenses(clampNonNegative(Number(e.target.value)))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-sm font-mono tabular-nums"
              />
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            Template-driven builder — market & competitor sections provide structured worksheets for your own verified local research rather than invented statistics.
          </p>
        </div>

        {/* Editable 12-Section Output */}
        <div className="print-sheet lg:col-span-7 space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {businessName.trim() || 'Business Plan Draft'}
            </h2>
            <p className="text-xs text-blue-600 dark:text-blue-400">
              {[industry.trim() || 'Industry', location.trim() || 'Location'].join(' · ')}
            </p>
          </div>

          <div className="space-y-3">
            {sections.map((sec) => (
              <div key={sec.id} className="space-y-1">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                  {sec.heading}
                </h4>
                <textarea
                  rows={3}
                  value={sec.body}
                  onChange={(e) => updateSectionBody(sec.id, e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3 py-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
