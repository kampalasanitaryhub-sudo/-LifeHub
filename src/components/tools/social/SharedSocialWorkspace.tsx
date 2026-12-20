import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Copy,
  Edit3,
  FolderPlus,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useNotifications } from '../../../context/NotificationContext';
import type {
  CalendarPlatform,
  SocialWorkspaceItem,
  SocialWorkspaceKind,
} from '../../../types/social';
import {
  DEFAULT_SOCIAL_FOLDERS,
  readCustomSocialFolders,
  setPendingSocialLaunch,
  writeCustomSocialFolders,
} from '../../../utils/socialStorage';
import { evaluatePlatformLimit, SOCIAL_PLATFORM_LIMITS } from '../../../utils/socialEngines';

const KIND_LABELS: Array<{ id: 'all' | SocialWorkspaceKind; label: string }> = [
  { id: 'all', label: 'All Saved' },
  { id: 'caption', label: 'Captions' },
  { id: 'hashtags', label: 'Hashtags' },
  { id: 'bio', label: 'Bios' },
  { id: 'username', label: 'Usernames' },
  { id: 'post-idea', label: 'Post Ideas' },
  { id: 'youtube-description', label: 'YT Descriptions' },
];

interface SharedSocialWorkspaceProps {
  onOpenTool?: (toolId: string) => void;
  compact?: boolean;
  filterKind?: SocialWorkspaceKind;
  title?: string;
}

export const SharedSocialWorkspace: React.FC<SharedSocialWorkspaceProps> = ({
  onOpenTool,
  compact = false,
  filterKind,
  title = 'Shared Social Content Workspace',
}) => {
  const {
    user,
    socialWorkspaceItems,
    saveSocialWorkspaceItem,
    toggleSocialWorkspaceFavorite,
    deleteSocialWorkspaceItem,
  } = useWorkspace();
  const { notify } = useNotifications();

  const [folders, setFolders] = useState<string[]>(() => readCustomSocialFolders());
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolder, setShowNewFolder] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<string>('All');
  const [selectedKind, setSelectedKind] = useState<'all' | SocialWorkspaceKind>(
    filterKind || 'all'
  );
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<SocialWorkspaceItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editFolder, setEditFolder] = useState('General');
  const [editContent, setEditContent] = useState('');
  const [limitKey, setLimitKey] = useState<keyof typeof SOCIAL_PLATFORM_LIMITS>('instagramCaption');

  const allFolders = useMemo(() => {
    const fromItems = socialWorkspaceItems.map((i) => i.folder).filter(Boolean);
    return Array.from(new Set([...DEFAULT_SOCIAL_FOLDERS, ...folders, ...fromItems]));
  }, [folders, socialWorkspaceItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return socialWorkspaceItems.filter((item) => {
      if (filterKind && item.kind !== filterKind) return false;
      if (!filterKind && selectedKind !== 'all' && item.kind !== selectedKind) return false;
      if (selectedFolder !== 'All' && item.folder !== selectedFolder) return false;
      if (favoritesOnly && !item.favorite) return false;
      if (!q) return true;
      const hay = `${item.title} ${item.content} ${item.folder} ${item.platform} ${item.tags.join(' ')}`.toLowerCase();
      return q
        .split(/\s+/)
        .filter(Boolean)
        .every((tok) => hay.includes(tok));
    });
  }, [favoritesOnly, filterKind, searchQuery, selectedFolder, selectedKind, socialWorkspaceItems]);

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newFolderName.trim().slice(0, 50);
    if (!clean) return;
    const next = Array.from(new Set([...allFolders, clean]));
    setFolders(next);
    writeCustomSocialFolders(next);
    setSelectedFolder(clean);
    setNewFolderName('');
    setShowNewFolder(false);
    notify({ title: 'Folder created', message: `Added "${clean}" folder.`, type: 'success' });
  };

  const handleCopy = async (item: SocialWorkspaceItem) => {
    try {
      await navigator.clipboard.writeText(item.content);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      notify({
        title: 'Clipboard blocked',
        message: 'Select and copy the text manually from the editor.',
        type: 'warning',
      });
    }
  };

  const openEditor = (item: SocialWorkspaceItem) => {
    setEditingItem(item);
    setEditTitle(item.title);
    setEditFolder(item.folder);
    setEditContent(item.content);
    if (item.kind === 'youtube-description') setLimitKey('youtubeDescription');
    else if (item.kind === 'bio' && item.platform === 'TikTok') setLimitKey('tiktokBio');
    else if (item.kind === 'bio' && item.platform === 'X / Twitter') setLimitKey('twitterBio');
    else if (item.kind === 'bio' && item.platform === 'LinkedIn') setLimitKey('linkedinBio');
    else if (item.kind === 'bio') setLimitKey('instagramBio');
    else if (item.platform === 'TikTok') setLimitKey('tiktokCaption');
    else setLimitKey('instagramCaption');
  };

  const handleSaveEdit = async () => {
    if (!editingItem) return;
    await saveSocialWorkspaceItem({
      ...editingItem,
      title: editTitle.trim() || editingItem.title,
      folder: editFolder || 'General',
      content: editContent,
    });
    setEditingItem(null);
    notify({
      title: 'Workspace item updated',
      message: user?.emailVerified
        ? 'Changes saved and synced to your account.'
        : 'Changes saved locally.',
      type: 'success',
    });
  };

  const handleSendToCalendar = (item: SocialWorkspaceItem) => {
    const validCalPlatform: CalendarPlatform =
      item.platform === 'General' ? 'Instagram' : item.platform;
    setPendingSocialLaunch({
      toolId: 'content-calendar-maker',
      title: item.title,
      content: item.content.slice(0, 2400),
      platform: validCalPlatform,
      contentType:
        item.kind === 'youtube-description'
          ? 'Video'
          : item.platform === 'TikTok'
            ? 'Reel / Short'
            : 'Single Post',
    });
    if (onOpenTool) {
      onOpenTool('content-calendar-maker');
    } else {
      window.location.hash = '#tool/content-calendar-maker';
    }
  };

  const limitStatus = evaluatePlatformLimit(editContent, limitKey);

  return (
    <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>{title}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {socialWorkspaceItems.length} saved items ·{' '}
            {user?.emailVerified
              ? 'Synced privately to your Google account'
              : 'Saved locally in your browser (sign in optionally to sync across devices)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFavoritesOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
              favoritesOnly
                ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500'
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${favoritesOnly ? 'fill-current' : ''}`} />
            <span>Favorites</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNewFolder((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition whitespace-nowrap shrink-0"
          >
            <FolderPlus className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span>New Folder</span>
          </button>
        </div>
      </div>

      {showNewFolder && (
        <form onSubmit={handleCreateFolder} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="e.g. Launch Week, Fitness Reels..."
            maxLength={50}
            className="flex-1 min-w-[200px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <button
            type="submit"
            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition"
          >
            Add Folder
          </button>
        </form>
      )}

      {/* Search & Folder Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search saved captions, hashtags, bios, usernames, ideas..."
            aria-label="Search saved social content"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-8 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear workspace search"
              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <select
          value={selectedFolder}
          onChange={(e) => setSelectedFolder(e.target.value)}
          aria-label="Filter by folder"
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
        >
          <option value="All">All Folders ({socialWorkspaceItems.length})</option>
          {allFolders.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </div>

      {!filterKind && (
        <div className="flex flex-wrap items-center gap-1.5">
          {KIND_LABELS.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => setSelectedKind(k.id)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                selectedKind === k.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {k.label}
            </button>
          ))}
        </div>
      )}

      {/* Editor Modal / Inline Drawer */}
      {editingItem && (
        <div className="rounded-2xl border-2 border-blue-600/60 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
              Edit Saved Content
            </span>
            <button
              type="button"
              onClick={() => setEditingItem(null)}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              aria-label="Close editor"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              maxLength={120}
              placeholder="Item title"
              className="sm:col-span-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100"
            />
            <select
              value={editFolder}
              onChange={(e) => setEditFolder(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100"
            >
              {allFolders.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          <textarea
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            rows={5}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={limitKey}
                onChange={(e) => setLimitKey(e.target.value as keyof typeof SOCIAL_PLATFORM_LIMITS)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-medium"
              >
                {Object.values(SOCIAL_PLATFORM_LIMITS).map((spec) => (
                  <option key={spec.id} value={spec.id}>
                    Check {spec.label} ({spec.maxChars})
                  </option>
                ))}
              </select>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  limitStatus.overLimit ? 'text-rose-500' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {limitStatus.length} / {limitStatus.maxChars} chars
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Items List */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          {socialWorkspaceItems.length === 0
            ? 'No saved social media items yet. Generate captions, hashtags, bios, usernames, YouTube descriptions, or post ideas in any tool and click Save to Workspace.'
            : 'No saved items match your current folder or search filter.'}
        </div>
      ) : (
        <div className={`grid gap-3 ${compact ? 'sm:grid-cols-1' : 'sm:grid-cols-2'}`}>
          {filteredItems.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {item.title}
                    </h3>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {item.platform} · {item.folder} · {item.content.length} chars
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSocialWorkspaceFavorite(item.id)}
                    aria-label={item.favorite ? 'Unstar item' : 'Star item'}
                    className={`p-1.5 rounded-lg transition shrink-0 ${
                      item.favorite
                        ? 'text-amber-500 bg-amber-500/10'
                        : 'text-slate-400 hover:text-amber-500'
                    }`}
                  >
                    <Star className={`h-4 w-4 ${item.favorite ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap line-clamp-4 leading-relaxed">
                  {item.content}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(item)}
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700 transition"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="h-3 w-3" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditor(item)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
                  >
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendToCalendar(item)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
                  >
                    <CalendarPlus className="h-3 w-3" /> Schedule
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => deleteSocialWorkspaceItem(item.id)}
                  aria-label="Delete saved item"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
