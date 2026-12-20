import React from 'react';
import { ArrowUpRight, Bookmark, Pin, Share2 } from 'lucide-react';
import type { ToolDefinition } from '../types/tools';
import { getCategoryById } from '../tools/registry';
import { useWorkspace } from '../context/WorkspaceContext';
import { getLocalizedCategory, getLocalizedTool } from '../i18n/catalogTranslations';
import { buildToolSharePayload } from '../utils/shareUtils';

import type { CardLayoutMode } from '../types/dashboard';

interface ToolCardProps {
  tool: ToolDefinition;
  onOpen: (toolId: string) => void;
  layout?: CardLayoutMode;
}

export const ToolCard: React.FC<ToolCardProps> = ({ tool, onOpen, layout = 'grid' }) => {
  const {
    favorites,
    toggleFavorite,
    pinnedTools,
    togglePinnedTool,
    recentTools,
    language,
    t,
    openShareModal,
  } = useWorkspace();
  const isFav = favorites.includes(tool.id);
  const isPinned = pinnedTools.includes(tool.id);
  const isRecent = recentTools.includes(tool.id);
  const rawCategory = getCategoryById(tool.category);
  const category = rawCategory ? getLocalizedCategory(rawCategory, language) : undefined;
  const localizedTool = getLocalizedTool(tool, language);
  const Icon = tool.icon;

  const isCompact = layout === 'compact';
  const isDetailed = layout === 'detailed';

  return (
    <div
      className={`lh-card group relative flex flex-col justify-between rounded-2xl border border-slate-200/90 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/90 shadow-sm dark:shadow-[0_12px_30px_-14px_rgba(2,8,22,0.85)] transition-all duration-150 hover:border-blue-500/50 dark:hover:border-[#2878FF]/65 hover:-translate-y-0.5 hover:shadow-md dark:hover:shadow-[0_16px_36px_-12px_rgba(40,120,255,0.28)] active:scale-[0.99] ${
        isCompact ? 'p-3.5' : 'p-5'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpen(tool.id)}
            className={`flex items-center justify-center rounded-xl bg-slate-100 dark:bg-[#102442] border border-slate-200/60 dark:border-[#2878FF]/25 ${
              isCompact ? 'h-8 w-8' : 'h-10 w-10'
            } ${category?.accentColor || 'text-[#2878FF] dark:text-[#66A3FF]'} group-hover:bg-blue-50 dark:group-hover:bg-[#1E3A63] transition-colors`}
            aria-label={`Open ${localizedTool.name}`}
          >
            <Icon className={isCompact ? 'h-4 w-4' : 'h-5 w-5'} />
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openShareModal(
                  buildToolSharePayload(
                    tool.id,
                    localizedTool.name,
                    localizedTool.shortDescription
                  )
                );
              }}
              aria-label={`${t.shareToolLabel}: ${localizedTool.name}`}
              title={t.shareToolLabel}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 dark:text-[#AFC4E8]/80 hover:text-blue-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#102442] transition-colors"
            >
              <Share2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                togglePinnedTool(tool.id);
              }}
              aria-label={isPinned ? `Unpin ${localizedTool.name} from Quick Dock` : `Pin ${localizedTool.name} to Quick Dock`}
              title={isPinned ? t.unpinTool : t.pinTool}
              className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg transition-colors ${
                isPinned
                  ? 'text-[#7654E8] dark:text-[#A78FFF] bg-indigo-50 dark:bg-[#7654E8]/20'
                  : 'text-slate-400 dark:text-[#AFC4E8]/80 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#102442]'
              }`}
            >
              <Pin className={`h-4 w-4 ${isPinned ? 'fill-current' : ''}`} />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleFavorite(tool.id);
              }}
              aria-label={isFav ? `Remove ${localizedTool.name} from favorites` : `Save ${localizedTool.name} to favorites`}
              title={isFav ? t.savedTool : t.saveTool}
              className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg transition-colors ${
                isFav
                  ? 'text-[#2878FF] dark:text-[#66A3FF] bg-blue-50 dark:bg-[#2878FF]/20'
                  : 'text-slate-400 dark:text-[#AFC4E8]/80 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#102442]'
              }`}
            >
              <Bookmark className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpen(tool.id)}
          className={`${isCompact ? 'mt-2.5' : 'mt-4'} block w-full text-start`}
        >
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-[#AFC4E8]">
            <span className="text-[#2878FF] dark:text-[#66A3FF] font-medium">{category?.shortName}</span>
            <span aria-hidden="true">·</span>
            <span>{tool.privacyMode === 'external-api' ? t.liveFeedLabel : t.browserLocalLabel}</span>
            {isRecent && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#7654E8] dark:text-[#A78FFF]">{t.navRecent}</span>
              </>
            )}
          </div>
          <h3 className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-[#66A3FF] transition-colors flex items-center justify-between gap-2">
            <span className="truncate">{localizedTool.name}</span>
            <ArrowUpRight className="h-4 w-4 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity rtl:-scale-x-100" />
          </h3>
          {!isCompact && (
            <p
              className={`mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-[#AFC4E8] ${
                isDetailed ? '' : 'line-clamp-2'
              }`}
            >
              {localizedTool.shortDescription}
            </p>
          )}
          {isDetailed && tool.instructions && (
            <p className="mt-2 text-xs text-blue-700 dark:text-[#AFC4E8] leading-relaxed border-t border-slate-100 dark:border-[#2878FF]/20 pt-2">
              {tool.instructions}
            </p>
          )}
        </button>
      </div>
    </div>
  );
};
