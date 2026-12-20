import React from 'react';
import {
  AlertCircle,
  Grid2X2,
  Home,
  Search,
  ShieldOff,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';

export type UnavailableDestinationReason =
  | 'tool-not-found'
  | 'category-not-found'
  | 'revoked'
  | 'share-not-found'
  | 'route-not-found';

interface UnavailableDestinationPageProps {
  reason: UnavailableDestinationReason;
  slug?: string;
  onGoHome: () => void;
  onBrowseCategories: () => void;
  onOpenSearch: () => void;
}

export const UnavailableDestinationPage: React.FC<UnavailableDestinationPageProps> = ({
  reason,
  slug,
  onGoHome,
  onBrowseCategories,
  onOpenSearch,
}) => {
  const { t } = useWorkspace();
  const isRevoked = reason === 'revoked';

  const title = isRevoked ? t.shareRevokedTitle : t.shareUnavailableTitle;
  const description = isRevoked ? t.shareRevokedDesc : t.shareNotFoundDesc;

  return (
    <div className="mx-auto max-w-2xl py-8 sm:py-12">
      <div className="lh-card relative overflow-hidden rounded-3xl border border-slate-200 dark:border-[#2878FF]/30 bg-gradient-to-br from-white via-blue-50/40 to-violet-50/40 dark:from-[#081426] dark:via-[#102442] dark:to-[#18174A] p-6 sm:p-10 text-center space-y-6 shadow-xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -start-16 h-48 w-48 rounded-full bg-[#2878FF]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -end-16 h-48 w-48 rounded-full bg-[#7654E8]/15 blur-3xl"
        />

        <div className="relative z-10 space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2878FF] to-[#7654E8] text-white shadow-[0_12px_28px_-8px_rgba(40,120,255,0.65)]">
            {isRevoked ? (
              <ShieldOff className="h-8 w-8" />
            ) : (
              <AlertCircle className="h-8 w-8" />
            )}
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
              {title}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-[#AFC4E8] max-w-lg mx-auto leading-relaxed">
              {description}
            </p>
            {slug && (
              <p className="inline-block rounded-lg border border-slate-200 dark:border-[#2878FF]/25 bg-white/80 dark:bg-[#081426]/70 px-3 py-1 font-mono text-xs text-slate-500 dark:text-[#AFC4E8] max-w-full truncate">
                {slug.slice(0, 64)}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] hover:brightness-110 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm transition"
            >
              <Home className="h-4 w-4" />
              <span>{t.backHome}</span>
            </button>
            <button
              type="button"
              onClick={onBrowseCategories}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#172C49] px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 dark:text-white hover:border-[#2878FF] transition"
            >
              <Grid2X2 className="h-4 w-4 text-[#2878FF] dark:text-[#66A3FF]" />
              <span>{t.allCategoriesHeading}</span>
            </button>
            <button
              type="button"
              onClick={onOpenSearch}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#172C49] px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 dark:text-white hover:border-[#2878FF] transition"
            >
              <Search className="h-4 w-4 text-[#7654E8] dark:text-[#A78FFF]" />
              <span>{t.searchHeaderLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
