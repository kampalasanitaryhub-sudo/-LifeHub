import React, { lazy, Suspense, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Bot,
  Check,
  Copy,
  Info,
  Pin,
  Search,
  Share2,
  ShieldCheck,
  Workflow,
  X,
} from 'lucide-react';
import type { ToolDefinition } from '../types/tools';
import { getCategoryById, getToolById, TOOLS } from '../tools/registry';
import { useWorkspace } from '../context/WorkspaceContext';
import { AdUnit } from './ads/AdUnit';
import { getLocalizedCategory, getLocalizedTool } from '../i18n/catalogTranslations';
import { buildToolSharePayload } from '../utils/shareUtils';
import { getNextStepWorkflows } from '../utils/crossToolWorkflows';
import type { ImageToolId } from './tools/ImageTools';
import type { PdfToolId } from './tools/PdfTools';
import type { DesignToolId } from './tools/DesignTools';
import type { CreativeExtendedToolId } from './tools/CreativeExtendedTools';
import type { WritingToolId } from './tools/WritingTools';
import type { BusinessToolId } from './tools/BusinessTools';
import type { BusinessExtendedToolId } from './tools/BusinessExtendedTools';
import type { StudyToolId } from './tools/StudyTools';
import type { EverydayToolId } from './tools/EverydayTools';
import type { EntertainmentToolId } from './tools/EntertainmentTools';
import type { SocialToolId } from './tools/SocialTools';
import type { DeveloperToolId } from './tools/DeveloperTools';
import type { CareerToolId } from './tools/CareerTools';
import type { WallpaperStudioToolId } from '../tools/wallpaperCatalog';
import { ToolCard } from './ToolCard';
import { LifeHubLoadingScreen } from './LifeHubLogo';

const ImageTools = lazy(() => import('./tools/ImageTools').then((m) => ({ default: m.ImageTools })));
const PdfTools = lazy(() => import('./tools/PdfTools').then((m) => ({ default: m.PdfTools })));
const DesignTools = lazy(() => import('./tools/DesignTools').then((m) => ({ default: m.DesignTools })));
const CreativeExtendedTools = lazy(() =>
  import('./tools/CreativeExtendedTools').then((m) => ({ default: m.CreativeExtendedTools }))
);
const WritingTools = lazy(() => import('./tools/WritingTools').then((m) => ({ default: m.WritingTools })));
const BusinessTools = lazy(() => import('./tools/BusinessTools').then((m) => ({ default: m.BusinessTools })));
const BusinessExtendedTools = lazy(() =>
  import('./tools/BusinessExtendedTools').then((m) => ({ default: m.BusinessExtendedTools }))
);
const StudyTools = lazy(() => import('./tools/StudyTools').then((m) => ({ default: m.StudyTools })));
const EverydayTools = lazy(() => import('./tools/EverydayTools').then((m) => ({ default: m.EverydayTools })));
const EntertainmentTools = lazy(() =>
  import('./tools/EntertainmentTools').then((m) => ({ default: m.EntertainmentTools }))
);
const SocialTools = lazy(() => import('./tools/SocialTools').then((m) => ({ default: m.SocialTools })));
const DeveloperTools = lazy(() => import('./tools/DeveloperTools').then((m) => ({ default: m.DeveloperTools })));
const CareerTools = lazy(() => import('./tools/CareerTools').then((m) => ({ default: m.CareerTools })));
const UnifiedWallpaperStudio = lazy(() =>
  import('./tools/wallpaper/UnifiedWallpaperStudio').then((m) => ({ default: m.UnifiedWallpaperStudio }))
);

const CREATIVE_EXTENDED_IDS = new Set<string>(['cv-resume-builder']);

const BUSINESS_EXTENDED_IDS = new Set<string>([
  'business-plan-generator',
  'sales-calculator',
  'loan-calculator',
  'salary-calculator',
  'stock-inventory-tracker',
  'expense-tracker',
  'tax-calculator',
]);

interface ToolRunnerProps {
  tool: ToolDefinition;
  onBackHome: () => void;
  onSelectCategory: (catId: ToolDefinition['category']) => void;
  onOpenTool: (toolId: string) => void;
  onOpenCommandPalette?: () => void;
}

export const ToolRunner: React.FC<ToolRunnerProps> = ({
  tool,
  onBackHome,
  onSelectCategory,
  onOpenTool,
  onOpenCommandPalette,
}) => {
  const {
    favorites,
    toggleFavorite,
    pinnedTools,
    togglePinnedTool,
    language,
    t,
    pendingAiHandoff,
    clearAiHandoff,
    openShareModal,
  } = useWorkspace();
  const [handoffCopied, setHandoffCopied] = useState(false);

  const isFav = favorites.includes(tool.id);
  const isPinned = pinnedTools.includes(tool.id);
  const rawCategory = getCategoryById(tool.category);
  const category = rawCategory ? getLocalizedCategory(rawCategory, language) : undefined;
  const localizedTool = getLocalizedTool(tool, language);
  const relatedTools = TOOLS.filter((tItem) => tItem.category === tool.category && tItem.id !== tool.id).slice(0, 3);
  const nextSteps = getNextStepWorkflows(tool);

  const activeHandoff =
    pendingAiHandoff && pendingAiHandoff.toolId === tool.id ? pendingAiHandoff : null;

  const renderToolWorkspace = () => {
    switch (tool.category) {
      case 'image':
        return <ImageTools toolId={tool.id as ImageToolId} />;
      case 'pdf':
        return <PdfTools toolId={tool.id as PdfToolId} />;
      case 'design':
        if (CREATIVE_EXTENDED_IDS.has(tool.id)) {
          return <CreativeExtendedTools toolId={tool.id as CreativeExtendedToolId} />;
        }
        return <DesignTools toolId={tool.id as DesignToolId} />;
      case 'writing':
        return <WritingTools toolId={tool.id as WritingToolId} />;
      case 'business':
        if (BUSINESS_EXTENDED_IDS.has(tool.id)) {
          return <BusinessExtendedTools toolId={tool.id as BusinessExtendedToolId} />;
        }
        return <BusinessTools toolId={tool.id as BusinessToolId} />;
      case 'study':
        return <StudyTools toolId={tool.id as StudyToolId} />;
      case 'everyday':
        return <EverydayTools toolId={tool.id as EverydayToolId} />;
      case 'entertainment':
        return <EntertainmentTools toolId={tool.id as EntertainmentToolId} />;
      case 'social':
        return <SocialTools toolId={tool.id as SocialToolId} />;
      case 'developer':
        return <DeveloperTools toolId={tool.id as DeveloperToolId} />;
      case 'career':
        return <CareerTools toolId={tool.id as CareerToolId} />;
      case 'wallpaper':
        return <UnifiedWallpaperStudio toolId={tool.id as WallpaperStudioToolId} />;
    }
  };

  return (
    <div className="space-y-8">
      {/* Breadcrumb & Tool Header */}
      <div className="space-y-4 no-print">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              {t.allToolsLink}
            </button>
            <span aria-hidden="true">/</span>
            <button
              type="button"
              onClick={() => onSelectCategory(tool.category)}
              className="hover:text-blue-600 dark:hover:text-blue-400"
            >
              {category?.name}
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-slate-900 dark:text-slate-100 font-medium">{localizedTool.name}</span>
          </div>

          {onOpenCommandPalette && (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-blue-500 transition whitespace-nowrap"
            >
              <Search className="h-3 w-3 text-blue-500" />
              <span>{t.commandPaletteBtn}</span>
              <kbd className="hidden sm:inline font-mono text-[10px] text-slate-400">Ctrl+K</kbd>
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-slate-200 dark:border-[#2878FF]/20 pb-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {localizedTool.name}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-[#AFC4E8] max-w-2xl">
              {localizedTool.shortDescription}
            </p>
            <div className="pt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-[#AFC4E8]">
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{tool.privacyMode === 'browser-local' ? t.toolPrivacyNote : tool.privacyNote}</span>
            </div>
            {tool.instructions && (
              <div className="pt-1 flex items-start gap-2 text-xs text-blue-700 dark:text-[#66A3FF]">
                <Info className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  <strong>{t.instructionsLabel}:</strong> {tool.instructions}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                openShareModal(
                  buildToolSharePayload(
                    tool.id,
                    localizedTool.name,
                    localizedTool.shortDescription
                  )
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-3.5 py-2.5 text-sm font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF] hover:text-blue-600 dark:hover:text-white transition whitespace-nowrap shrink-0"
            >
              <Share2 className="h-4 w-4" />
              {t.shareToolLabel}
            </button>

            <button
              type="button"
              onClick={() => togglePinnedTool(tool.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition whitespace-nowrap shrink-0 ${
                isPinned
                  ? 'border-[#7654E8] bg-indigo-50 text-indigo-700 dark:bg-[#1E2052] dark:text-white'
                  : 'border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF] hover:text-white'
              }`}
            >
              <Pin className={`h-4 w-4 ${isPinned ? 'fill-current' : ''}`} />
              {isPinned ? t.unpinTool : t.pinTool}
            </button>

            <button
              type="button"
              onClick={() => toggleFavorite(tool.id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition whitespace-nowrap shrink-0 ${
                isFav
                  ? 'border-[#2878FF] bg-blue-50 text-blue-700 dark:bg-[#1A3566] dark:text-white'
                  : 'border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF] hover:text-white'
              }`}
            >
              <Bookmark className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
              {isFav ? t.savedTool : t.saveTool}
            </button>
          </div>
        </div>
      </div>

      {/* Contextual Handoff Banner from LifeHub AI */}
      {activeHandoff && (
        <div className="rounded-2xl border border-blue-300/70 dark:border-[#2878FF]/40 bg-blue-50/75 dark:bg-[#102442]/90 p-4 space-y-2 no-print">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-700 dark:text-[#66A3FF]">
              <Bot className="h-4 w-4 shrink-0" />
              <span>
                {tool.category === 'writing'
                  ? `Draft transferred from ${activeHandoff.sourceLabel} into this editor`
                  : `Context prepared by ${activeHandoff.sourceLabel}`}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(activeHandoff.promptText);
                    setHandoffCopied(true);
                    window.setTimeout(() => setHandoffCopied(false), 1800);
                  } catch {
                    // ignore
                  }
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#2878FF] hover:brightness-110 px-2.5 py-1 text-[11px] font-semibold text-white transition"
              >
                {handoffCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                <span>{handoffCopied ? t.copiedLabel : t.aiCopyBtn}</span>
              </button>
              <button
                type="button"
                onClick={clearAiHandoff}
                aria-label="Dismiss AI context"
                className="rounded-lg p-1 text-slate-500 hover:text-slate-800 dark:text-[#AFC4E8] dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="max-h-36 overflow-y-auto whitespace-pre-wrap rounded-xl border border-blue-200/70 dark:border-[#2878FF]/25 bg-white/90 dark:bg-[#081426]/80 p-3 text-xs text-slate-700 dark:text-[#AFC4E8] leading-relaxed">
            {activeHandoff.promptText}
          </div>
        </div>
      )}

      {/* Active Tool Workspace */}
      <div className="min-w-0 w-full">
        <Suspense fallback={<LifeHubLoadingScreen message={t.commonLoading} />}>
          {renderToolWorkspace()}
        </Suspense>
      </div>

      {/* Contextual Cross-Tool Next Steps */}
      {nextSteps.length > 0 && (
        <section className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/85 dark:bg-[#102442]/85 p-5 space-y-3 no-print">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Workflow className="h-4 w-4 text-blue-600 dark:text-[#2878FF]" />
            <span>{t.continueWorkflowLabel}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {nextSteps.map((step) => {
              const target = getToolById(step.targetToolId);
              if (!target) return null;
              const localizedTarget = getLocalizedTool(target, language);
              return (
                <button
                  key={step.targetToolId}
                  type="button"
                  onClick={() => onOpenTool(step.targetToolId)}
                  className="text-start rounded-xl border border-slate-200/80 dark:border-[#2878FF]/25 bg-slate-50/80 dark:bg-[#172C49]/90 p-3.5 hover:border-[#2878FF]/65 transition flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-blue-600 dark:text-[#66A3FF]">
                      {step.actionLabel}
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                      {localizedTarget.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-[#AFC4E8] mt-0.5 line-clamp-2">
                      {step.reason}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400 dark:text-[#AFC4E8] shrink-0 mt-1 rtl:rotate-180" />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Non-intrusive AdSense slot below eligible tool pages (blocked inside editors, scanners, financial forms, and unless configured + consented) */}
      <AdUnit
        placement="toolFooterBanner"
        variant="horizontal"
        toolId={tool.id}
        className="no-print"
      />

      {/* Related Tools in Category */}
      {relatedTools.length > 0 && (
        <section className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-8 no-print">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              {t.moreInCategory} {category?.name}
            </h2>
            <button
              type="button"
              onClick={() => onSelectCategory(tool.category)}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              {t.viewAll}
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {relatedTools.map((rel) => (
              <ToolCard key={rel.id} tool={rel} onOpen={onOpenTool} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
