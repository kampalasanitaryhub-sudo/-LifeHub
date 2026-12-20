import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bot,
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  Folder,
  MessageSquare,
  Search,
  Share2,
  Star,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { AIConversation } from '../../types/ai';
import type { SavedAiCreationRecord, WorkspaceFolderRecord } from '../../types/workspace';
import { setPendingAiLaunch } from '../../utils/aiStorage';
import {
  SHARES_CHANGED_EVENT,
  findActiveShareForSourceKey,
  type ShareDraftRequest,
} from '../../utils/shareService';
import { workspaceItemKey } from '../../utils/workspaceStorage';
import type { ConfirmDialogState, PreviewModalState } from './WorkspaceModals';
import { formatRelativeTime, triggerBlobDownload } from './workspaceHelpers';

type AiFilterTab = 'all' | 'creations' | 'conversations' | 'favorites';

interface UnifiedAiItem {
  key: string;
  id: string;
  kind: 'creation' | 'conversation';
  title: string;
  subtitle: string;
  bodyText: string;
  updatedAt: number;
  favorite: boolean;
  sourceConvId?: string;
  rawCreation?: SavedAiCreationRecord;
  rawConversation?: AIConversation;
}

interface WorkspaceAiCreationsSectionProps {
  folders: WorkspaceFolderRecord[];
  folderLookup: Map<string, WorkspaceFolderRecord>;
  onOpenAssistant: () => void;
  onRequestPreview: (state: PreviewModalState) => void;
  onRequestShareCreation?: (opts: { draft: ShareDraftRequest; onDownload?: () => void }) => void;
  onRequestRename: (title: string, currentName: string, onSave: (nextName: string) => Promise<void>) => void;
  onRequestAssignFolder: (itemKey: string, itemTitle: string) => void;
  onRequestConfirm: (state: ConfirmDialogState) => void;
}

export const WorkspaceAiCreationsSection: React.FC<WorkspaceAiCreationsSectionProps> = ({
  folders,
  folderLookup,
  onOpenAssistant,
  onRequestPreview,
  onRequestShareCreation,
  onRequestRename,
  onRequestAssignFolder,
  onRequestConfirm,
}) => {
  const {
    aiCreations,
    renameAiCreation,
    toggleAiCreationFavorite,
    deleteAiCreation,
    aiConversations,
    renameAiConversation,
    deleteAiConversation,
    t,
  } = useWorkspace();

  const [search, setSearch] = useState('');
  const [filterTab, setFilterTab] = useState<AiFilterTab>('all');
  const [folderFilter, setFolderFilter] = useState<string>('ALL');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [, setShareTick] = useState(0);

  React.useEffect(() => {
    const refresh = () => setShareTick((n) => n + 1);
    window.addEventListener(SHARES_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(SHARES_CHANGED_EVENT, refresh);
  }, []);

  const unifiedAi = useMemo<UnifiedAiItem[]>(() => {
    const items: UnifiedAiItem[] = [];

    for (const c of aiCreations) {
      items.push({
        key: workspaceItemKey('ai', c.id),
        id: c.id,
        kind: 'creation',
        title: c.title,
        subtitle: `Saved AI Output · ${c.categoryFocus}`,
        bodyText: c.prompt ? `Prompt: ${c.prompt}\n\n${c.content}` : c.content,
        updatedAt: c.updatedAt,
        favorite: Boolean(c.favorite),
        sourceConvId: c.sourceConvId,
        rawCreation: c,
      });
    }

    for (const conv of aiConversations) {
      const transcript = conv.messages
        .map((m) => `${m.role === 'user' ? 'You' : 'LifeHub AI'}: ${m.content}`)
        .join('\n\n');
      items.push({
        key: workspaceItemKey('aiconv', conv.id),
        id: conv.id,
        kind: 'conversation',
        title: conv.title,
        subtitle: `AI Conversation · ${conv.messages.length} message${conv.messages.length === 1 ? '' : 's'}`,
        bodyText: transcript,
        updatedAt: conv.updatedAt,
        favorite: false,
        sourceConvId: conv.id,
        rawConversation: conv,
      });
    }

    return items.sort((a, b) => b.updatedAt - a.updatedAt);
  }, [aiConversations, aiCreations]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return unifiedAi.filter((item) => {
      if (filterTab === 'creations' && item.kind !== 'creation') return false;
      if (filterTab === 'conversations' && item.kind !== 'conversation') return false;
      if (filterTab === 'favorites' && !item.favorite) return false;
      if (folderFilter !== 'ALL') {
        const assigned = folderLookup.get(item.key);
        if (folderFilter === 'UNFILED' && assigned) return false;
        if (folderFilter !== 'UNFILED' && assigned?.id !== folderFilter) return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.bodyText.toLowerCase().includes(q)
      );
    });
  }, [filterTab, folderFilter, folderLookup, search, unifiedAi]);

  const handleOpenInAssistant = (item: UnifiedAiItem) => {
    const targetConvId =
      item.kind === 'conversation'
        ? item.id
        : item.sourceConvId && aiConversations.some((c) => c.id === item.sourceConvId)
        ? item.sourceConvId
        : null;
    if (targetConvId) {
      setPendingAiLaunch(targetConvId);
    }
    onOpenAssistant();
  };

  const handleCopy = async (item: UnifiedAiItem) => {
    try {
      await navigator.clipboard.writeText(item.bodyText);
      setCopiedKey(item.key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownload = (item: UnifiedAiItem) => {
    triggerBlobDownload(
      new Blob([`# ${item.title}\n\n${item.bodyText}`], {
        type: 'text/markdown;charset=utf-8',
      }),
      `${item.title.replace(/[^\w\-]+/g, '_') || 'ai-creation'}.md`
    );
  };

  const handleRename = (item: UnifiedAiItem) => {
    onRequestRename(t.commonRename, item.title, async (newName) => {
      if (item.kind === 'creation') {
        await renameAiCreation(item.id, newName);
      } else {
        await renameAiConversation(item.id, newName);
      }
    });
  };

  const handleDelete = (item: UnifiedAiItem) => {
    onRequestConfirm({
      title: t.wsConfirmDeleteTitle,
      message: `${t.wsConfirmDeleteDesc} ("${item.title}")`,
      confirmLabel: t.commonDelete,
      onConfirm: async () => {
        if (item.kind === 'creation') {
          await deleteAiCreation(item.id);
        } else {
          await deleteAiConversation(item.id);
        }
      },
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            {t.wsNavAi}
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
            {t.aiSubtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAssistant}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110"
        >
          <Bot className="h-3.5 w-3.5" />
          <span>{t.aiTitle}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442]/90 p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.wsSearchPlaceholder}
              className="w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#172C49] ps-9 pe-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#2878FF]"
            />
          </div>
          <select
            value={folderFilter}
            onChange={(e) => setFolderFilter(e.target.value)}
            aria-label="Filter AI items by folder"
            className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#172C49] px-3 py-2 text-xs font-medium text-slate-700 dark:text-white"
          >
            <option value="ALL">{t.commonAll}</option>
            <option value="UNFILED">Unfiled</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: t.commonAll },
              { id: 'creations', label: 'Saved Outputs' },
              { id: 'conversations', label: 'Saved Chats' },
              { id: 'favorites', label: t.navFavorites },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                filterTab === tab.id
                  ? 'bg-[#2878FF] text-white'
                  : 'bg-slate-100 dark:bg-[#172C49] text-slate-600 dark:text-[#AFC4E8] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-[#2878FF]/25 p-8 text-center space-y-2.5">
          <Bot className="mx-auto h-7 w-7 text-slate-400 dark:text-[#AFC4E8]" />
          <p className="text-sm font-semibold text-slate-700 dark:text-white">
            {t.wsEmptyAi}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filteredItems.map((item) => {
            const folder = folderLookup.get(item.key);
            return (
              <div
                key={item.key}
                className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442]/90 p-4 flex flex-col justify-between gap-3 hover:border-[#2878FF]/45 transition"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-xl shrink-0 ${
                          item.kind === 'creation'
                            ? 'bg-[#7654E8]/15 text-[#7654E8] dark:text-[#B49EFF]'
                            : 'bg-[#2878FF]/15 text-[#2878FF] dark:text-[#66A3FF]'
                        }`}
                      >
                        {item.kind === 'creation' ? (
                          <Bot className="h-4 w-4" />
                        ) : (
                          <MessageSquare className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {item.title}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-[#AFC4E8] truncate">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>

                    {item.kind === 'creation' && (
                      <button
                        type="button"
                        onClick={() => void toggleAiCreationFavorite(item.id)}
                        aria-label={`Toggle star for ${item.title}`}
                        className={`rounded-lg p-1.5 transition shrink-0 ${
                          item.favorite
                            ? 'text-amber-500 bg-amber-500/10'
                            : 'text-slate-400 hover:text-amber-500'
                        }`}
                      >
                        <Star className={`h-3.5 w-3.5 ${item.favorite ? 'fill-current' : ''}`} />
                      </button>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 dark:text-[#AFC4E8]/90 line-clamp-3 leading-relaxed">
                    {item.bodyText}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                    <span>{formatRelativeTime(item.updatedAt, t)}</span>
                    {folder && (
                      <span className="inline-flex items-center gap-1 text-[#2878FF] dark:text-[#66A3FF]">
                        <Folder className="h-3 w-3" />
                        {folder.name}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-[#2878FF]/15">
                  <button
                    type="button"
                    onClick={() =>
                      onRequestPreview({
                        title: item.title,
                        subtitle: item.subtitle,
                        textContent: item.bodyText,
                        openLabel: t.aiTitle,
                        onOpenTool: () => handleOpenInAssistant(item),
                        downloadLabel: t.commonExport,
                        onDownload: () => handleDownload(item),
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#2878FF]/25 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]"
                  >
                    <Eye className="h-3 w-3" />
                    {t.commonPreview}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenInAssistant(item)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#2878FF]/12 px-2.5 py-1 text-[11px] font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:bg-[#2878FF]/20"
                  >
                    <span>{t.commonContinue}</span>
                    <ArrowUpRight className="h-3 w-3 rtl:-scale-x-100" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy(item)}
                    aria-label={`${t.aiCopyBtn} ${item.title}`}
                    className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 p-1.5 text-slate-500 dark:text-[#AFC4E8] hover:text-[#2878FF]"
                  >
                    {copiedKey === item.key ? (
                      <Check className="h-3 w-3 text-emerald-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownload(item)}
                    aria-label={`${t.commonDownload} ${item.title}`}
                    className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 p-1.5 text-slate-500 dark:text-[#AFC4E8] hover:text-[#2878FF]"
                  >
                    <Download className="h-3 w-3" />
                  </button>
                  {onRequestShareCreation && (() => {
                    const isShared = Boolean(findActiveShareForSourceKey(item.key));
                    return (
                      <button
                        type="button"
                        onClick={() =>
                          onRequestShareCreation({
                            draft: {
                              sourceKey: item.key,
                              itemKind: 'ai',
                              title: item.title,
                              subtitle: item.subtitle,
                              toolId: '',
                              contentText: item.bodyText,
                            },
                            onDownload: () => handleDownload(item),
                          })
                        }
                        aria-label={`${t.footerShare} ${item.title}`}
                        title={isShared ? t.shareActiveBadge : t.footerShare}
                        className={`rounded-lg border p-1.5 transition ${
                          isShared
                            ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-[#2878FF]/25 text-slate-500 dark:text-[#AFC4E8] hover:text-[#2878FF]'
                        }`}
                      >
                        <Share2 className="h-3 w-3" />
                      </button>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={() => handleRename(item)}
                    aria-label={`${t.commonRename} ${item.title}`}
                    className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 p-1.5 text-slate-500 dark:text-[#AFC4E8] hover:text-[#2878FF]"
                  >
                    <Edit3 className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestAssignFolder(item.key, item.title)}
                    aria-label={`${t.wsNavFolders} - ${item.title}`}
                    className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 p-1.5 text-slate-500 dark:text-[#AFC4E8] hover:text-[#2878FF]"
                  >
                    <Folder className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    aria-label={`${t.commonDelete} ${item.title}`}
                    className="rounded-lg border border-rose-500/20 p-1.5 text-rose-500 hover:bg-rose-500/10 ms-auto"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
