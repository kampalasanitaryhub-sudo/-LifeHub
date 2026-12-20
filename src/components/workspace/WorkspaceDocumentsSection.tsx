import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Download,
  Edit3,
  Eye,
  FileCheck2,
  FileText,
  Folder,
  Search,
  Share2,
  Star,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import type {
  CareerRecordEnvelope,
  MeetingNotesRecord,
  SavedApplicationLetter,
  SavedBioRecord,
  SavedCvRecord,
} from '../../types/career';
import type { WorkspaceFolderRecord } from '../../types/workspace';
import { buildBusinessPlanPdfBlob } from '../../utils/businessPdf';
import { formatMeetingMinutesText } from '../../utils/careerEngines';
import {
  downloadCareerPdf,
  downloadCareerText,
  downloadCvPdf,
  unpackCareerRecords,
} from '../../utils/careerStorage';
import { getLocalDocumentBlob, setPendingWorkspaceDocId } from '../../utils/pdfDocumentStorage';
import { downloadWritingPdf, setPendingWritingLaunch } from '../../utils/writingStorage';
import {
  SHARES_CHANGED_EVENT,
  findActiveShareForSourceKey,
  type ShareDraftRequest,
} from '../../utils/shareService';
import { formatByteSize, setPendingCareerItemLaunch, workspaceItemKey } from '../../utils/workspaceStorage';
import type { ConfirmDialogState, PreviewModalState } from './WorkspaceModals';
import { formatRelativeTime, triggerBlobDownload } from './workspaceHelpers';

type DocFilterKind = 'all' | 'pdf' | 'writing' | 'career' | 'favorites';
type DocSortKind = 'updated-desc' | 'updated-asc' | 'title-asc' | 'kind';

interface SavedBusinessPlanItem {
  id: string;
  businessName: string;
  industry: string;
  location: string;
  sections: { heading: string; body: string }[];
  updatedAt: number;
}

interface UnifiedDocEntry {
  key: string;
  id: string;
  kind: 'pdf' | 'writing' | 'cv' | 'letter' | 'bio' | 'meeting' | 'business-plan';
  kindLabel: string;
  title: string;
  subtitle: string;
  previewText?: string;
  updatedAt: number;
  favorite: boolean;
  toolId: string;
  hasLocalHint: boolean;
  hasCloudHint: boolean;
  storageUrl?: string;
  fileName?: string;
  pdfSourceKind?: string;
  rawWritingContent?: string;
  rawCv?: SavedCvRecord;
  rawLetter?: SavedApplicationLetter;
  rawBio?: SavedBioRecord;
  rawMeeting?: MeetingNotesRecord;
  rawBusinessPlan?: SavedBusinessPlanItem;
  rawCareerEnv?: CareerRecordEnvelope;
}

interface WorkspaceDocumentsSectionProps {
  folders: WorkspaceFolderRecord[];
  folderLookup: Map<string, WorkspaceFolderRecord>;
  onOpenTool: (toolId: string) => void;
  onRequestPreview: (state: PreviewModalState) => void;
  onRequestShareCreation?: (opts: { draft: ShareDraftRequest; onDownload?: () => void }) => void;
  onRequestRename: (title: string, currentName: string, onSave: (nextName: string) => Promise<void>) => void;
  onRequestAssignFolder: (itemKey: string, itemTitle: string) => void;
  onRequestConfirm: (state: ConfirmDialogState) => void;
}

export const WorkspaceDocumentsSection: React.FC<WorkspaceDocumentsSectionProps> = ({
  folders,
  folderLookup,
  onOpenTool,
  onRequestPreview,
  onRequestShareCreation,
  onRequestRename,
  onRequestAssignFolder,
  onRequestConfirm,
}) => {
  const {
    documentRecords,
    renameDocumentEntry,
    toggleDocumentFavorite,
    deleteDocumentEntry,
    writingDocuments,
    renameWritingDocument,
    toggleWritingDocumentFavorite,
    deleteWritingDocument,
    careerItems,
    saveCareerItem,
    deleteCareerItem,
    t,
  } = useWorkspace();

  const [search, setSearch] = useState('');
  const [filterKind, setFilterKind] = useState<DocFilterKind>('all');
  const [sortBy, setSortBy] = useState<DocSortKind>('updated-desc');
  const [folderFilter, setFolderFilter] = useState<string>('ALL');
  const [actionNotice, setActionNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [, setShareTick] = useState(0);

  React.useEffect(() => {
    const refresh = () => setShareTick((n) => n + 1);
    window.addEventListener(SHARES_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(SHARES_CHANGED_EVENT, refresh);
  }, []);

  const cvs = useMemo(
    () =>
      unpackCareerRecords<SavedCvRecord>(careerItems, 'cv', (parsed, env) => ({
        id: env.id,
        title: String(parsed.title || env.title || 'Saved CV'),
        draft: parsed.draft as SavedCvRecord['draft'],
        createdAt: env.createdAt,
        updatedAt: env.updatedAt,
      })),
    [careerItems]
  );

  const letters = useMemo(
    () =>
      unpackCareerRecords<SavedApplicationLetter>(careerItems, 'letter', (parsed, env) => ({
        id: env.id,
        title: String(parsed.title || env.title || 'Application Letter'),
        input: parsed.input as SavedApplicationLetter['input'],
        letterText: String(parsed.letterText || ''),
        createdAt: env.createdAt,
        updatedAt: env.updatedAt,
      })),
    [careerItems]
  );

  const bios = useMemo(
    () =>
      unpackCareerRecords<SavedBioRecord>(careerItems, 'bio', (parsed, env) => ({
        id: env.id,
        title: String(parsed.title || env.title || 'Professional Bio'),
        input: parsed.input as SavedBioRecord['input'],
        bios: parsed.bios || { short: '', medium: '', long: '' },
        createdAt: env.createdAt,
        updatedAt: env.updatedAt,
      })),
    [careerItems]
  );

  const meetings = useMemo(
    () =>
      unpackCareerRecords<MeetingNotesRecord>(careerItems, 'meeting', (parsed, env) => ({
        id: env.id,
        title: String(parsed.title || env.title || 'Meeting Notes'),
        dateKey: String(parsed.dateKey || env.dateKey || ''),
        time: String(parsed.time || ''),
        location: String(parsed.location || ''),
        participants: Array.isArray(parsed.participants) ? (parsed.participants as string[]) : [],
        discussionPoints: Array.isArray(parsed.discussionPoints)
          ? (parsed.discussionPoints as string[])
          : [],
        decisions: Array.isArray(parsed.decisions) ? (parsed.decisions as string[]) : [],
        actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems : [],
        summaryNotes: String(parsed.summaryNotes || ''),
        createdAt: env.createdAt,
        updatedAt: env.updatedAt,
      })),
    [careerItems]
  );

  const businessPlans = useMemo(
    () =>
      unpackCareerRecords<SavedBusinessPlanItem>(careerItems, 'business-plan', (parsed, env) => ({
        id: env.id,
        businessName: String(parsed.businessName || env.title || 'Business Plan'),
        industry: String(parsed.industry || ''),
        location: String(parsed.location || ''),
        sections: Array.isArray(parsed.sections)
          ? (parsed.sections as { heading: string; body: string }[])
          : [],
        updatedAt: env.updatedAt,
      })),
    [careerItems]
  );

  const careerEnvMap = useMemo(() => {
    const map = new Map<string, CareerRecordEnvelope>();
    for (const c of careerItems) map.set(c.id, c);
    return map;
  }, [careerItems]);

  const unifiedDocs = useMemo<UnifiedDocEntry[]>(() => {
    const list: UnifiedDocEntry[] = [];

    for (const d of documentRecords) {
      list.push({
        key: workspaceItemKey('doc', d.id),
        id: d.id,
        kind: 'pdf',
        kindLabel: d.sourceKind.toUpperCase(),
        title: d.title,
        subtitle: `${d.summaryNote || d.originalName || 'Processed Document'} · ${formatByteSize(
          d.outputSizeBytes || d.origSizeBytes
        )}${d.pageCount ? ` · ${d.pageCount} pg` : ''}`,
        updatedAt: d.updatedAt,
        favorite: Boolean(d.favorite),
        toolId: d.toolId || 'pdf-merger',
        hasLocalHint: Boolean(d.hasLocalBlob),
        hasCloudHint: Boolean(d.hasCloudFile && d.storageUrl),
        storageUrl: d.storageUrl,
        fileName: d.originalName || d.title,
        pdfSourceKind: d.sourceKind,
      });
    }

    for (const w of writingDocuments) {
      list.push({
        key: workspaceItemKey('writing', w.id),
        id: w.id,
        kind: 'writing',
        kindLabel: 'Writing Draft',
        title: w.title,
        subtitle: `${w.wordCount} words · ${w.charCount} chars`,
        previewText: w.content,
        updatedAt: w.updatedAt,
        favorite: Boolean(w.favorite),
        toolId: w.toolId || 'text-formatter',
        hasLocalHint: true,
        hasCloudHint: true,
        rawWritingContent: w.content,
      });
    }

    for (const cv of cvs) {
      const personal = cv.draft?.personal;
      const summaryLines = [
        personal?.fullName || cv.title,
        personal?.headline || '',
        [personal?.email, personal?.phone, personal?.location].filter(Boolean).join(' · '),
        '',
        personal?.summary || '',
        '',
        cv.draft?.skills ? `Skills: ${cv.draft.skills}` : '',
      ]
        .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
        .join('\n');

      list.push({
        key: workspaceItemKey('career', cv.id),
        id: cv.id,
        kind: 'cv',
        kindLabel: 'CV / Resume',
        title: cv.title,
        subtitle: personal?.headline || 'Saved CV draft',
        previewText: summaryLines,
        updatedAt: cv.updatedAt,
        favorite: false,
        toolId: 'career-cv-builder',
        hasLocalHint: true,
        hasCloudHint: true,
        rawCv: cv,
        rawCareerEnv: careerEnvMap.get(cv.id),
      });
    }

    for (const letter of letters) {
      list.push({
        key: workspaceItemKey('career', letter.id),
        id: letter.id,
        kind: 'letter',
        kindLabel: 'Cover Letter',
        title: letter.title,
        subtitle: letter.input?.companyName
          ? `For ${letter.input.companyName}`
          : 'Application Letter',
        previewText: letter.letterText,
        updatedAt: letter.updatedAt,
        favorite: false,
        toolId: 'job-application-letter-maker',
        hasLocalHint: true,
        hasCloudHint: true,
        rawLetter: letter,
        rawCareerEnv: careerEnvMap.get(letter.id),
      });
    }

    for (const bio of bios) {
      const bioBody = [
        bio.bios?.short ? `SHORT BIO:\n${bio.bios.short}` : '',
        bio.bios?.medium ? `MEDIUM BIO:\n${bio.bios.medium}` : '',
        bio.bios?.long ? `LONG BIO:\n${bio.bios.long}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      list.push({
        key: workspaceItemKey('career', bio.id),
        id: bio.id,
        kind: 'bio',
        kindLabel: 'Professional Bio',
        title: bio.title,
        subtitle: bio.input?.profession || 'Saved Bio',
        previewText: bioBody,
        updatedAt: bio.updatedAt,
        favorite: false,
        toolId: 'professional-bio-generator',
        hasLocalHint: true,
        hasCloudHint: true,
        rawBio: bio,
        rawCareerEnv: careerEnvMap.get(bio.id),
      });
    }

    for (const mt of meetings) {
      list.push({
        key: workspaceItemKey('career', mt.id),
        id: mt.id,
        kind: 'meeting',
        kindLabel: 'Meeting Notes',
        title: mt.title,
        subtitle: mt.dateKey ? `Date: ${mt.dateKey}` : 'Saved meeting minutes',
        previewText: formatMeetingMinutesText(mt),
        updatedAt: mt.updatedAt,
        favorite: false,
        toolId: 'meeting-notes-maker',
        hasLocalHint: true,
        hasCloudHint: true,
        rawMeeting: mt,
        rawCareerEnv: careerEnvMap.get(mt.id),
      });
    }

    for (const bp of businessPlans) {
      const bpPreview = bp.sections
        .map((s) => `${s.heading}\n${s.body}`)
        .join('\n\n');
      list.push({
        key: workspaceItemKey('career', bp.id),
        id: bp.id,
        kind: 'business-plan',
        kindLabel: 'Business Plan',
        title: bp.businessName,
        subtitle: [bp.industry, bp.location].filter(Boolean).join(' · ') || '12-section business plan',
        previewText: bpPreview,
        updatedAt: bp.updatedAt,
        favorite: false,
        toolId: 'business-plan-generator',
        hasLocalHint: true,
        hasCloudHint: true,
        rawBusinessPlan: bp,
        rawCareerEnv: careerEnvMap.get(bp.id),
      });
    }

    return list.sort((a, b) => b.updatedAt - a.updatedAt);
  }, [bios, businessPlans, careerEnvMap, cvs, documentRecords, letters, meetings, writingDocuments]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = unifiedDocs.filter((doc) => {
      if (filterKind === 'pdf' && doc.kind !== 'pdf') return false;
      if (filterKind === 'writing' && doc.kind !== 'writing') return false;
      if (
        filterKind === 'career' &&
        doc.kind !== 'cv' &&
        doc.kind !== 'letter' &&
        doc.kind !== 'bio' &&
        doc.kind !== 'meeting' &&
        doc.kind !== 'business-plan'
      ) {
        return false;
      }
      if (filterKind === 'favorites' && !doc.favorite) return false;
      if (folderFilter !== 'ALL') {
        const assigned = folderLookup.get(doc.key);
        if (folderFilter === 'UNFILED' && assigned) return false;
        if (folderFilter !== 'UNFILED' && assigned?.id !== folderFilter) return false;
      }
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.subtitle.toLowerCase().includes(q) ||
        doc.kindLabel.toLowerCase().includes(q) ||
        (doc.previewText || '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'updated-asc') return a.updatedAt - b.updatedAt;
      if (sortBy === 'title-asc') return a.title.localeCompare(b.title);
      if (sortBy === 'kind') return a.kindLabel.localeCompare(b.kindLabel) || b.updatedAt - a.updatedAt;
      return b.updatedAt - a.updatedAt;
    });
  }, [filterKind, folderFilter, folderLookup, search, sortBy, unifiedDocs]);

  const handleOpenDocTool = (doc: UnifiedDocEntry) => {
    if (doc.kind === 'pdf') {
      setPendingWorkspaceDocId(doc.id);
      onOpenTool(doc.toolId);
      return;
    }
    if (doc.kind === 'writing') {
      setPendingWritingLaunch({ toolId: 'shared-workspace', documentId: doc.id });
      onOpenTool('text-formatter');
      return;
    }
    if (doc.kind === 'cv') {
      setPendingCareerItemLaunch('cv', doc.id);
      onOpenTool('career-cv-builder');
      return;
    }
    if (doc.kind === 'letter') {
      setPendingCareerItemLaunch('letter', doc.id);
      onOpenTool('job-application-letter-maker');
      return;
    }
    if (doc.kind === 'meeting') {
      setPendingCareerItemLaunch('meeting', doc.id);
      onOpenTool('meeting-notes-maker');
      return;
    }
    if (doc.kind === 'business-plan') {
      setPendingCareerItemLaunch('business-plan', doc.id);
      onOpenTool('business-plan-generator');
      return;
    }
    setPendingCareerItemLaunch('bio', doc.id);
    onOpenTool('professional-bio-generator');
  };

  const handleDownloadDoc = async (doc: UnifiedDocEntry) => {
    setActionNotice(null);
    if (doc.kind === 'pdf') {
      const localBlob = await getLocalDocumentBlob(doc.id);
      if (localBlob) {
        triggerBlobDownload(localBlob, doc.fileName || `${doc.title}.pdf`);
        return;
      }
      if (doc.storageUrl && doc.storageUrl.startsWith('https://')) {
        const a = document.createElement('a');
        a.href = doc.storageUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.download = doc.fileName || `${doc.title}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        return;
      }
      setActionNotice({
        ok: false,
        text: `"${doc.title}" does not have a cached file binary on this device. Open its tool to re-generate or upload files directly in Cloud Storage.`,
      });
      return;
    }

    if (doc.kind === 'writing') {
      await downloadWritingPdf(doc.title, doc.rawWritingContent || '', `${doc.title}.pdf`);
      return;
    }

    if (doc.kind === 'cv' && doc.rawCv?.draft) {
      await downloadCvPdf(doc.rawCv.draft);
      return;
    }

    if (doc.kind === 'letter' && doc.rawLetter) {
      await downloadCareerPdf(doc.title, doc.rawLetter.letterText, `${doc.title}.pdf`, 'Application Letter');
      return;
    }

    if (doc.kind === 'bio' && doc.rawBio) {
      downloadCareerText(doc.previewText || '', `${doc.title}.txt`);
      return;
    }

    if (doc.kind === 'meeting' && doc.rawMeeting) {
      await downloadCareerPdf(
        doc.title,
        doc.previewText || '',
        `${doc.title}.pdf`,
        doc.rawMeeting.dateKey ? `Meeting Minutes · ${doc.rawMeeting.dateKey}` : 'Meeting Minutes'
      );
      return;
    }

    if (doc.kind === 'business-plan' && doc.rawBusinessPlan) {
      const blob = await buildBusinessPlanPdfBlob({
        businessName: doc.rawBusinessPlan.businessName,
        industry: doc.rawBusinessPlan.industry || 'General Business',
        location: doc.rawBusinessPlan.location || 'Worldwide',
        sections: doc.rawBusinessPlan.sections,
      });
      const slug = doc.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'business-plan';
      triggerBlobDownload(blob, `${slug}.pdf`);
    }
  };

  const handleRenameDoc = (doc: UnifiedDocEntry) => {
    onRequestRename(t.commonRename, doc.title, async (newTitle) => {
      if (doc.kind === 'pdf') {
        await renameDocumentEntry(doc.id, newTitle);
      } else if (doc.kind === 'writing') {
        await renameWritingDocument(doc.id, newTitle);
      } else if (doc.rawCareerEnv) {
        let nextPayloadJson = doc.rawCareerEnv.payloadJson;
        try {
          const parsed = JSON.parse(doc.rawCareerEnv.payloadJson) as Record<string, unknown>;
          if (parsed && typeof parsed === 'object') {
            if (doc.kind === 'business-plan') {
              parsed.businessName = newTitle;
            } else {
              parsed.title = newTitle;
            }
            nextPayloadJson = JSON.stringify(parsed);
          }
        } catch {
          // keep original payload
        }
        await saveCareerItem({
          ...doc.rawCareerEnv,
          title: newTitle,
          payloadJson: nextPayloadJson,
        });
      }
    });
  };

  const handleDeleteDoc = (doc: UnifiedDocEntry) => {
    onRequestConfirm({
      title: t.wsConfirmDeleteTitle,
      message: `${t.wsConfirmDeleteDesc} ("${doc.title}")`,
      confirmLabel: t.commonDelete,
      onConfirm: async () => {
        if (doc.kind === 'pdf') {
          await deleteDocumentEntry(doc.id);
        } else if (doc.kind === 'writing') {
          await deleteWritingDocument(doc.id);
        } else {
          await deleteCareerItem(doc.id);
        }
      },
    });
  };

  const handlePreviewDoc = (doc: UnifiedDocEntry) => {
    const fallbackNote =
      doc.kind === 'pdf'
        ? `Summary: ${doc.subtitle}\n\nNote: Single-pass PDF conversions store full metadata and local browser cache (or optional cloud copy if uploaded). Use Download to fetch the generated file when available on this device, or reopen the PDF tool to run a fresh pass.`
        : doc.previewText;

    onRequestPreview({
      title: doc.title,
      subtitle: `${doc.kindLabel} · ${doc.subtitle}`,
      textContent: fallbackNote,
      openLabel: t.openToolLabel,
      onOpenTool: () => handleOpenDocTool(doc),
      downloadLabel: t.commonDownload,
      onDownload: () => handleDownloadDoc(doc),
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            {t.wsNavDocuments}
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
            Generated PDFs, writing drafts, CVs, cover letters, and professional bios in one searchable vault.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onOpenTool('text-formatter')}
            className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#102442] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]"
          >
            + {t.commonCreate}
          </button>
          <button
            type="button"
            onClick={() => onOpenTool('career-cv-builder')}
            className="rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-3.5 py-1.5 text-xs font-semibold text-white hover:brightness-110"
          >
            + CV Builder
          </button>
        </div>
      </div>

      {actionNotice && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs ${
            actionNotice.ok
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
          }`}
        >
          {actionNotice.text}
        </div>
      )}

      {/* Search & Filters */}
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
          <div className="flex flex-wrap sm:flex-nowrap gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as DocSortKind)}
              aria-label="Sort documents"
              className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#172C49] px-3 py-2 text-xs font-medium text-slate-700 dark:text-white"
            >
              <option value="updated-desc">Newest Updated</option>
              <option value="updated-asc">Oldest First</option>
              <option value="title-asc">Title (A–Z)</option>
              <option value="kind">Document Type</option>
            </select>
            <select
              value={folderFilter}
              onChange={(e) => setFolderFilter(e.target.value)}
              aria-label="Filter documents by folder"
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
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: t.commonAll },
              { id: 'pdf', label: 'PDF & Docs' },
              { id: 'writing', label: 'Writing Drafts' },
              { id: 'career', label: 'CVs, Plans & Notes' },
              { id: 'favorites', label: t.navFavorites },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterKind(tab.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                filterKind === tab.id
                  ? 'bg-[#2878FF] text-white'
                  : 'bg-slate-100 dark:bg-[#172C49] text-slate-600 dark:text-[#AFC4E8] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Document Grid */}
      {filteredDocs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-[#2878FF]/25 p-8 text-center space-y-2.5">
          <FileText className="mx-auto h-7 w-7 text-slate-400 dark:text-[#AFC4E8]" />
          <p className="text-sm font-semibold text-slate-700 dark:text-white">
            {t.wsEmptyDocuments}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filteredDocs.map((doc) => {
            const folder = folderLookup.get(doc.key);
            return (
              <div
                key={doc.key}
                className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442]/90 p-4 flex flex-col justify-between gap-3 hover:border-[#2878FF]/45 transition"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#2878FF]/12 text-[#2878FF] dark:text-[#66A3FF] shrink-0">
                        {doc.kind === 'pdf' ? (
                          <FileCheck2 className="h-4 w-4" />
                        ) : (
                          <FileText className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {doc.title}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-[#AFC4E8] truncate">
                          {doc.kindLabel} · {doc.subtitle}
                        </p>
                      </div>
                    </div>
                    {(doc.kind === 'pdf' || doc.kind === 'writing') && (
                      <button
                        type="button"
                        onClick={() => {
                          if (doc.kind === 'pdf') void toggleDocumentFavorite(doc.id);
                          else void toggleWritingDocumentFavorite(doc.id);
                        }}
                        aria-label={`Toggle favourite for ${doc.title}`}
                        className={`rounded-lg p-1.5 transition shrink-0 ${
                          doc.favorite
                            ? 'text-amber-500 bg-amber-500/10'
                            : 'text-slate-400 hover:text-amber-500'
                        }`}
                      >
                        <Star className={`h-3.5 w-3.5 ${doc.favorite ? 'fill-current' : ''}`} />
                      </button>
                    )}
                  </div>

                  {doc.previewText && (
                    <p className="text-xs text-slate-600 dark:text-[#AFC4E8]/85 line-clamp-2 leading-relaxed">
                      {doc.previewText}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                    <span>{formatRelativeTime(doc.updatedAt, t)}</span>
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
                    onClick={() => handlePreviewDoc(doc)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#2878FF]/25 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]"
                  >
                    <Eye className="h-3 w-3" />
                    {t.commonPreview}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenDocTool(doc)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#2878FF]/12 px-2.5 py-1 text-[11px] font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:bg-[#2878FF]/20"
                  >
                    <span>{t.commonOpen}</span>
                    <ArrowUpRight className="h-3 w-3 rtl:-scale-x-100" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownloadDoc(doc)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#2878FF]/25 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]"
                  >
                    <Download className="h-3 w-3" />
                    {t.commonDownload}
                  </button>
                  {onRequestShareCreation && (() => {
                    const isShared = Boolean(findActiveShareForSourceKey(doc.key));
                    return (
                      <button
                        type="button"
                        onClick={() =>
                          onRequestShareCreation({
                            draft: {
                              sourceKey: doc.key,
                              itemKind: doc.kind === 'writing' ? 'writing' : 'document-summary',
                              title: doc.title,
                              subtitle: `${doc.kindLabel} · ${doc.subtitle}`,
                              toolId: doc.toolId,
                              contentText: doc.kind === 'pdf' ? '' : (doc.previewText || ''),
                            },
                            onDownload: () => void handleDownloadDoc(doc),
                          })
                        }
                        aria-label={`${t.footerShare} ${doc.title}`}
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
                    onClick={() => handleRenameDoc(doc)}
                    aria-label={`${t.commonRename} ${doc.title}`}
                    className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 p-1.5 text-slate-500 dark:text-[#AFC4E8] hover:text-[#2878FF]"
                  >
                    <Edit3 className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestAssignFolder(doc.key, doc.title)}
                    aria-label={`${t.wsNavFolders} - ${doc.title}`}
                    className="rounded-lg border border-slate-200 dark:border-[#2878FF]/25 p-1.5 text-slate-500 dark:text-[#AFC4E8] hover:text-[#2878FF]"
                  >
                    <Folder className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDoc(doc)}
                    aria-label={`${t.commonDelete} ${doc.title}`}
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
