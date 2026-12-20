import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Cloud,
  Download,
  Edit3,
  Eye,
  File,
  Folder,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import type {
  WorkspaceFolderAccent,
  WorkspaceFolderRecord,
  WorkspaceSectionId,
} from '../../types/workspace';
import {
  formatByteSize,
  parseWorkspaceItemKey,
  WORKSPACE_CLOUD_MAX_FILE_BYTES,
  workspaceItemKey,
} from '../../utils/workspaceStorage';
import { CloudSyncPanel } from '../CloudSyncPanel';
import {
  DeleteFolderModal,
  type ConfirmDialogState,
  type DeleteFolderModalState,
  type PreviewModalState,
} from './WorkspaceModals';
import {
  computeWorkspaceStorageSummary,
  describeItemKeySection,
  formatRelativeTime,
  getFolderAccentClasses,
  type ResolvedWorkspaceItemRef,
} from './workspaceHelpers';

const ACCENT_OPTIONS: { id: WorkspaceFolderAccent; label: string }[] = [
  { id: 'blue', label: 'Electric Blue' },
  { id: 'violet', label: 'Royal Violet' },
  { id: 'emerald', label: 'Emerald' },
  { id: 'slate', label: 'Slate' },
];

interface WorkspaceFoldersSectionProps {
  allItems: ResolvedWorkspaceItemRef[];
  itemIndex: Map<string, ResolvedWorkspaceItemRef>;
  onNavigateSection: (section: WorkspaceSectionId) => void;
  onOpenItem?: (itemKey: string) => void;
  onRequestRename: (title: string, currentName: string, onSave: (nextName: string) => Promise<void>) => void;
  onRequestAssignFolder: (itemKey: string, itemTitle: string) => void;
  onRequestConfirm?: (state: ConfirmDialogState) => void;
}

export const WorkspaceFoldersSection: React.FC<WorkspaceFoldersSectionProps> = ({
  allItems,
  itemIndex,
  onNavigateSection,
  onOpenItem,
  onRequestRename,
  onRequestAssignFolder,
}) => {
  const {
    workspaceFolders,
    createWorkspaceFolder,
    renameWorkspaceFolder,
    deleteWorkspaceFolder,
    assignItemToWorkspaceFolder,
    deleteCareerItem,
    deleteDocumentEntry,
    deleteWritingDocument,
    deleteGraphicDesign,
    deleteWallpaperCreation,
    deleteColorPalette,
    deleteImageProject,
    deleteAiCreation,
    deleteAiConversation,
    deleteWorkspaceCloudFile,
    t,
  } = useWorkspace();

  const [folderSearch, setFolderSearch] = useState('');
  const [selectedFolderId, setSelectedFolderId] = useState<string>('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [accentInput, setAccentInput] = useState<WorkspaceFolderAccent>('blue');
  const [itemToAssign, setItemToAssign] = useState<string>('');
  const [creating, setCreating] = useState(false);
  const [deleteFolderState, setDeleteFolderState] = useState<DeleteFolderModalState | null>(null);

  const filteredFolders = useMemo(() => {
    const q = folderSearch.trim().toLowerCase();
    if (!q) return workspaceFolders;
    return workspaceFolders.filter(
      (f) => f.name.toLowerCase().includes(q) || f.description.toLowerCase().includes(q)
    );
  }, [folderSearch, workspaceFolders]);

  const activeFolder = useMemo(() => {
    return (
      filteredFolders.find((f) => f.id === selectedFolderId) ||
      workspaceFolders.find((f) => f.id === selectedFolderId) ||
      filteredFolders[0] ||
      workspaceFolders[0] ||
      null
    );
  }, [filteredFolders, selectedFolderId, workspaceFolders]);

  const unfiledItems = useMemo(() => {
    const filed = new Set<string>();
    for (const f of workspaceFolders) {
      for (const k of f.itemKeys) filed.add(k);
    }
    return allItems.filter((item) => !filed.has(item.itemKey));
  }, [allItems, workspaceFolders]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    if (!cleanName) return;
    setCreating(true);
    try {
      const created = await createWorkspaceFolder({
        name: cleanName,
        description: descInput.trim(),
        accent: accentInput,
      });
      if (created) setSelectedFolderId(created.id);
      setNameInput('');
      setDescInput('');
      setShowCreateForm(false);
    } finally {
      setCreating(false);
    }
  };

  const handleConfirmMoveFolderContents = async (
    folder: WorkspaceFolderRecord,
    targetFolderId: string | null
  ) => {
    if (targetFolderId) {
      for (const key of folder.itemKeys) {
        await assignItemToWorkspaceFolder(key, targetFolderId);
      }
    }
    await deleteWorkspaceFolder(folder.id);
  };

  const handleConfirmDeleteFolderAndContents = async (folder: WorkspaceFolderRecord) => {
    for (const key of folder.itemKeys) {
      const parsed = parseWorkspaceItemKey(key);
      if (!parsed) continue;
      switch (parsed.kind) {
        case 'project':
        case 'career':
          await deleteCareerItem(parsed.id);
          break;
        case 'doc':
          await deleteDocumentEntry(parsed.id);
          break;
        case 'writing':
          await deleteWritingDocument(parsed.id);
          break;
        case 'design':
          await deleteGraphicDesign(parsed.id);
          break;
        case 'wall':
          await deleteWallpaperCreation(parsed.id);
          break;
        case 'palette':
          await deleteColorPalette(parsed.id);
          break;
        case 'imgproj':
          await deleteImageProject(parsed.id);
          break;
        case 'ai':
          await deleteAiCreation(parsed.id);
          break;
        case 'aiconv':
          await deleteAiConversation(parsed.id);
          break;
        case 'cloudfile':
          await deleteWorkspaceCloudFile(parsed.id);
          break;
      }
    }
    await deleteWorkspaceFolder(folder.id);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            {t.wsNavFolders}
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
            Organize projects, documents, designs, AI creations, and cloud files into clean custom folders.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110"
        >
          <FolderPlus className="h-3.5 w-3.5" />
          <span>{showCreateForm ? t.commonClose : t.wsNewFolderBtn}</span>
        </button>
      </div>

      {showCreateForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-[#2878FF]/30 bg-white dark:bg-[#102442]/95 p-4 space-y-3"
        >
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Create Workspace Folder</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-[#AFC4E8] mb-1">
                Folder Name *
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. Client Branding"
                className="w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#172C49] px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#2878FF]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-[#AFC4E8] mb-1">
                Accent Color
              </label>
              <select
                value={accentInput}
                onChange={(e) => setAccentInput(e.target.value as WorkspaceFolderAccent)}
                className="w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#172C49] px-3 py-2 text-xs text-slate-900 dark:text-white"
              >
                {ACCENT_OPTIONS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-[#AFC4E8] mb-1">
              Description (optional)
            </label>
            <input
              type="text"
              maxLength={140}
              value={descInput}
              onChange={(e) => setDescInput(e.target.value)}
              placeholder="What work belongs in this folder?"
              className="w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#172C49] px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#2878FF]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-[#AFC4E8]"
            >
              {t.commonCancel}
            </button>
            <button
              type="submit"
              disabled={creating || !nameInput.trim()}
              className="rounded-xl bg-[#2878FF] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {creating ? t.commonLoading : t.commonCreate}
            </button>
          </div>
        </form>
      )}

      {workspaceFolders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-[#2878FF]/25 p-8 text-center space-y-2.5">
          <FolderOpen className="mx-auto h-7 w-7 text-slate-400 dark:text-[#AFC4E8]" />
          <p className="text-sm font-semibold text-slate-700 dark:text-white">
            {t.wsEmptyFolders}
          </p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Folder List */}
          <div className="lg:col-span-5 space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={folderSearch}
                onChange={(e) => setFolderSearch(e.target.value)}
                placeholder={t.wsSearchPlaceholder}
                aria-label={t.commonSearch}
                className="w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#102442] ps-9 pe-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#2878FF]"
              />
            </div>

            {filteredFolders.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 dark:border-[#2878FF]/25 p-6 text-center text-xs text-slate-500 dark:text-[#AFC4E8]">
                No folders matched "{folderSearch}".
              </p>
            ) : (
              filteredFolders.map((folder) => {
                const selected = activeFolder?.id === folder.id;
                return (
                  <div
                    key={folder.id}
                    onClick={() => setSelectedFolderId(folder.id)}
                    className={`cursor-pointer rounded-2xl border p-3.5 transition ${
                      selected
                        ? 'border-[#2878FF] bg-[#2878FF]/8 dark:bg-[#172C49]'
                        : 'border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442]/90 hover:border-[#2878FF]/45'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-xl border shrink-0 ${getFolderAccentClasses(
                            folder.accent
                          )}`}
                        >
                          <Folder className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {folder.name}
                          </h3>
                          <p className="text-[11px] text-slate-500 dark:text-[#AFC4E8] truncate">
                            {folder.itemKeys.length} item{folder.itemKeys.length === 1 ? '' : 's'}
                            {folder.description ? ` · ${folder.description}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRequestRename(t.commonRename, folder.name, async (newName) => {
                              await renameWorkspaceFolder(folder.id, newName, folder.description);
                            });
                          }}
                          aria-label={`${t.commonRename} ${folder.name}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:text-[#2878FF]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteFolderState({ folder });
                          }}
                          aria-label={`${t.commonDelete} ${folder.name}`}
                          className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Active Folder Contents */}
          {activeFolder && (
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#102442]/95 p-5 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-[#2878FF]/15 pb-3">
                <div className="min-w-0">
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                    {activeFolder.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
                    {activeFolder.description || 'Items grouped in this Workspace folder.'}
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-500 dark:text-[#AFC4E8] tabular-nums shrink-0">
                  {activeFolder.itemKeys.length} items
                </span>
              </div>

              {/* Add item to this folder picker */}
              {unfiledItems.length > 0 && (
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={itemToAssign}
                    onChange={(e) => setItemToAssign(e.target.value)}
                    aria-label="Choose an unfiled item to add"
                    className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#172C49] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="">Add an unfiled Workspace item...</option>
                    {unfiledItems.slice(0, 60).map((it) => (
                      <option key={it.itemKey} value={it.itemKey}>
                        [{it.kindLabel}] {it.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!itemToAssign}
                    onClick={() => {
                      if (!itemToAssign) return;
                      void assignItemToWorkspaceFolder(itemToAssign, activeFolder.id);
                      setItemToAssign('');
                    }}
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#2878FF] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-45 shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t.commonCreate}</span>
                  </button>
                </div>
              )}

              {activeFolder.itemKeys.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-[#AFC4E8] py-4 text-center">
                  {t.wsEmptyFolders}
                </p>
              ) : (
                <div className="space-y-2">
                  {activeFolder.itemKeys.map((key) => {
                    const resolved = itemIndex.get(key);
                    const targetSection = describeItemKeySection(key);
                    return (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/15 bg-slate-50 dark:bg-[#172C49]/80 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {resolved ? resolved.title : key}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-[#AFC4E8] truncate">
                            {resolved ? `${resolved.kindLabel} · ${resolved.subtitle}` : 'Archived item reference'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {resolved && (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenItem ? onOpenItem(key) : onNavigateSection(targetSection)
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#2878FF]/12 px-2.5 py-1 text-[11px] font-semibold text-[#2878FF] dark:text-[#66A3FF]"
                            >
                              <span>{t.commonOpen}</span>
                              <ArrowRight className="h-3 w-3 rtl:rotate-180" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onRequestAssignFolder(key, resolved ? resolved.title : key)
                            }
                            className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 px-2 py-1 text-[11px] font-medium text-slate-600 dark:text-[#AFC4E8]"
                          >
                            Move
                          </button>
                          <button
                            type="button"
                            onClick={() => void assignItemToWorkspaceFolder(key, null)}
                            className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 px-2 py-1 text-[11px] font-medium text-slate-500 hover:text-rose-500"
                          >
                            Unfile
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <DeleteFolderModal
        state={deleteFolderState}
        folders={workspaceFolders}
        onConfirmMove={handleConfirmMoveFolderContents}
        onConfirmDeleteAll={handleConfirmDeleteFolderAndContents}
        onClose={() => setDeleteFolderState(null)}
      />
    </div>
  );
};

interface WorkspaceCloudStorageSectionProps {
  folderLookup: Map<string, WorkspaceFolderRecord>;
  onRequestPreview: (state: PreviewModalState) => void;
  onRequestRename: (title: string, currentName: string, onSave: (nextName: string) => Promise<void>) => void;
  onRequestAssignFolder: (itemKey: string, itemTitle: string) => void;
  onRequestConfirm: (state: ConfirmDialogState) => void;
}

export const WorkspaceCloudStorageSection: React.FC<WorkspaceCloudStorageSectionProps> = ({
  folderLookup,
  onRequestPreview,
  onRequestRename,
  onRequestAssignFolder,
  onRequestConfirm,
}) => {
  const {
    user,
    signInWithGoogle,
    resendVerificationEmail,
    refreshVerificationStatus,
    authBusy,
    syncStatus,
    pendingSyncCount,
    workspaceCloudFiles,
    uploadWorkspaceCloudFile,
    renameWorkspaceCloudFile,
    deleteWorkspaceCloudFile,
    documentRecords,
    writingDocuments,
    graphicDesigns,
    wallpaperCreations,
    savedColorPalettes,
    imageProjects,
    careerItems,
    t,
  } = useWorkspace();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploadingName, setUploadingName] = useState<string | null>(null);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadFeedback, setUploadFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [verifyingAction, setVerifyingAction] = useState(false);

  const storageSummary = useMemo(
    () =>
      computeWorkspaceStorageSummary({
        workspaceCloudFiles,
        documentRecords,
        imageProjects,
      }),
    [documentRecords, imageProjects, workspaceCloudFiles]
  );

  const savedProjectsCount = useMemo(
    () => careerItems.filter((c) => c.toolType === 'project').length,
    [careerItems]
  );
  const savedDocumentsCount = useMemo(
    () =>
      documentRecords.length +
      writingDocuments.length +
      careerItems.filter(
        (c) =>
          c.toolType === 'cv' ||
          c.toolType === 'letter' ||
          c.toolType === 'bio' ||
          c.toolType === 'meeting' ||
          c.toolType === 'business-plan'
      ).length,
    [careerItems, documentRecords.length, writingDocuments.length]
  );
  const savedDesignsCount =
    graphicDesigns.length +
    wallpaperCreations.length +
    imageProjects.length +
    savedColorPalettes.length;

  const isCloudVerified = Boolean(user && user.emailVerified);

  const syncStatusBadge = useMemo(() => {
    if (!isCloudVerified) {
      return {
        label: t.wsSyncStatusLocal,
        cls: 'bg-slate-100 dark:bg-[#172C49] text-slate-600 dark:text-[#AFC4E8]',
      };
    }
    if (syncStatus === 'syncing') {
      return {
        label: t.commonLoading,
        cls: 'bg-[#2878FF]/15 text-[#2878FF] dark:text-[#66A3FF]',
      };
    }
    if (pendingSyncCount > 0 || syncStatus === 'offline') {
      return {
        label:
          pendingSyncCount > 0 ? `${t.pwaOfflineBanner} (${pendingSyncCount})` : t.pwaOfflineBanner,
        cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
      };
    }
    if (syncStatus === 'error') {
      return {
        label: t.commonError,
        cls: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
      };
    }
    return {
      label: t.wsSyncStatusSynced,
      cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    };
  }, [isCloudVerified, pendingSyncCount, syncStatus, t]);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadFeedback(null);
    const file = files[0];
    setUploadingName(file.name);
    setUploadPercent(0);
    const res = await uploadWorkspaceCloudFile(file, (pct) => setUploadPercent(pct));
    setUploadingName(null);
    setUploadFeedback({ ok: res.ok, text: res.message });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            {t.wsNavStorage}
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
            Upload personal files to encrypted Firebase Storage, monitor Workspace storage, and manage cross-device sync.
          </p>
        </div>
        <span
          className={`self-start sm:self-auto inline-flex items-center rounded-xl px-3 py-1 text-[11px] font-semibold ${syncStatusBadge.cls}`}
        >
          {syncStatusBadge.label}
        </span>
      </div>

      {/* Measured Storage Overview */}
      <div className="grid gap-3.5 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442]/90 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
              <Cloud className="h-4 w-4 text-[#2878FF]" />
              {t.wsNavStorage}
            </span>
            <span className="text-sm font-bold text-[#2878FF] dark:text-[#66A3FF] tabular-nums">
              {storageSummary.formattedCloud}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-[#AFC4E8] tabular-nums">
            {workspaceCloudFiles.length} · {formatByteSize(storageSummary.cloudFilesBytes)} +{' '}
            {formatByteSize(storageSummary.cloudDocsBytes)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442]/90 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
              <HardDrive className="h-4 w-4 text-[#7654E8]" />
              {t.browserLocalLabel}
            </span>
            <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
              {storageSummary.formattedLocal}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-[#AFC4E8] tabular-nums">
            {imageProjects.length} {t.wsNavDesigns}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442]/90 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 dark:text-white">
              {t.wsNavOverview}
            </span>
            <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
              {savedProjectsCount + savedDocumentsCount + savedDesignsCount}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-[#AFC4E8] tabular-nums">
            {savedProjectsCount} {t.wsNavProjects} · {savedDocumentsCount} {t.wsNavDocuments} · {savedDesignsCount} {t.wsNavDesigns}
          </p>
        </div>
      </div>

      <p className="text-[11px] text-slate-500 dark:text-[#AFC4E8] leading-relaxed">
        Storage metrics above reflect genuine uploaded bytes and local browser IndexedDB/localStorage data. Individual uploads are capped at {formatByteSize(WORKSPACE_CLOUD_MAX_FILE_BYTES)} per file by Firebase Storage security rules; Firebase project-wide bucket quota is managed in Firebase Console.
      </p>

      {/* Upload Zone */}
      {!isCloudVerified ? (
        <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#102442]/90 p-6 text-center space-y-3">
          <Cloud className="mx-auto h-8 w-8 text-[#2878FF]" />
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {t.wsCloudSignInNotice}
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
              {user
                ? 'Private Firebase Storage requires a verified email address to keep your uploads protected.'
                : 'Guest mode stores notes, projects, and drafts in this browser. Sign in to upload files up to 25 MB each and sync across devices.'}
            </p>
          </div>
          {!user ? (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void signInWithGoogle()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
            >
              <span>{authBusy ? t.commonLoading : t.signIn}</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={verifyingAction}
                onClick={async () => {
                  setVerifyingAction(true);
                  const res = await resendVerificationEmail();
                  setVerifyingAction(false);
                  setUploadFeedback({ ok: res.ok, text: res.message });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
              >
                <span>{verifyingAction ? t.commonLoading : 'Resend Verification Email'}</span>
              </button>
              <button
                type="button"
                disabled={verifyingAction}
                onClick={async () => {
                  setVerifyingAction(true);
                  const res = await refreshVerificationStatus();
                  setVerifyingAction(false);
                  setUploadFeedback({ ok: res.verified, text: res.message });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-[#2878FF]/40 bg-white dark:bg-[#172C49] px-4 py-2 text-xs font-semibold text-slate-800 dark:text-white hover:border-[#2878FF] disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${verifyingAction ? 'animate-spin' : ''}`} />
                <span>Refresh Status</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void handleUploadFiles(e.dataTransfer.files);
          }}
          className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${
            dragging
              ? 'border-[#2878FF] bg-[#2878FF]/10'
              : 'border-slate-300 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442]/80'
          }`}
        >
          <Upload className="mx-auto h-7 w-7 text-[#2878FF] mb-2" />
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            {t.wsUploadFileBtn}
          </p>
          <p className="text-xs text-slate-500 dark:text-[#AFC4E8] mt-1 mb-3">
            Stored privately under your LifeHub account · Max {formatByteSize(WORKSPACE_CLOUD_MAX_FILE_BYTES)} per file
          </p>
          <input
            ref={fileInputRef}
            type="file"
            onChange={(e) => void handleUploadFiles(e.target.files)}
            className="sr-only"
          />
          <button
            type="button"
            disabled={Boolean(uploadingName)}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{uploadingName ? `${t.commonLoading} ${uploadingName}...` : t.wsUploadFileBtn}</span>
          </button>

          {uploadingName && (
            <div className="mt-4 max-w-sm mx-auto space-y-1.5">
              <div className="flex justify-between text-[11px] font-semibold text-slate-600 dark:text-[#AFC4E8] tabular-nums">
                <span className="truncate">{uploadingName}</span>
                <span>{uploadPercent}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-[#081426] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#2878FF] to-[#7654E8] transition-all"
                  style={{ width: `${uploadPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {uploadFeedback && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs ${
            uploadFeedback.ok
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {uploadFeedback.text}
        </div>
      )}

      {/* Uploaded Cloud Files List */}
      <div className="space-y-3">
        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
          Uploaded Cloud Files ({workspaceCloudFiles.length})
        </h3>
        {workspaceCloudFiles.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 dark:border-[#2878FF]/20 p-6 text-center text-xs text-slate-500 dark:text-[#AFC4E8]">
            {t.wsEmptyStorage}
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {workspaceCloudFiles.map((file) => {
              const itemKey = workspaceItemKey('cloudfile', file.id);
              const folder = folderLookup.get(itemKey);
              const isImage = file.mimeType.startsWith('image/');
              return (
                <div
                  key={file.id}
                  className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442]/90 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2878FF]/12 text-[#2878FF] dark:text-[#66A3FF] shrink-0">
                      <File className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {file.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-[#AFC4E8] tabular-nums">
                        {formatByteSize(file.sizeBytes)} · {formatRelativeTime(file.updatedAt, t)}
                      </p>
                      {folder && (
                        <p className="inline-flex items-center gap-1 text-[11px] text-[#2878FF] dark:text-[#66A3FF] mt-0.5">
                          <Folder className="h-3 w-3" />
                          <span>{folder.name}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-[#2878FF]/15">
                    {isImage && (
                      <button
                        type="button"
                        onClick={() =>
                          onRequestPreview({
                            title: file.name,
                            subtitle: `${formatByteSize(file.sizeBytes)} · ${file.mimeType}`,
                            imageUrl: file.storageUrl,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#2878FF]/25 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-[#AFC4E8]"
                      >
                        <Eye className="h-3 w-3" />
                        {t.commonPreview}
                      </button>
                    )}
                    {file.storageUrl && file.storageUrl.startsWith('https://') && (
                      <a
                        href={file.storageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={file.name}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#2878FF]/12 px-2.5 py-1 text-[11px] font-semibold text-[#2878FF] dark:text-[#66A3FF]"
                      >
                        <Download className="h-3 w-3" />
                        {t.commonDownload}
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onRequestRename(t.commonRename, file.name, async (newName) => {
                          await renameWorkspaceCloudFile(file.id, newName);
                        })
                      }
                      aria-label={`${t.commonRename} ${file.name}`}
                      className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 p-1.5 text-slate-500 dark:text-[#AFC4E8] hover:text-[#2878FF]"
                    >
                      <Edit3 className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestAssignFolder(itemKey, file.name)}
                      aria-label={`${t.wsNavFolders} - ${file.name}`}
                      className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 p-1.5 text-slate-500 dark:text-[#AFC4E8] hover:text-[#2878FF]"
                    >
                      <Folder className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onRequestConfirm({
                          title: t.wsConfirmDeleteTitle,
                          message: `${t.wsConfirmDeleteDesc} ("${file.name}")`,
                          confirmLabel: t.commonDelete,
                          onConfirm: async () => {
                            await deleteWorkspaceCloudFile(file.id);
                          },
                        })
                      }
                      aria-label={`${t.commonDelete} ${file.name}`}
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

      {/* Live Cloud Sync Panel */}
      <CloudSyncPanel />
    </div>
  );
};
