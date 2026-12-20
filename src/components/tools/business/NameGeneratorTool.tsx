import React, { useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Heart,
  PlusCircle,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  BUSINESS_INDUSTRIES,
  GENERATION_QUANTITIES,
  NAMING_STYLES,
  generateBusinessBrands,
  normalizeNameKey,
  type GeneratedBusinessBrand,
  type GenerationQuantity,
  type NamingStyle,
} from '../../../utils/businessNamingEngine';
import {
  buildAvailabilitySearchLinks,
  checkDotComAvailabilityViaRdap,
  type RdapDomainCheckResult,
} from '../../../utils/brandAvailability';
import { buildBusinessNamesPdfBlob } from '../../../utils/businessPdf';
import { useNotifications } from '../../../context/NotificationContext';
import { buildCsvContent, downloadBlob, downloadText } from './businessUi';

const FAV_STORAGE_KEY = 'lifehub_favorite_business_names_v2';
const SAVED_STORAGE_KEY = 'lifehub_saved_business_names_v2';
const BUSINESS_TYPES = ['', 'LLC', 'Co.', 'Studio', 'Inc.', 'Group', 'Labs'];

function readStoredBrands(key: string): GeneratedBusinessBrand[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as GeneratedBusinessBrand[]) : [];
  } catch {
    return [];
  }
}

export const NameGeneratorTool: React.FC = () => {
  const { notify } = useNotifications();

  // Generator controls
  const [selectedIndustryPreset, setSelectedIndustryPreset] = useState<string>('Fashion');
  const [customIndustry, setCustomIndustry] = useState<string>('');
  const [keywords, setKeywords] = useState<string>('elegance, luxury, silk');
  const [style, setStyle] = useState<NamingStyle | 'All'>('All');
  const [quantity, setQuantity] = useState<GenerationQuantity>(20);
  const [businessType, setBusinessType] = useState<string>('');

  // Track previously generated suggestions in current session to prevent repeats
  const sessionSeenRef = useRef<Set<string>>(new Set());
  const batchCounterRef = useRef<number>(0);

  const effectiveIndustry =
    selectedIndustryPreset === '__custom__'
      ? customIndustry.trim() || 'General businesses'
      : selectedIndustryPreset;

  const [generatedList, setGeneratedList] = useState<GeneratedBusinessBrand[]>(() => {
    const initial = generateBusinessBrands({
      keywords: 'elegance, luxury, silk',
      industry: 'Fashion',
      style: 'All',
      quantity: 20,
      businessType: '',
      sessionBatchIndex: 0,
    });
    initial.forEach((item) => sessionSeenRef.current.add(normalizeNameKey(item.name)));
    return initial;
  });

  const [favorites, setFavorites] = useState<GeneratedBusinessBrand[]>(() =>
    readStoredBrands(FAV_STORAGE_KEY)
  );
  const [savedNames, setSavedNames] = useState<GeneratedBusinessBrand[]>(() =>
    readStoredBrands(SAVED_STORAGE_KEY)
  );

  // View, Search, Copy, Export, Availability UI states
  const [activeTab, setActiveTab] = useState<'generated' | 'favorites' | 'saved'>('generated');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const [availabilityTargetId, setAvailabilityTargetId] = useState<string | null>(null);
  const [rdapResults, setRdapResults] = useState<Record<string, RdapDomainCheckResult>>({});
  const [checkingRdapId, setCheckingRdapId] = useState<string | null>(null);

  const handleRegenerate = () => {
    batchCounterRef.current += 1;
    const nextBatch = generateBusinessBrands({
      keywords,
      industry: effectiveIndustry,
      style,
      quantity,
      businessType,
      sessionBatchIndex: batchCounterRef.current,
      excludeNormalizedNames: sessionSeenRef.current,
    });

    // If user exhausted all combinations for very narrow filters, keep generating fresh session cleanly
    if (nextBatch.length === 0) {
      sessionSeenRef.current.clear();
      const fresh = generateBusinessBrands({
        keywords,
        industry: effectiveIndustry,
        style,
        quantity,
        businessType,
        sessionBatchIndex: batchCounterRef.current,
      });
      fresh.forEach((item) => sessionSeenRef.current.add(normalizeNameKey(item.name)));
      setGeneratedList(fresh);
      setActiveTab('generated');
      return;
    }

    nextBatch.forEach((item) => sessionSeenRef.current.add(normalizeNameKey(item.name)));
    setGeneratedList(nextBatch);
    setActiveTab('generated');
  };

  const handleGenerateMore = () => {
    batchCounterRef.current += 1;
    const more = generateBusinessBrands({
      keywords,
      industry: effectiveIndustry,
      style,
      quantity,
      businessType,
      sessionBatchIndex: batchCounterRef.current,
      excludeNormalizedNames: sessionSeenRef.current,
    });

    if (more.length === 0) {
      notify({
        title: 'Unique combinations reached for narrow filter',
        message: 'Try adding more keywords or selecting "All Styles" to keep expanding.',
        type: 'info',
      });
      return;
    }

    more.forEach((item) => sessionSeenRef.current.add(normalizeNameKey(item.name)));
    setGeneratedList((prev) => [...prev, ...more]);
    setActiveTab('generated');
  };

  const handleRemoveGenerated = (id: string) => {
    setGeneratedList((prev) => prev.filter((item) => item.id !== id));
    if (availabilityTargetId === id) setAvailabilityTargetId(null);
  };

  const toggleFavorite = (item: GeneratedBusinessBrand) => {
    setFavorites((prev) => {
      const key = normalizeNameKey(item.name);
      const exists = prev.some((f) => normalizeNameKey(f.name) === key);
      const next = exists
        ? prev.filter((f) => normalizeNameKey(f.name) !== key)
        : [item, ...prev];
      try {
        localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const toggleSaved = (item: GeneratedBusinessBrand) => {
    setSavedNames((prev) => {
      const key = normalizeNameKey(item.name);
      const exists = prev.some((s) => normalizeNameKey(s.name) === key);
      const next = exists
        ? prev.filter((s) => normalizeNameKey(s.name) !== key)
        : [item, ...prev];
      try {
        localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const sourceList =
    activeTab === 'generated' ? generatedList : activeTab === 'favorites' ? favorites : savedNames;

  const visibleList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sourceList;
    return sourceList.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.style.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.handle.toLowerCase().includes(q)
    );
  }, [sourceList, searchQuery]);

  const handleCopyOne = async (item: GeneratedBusinessBrand) => {
    try {
      await navigator.clipboard.writeText(item.name);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyAll = async () => {
    if (visibleList.length === 0) return;
    try {
      await navigator.clipboard.writeText(visibleList.map((i) => i.name).join('\n'));
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 1600);
      notify({
        title: 'Copied business names',
        message: `Copied ${visibleList.length} names to your clipboard.`,
        type: 'success',
      });
    } catch {
      // ignore
    }
  };

  const handleDownloadTxt = () => {
    if (visibleList.length === 0) return;
    const header = [
      `LifeHub Business Name Ideas (${activeTab})`,
      `Industry: ${effectiveIndustry}`,
      `Naming Style: ${style}`,
      `Keywords: ${keywords || 'None'}`,
      `Total Names: ${visibleList.length}`,
      '',
    ];
    const rows = visibleList.map(
      (item, idx) => `${idx + 1}. ${item.name} [${item.style}] (${item.handle}) — ${item.description}`
    );
    downloadText([...header, ...rows].join('\n'), 'lifehub-business-names.txt');
  };

  const handleDownloadCsv = () => {
    if (visibleList.length === 0) return;
    const favKeys = new Set(favorites.map((f) => normalizeNameKey(f.name)));
    const savedKeys = new Set(savedNames.map((s) => normalizeNameKey(s.name)));
    const csv = buildCsvContent(
      ['Business Name', 'Naming Style', 'Suggested Handle', 'Brand Description', 'Favorited', 'Saved'],
      visibleList.map((item) => {
        const k = normalizeNameKey(item.name);
        return [
          item.name,
          item.style,
          item.handle,
          item.description,
          favKeys.has(k) ? 'Yes' : 'No',
          savedKeys.has(k) ? 'Yes' : 'No',
        ];
      })
    );
    downloadText(csv, 'lifehub-business-names.csv', 'text/csv;charset=utf-8');
  };

  const handleDownloadPdf = async () => {
    if (visibleList.length === 0) return;
    setExportingPdf(true);
    try {
      const blob = await buildBusinessNamesPdfBlob({
        industry: effectiveIndustry,
        style: style === 'All' ? 'All 14 Styles' : style,
        keywords,
        items: visibleList,
      });
      downloadBlob(blob, 'lifehub-business-names.pdf');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleRunRdapCheck = async (item: GeneratedBusinessBrand) => {
    setCheckingRdapId(item.id);
    const res = await checkDotComAvailabilityViaRdap(item.domainSlug);
    setRdapResults((prev) => ({ ...prev, [item.id]: res }));
    setCheckingRdapId(null);
  };

  const favKeys = useMemo(
    () => new Set(favorites.map((f) => normalizeNameKey(f.name))),
    [favorites]
  );
  const savedKeys = useMemo(
    () => new Set(savedNames.map((s) => normalizeNameKey(s.name))),
    [savedNames]
  );

  return (
    <div className="space-y-5">
      {/* Studio Configuration Panel */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Keywords */}
          <div className="lg:col-span-2">
            <label
              htmlFor="bn-keywords"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Keywords (separate multiple with commas)
            </label>
            <input
              id="bn-keywords"
              type="text"
              placeholder="e.g. fashion, elegance, luxury, beauty"
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          {/* Industry */}
          <div>
            <label
              htmlFor="bn-industry"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Business Industry
            </label>
            <select
              id="bn-industry"
              value={selectedIndustryPreset}
              onChange={(e) => setSelectedIndustryPreset(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {BUSINESS_INDUSTRIES.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
              <option value="__custom__">Custom industry...</option>
            </select>
          </div>

          {/* Naming Style */}
          <div>
            <label
              htmlFor="bn-style"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Naming Style
            </label>
            <select
              id="bn-style"
              value={style}
              onChange={(e) => setStyle(e.target.value as NamingStyle | 'All')}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="All">All Styles (14 Styles Mix)</option>
              {NAMING_STYLES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Quantity & Optional Suffix */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="bn-quantity"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Quantity
              </label>
              <select
                id="bn-quantity"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value) as GenerationQuantity)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              >
                {GENERATION_QUANTITIES.map((q) => (
                  <option key={q} value={q}>
                    {q} names
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="bn-suffix"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
              >
                Suffix
              </label>
              <select
                id="bn-suffix"
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {BUSINESS_TYPES.map((bt) => (
                  <option key={bt || 'none'} value={bt}>
                    {bt || 'None'}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Custom Industry Input when selected */}
        {selectedIndustryPreset === '__custom__' && (
          <div>
            <label
              htmlFor="bn-custom-industry"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              Enter Custom Industry
            </label>
            <input
              id="bn-custom-industry"
              type="text"
              placeholder="e.g. Solar energy consulting, Pet grooming, Specialty coffee..."
              value={customIndustry}
              onChange={(e) => setCustomIndustry(e.target.value)}
              className="w-full sm:max-w-md rounded-lg border border-blue-300 dark:border-blue-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
        )}

        {/* Primary Generation & Export Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRegenerate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Generate {quantity} Names
            </button>
            <button
              type="button"
              onClick={handleGenerateMore}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-3.5 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 whitespace-nowrap shrink-0"
            >
              <PlusCircle className="w-3.5 h-3.5" /> Generate More (+{quantity})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyAll}
              disabled={visibleList.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              {copiedAll ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              Copy All
            </button>
            <button
              type="button"
              onClick={handleDownloadTxt}
              disabled={visibleList.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" /> TXT
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={visibleList.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={visibleList.length === 0 || exportingPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 border border-slate-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5" /> {exportingPdf ? 'Building PDF...' : 'Download PDF'}
            </button>
          </div>
        </div>
      </div>

      {/* Tabs + Live Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setActiveTab('generated')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
              activeTab === 'generated'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Generated ({generatedList.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('favorites')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
              activeTab === 'favorites'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Favorites ({favorites.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('saved')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition whitespace-nowrap ${
              activeTab === 'saved'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Saved Names ({savedNames.length})
          </button>
        </div>

        <div className="flex items-center gap-2 flex-1 max-w-sm">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search generated names, style, or keyword..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
          {activeTab === 'favorites' && favorites.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setFavorites([]);
                localStorage.removeItem(FAV_STORAGE_KEY);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-300 dark:border-rose-800 px-2.5 py-2 text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear
            </button>
          )}
          {activeTab === 'saved' && savedNames.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSavedNames([]);
                localStorage.removeItem(SAVED_STORAGE_KEY);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-300 dark:border-rose-800 px-2.5 py-2 text-xs font-medium text-rose-600 dark:text-rose-400"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear
            </button>
          )}
        </div>
      </div>

      {/* Results Cards Grid */}
      {visibleList.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-10 text-center space-y-2">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            {activeTab === 'generated'
              ? 'No generated names match your search.'
              : activeTab === 'favorites'
              ? 'No favorite names yet. Click the heart icon on any name card to save it here.'
              : 'No saved names yet. Click the bookmark icon on any card to build your shortlist.'}
          </p>
          {activeTab === 'generated' && (
            <button
              type="button"
              onClick={handleRegenerate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Generate Names
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {visibleList.map((item) => {
            const k = normalizeNameKey(item.name);
            const isFav = favKeys.has(k);
            const isSaved = savedKeys.has(k);
            const isExpanded = availabilityTargetId === item.id;
            const rdap = rdapResults[item.id];
            const links = isExpanded
              ? buildAvailabilitySearchLinks(item.name, item.domainSlug)
              : null;

            return (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/75 p-4 flex flex-col justify-between gap-3 transition-colors hover:border-blue-500/40"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
                        {item.name}
                      </h3>
                      <div className="flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 font-medium mt-0.5">
                        <span>{item.style}</span>
                        <span aria-hidden="true" className="text-slate-400">
                          ·
                        </span>
                        <span className="font-mono text-slate-500 dark:text-slate-400 truncate">
                          {item.handle}
                        </span>
                      </div>
                    </div>

                    {activeTab === 'generated' && (
                      <button
                        type="button"
                        onClick={() => handleRemoveGenerated(item.id)}
                        title="Remove suggestion"
                        aria-label={`Remove ${item.name}`}
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {item.description}
                  </p>
                </div>

                {/* Card Controls */}
                <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleCopyOne(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {copiedId === item.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedId === item.id ? 'Copied' : 'Copy'}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleFavorite(item)}
                        title={isFav ? 'Remove from Favorites' : 'Add to Favorites'}
                        aria-label={`Favorite ${item.name}`}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                          isFav
                            ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                        {isFav ? 'Favorited' : 'Favorite'}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleSaved(item)}
                        title={isSaved ? 'Remove from Saved Names' : 'Save Name'}
                        aria-label={`Save ${item.name}`}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                          isSaved
                            ? 'border-blue-300 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                        {isSaved ? 'Saved' : 'Save'}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setAvailabilityTargetId(isExpanded ? null : item.id)
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      {isExpanded ? 'Hide Checks' : 'Availability'}
                    </button>
                  </div>

                  {/* Honest Availability Drawer */}
                  {isExpanded && links && (
                    <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          Domain, Social & Trademark Checks
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRunRdapCheck(item)}
                          disabled={checkingRdapId === item.id}
                          className="rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          {checkingRdapId === item.id
                            ? 'Checking .com RDAP...'
                            : `Check ${item.domainSlug}.com (RDAP)`}
                        </button>
                      </div>

                      {rdap ? (
                        <div
                          className={`rounded-md px-2.5 py-2 text-[11px] ${
                            rdap.status === 'registered'
                              ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                              : rdap.status === 'unregistered_rdap'
                              ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          <div className="font-medium">{rdap.message}</div>
                          <div className="opacity-75 mt-0.5">Source: {rdap.source}</div>
                        </div>
                      ) : (
                        <p className="text-[11px] text-amber-700 dark:text-amber-300">
                          Domain, social username, and trademark availability have not been verified yet. Run a live .com RDAP lookup or use the direct links below:
                        </p>
                      )}

                      <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-[11px]">
                        <a
                          href={links.icannLookup}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          ICANN Domain <ExternalLink className="w-3 h-3" />
                        </a>
                        <a
                          href={links.namecheapDomainSearch}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          Registrar Search <ExternalLink className="w-3 h-3" />
                        </a>
                        <a
                          href={links.instagramProfile}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          Instagram <ExternalLink className="w-3 h-3" />
                        </a>
                        <a
                          href={links.xProfile}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          X / Twitter <ExternalLink className="w-3 h-3" />
                        </a>
                        <a
                          href={links.tiktokProfile}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          TikTok <ExternalLink className="w-3 h-3" />
                        </a>
                        <a
                          href={links.wipoTrademark}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          WIPO Trademarks <ExternalLink className="w-3 h-3" />
                        </a>
                        <a
                          href={links.usptoTrademark}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          USPTO Search <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
