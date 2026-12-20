import type React from 'react';
import {
  Bot,
  Briefcase,
  Cloud,
  FileText,
  Folder,
  FolderKanban,
  Image as ImageIcon,
  Layers,
  ListTodo,
  Palette,
  Sparkles,
} from 'lucide-react';
import { CATEGORIES, getCategoryById, getToolById, TOOLS } from '../tools/registry';
import type { CategoryId, ToolDefinition } from '../types/tools';
import { getTranslations, type LanguageCode, type TranslationBundle } from '../i18n/translations';
import {
  getCategorySearchAliases,
  getLocalizedCategory,
  getLocalizedTool,
} from '../i18n/catalogTranslations';
import type { CareerRecordEnvelope } from '../types/career';
import type { DocumentHistoryRecord } from './pdfDocumentStorage';
import type { WritingDocument } from '../types/writing';
import type { DesignProject, SavedColorPalette } from '../types/graphicDesign';
import type { SavedWallpaperCreation } from './wallpaperStorage';
import type { SavedImageProject } from './imageProjectsStorage';
import type { SavedAiCreationRecord, WorkspaceCloudFileRecord, WorkspaceFolderRecord, WorkspaceSectionId } from '../types/workspace';
import type { AIConversation } from '../types/ai';
import { setPendingCareerItemLaunch, setPendingWorkspaceProjectId, setPendingWorkspaceSection } from './workspaceStorage';
import { setPendingWorkspaceDocId } from './pdfDocumentStorage';
import { setPendingWritingLaunch } from './writingStorage';
import { setPendingDesignLaunch } from './graphicDesignStorage';
import { setPendingWallpaperLaunch } from './wallpaperStorage';
import { setPendingReopenProjectId } from './imageProjectsStorage';

export type GlobalSearchItemKind =
  | 'tool'
  | 'category'
  | 'project'
  | 'document'
  | 'design'
  | 'task'
  | 'folder'
  | 'ai'
  | 'cloudfile';

export type GlobalSearchFilter =
  | 'all'
  | 'tools'
  | 'categories'
  | 'projects'
  | 'documents'
  | 'designs'
  | 'favorites';

export type GlobalSearchSort = 'relevance' | 'alpha';

export type GlobalSearchAction =
  | { type: 'tool'; toolId: string }
  | { type: 'category'; categoryId: CategoryId }
  | { type: 'workspace'; section: WorkspaceSectionId; projectId?: string }
  | { type: 'assistant' }
  | {
      type: 'launch-doc';
      toolId: string;
      docId: string;
      title?: string;
      content?: string;
      mode: 'pdf' | 'writing' | 'career';
      careerType?: string;
    }
  | {
      type: 'launch-design';
      toolId: string;
      id: string;
      mode: 'graphic' | 'wallpaper' | 'image';
    };

export interface GlobalSearchItem {
  key: string;
  kind: GlobalSearchItemKind;
  title: string;
  typeLabel: string;
  description: string;
  categoryId?: CategoryId;
  toolId?: string;
  icon?: React.ComponentType<{ className?: string }>;
  thumbnailUrl?: string;
  isFavorite: boolean;
  isRecent: boolean;
  updatedAt?: number;
  usageCount?: number;
  action: GlobalSearchAction;
  titleNorm: string;
  haystackNorm: string;
  indexedTokens: string[];
}

export interface GlobalSearchScoredItem {
  item: GlobalSearchItem;
  score: number;
}

export interface GlobalSearchWorkspaceSnapshot {
  language: LanguageCode;
  favorites: string[];
  recentTools: string[];
  toolUsageCounts: Record<string, number>;
  careerItems: CareerRecordEnvelope[];
  documentRecords: DocumentHistoryRecord[];
  writingDocuments: WritingDocument[];
  graphicDesigns: DesignProject[];
  wallpaperCreations: SavedWallpaperCreation[];
  savedColorPalettes: SavedColorPalette[];
  imageProjects: SavedImageProject[];
  aiCreations: SavedAiCreationRecord[];
  aiConversations: AIConversation[];
  workspaceFolders: WorkspaceFolderRecord[];
  workspaceCloudFiles: WorkspaceCloudFileRecord[];
}

const SYNONYM_MAP: Record<string, string[]> = {
  cv: ['resume', 'curriculum', 'career'],
  resume: ['cv', 'curriculum', 'career'],
  photo: ['image', 'picture', 'pic', 'portrait'],
  pic: ['photo', 'image', 'picture'],
  picture: ['photo', 'image'],
  calc: ['calculator', 'compute'],
  calculator: ['calc', 'math', 'converter'],
  todo: ['task', 'checklist', 'planner'],
  task: ['todo', 'checklist', 'project'],
  pdf: ['document', 'doc'],
  doc: ['document', 'pdf', 'word', 'writing'],
  palette: ['color', 'colour', 'swatch'],
  color: ['colour', 'palette'],
  colour: ['color', 'palette'],
  bg: ['background', 'wallpaper'],
  wallpaper: ['background', 'screen', 'lockscreen'],
  qr: ['barcode', 'scanner'],
  bill: ['invoice', 'receipt', 'quote'],
  invoice: ['receipt', 'quotation', 'billing'],
  note: ['notes', 'writing', 'draft'],
  ai: ['assistant', 'chat'],
};

const CATEGORY_KEYWORDS: Record<CategoryId, string> = {
  business: 'invoice receipt quotation payslip profit margin tax currency inventory expense qr',
  image: 'photo picture crop resize compress background collage enhance passport watermark',
  career: 'cv resume cover letter bio todo task goal habit meeting checklist project planner',
  developer: 'json html css sql regex uuid hash base64 url timestamp markdown jwt code',
  social: 'instagram tiktok youtube bio caption hashtags username post schedule calendar',
  entertainment: 'trivia quiz riddle joke wheel puzzle game memory brain word',
  everyday: 'calculator calendar timer stopwatch unit converter password random age bmi',
  study: 'education flashcards study quiz grammar math vocabulary spelling reading timetable exam',
  writing: 'grammar translator word counter paraphraser summarizer draft essay letter notes',
  design: 'logo poster flyer invitation card palette social graphic banner canvas',
  pdf: 'pdf merge split compress convert word unlock protect watermark rotate extract',
  wallpaper: '4k hd wallpaper background phone desktop quote aesthetic couple minimalist',
};

function normalizeSearchText(raw: string): string {
  return String(raw || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeNormalized(norm: string): string[] {
  if (!norm) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tok of norm.split(' ')) {
    if (!tok || seen.has(tok)) continue;
    seen.add(tok);
    out.push(tok);
  }
  return out;
}

// Bounded Optimal String Alignment (Damerau-Levenshtein) distance with fast early exit
function editDistanceWithin(a: string, b: string, maxDist: number): number {
  const alen = a.length;
  const blen = b.length;
  if (Math.abs(alen - blen) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  const dp: number[][] = Array.from({ length: alen + 1 }, () => new Array(blen + 1).fill(0));
  for (let i = 0; i <= alen; i++) dp[i][0] = i;
  for (let j = 0; j <= blen; j++) dp[0][j] = j;

  for (let i = 1; i <= alen; i++) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= blen; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return dp[alen][blen];
}

export function buildGlobalSearchIndex(snapshot: GlobalSearchWorkspaceSnapshot): GlobalSearchItem[] {
  const tr = getTranslations(snapshot.language);
  const favSet = new Set(snapshot.favorites);
  const recentSet = new Set(snapshot.recentTools);
  const seenKeys = new Set<string>();
  const items: GlobalSearchItem[] = [];

  const pushUnique = (item: GlobalSearchItem) => {
    if (seenKeys.has(item.key)) return;
    seenKeys.add(item.key);
    items.push(item);
  };

  // 1. All LifeHub Tools
  for (const tool of TOOLS) {
    const rawCat = getCategoryById(tool.category);
    const locTool = getLocalizedTool(tool, snapshot.language);
    const locCat = rawCat ? getLocalizedCategory(rawCat, snapshot.language) : undefined;
    const catName = locCat?.name || rawCat?.name || tool.category;
    const catAliases = getCategorySearchAliases(tool.category).join(' ');
    const title = locTool.name || tool.name;
    const desc = locTool.shortDescription || tool.shortDescription;
    const titleNorm = normalizeSearchText(`${title} ${tool.name}`);
    const keywordsText = `${tool.keywords.join(' ')} ${catName} ${rawCat?.shortName || ''} ${catAliases} ${CATEGORY_KEYWORDS[tool.category] || ''}`;
    const haystackNorm = normalizeSearchText(`${title} ${tool.name} ${desc} ${tool.shortDescription} ${keywordsText}`);
    const indexedTokens = tokenizeNormalized(
      normalizeSearchText(`${title} ${tool.name} ${tool.keywords.join(' ')} ${catName} ${catAliases}`)
    );

    pushUnique({
      key: `tool:${tool.id}`,
      kind: 'tool',
      title,
      typeLabel: catName,
      description: desc,
      categoryId: tool.category,
      toolId: tool.id,
      icon: tool.icon,
      isFavorite: favSet.has(tool.id),
      isRecent: recentSet.has(tool.id),
      usageCount: snapshot.toolUsageCounts[tool.id] || 0,
      action: { type: 'tool', toolId: tool.id },
      titleNorm,
      haystackNorm,
      indexedTokens,
    });
  }

  // 2. All 12 Official Categories
  for (const cat of CATEGORIES) {
    const locCat = getLocalizedCategory(cat, snapshot.language);
    const toolCount = TOOLS.filter((t) => t.category === cat.id).length;
    const catAliases = getCategorySearchAliases(cat.id).join(' ');
    const title = locCat.name || cat.name;
    const desc = locCat.description || cat.description;
    const titleNorm = normalizeSearchText(`${title} ${cat.name} ${cat.shortName} ${catAliases}`);
    const haystackNorm = normalizeSearchText(
      `${title} ${cat.name} ${cat.shortName} ${catAliases} ${desc} ${cat.description} ${CATEGORY_KEYWORDS[cat.id] || ''} category tools`
    );
    const indexedTokens = tokenizeNormalized(
      normalizeSearchText(`${title} ${cat.name} ${cat.shortName} ${catAliases} ${CATEGORY_KEYWORDS[cat.id] || ''}`)
    );

    pushUnique({
      key: `category:${cat.id}`,
      kind: 'category',
      title,
      typeLabel: `${tr.searchTypeCategory} · ${toolCount} ${tr.toolsCountSuffix}`,
      description: desc,
      categoryId: cat.id,
      icon: cat.icon,
      isFavorite: false,
      isRecent: false,
      action: { type: 'category', categoryId: cat.id },
      titleNorm,
      haystackNorm,
      indexedTokens,
    });
  }

  // 3. Personal Projects, Tasks & Career Documents (`careerItems`)
  for (const env of snapshot.careerItems) {
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(env.payloadJson || '{}') as Record<string, unknown>;
    } catch {
      parsed = {};
    }

    if (env.toolType === 'project') {
      const name = String(parsed.name || env.title || 'Untitled Project');
      const desc = String(parsed.description || '').trim();
      const cat = String(parsed.category || 'Work');
      const notes = typeof parsed.notes === 'string' ? parsed.notes.slice(0, 200) : '';
      const taskCount = Array.isArray(parsed.tasks) ? parsed.tasks.length : 0;
      const summary = desc || `${cat} project · ${env.status} · ${taskCount} ${taskCount === 1 ? 'task' : 'tasks'}`;
      const titleNorm = normalizeSearchText(name);
      const haystackNorm = normalizeSearchText(`${name} ${desc} ${cat} ${env.status} ${notes} project workspace`);

      pushUnique({
        key: `project:${env.id}`,
        kind: 'project',
        title: name,
        typeLabel: `${tr.searchTypeProject} · ${env.status}`,
        description: summary,
        icon: FolderKanban,
        isFavorite: false,
        isRecent: false,
        updatedAt: env.updatedAt,
        action: { type: 'workspace', section: 'projects', projectId: env.id },
        titleNorm,
        haystackNorm,
        indexedTokens: tokenizeNormalized(haystackNorm),
      });
    } else if (env.toolType === 'todo') {
      const title = String(parsed.title || env.title || tr.searchTypeTask);
      const notes = typeof parsed.notes === 'string' ? parsed.notes : '';
      const priority = typeof parsed.priority === 'string' ? parsed.priority : 'Medium';
      const titleNorm = normalizeSearchText(title);
      const haystackNorm = normalizeSearchText(`${title} ${notes} ${priority} ${env.status} task todo`);

      pushUnique({
        key: `task:${env.id}`,
        kind: 'task',
        title,
        typeLabel: `${tr.searchTypeTask} · ${env.status}`,
        description: notes || `${priority} · ${tr.workspaceTitle}`,
        icon: ListTodo,
        isFavorite: false,
        isRecent: false,
        updatedAt: env.updatedAt,
        action: { type: 'workspace', section: 'tasks' },
        titleNorm,
        haystackNorm,
        indexedTokens: tokenizeNormalized(haystackNorm),
      });
    } else if (env.toolType === 'cv' || env.toolType === 'letter' || env.toolType === 'bio') {
      const toolMap: Record<string, string> = {
        cv: 'career-cv-builder',
        letter: 'career-cover-letter',
        bio: 'career-bio-generator',
      };
      const labelMap: Record<string, string> = {
        cv: 'CV / Resume',
        letter: tr.searchTypeDocument,
        bio: tr.searchTypeDocument,
      };
      const titleNorm = normalizeSearchText(env.title);
      const haystackNorm = normalizeSearchText(`${env.title} ${env.toolType} ${labelMap[env.toolType] || ''} document`);

      pushUnique({
        key: `careerdoc:${env.id}`,
        kind: 'document',
        title: env.title,
        typeLabel: `${tr.searchTypeDocument} · ${labelMap[env.toolType] || env.toolType}`,
        description: `${tr.workspaceTitle} · ${env.status}`,
        toolId: toolMap[env.toolType],
        icon: Briefcase,
        isFavorite: false,
        isRecent: false,
        updatedAt: env.updatedAt,
        action: {
          type: 'launch-doc',
          toolId: toolMap[env.toolType] || 'career-cv-builder',
          docId: env.id,
          mode: 'career',
          careerType: env.toolType,
        },
        titleNorm,
        haystackNorm,
        indexedTokens: tokenizeNormalized(haystackNorm),
      });
    }
  }

  // 4. Saved PDF & Uploaded Documents (`documentRecords`)
  for (const doc of snapshot.documentRecords) {
    const title = doc.title || doc.originalName || tr.searchTypeDocument;
    const titleNorm = normalizeSearchText(`${title} ${doc.originalName}`);
    const haystackNorm = normalizeSearchText(
      `${title} ${doc.originalName} ${doc.sourceKind} ${doc.summaryNote || ''} pdf document workspace`
    );
    const matchedTool = getToolById(doc.toolId);

    pushUnique({
      key: `pdfdoc:${doc.id}`,
      kind: 'document',
      title,
      typeLabel: `${tr.searchTypeDocument} · ${doc.sourceKind.toUpperCase()}`,
      description: doc.summaryNote || `${doc.originalName}${doc.pageCount ? ` · ${doc.pageCount}p` : ''}`,
      toolId: matchedTool ? matchedTool.id : undefined,
      icon: FileText,
      thumbnailUrl: doc.previewThumbUrl,
      isFavorite: Boolean(doc.favorite),
      isRecent: false,
      updatedAt: doc.updatedAt,
      action: matchedTool
        ? { type: 'launch-doc', toolId: matchedTool.id, docId: doc.id, mode: 'pdf' }
        : { type: 'workspace', section: 'documents' },
      titleNorm,
      haystackNorm,
      indexedTokens: tokenizeNormalized(haystackNorm),
    });
  }

  // 5. Saved Writing Documents (`writingDocuments`)
  for (const wdoc of snapshot.writingDocuments) {
    const excerpt = wdoc.content.trim().slice(0, 140);
    const titleNorm = normalizeSearchText(wdoc.title);
    const haystackNorm = normalizeSearchText(`${wdoc.title} ${wdoc.folder} ${excerpt} writing document draft`);
    const targetToolId = getToolById(wdoc.toolId) ? wdoc.toolId : 'shared-writing-workspace';

    pushUnique({
      key: `wdoc:${wdoc.id}`,
      kind: 'document',
      title: wdoc.title,
      typeLabel: `${tr.searchTypeDocument} · ${wdoc.folder}`,
      description: excerpt || `${wdoc.wordCount} (${wdoc.folder})`,
      toolId: targetToolId,
      icon: FileText,
      isFavorite: Boolean(wdoc.favorite),
      isRecent: false,
      updatedAt: wdoc.updatedAt,
      action: {
        type: 'launch-doc',
        toolId: targetToolId,
        docId: wdoc.id,
        title: wdoc.title,
        content: wdoc.content,
        mode: 'writing',
      },
      titleNorm,
      haystackNorm,
      indexedTokens: tokenizeNormalized(haystackNorm),
    });
  }

  // 6. Saved Graphic Designs (`graphicDesigns`)
  for (const design of snapshot.graphicDesigns) {
    const firstPage = design.pages[0];
    const dims = firstPage ? `${firstPage.width}×${firstPage.height}px` : `${design.pages.length}p`;
    const titleNorm = normalizeSearchText(design.title);
    const haystackNorm = normalizeSearchText(`${design.title} ${design.category} ${design.toolId} design poster logo`);

    pushUnique({
      key: `gdes:${design.id}`,
      kind: 'design',
      title: design.title,
      typeLabel: `${tr.searchTypeDesign} · ${design.category}`,
      description: dims,
      toolId: design.toolId,
      icon: Palette,
      thumbnailUrl: design.previewDataUrl,
      isFavorite: false,
      isRecent: false,
      updatedAt: design.updatedAt,
      action: { type: 'launch-design', toolId: design.toolId, id: design.id, mode: 'graphic' },
      titleNorm,
      haystackNorm,
      indexedTokens: tokenizeNormalized(haystackNorm),
    });
  }

  // 7. Saved Wallpapers (`wallpaperCreations`)
  for (const wp of snapshot.wallpaperCreations) {
    const titleNorm = normalizeSearchText(wp.title);
    const haystackNorm = normalizeSearchText(`${wp.title} ${wp.category} wallpaper design 4k hd`);

    pushUnique({
      key: `wallpaper:${wp.id}`,
      kind: 'design',
      title: wp.title,
      typeLabel: `${tr.searchTypeDesign} · ${wp.category}`,
      description: `${wp.width}×${wp.height}px`,
      toolId: '4k-hd-wallpaper-creator',
      icon: Sparkles,
      thumbnailUrl: wp.previewDataUrl,
      isFavorite: false,
      isRecent: false,
      updatedAt: wp.updatedAt,
      action: {
        type: 'launch-design',
        toolId: '4k-hd-wallpaper-creator',
        id: wp.id,
        mode: 'wallpaper',
      },
      titleNorm,
      haystackNorm,
      indexedTokens: tokenizeNormalized(haystackNorm),
    });
  }

  // 8. Saved Image Editor Projects (`imageProjects`)
  for (const imgProj of snapshot.imageProjects) {
    const titleNorm = normalizeSearchText(imgProj.title);
    const haystackNorm = normalizeSearchText(`${imgProj.title} ${imgProj.toolId} ${imgProj.format} image photo design`);

    pushUnique({
      key: `imgproj:${imgProj.id}`,
      kind: 'design',
      title: imgProj.title,
      typeLabel: `${tr.searchTypeDesign} · ${imgProj.format.toUpperCase()}`,
      description: `${imgProj.width}×${imgProj.height}px`,
      toolId: imgProj.toolId,
      icon: ImageIcon,
      thumbnailUrl: imgProj.previewDataUrl,
      isFavorite: false,
      isRecent: false,
      updatedAt: imgProj.updatedAt,
      action: { type: 'launch-design', toolId: imgProj.toolId, id: imgProj.id, mode: 'image' },
      titleNorm,
      haystackNorm,
      indexedTokens: tokenizeNormalized(haystackNorm),
    });
  }

  // 9. Saved Color Palettes (`savedColorPalettes`)
  for (const pal of snapshot.savedColorPalettes) {
    const titleNorm = normalizeSearchText(pal.title);
    const haystackNorm = normalizeSearchText(`${pal.title} ${pal.mode} ${pal.colors.join(' ')} palette color colour design`);

    pushUnique({
      key: `palette:${pal.id}`,
      kind: 'design',
      title: pal.title,
      typeLabel: tr.searchTypeDesign,
      description: `${pal.colors.length} · ${pal.baseHex}`,
      toolId: 'color-palette-generator',
      icon: Layers,
      isFavorite: false,
      isRecent: false,
      updatedAt: pal.updatedAt,
      action: { type: 'tool', toolId: 'color-palette-generator' },
      titleNorm,
      haystackNorm,
      indexedTokens: tokenizeNormalized(haystackNorm),
    });
  }

  // 10. Workspace Folders (`workspaceFolders`)
  for (const folder of snapshot.workspaceFolders) {
    const titleNorm = normalizeSearchText(folder.name);
    const haystackNorm = normalizeSearchText(`${folder.name} ${folder.description} folder workspace`);

    pushUnique({
      key: `folder:${folder.id}`,
      kind: 'folder',
      title: folder.name,
      typeLabel: `${tr.searchTypeFolder} · ${folder.itemKeys.length}`,
      description: folder.description || tr.wsNavFolders,
      icon: Folder,
      isFavorite: false,
      isRecent: false,
      updatedAt: folder.updatedAt,
      action: { type: 'workspace', section: 'folders' },
      titleNorm,
      haystackNorm,
      indexedTokens: tokenizeNormalized(haystackNorm),
    });
  }

  // 11. Saved AI Creations & Conversations
  for (const ai of snapshot.aiCreations) {
    const titleNorm = normalizeSearchText(ai.title);
    const haystackNorm = normalizeSearchText(`${ai.title} ${ai.prompt} ${ai.content.slice(0, 180)} ${ai.categoryFocus} ai creation`);

    pushUnique({
      key: `aicreation:${ai.id}`,
      kind: 'ai',
      title: ai.title,
      typeLabel: `${tr.searchTypeAi} · ${ai.categoryFocus}`,
      description: ai.content.slice(0, 120),
      icon: Bot,
      isFavorite: Boolean(ai.favorite),
      isRecent: false,
      updatedAt: ai.updatedAt,
      action: { type: 'workspace', section: 'ai' },
      titleNorm,
      haystackNorm,
      indexedTokens: tokenizeNormalized(haystackNorm),
    });
  }

  for (const conv of snapshot.aiConversations) {
    const lastMessage = conv.messages[conv.messages.length - 1];
    const lastPreview = lastMessage ? lastMessage.content.slice(0, 120) : '';
    const titleNorm = normalizeSearchText(conv.title);
    const haystackNorm = normalizeSearchText(`${conv.title} ${lastPreview} ${conv.categoryFocus} ai conversation chat`);

    pushUnique({
      key: `aichat:${conv.id}`,
      kind: 'ai',
      title: conv.title,
      typeLabel: tr.aiTitle,
      description: lastPreview || `${conv.messages.length}`,
      icon: Bot,
      isFavorite: false,
      isRecent: false,
      updatedAt: conv.updatedAt,
      action: { type: 'assistant' },
      titleNorm,
      haystackNorm,
      indexedTokens: tokenizeNormalized(haystackNorm),
    });
  }

  // 12. Cloud Storage Files (`workspaceCloudFiles`)
  for (const file of snapshot.workspaceCloudFiles) {
    const titleNorm = normalizeSearchText(file.name);
    const haystackNorm = normalizeSearchText(`${file.name} ${file.mimeType} cloud file workspace storage`);

    pushUnique({
      key: `cloudfile:${file.id}`,
      kind: 'cloudfile',
      title: file.name,
      typeLabel: tr.searchTypeCloudFile,
      description: `${tr.wsNavStorage} (${file.mimeType})`,
      icon: Cloud,
      isFavorite: false,
      isRecent: false,
      updatedAt: file.updatedAt,
      action: { type: 'workspace', section: 'storage' },
      titleNorm,
      haystackNorm,
      indexedTokens: tokenizeNormalized(haystackNorm),
    });
  }

  return items;
}

export function searchGlobalIndex(
  index: GlobalSearchItem[],
  rawQuery: string,
  sortMode: GlobalSearchSort = 'relevance'
): GlobalSearchScoredItem[] {
  const qNorm = normalizeSearchText(rawQuery);
  if (!qNorm) return [];
  const queryTokens = tokenizeNormalized(qNorm);
  if (queryTokens.length === 0) return [];

  const scored: GlobalSearchScoredItem[] = [];

  for (const item of index) {
    let tokenScoreSum = 0;
    let matchedAllTokens = true;

    for (const qTok of queryTokens) {
      let bestTokScore = 0;

      // Exact/substring match in haystack
      if (item.haystackNorm.includes(qTok)) {
        if (item.titleNorm === qTok) bestTokScore = 100;
        else if (item.titleNorm.startsWith(qTok)) bestTokScore = 75;
        else if (item.titleNorm.includes(qTok)) bestTokScore = 52;
        else if (item.indexedTokens.some((t) => t === qTok)) bestTokScore = 44;
        else if (item.indexedTokens.some((t) => t.startsWith(qTok))) bestTokScore = 36;
        else bestTokScore = 24;
      }

      // Synonym check
      if (bestTokScore === 0) {
        const synonyms = SYNONYM_MAP[qTok];
        if (synonyms) {
          for (const syn of synonyms) {
            if (item.titleNorm.includes(syn)) {
              bestTokScore = Math.max(bestTokScore, 34);
            } else if (item.haystackNorm.includes(syn)) {
              bestTokScore = Math.max(bestTokScore, 22);
            }
          }
        }
      }

      // Typo-tolerant fuzzy match for tokens >= 4 chars
      if (bestTokScore === 0 && qTok.length >= 4) {
        const maxDist = qTok.length >= 7 ? 2 : 1;
        for (const idxTok of item.indexedTokens) {
          if (idxTok.length < 3) continue;
          const dist = editDistanceWithin(qTok, idxTok, maxDist);
          if (dist <= maxDist) {
            bestTokScore = Math.max(bestTokScore, dist === 1 ? 20 : 12);
            break;
          }
        }
      }

      if (bestTokScore === 0) {
        matchedAllTokens = false;
        break;
      }
      tokenScoreSum += bestTokScore;
    }

    if (!matchedAllTokens) continue;

    let totalScore = tokenScoreSum;
    if (item.titleNorm === qNorm) totalScore += 140;
    else if (item.titleNorm.startsWith(qNorm)) totalScore += 75;
    else if (item.titleNorm.includes(qNorm)) totalScore += 45;

    // Slight prioritization: Tools & Categories slightly above incidental notes when scores tie, plus user engagement signals
    if (item.kind === 'tool') totalScore += 8;
    else if (item.kind === 'category') totalScore += 6;
    if (item.isFavorite) totalScore += 5;
    if (item.isRecent) totalScore += 3;
    if (item.usageCount && item.usageCount > 0) {
      totalScore += Math.min(6, item.usageCount);
    }

    scored.push({ item, score: totalScore });
  }

  if (sortMode === 'alpha') {
    scored.sort((a, b) => a.item.title.localeCompare(b.item.title));
  } else {
    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.item.title.localeCompare(b.item.title);
    });
  }

  return scored;
}

export function matchesGlobalFilter(item: GlobalSearchItem, filter: GlobalSearchFilter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'tools':
      return item.kind === 'tool';
    case 'categories':
      return item.kind === 'category';
    case 'projects':
      return item.kind === 'project' || item.kind === 'task' || item.kind === 'folder';
    case 'documents':
      return item.kind === 'document' || item.kind === 'cloudfile' || item.kind === 'ai';
    case 'designs':
      return item.kind === 'design';
    case 'favorites':
      return item.isFavorite;
    default:
      return true;
  }
}

export interface DynamicFilterOption {
  id: GlobalSearchFilter;
  label: string;
  count: number;
}

const FILTER_DEFINITIONS: Array<{
  id: GlobalSearchFilter;
  key: keyof Pick<
    TranslationBundle,
    | 'searchFilterAll'
    | 'searchFilterTools'
    | 'searchFilterCategories'
    | 'searchFilterProjects'
    | 'searchFilterDocuments'
    | 'searchFilterDesigns'
    | 'navFavorites'
  >;
}> = [
  { id: 'all', key: 'searchFilterAll' },
  { id: 'tools', key: 'searchFilterTools' },
  { id: 'categories', key: 'searchFilterCategories' },
  { id: 'projects', key: 'searchFilterProjects' },
  { id: 'documents', key: 'searchFilterDocuments' },
  { id: 'designs', key: 'searchFilterDesigns' },
  { id: 'favorites', key: 'navFavorites' },
];

export function getDynamicFilterOptions(
  items: GlobalSearchItem[],
  tr?: TranslationBundle
): DynamicFilterOption[] {
  if (items.length === 0) return [];
  const bundle = tr ?? getTranslations('en');
  const options: DynamicFilterOption[] = [];
  for (const def of FILTER_DEFINITIONS) {
    const count =
      def.id === 'all' ? items.length : items.filter((item) => matchesGlobalFilter(item, def.id)).length;
    if (count > 0) {
      options.push({ id: def.id, label: bundle[def.key], count });
    }
  }
  return options;
}

export function computePopularToolsForSearch(
  toolUsageCounts: Record<string, number>,
  limit = 8,
  language: LanguageCode = 'en'
): ToolDefinition[] {
  const seen = new Set<string>();
  const out: ToolDefinition[] = [];

  const usageSorted = Object.entries(toolUsageCounts)
    .filter(([tid, count]) => count > 0 && Boolean(getToolById(tid)))
    .sort((a, b) => b[1] - a[1]);

  for (const [tid] of usageSorted) {
    const t = getToolById(tid);
    if (t && !seen.has(t.id)) {
      seen.add(t.id);
      out.push(getLocalizedTool(t, language));
      if (out.length >= limit) return out;
    }
  }

  for (const tool of TOOLS) {
    if (tool.collections?.includes('popular') && !seen.has(tool.id)) {
      seen.add(tool.id);
      out.push(getLocalizedTool(tool, language));
      if (out.length >= limit) return out;
    }
  }

  return out;
}

export function computeSuggestedSearchTerms(
  toolUsageCounts: Record<string, number>,
  language: LanguageCode = 'en'
): string[] {
  const realPopular = computePopularToolsForSearch(toolUsageCounts, 4, language).map((t) => t.name);
  const localizedSampleIds = [
    'invoice-generator',
    'image-compressor',
    'career-cv-builder',
    'pdf-merge',
    '4k-hd-wallpaper-creator',
    'scientific-calculator',
  ];
  const localizedTerms = localizedSampleIds
    .map((id) => getToolById(id))
    .filter((t): t is ToolDefinition => Boolean(t))
    .map((t) => getLocalizedTool(t, language).name);
  const categoryTerms = language === 'en' ? ['Invoice', 'Photo', 'CV', 'PDF', 'Wallpaper', 'Calculator'] : localizedTerms;
  const seen = new Set<string>();
  const merged: string[] = [];

  for (const term of [...categoryTerms, ...realPopular]) {
    const key = term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(term);
    if (merged.length >= 8) break;
  }
  return merged;
}

export function executeGlobalSearchAction(
  action: GlobalSearchAction,
  handlers: {
    onOpenTool: (toolId: string) => void;
    onSelectCategory: (categoryId: CategoryId) => void;
    onNavigateWorkspace: (section?: WorkspaceSectionId) => void;
    onOpenAssistant: () => void;
  }
): void {
  switch (action.type) {
    case 'tool':
      handlers.onOpenTool(action.toolId);
      break;
    case 'category':
      handlers.onSelectCategory(action.categoryId);
      break;
    case 'workspace':
      setPendingWorkspaceSection(action.section);
      if (action.projectId) {
        setPendingWorkspaceProjectId(action.projectId);
      }
      handlers.onNavigateWorkspace(action.section);
      break;
    case 'assistant':
      handlers.onOpenAssistant();
      break;
    case 'launch-doc':
      if (action.mode === 'pdf') {
        setPendingWorkspaceDocId(action.docId);
        handlers.onOpenTool(action.toolId);
      } else if (action.mode === 'writing') {
        setPendingWritingLaunch({
          toolId: action.toolId as Parameters<typeof setPendingWritingLaunch>[0]['toolId'],
          documentId: action.docId,
          title: action.title,
          content: action.content,
        });
        if (action.toolId === 'shared-writing-workspace') {
          setPendingWorkspaceSection('documents');
          handlers.onNavigateWorkspace('documents');
        } else {
          handlers.onOpenTool(action.toolId);
        }
      } else if (action.mode === 'career') {
        setPendingCareerItemLaunch(action.careerType || 'cv', action.docId);
        handlers.onOpenTool(action.toolId);
      }
      break;
    case 'launch-design':
      if (action.mode === 'graphic') {
        setPendingDesignLaunch({ toolId: action.toolId, projectId: action.id });
        handlers.onOpenTool(action.toolId);
      } else if (action.mode === 'wallpaper') {
        setPendingWallpaperLaunch(action.id);
        handlers.onOpenTool(action.toolId);
      } else if (action.mode === 'image') {
        setPendingReopenProjectId(action.id);
        handlers.onOpenTool(action.toolId);
      }
      break;
  }
}
