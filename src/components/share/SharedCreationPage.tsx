import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Loader2,
  Palette,
  Sparkles,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { getToolById } from '../../tools/registry';
import { getLocalizedTool } from '../../i18n/catalogTranslations';
import {
  fetchPublicSharedItem,
  type FetchSharedResult,
  type PublicSharedItem,
} from '../../utils/shareService';
import { triggerBlobDownload, triggerDataUrlDownload } from '../workspace/workspaceHelpers';
import { UnavailableDestinationPage } from './UnavailableDestinationPage';

interface SharedCreationPageProps {
  shareId: string;
  onOpenTool: (toolId: string) => void;
  onGoHome: () => void;
  onBrowseCategories: () => void;
  onOpenSearch: () => void;
}

export const SharedCreationPage: React.FC<SharedCreationPageProps> = ({
  shareId,
  onOpenTool,
  onGoHome,
  onBrowseCategories,
  onOpenSearch,
}) => {
  const { language, t } = useWorkspace();
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<FetchSharedResult | null>(null);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchPublicSharedItem(shareId)
      .then((res) => {
        if (!cancelled) {
          setResult(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResult({ status: 'not-found' });
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [shareId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center space-y-3">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-[#2878FF]" />
        <p className="text-sm font-medium text-slate-600 dark:text-[#AFC4E8]">
          {t.commonLoading}
        </p>
      </div>
    );
  }

  if (!result || result.status !== 'ok') {
    return (
      <UnavailableDestinationPage
        reason={result?.status === 'revoked' ? 'revoked' : 'share-not-found'}
        onGoHome={onGoHome}
        onBrowseCategories={onBrowseCategories}
        onOpenSearch={onOpenSearch}
      />
    );
  }

  const item: PublicSharedItem = result.item;
  const sourceToolRaw = item.toolId ? getToolById(item.toolId) : undefined;
  const sourceTool = sourceToolRaw ? getLocalizedTool(sourceToolRaw, language) : undefined;
  const formattedDate = (() => {
    try {
      return new Date(item.createdAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return '';
    }
  })();

  const handleCopyHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      setCopiedHex(hex);
      window.setTimeout(() => setCopiedHex(null), 1600);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleCopyText = async () => {
    if (!item.contentText) return;
    try {
      await navigator.clipboard.writeText(item.contentText);
      setCopiedText(true);
      window.setTimeout(() => setCopiedText(false), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleDownload = () => {
    const safeName = item.title.replace(/[^\w\-]+/g, '_') || 'lifehub-shared';
    if (item.previewDataUrl) {
      triggerDataUrlDownload(item.previewDataUrl, `${safeName}.png`);
      return;
    }
    if (item.paletteColors.length > 0) {
      const content = [
        item.title,
        'Shared from LifeHub',
        '',
        ...item.paletteColors.map((hex, idx) => `Color ${idx + 1}: ${hex}`),
      ].join('\n');
      triggerBlobDownload(new Blob([content], { type: 'text/plain;charset=utf-8' }), `${safeName}.txt`);
      return;
    }
    if (item.contentText) {
      triggerBlobDownload(
        new Blob([`# ${item.title}\n\n${item.contentText}`], {
          type: 'text/markdown;charset=utf-8',
        }),
        `${safeName}.md`
      );
    }
  };

  const canDownload = Boolean(
    item.previewDataUrl || item.paletteColors.length > 0 || item.contentText
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onGoHome}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
          <span>{t.backHome}</span>
        </button>
        {formattedDate && (
          <span className="text-xs text-slate-500 dark:text-[#AFC4E8]">{formattedDate}</span>
        )}
      </div>

      <article className="lh-card overflow-hidden rounded-3xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#081426] shadow-xl">
        <div className="border-b border-slate-100 dark:border-[#2878FF]/20 bg-gradient-to-r from-blue-50/60 via-white to-violet-50/50 dark:from-[#081426] dark:via-[#102442] dark:to-[#18174A] p-6 sm:p-8 space-y-2.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF]">
            <Sparkles className="h-3.5 w-3.5 text-[#7654E8] dark:text-[#A78FFF]" />
            <span>{t.shareCreationLabel}</span>
            {sourceTool && (
              <>
                <span aria-hidden="true">·</span>
                <span>{sourceTool.name}</span>
              </>
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
            {item.title}
          </h1>
          {item.subtitle && (
            <p className="text-sm text-slate-600 dark:text-[#AFC4E8]">{item.subtitle}</p>
          )}
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {item.previewDataUrl && (
            <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-100 dark:bg-[#102442] p-4 flex items-center justify-center">
              <img
                src={item.previewDataUrl}
                alt={item.title}
                className="max-h-[60vh] w-auto max-w-full rounded-xl object-contain shadow-md"
              />
            </div>
          )}

          {item.paletteColors.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-[#AFC4E8]">
                <Palette className="h-4 w-4 text-[#7654E8]" />
                <span>{item.paletteColors.length} swatches</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {item.paletteColors.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => void handleCopyHex(hex)}
                    className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 overflow-hidden bg-slate-50 dark:bg-[#102442] text-start hover:border-[#2878FF] transition"
                  >
                    <div className="h-20 w-full" style={{ backgroundColor: hex }} />
                    <div className="px-3 py-2 flex items-center justify-between gap-2 text-xs font-mono font-semibold text-slate-800 dark:text-white">
                      <span>{hex}</span>
                      {copiedHex === hex ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 opacity-60" />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {item.contentText && (
            <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] p-4 sm:p-5 space-y-3">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleCopyText()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#081426] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#E2EBFA] hover:border-[#2878FF]"
                >
                  {copiedText ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedText ? t.copiedLabel : t.copyLinkLabel}</span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap break-words font-sans text-xs sm:text-sm leading-relaxed text-slate-800 dark:text-slate-100 max-h-[55vh] overflow-y-auto">
                {item.contentText}
              </pre>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-[#2878FF]/20">
            <div className="flex flex-wrap items-center gap-2.5">
              {canDownload && (
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442] px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 dark:text-white hover:border-[#2878FF] transition"
                >
                  <Download className="h-4 w-4 text-[#2878FF]" />
                  <span>{t.commonDownload}</span>
                </button>
              )}

              {sourceTool && (
                <button
                  type="button"
                  onClick={() => onOpenTool(sourceTool.id)}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] hover:brightness-110 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm transition"
                >
                  <span>
                    {t.shareTryToolBtn}: {sourceTool.name}
                  </span>
                  <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 px-4 py-2 text-xs font-semibold text-slate-600 dark:text-[#AFC4E8] hover:border-[#2878FF]"
            >
              {t.exploreToolsCta}
            </button>
          </div>
        </div>
      </article>
    </div>
  );
};
