import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytes,
  uploadBytesResumable,
} from 'firebase/storage';
import {
  auth,
  db,
  ensureAuthPersistence,
  googleProvider,
  handleFirestoreError,
  isFirestoreOfflineOrNetworkError,
  isLikelyMobileBrowser,
  mapFirebaseAuthError,
  mapFirebaseStorageError,
  OperationType,
  resetFirestoreConnectionCache,
  storage,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  getLanguageOption,
  getTranslations,
  isSupportedLanguage,
  type DateFormatPattern,
  type LanguageCode,
  type MeasurementSystem,
  type TranslationBundle,
} from '../i18n/translations';
import { useNotifications } from './NotificationContext';
import {
  buildFirestoreWallpaperPayload,
  listLocalWallpaperCreations,
  putLocalWallpaperCreation,
  removeLocalWallpaperCreation,
  type SavedWallpaperCreation,
} from '../utils/wallpaperStorage';
import {
  buildFirestoreDocumentPayload,
  listLocalDocumentRecords,
  putLocalDocumentRecord,
  readDocumentPrefs,
  removeLocalDocumentRecord,
  saveDocumentPrefs,
  type DocumentHistoryRecord,
  type DocumentProcessingStatus,
  type DocumentWorkspacePreferences,
} from '../utils/pdfDocumentStorage';
import type { DesignProject, SavedColorPalette } from '../types/graphicDesign';
import {
  buildFirestoreGraphicDesignPayload,
  buildFirestorePalettePayload,
  listLocalGraphicDesigns,
  parseCloudGraphicDesignDoc,
  projectHasCustomMedia,
  putLocalGraphicDesign,
  readLocalColorPalettes,
  removeLocalGraphicDesign,
  writeLocalColorPalettes,
} from '../utils/graphicDesignStorage';
import type { WritingDocument, WritingVocabProgress } from '../types/writing';
import {
  buildFirestoreVocabStatePayload,
  buildFirestoreWritingDocPayload,
  defaultWritingVocabProgress,
  listLocalWritingDocuments,
  normalizeVocabProgress,
  putLocalWritingDocument,
  readLocalVocabProgress,
  removeLocalWritingDocument,
  writeLocalVocabProgress,
} from '../utils/writingStorage';
import type {
  FlashcardRating,
  StudyExamItem,
  StudyPlanTask,
  StudyProgressState,
  StudyQuiz,
  StudyTimetableSession,
} from '../types/study';
import {
  buildFirestoreCustomQuizPayload,
  buildFirestoreExamPayload,
  buildFirestoreStudyPlanPayload,
  buildFirestoreStudyProgressPayload,
  buildFirestoreTimetablePayload,
  defaultStudyProgress,
  normalizeStudyProgress,
  readLocalStudyExams,
  readLocalStudyPlans,
  readLocalStudyProgress,
  readLocalStudyQuizzes,
  readLocalTimetable,
  writeLocalStudyExams,
  writeLocalStudyPlans,
  writeLocalStudyProgress,
  writeLocalStudyQuizzes,
  writeLocalTimetable,
} from '../utils/studyStorage';
import type { CalendarEventCategory, CalendarEventRecord } from '../types/everyday';
import {
  buildFirestoreCalendarEventPayload,
  readLocalCalendarEvents,
  sanitizeCalendarEventRecord,
  writeLocalCalendarEvents,
} from '../utils/everydayStorage';
import type {
  CustomWheelRecord,
  DailyChallengeKind,
  EntertainmentProgressState,
  TriviaDifficulty,
  TriviaLeaderboardRecord,
} from '../types/entertainment';
import {
  buildFirestoreEntertainmentProgressPayload,
  buildFirestoreEntertainmentWheelPayload,
  buildFirestoreTriviaLeaderboardPayload,
  normalizeEntertainmentProgress,
  readLocalCustomWheels,
  readLocalEntertainmentProgress,
  sanitizeCustomWheelRecord,
  sortLeaderboardEntries,
  writeLocalCustomWheels,
  writeLocalEntertainmentProgress,
} from '../utils/entertainmentStorage';
import {
  computeNextDailyStreak,
  getLocalIsoDate,
  makeDailyKey,
} from '../utils/entertainmentEngines';
import type { SocialCalendarPost, SocialWorkspaceItem } from '../types/social';
import {
  buildFirestoreSocialCalendarPayload,
  buildFirestoreSocialWorkspacePayload,
  readLocalSocialCalendar,
  readLocalSocialWorkspace,
  sanitizeSocialCalendarPost,
  sanitizeSocialWorkspaceItem,
  writeLocalSocialCalendar,
  writeLocalSocialWorkspace,
} from '../utils/socialStorage';
import type { CareerRecordEnvelope } from '../types/career';
import {
  buildFirestoreCareerItemPayload,
  readLocalCareerItems,
  sanitizeCareerEnvelope,
  sanitizeCareerId,
  writeLocalCareerItems,
} from '../utils/careerStorage';
import { DEFAULT_WALLPAPER_DESIGN, type WallpaperDesign } from '../tools/wallpaperCatalog';
import {
  DEFAULT_DASHBOARD_PREFERENCES,
  type CardLayoutMode,
  type DashboardPreferences,
  type DashboardSectionId,
} from '../types/dashboard';
import {
  buildFirestoreDashboardPrefsPayload,
  readLocalDashboardPrefs,
  sanitizeDashboardPreferences,
  writeLocalDashboardPrefs,
} from '../utils/dashboardStorage';
import type { AIConversation, AIHandoffContext } from '../types/ai';
import {
  buildFirestoreAIConversationPayload,
  readLocalAIConversations,
  sanitizeAIConversation,
  writeLocalAIConversations,
} from '../utils/aiStorage';
import {
  buildFirestoreNotificationPayload,
  buildFirestoreNotificationSettingsPayload,
  DEFAULT_NOTIFICATION_SETTINGS,
  sanitizeNotificationCategory,
  sanitizeNotificationSettings,
  type AppNotification,
} from '../types/notifications';
import type { CategoryId } from '../types/tools';
import {
  applyAppearanceToRoot,
  DEFAULT_APPEARANCE,
  normalizeHexColor,
  readStoredAppearance,
  writeStoredAppearance,
  type AppearanceSettings,
  type BackgroundAppearance,
  type CardAppearance,
  type FontSizePreference,
  type ThemeColorPreset,
} from '../types/theme';
import type { SharePayload } from '../utils/shareUtils';
import type {
  SavedAiCreationRecord,
  WorkspaceCloudFileRecord,
  WorkspaceFolderAccent,
  WorkspaceFolderRecord,
} from '../types/workspace';
import {
  buildFirestoreAiCreationPayload,
  buildFirestoreWorkspaceCloudFilePayload,
  buildFirestoreWorkspaceFolderPayload,
  readLocalAiCreations,
  readLocalWorkspaceCloudFiles,
  readLocalWorkspaceFolders,
  sanitizeSavedAiCreation,
  sanitizeWorkspaceCloudFile,
  sanitizeWorkspaceFolder,
  sanitizeWorkspaceId,
  WORKSPACE_CLOUD_MAX_FILE_BYTES,
  writeLocalAiCreations,
  writeLocalWorkspaceFolders,
} from '../utils/workspaceStorage';
import {
  deleteSavedImageProject,
  listSavedImageProjects,
  renameSavedImageProject,
  type SavedImageProject,
} from '../utils/imageProjectsStorage';

export type ThemeMode = 'light' | 'dark' | 'system';
export type AccentColorPreset = 'blue-violet' | 'electric-blue' | 'royal-violet';
export type CloudSyncStatus = 'guest' | 'synced' | 'syncing' | 'offline' | 'error';

export type SupportFeedbackCategory = 'bug' | 'feature' | 'assistance' | 'feedback';

export interface SupportFeedbackRecord {
  id: string;
  category: SupportFeedbackCategory;
  issueLabel?: string;
  senderName?: string;
  subject: string;
  message: string;
  contactEmail?: string;
  status: 'submitted' | 'saved-local';
  createdAt: number;
}

export interface GuestDataSummary {
  favorites: number;
  notes: number;
  decks: number;
  wallpapers: number;
  docs: number;
  designs: number;
  writing: number;
  career: number;
  studyItems: number;
  socialItems: number;
  folders: number;
  aiItems: number;
  totalCount: number;
}

export interface UserProfileData {
  displayName: string;
  fullName: string;
  bio: string;
  photoURL: string;
}

export interface CalendarNote {
  id: string;
  dateKey: string; // YYYY-MM-DD
  text: string;
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  mastered?: boolean;
  status?: FlashcardRating;
  hasImage?: boolean;
}

export interface FlashcardDeck {
  id: string;
  title: string;
  subject?: string;
  folder?: string;
  cards: FlashcardItem[];
}

export interface InventoryItemRecord {
  id: string;
  sku: string;
  name: string;
  category: string;
  purchasePrice: number;
  sellingPrice: number;
  quantity: number;
  lowStockThreshold: number;
  updatedAt: number;
}

export const EXPENSE_CATEGORIES = [
  'Rent',
  'Transport',
  'Food',
  'Salaries',
  'Utilities',
  'Marketing',
  'Supplies',
  'Other expenses',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface ExpenseEntryRecord {
  id: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  paymentMethod: string;
  updatedAt: number;
}

interface WorkspaceContextValue {
  user: User | null;
  authLoading: boolean;
  authBusy: boolean;
  authError: string | null;
  authCanRetryRedirect: boolean;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithGoogleRedirect: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (email: string, password: string, displayName?: string) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  signOutUser: () => Promise<void>;
  theme: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  accentColor: AccentColorPreset;
  setAccentColor: (preset: AccentColorPreset) => void;
  appearance: AppearanceSettings;
  setAppearance: (patch: Partial<AppearanceSettings>) => void;
  restoreDefaultAppearance: () => void;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: number | null;
  syncError: string | null;
  pendingSyncCount: number;
  isOnline: boolean;
  syncNow: () => Promise<void>;
  hasLocalGuestData: boolean;
  guestDataSummary: GuestDataSummary;
  migrateGuestDataToCloud: () => Promise<{ migratedCount: number; message: string }>;
  dismissGuestMigration: () => void;
  supportFeedbackList: SupportFeedbackRecord[];
  submitSupportFeedback: (input: {
    category: SupportFeedbackCategory;
    issueLabel?: string;
    senderName?: string;
    subject: string;
    message: string;
    contactEmail?: string;
  }) => Promise<{ ok: boolean; syncedToCloud: boolean; message: string; record: SupportFeedbackRecord }>;
  userProfile: UserProfileData;
  updateUserProfileDetails: (details: {
    displayName: string;
    fullName: string;
    bio: string;
  }) => Promise<{ ok: boolean; message: string }>;
  uploadProfilePhoto: (file: File) => Promise<{ ok: boolean; message: string }>;
  removeProfilePhoto: () => Promise<{ ok: boolean; message: string }>;
  changeUserPassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; message: string }>;
  resendVerificationEmail: () => Promise<{ ok: boolean; message: string }>;
  refreshVerificationStatus: () => Promise<{ verified: boolean; message: string }>;
  deleteUserAccount: (currentPassword?: string) => Promise<{ ok: boolean; message: string }>;
  favorites: string[];
  toggleFavorite: (toolId: string) => void;
  pinnedTools: string[];
  togglePinnedTool: (toolId: string) => void;
  recentTools: string[];
  recordToolUsage: (toolId: string) => void;
  removeRecentTool: (toolId: string) => Promise<void>;
  clearRecentTools: () => Promise<void>;
  searchHistory: string[];
  recordSearchQuery: (queryText: string) => void;
  removeSearchHistoryItem: (queryText: string) => Promise<void>;
  clearSearchHistory: () => Promise<void>;
  calendarNotes: CalendarNote[];
  addCalendarNote: (dateKey: string, text: string) => Promise<void>;
  deleteCalendarNote: (noteId: string) => Promise<void>;
  calendarEvents: CalendarEventRecord[];
  saveCalendarEvent: (event: Omit<CalendarEventRecord, 'updatedAt'>) => Promise<CalendarEventRecord>;
  deleteCalendarEvent: (eventId: string) => Promise<void>;
  customDecks: FlashcardDeck[];
  saveCustomDeck: (deck: FlashcardDeck) => Promise<void>;
  deleteCustomDeck: (deckId: string) => Promise<void>;
  wallpaperCreations: SavedWallpaperCreation[];
  saveWallpaperCreation: (creation: SavedWallpaperCreation) => Promise<SavedWallpaperCreation>;
  deleteWallpaperCreation: (creationId: string) => Promise<void>;
  inventoryItems: InventoryItemRecord[];
  saveInventoryItem: (item: Omit<InventoryItemRecord, 'updatedAt'>) => Promise<InventoryItemRecord>;
  deleteInventoryItem: (itemId: string) => Promise<void>;
  expenseEntries: ExpenseEntryRecord[];
  saveExpenseEntry: (entry: Omit<ExpenseEntryRecord, 'updatedAt'>) => Promise<ExpenseEntryRecord>;
  deleteExpenseEntry: (entryId: string) => Promise<void>;
  documentRecords: DocumentHistoryRecord[];
  saveDocumentEntry: (
    entry: Omit<DocumentHistoryRecord, 'id' | 'createdAt' | 'updatedAt'> & {
      id?: string;
      createdAt?: number;
      updatedAt?: number;
    },
    blob?: Blob | null
  ) => Promise<DocumentHistoryRecord>;
  renameDocumentEntry: (docId: string, newTitle: string) => Promise<void>;
  toggleDocumentFavorite: (docId: string) => Promise<void>;
  deleteDocumentEntry: (docId: string) => Promise<void>;
  documentPrefs: DocumentWorkspacePreferences;
  updateDocumentPrefs: (patch: Partial<DocumentWorkspacePreferences>) => void;
  graphicDesigns: DesignProject[];
  saveGraphicDesign: (project: DesignProject) => Promise<DesignProject>;
  deleteGraphicDesign: (designId: string) => Promise<void>;
  savedColorPalettes: SavedColorPalette[];
  saveColorPalette: (palette: SavedColorPalette) => Promise<SavedColorPalette>;
  deleteColorPalette: (paletteId: string) => Promise<void>;
  writingDocuments: WritingDocument[];
  saveWritingDocument: (
    doc: Omit<WritingDocument, 'id' | 'createdAt' | 'updatedAt' | 'wordCount' | 'charCount'> & {
      id?: string;
      createdAt?: number;
      updatedAt?: number;
    }
  ) => Promise<WritingDocument>;
  toggleWritingDocumentFavorite: (docId: string) => Promise<void>;
  deleteWritingDocument: (docId: string) => Promise<void>;
  writingVocabProgress: WritingVocabProgress;
  updateWritingVocabProgress: (
    updater: (prev: WritingVocabProgress) => WritingVocabProgress
  ) => Promise<WritingVocabProgress>;
  studyProgress: StudyProgressState;
  updateStudyProgress: (
    updater: (prev: StudyProgressState) => StudyProgressState
  ) => Promise<StudyProgressState>;
  studyQuizzes: StudyQuiz[];
  saveStudyQuiz: (quiz: Omit<StudyQuiz, 'updatedAt'>) => Promise<StudyQuiz>;
  deleteStudyQuiz: (quizId: string) => Promise<void>;
  studyTimetable: StudyTimetableSession[];
  saveTimetableSession: (
    session: Omit<StudyTimetableSession, 'updatedAt'>
  ) => Promise<StudyTimetableSession>;
  deleteTimetableSession: (sessionId: string) => Promise<void>;
  studyPlans: StudyPlanTask[];
  saveStudyPlanTask: (task: Omit<StudyPlanTask, 'updatedAt'>) => Promise<StudyPlanTask>;
  deleteStudyPlanTask: (taskId: string) => Promise<void>;
  studyExams: StudyExamItem[];
  saveStudyExam: (exam: Omit<StudyExamItem, 'updatedAt'>) => Promise<StudyExamItem>;
  deleteStudyExam: (examId: string) => Promise<void>;
  entertainmentProgress: EntertainmentProgressState;
  updateEntertainmentProgress: (
    updater: (prev: EntertainmentProgressState) => EntertainmentProgressState
  ) => Promise<EntertainmentProgressState>;
  recordEntertainmentSession: (params: {
    toolId: string;
    label: string;
    points: number;
    statPatch?: Partial<EntertainmentProgressState>;
    dailyKind?: DailyChallengeKind;
  }) => Promise<EntertainmentProgressState>;
  customWheels: CustomWheelRecord[];
  saveCustomWheel: (wheel: Omit<CustomWheelRecord, 'updatedAt'>) => Promise<CustomWheelRecord>;
  deleteCustomWheel: (wheelId: string) => Promise<void>;
  triviaLeaderboard: TriviaLeaderboardRecord[];
  submitVerifiedTriviaScore: (params: {
    difficulty: TriviaDifficulty;
    score: number;
    accuracyPercent: number;
    questionsCount: number;
  }) => Promise<{ submitted: boolean; reason?: string }>;
  socialWorkspaceItems: SocialWorkspaceItem[];
  saveSocialWorkspaceItem: (
    item: Omit<SocialWorkspaceItem, 'id' | 'createdAt' | 'updatedAt'> & {
      id?: string;
      createdAt?: number;
      updatedAt?: number;
    }
  ) => Promise<SocialWorkspaceItem>;
  toggleSocialWorkspaceFavorite: (itemId: string) => Promise<void>;
  deleteSocialWorkspaceItem: (itemId: string) => Promise<void>;
  socialCalendarPosts: SocialCalendarPost[];
  saveSocialCalendarPost: (
    post: Omit<SocialCalendarPost, 'id' | 'createdAt' | 'updatedAt'> & {
      id?: string;
      createdAt?: number;
      updatedAt?: number;
    }
  ) => Promise<SocialCalendarPost>;
  deleteSocialCalendarPost: (postId: string) => Promise<void>;
  careerItems: CareerRecordEnvelope[];
  saveCareerItem: (
    item: Omit<CareerRecordEnvelope, 'createdAt' | 'updatedAt'> & {
      createdAt?: number;
      updatedAt?: number;
    }
  ) => Promise<CareerRecordEnvelope>;
  deleteCareerItem: (itemId: string) => Promise<void>;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: TranslationBundle;
  currency: string;
  setCurrency: (code: string) => void;
  measurementSystem: MeasurementSystem;
  setMeasurementSystem: (sys: MeasurementSystem) => void;
  dateFormat: DateFormatPattern;
  setDateFormat: (fmt: DateFormatPattern) => void;
  dashboardPrefs: DashboardPreferences;
  updateDashboardPrefs: (updater: (prev: DashboardPreferences) => DashboardPreferences) => Promise<void>;
  restoreDefaultDashboard: () => Promise<void>;
  toggleSectionVisibility: (sectionId: DashboardSectionId) => Promise<void>;
  moveSectionOrder: (sectionId: DashboardSectionId, direction: 'up' | 'down') => Promise<void>;
  toggleCategoryVisibility: (categoryId: CategoryId) => Promise<void>;
  toggleQuickAccessTool: (toolId: string) => Promise<void>;
  moveFavoriteOrder: (toolId: string, direction: 'up' | 'down') => Promise<void>;
  toggleInterestCategory: (categoryId: CategoryId) => Promise<void>;
  setDashboardCardLayout: (layout: CardLayoutMode) => Promise<void>;
  aiConversations: AIConversation[];
  saveAiConversation: (conv: AIConversation) => Promise<AIConversation>;
  renameAiConversation: (convId: string, title: string) => Promise<void>;
  deleteAiConversation: (convId: string) => Promise<void>;
  clearAllAiConversations: () => Promise<void>;
  pendingAiHandoff: AIHandoffContext | null;
  setAiHandoff: (handoff: AIHandoffContext | null) => void;
  clearAiHandoff: () => void;
  sharePayload: SharePayload | null;
  openShareModal: (payload: SharePayload) => void;
  closeShareModal: () => void;
  // Personal Workspace Extensions
  workspaceFolders: WorkspaceFolderRecord[];
  createWorkspaceFolder: (input: {
    name: string;
    description?: string;
    accent?: WorkspaceFolderAccent;
  }) => Promise<WorkspaceFolderRecord | null>;
  renameWorkspaceFolder: (folderId: string, name: string, description?: string) => Promise<void>;
  deleteWorkspaceFolder: (folderId: string) => Promise<void>;
  assignItemToWorkspaceFolder: (itemKey: string, targetFolderId: string | null) => Promise<void>;
  workspaceCloudFiles: WorkspaceCloudFileRecord[];
  uploadWorkspaceCloudFile: (
    file: File,
    onProgress?: (percent: number) => void
  ) => Promise<{ ok: boolean; message: string; file?: WorkspaceCloudFileRecord }>;
  renameWorkspaceCloudFile: (fileId: string, newName: string) => Promise<void>;
  deleteWorkspaceCloudFile: (fileId: string) => Promise<{ ok: boolean; message: string }>;
  aiCreations: SavedAiCreationRecord[];
  saveAiCreation: (input: {
    id?: string;
    title: string;
    prompt?: string;
    content: string;
    categoryFocus?: AIConversation['categoryFocus'];
    sourceConvId?: string;
    favorite?: boolean;
  }) => Promise<SavedAiCreationRecord | null>;
  renameAiCreation: (creationId: string, newTitle: string) => Promise<void>;
  toggleAiCreationFavorite: (creationId: string) => Promise<void>;
  deleteAiCreation: (creationId: string) => Promise<void>;
  imageProjects: SavedImageProject[];
  refreshImageProjects: () => Promise<void>;
  renameImageProject: (projectId: string, newTitle: string) => Promise<void>;
  deleteImageProject: (projectId: string) => Promise<void>;
  renameWallpaperCreation: (creationId: string, newTitle: string) => Promise<void>;
  renameGraphicDesign: (designId: string, newTitle: string) => Promise<void>;
  duplicateGraphicDesign: (designId: string) => Promise<DesignProject | null>;
  renameWritingDocument: (docId: string, newTitle: string) => Promise<void>;
}

const STORAGE_KEYS = {
  theme: 'lifehub_theme',
  accentColor: 'lifehub_accent_color',
  favorites: 'lifehub_favorites',
  pinned: 'lifehub_pinned_tools',
  recent: 'lifehub_recent',
  searchHistory: 'lifehub_search_history',
  notes: 'lifehub_calendar_notes',
  decks: 'lifehub_flashcard_decks',
  inventory: 'lifehub_inventory_items',
  expenses: 'lifehub_expense_ledger_v2',
  legacyExpenses: 'lifehub_expense_ledger',
  language: 'lifehub_language',
  currency: 'lifehub_currency',
  measurement: 'lifehub_measurement',
  dateFormat: 'lifehub_date_format',
  supportFeedback: 'lifehub_support_feedback',
  dismissedMigration: 'lifehub_dismissed_guest_migration',
  syncQueue: 'lifehub_sync_queue_v1',
  cloudOwnerUid: 'lifehub_cloud_owner_uid',
  ownedShares: 'lifehub_owned_shares_v1',
};

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in private mode
  }
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'item';
}

function dedupeIds(raw: unknown, maxLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const clean = sanitizeId(trimmed);
    if (seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= maxLen) break;
  }
  return out;
}

function sanitizeSearchHistory(raw: unknown, maxLen = 15): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, 100);
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
    if (out.length >= maxLen) break;
  }
  return out;
}

function mergeWallpaperLists(
  localList: SavedWallpaperCreation[],
  cloudList: SavedWallpaperCreation[]
): SavedWallpaperCreation[] {
  const map = new Map<string, SavedWallpaperCreation>();
  for (const item of cloudList) {
    map.set(item.id, item);
  }
  for (const localItem of localList) {
    const cloudMatch = map.get(localItem.id);
    if (!cloudMatch || (localItem.design.photoDataUrl && !cloudMatch.design.photoDataUrl)) {
      map.set(localItem.id, localItem);
    } else if (localItem.updatedAt >= cloudMatch.updatedAt) {
      map.set(localItem.id, localItem);
    }
  }
  return Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}

function mergeDocumentLists(
  localList: DocumentHistoryRecord[],
  cloudList: DocumentHistoryRecord[]
): DocumentHistoryRecord[] {
  const map = new Map<string, DocumentHistoryRecord>();
  for (const item of cloudList) {
    map.set(item.id, item);
  }
  for (const localItem of localList) {
    const cloudMatch = map.get(localItem.id);
    if (!cloudMatch) {
      map.set(localItem.id, localItem);
    } else if (localItem.updatedAt >= cloudMatch.updatedAt) {
      map.set(localItem.id, { ...localItem, hasLocalBlob: localItem.hasLocalBlob });
    } else {
      map.set(localItem.id, {
        ...cloudMatch,
        hasLocalBlob: localItem.hasLocalBlob,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}

function mergeGraphicDesignLists(
  localList: DesignProject[],
  cloudList: DesignProject[]
): DesignProject[] {
  const map = new Map<string, DesignProject>();
  for (const item of cloudList) {
    map.set(item.id, item);
  }
  for (const localItem of localList) {
    const cloudMatch = map.get(localItem.id);
    if (!cloudMatch || (localItem.hasCustomMedia && !cloudMatch.hasCustomMedia)) {
      map.set(localItem.id, localItem);
    } else if (localItem.updatedAt >= cloudMatch.updatedAt) {
      map.set(localItem.id, localItem);
    }
  }
  return Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}

function mergePaletteLists(
  localList: SavedColorPalette[],
  cloudList: SavedColorPalette[]
): SavedColorPalette[] {
  const map = new Map<string, SavedColorPalette>();
  for (const item of cloudList) {
    map.set(item.id, item);
  }
  for (const localItem of localList) {
    const cloudMatch = map.get(localItem.id);
    if (!cloudMatch || localItem.updatedAt >= cloudMatch.updatedAt) {
      map.set(localItem.id, localItem);
    }
  }
  return Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}

function mergeWritingDocumentLists(
  localList: WritingDocument[],
  cloudList: WritingDocument[]
): WritingDocument[] {
  const map = new Map<string, WritingDocument>();
  for (const item of cloudList) {
    map.set(item.id, item);
  }
  for (const localItem of localList) {
    const cloudMatch = map.get(localItem.id);
    if (!cloudMatch || localItem.updatedAt >= cloudMatch.updatedAt) {
      map.set(localItem.id, localItem);
    }
  }
  return Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}

function logFirestoreSyncError(
  err: unknown,
  op: OperationType,
  path: string,
  label: string
): void {
  if (isFirestoreOfflineOrNetworkError(err)) {
    resetFirestoreConnectionCache();
    console.warn(`[LifeHub ${label}] Offline or network interruption while syncing:`, err);
    return;
  }
  try {
    handleFirestoreError(err, op, path);
  } catch (wrapped) {
    console.error(`[LifeHub ${label}] Cloud sync error:`, wrapped);
  }
}

type SyncQueueCollection =
  | 'careerItems'
  | 'workspaceFolders'
  | 'aiCreations'
  | 'aiConversations';

interface SyncQueueEntry {
  key: string;
  collectionName: SyncQueueCollection;
  docId: string;
  op: 'upsert' | 'delete';
  payload?: Record<string, unknown>;
  clientUpdatedAt: number;
}

function readSyncQueue(): SyncQueueEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.syncQueue);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is SyncQueueEntry =>
        Boolean(entry) &&
        typeof entry.key === 'string' &&
        typeof entry.collectionName === 'string' &&
        typeof entry.docId === 'string' &&
        (entry.op === 'upsert' || entry.op === 'delete')
    );
  } catch {
    return [];
  }
}

function writeSyncQueue(entries: SyncQueueEntry[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.syncQueue, JSON.stringify(entries.slice(-150)));
  } catch {
    // ignore storage quota errors
  }
}

function mergeTimestampedRecords<T extends { id: string; updatedAt: number }>(
  localList: T[],
  cloudList: T[],
  isVerifiedCloud: boolean,
  pendingDeleteIds?: Set<string>
): T[] {
  if (!isVerifiedCloud) return localList;
  const map = new Map<string, T>();
  for (const c of cloudList) {
    if (pendingDeleteIds?.has(c.id)) continue;
    map.set(c.id, c);
  }
  for (const l of localList) {
    if (pendingDeleteIds?.has(l.id)) continue;
    const match = map.get(l.id);
    if (!match || l.updatedAt > match.updatedAt) {
      map.set(l.id, l);
    }
  }
  return Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    notify,
    settings: notificationSettings,
    registerCloudHandlers,
    hydrateFromCloud,
    hydrateSettingsFromCloud,
  } = useNotifications();
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authCanRetryRedirect, setAuthCanRetryRedirect] = useState(false);
  const [authVerificationTick, setAuthVerificationTick] = useState(0);

  const authInProgressRef = useRef(false);
  const redirectCheckedRef = useRef(false);
  const cloudConnectedRef = useRef(false);
  const retryAttemptsRef = useRef(0);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    if (saved === 'dark' || saved === 'light' || saved === 'system') return saved;
    return 'dark';
  });

  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemPrefersDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolvedTheme: 'light' | 'dark' =
    theme === 'system' ? (systemPrefersDark ? 'dark' : 'light') : theme;

  const [accentColor, setAccentColorState] = useState<AccentColorPreset>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.accentColor);
    if (saved === 'electric-blue' || saved === 'royal-violet' || saved === 'blue-violet') {
      return saved;
    }
    return 'blue-violet';
  });

  const [appearance, setAppearanceState] = useState<AppearanceSettings>(() => readStoredAppearance());
  const appearanceRef = useRef<AppearanceSettings>(appearance);
  appearanceRef.current = appearance;

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>(() =>
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'guest'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncQueue, setSyncQueue] = useState<SyncQueueEntry[]>(() => readSyncQueue());
  const syncQueueRef = useRef<SyncQueueEntry[]>(syncQueue);
  syncQueueRef.current = syncQueue;
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(() => syncQueue.length);
  const flushingQueueRef = useRef(false);
  const [sharePayload, setSharePayload] = useState<SharePayload | null>(null);
  const openShareModal = useCallback((payload: SharePayload) => setSharePayload(payload), []);
  const closeShareModal = useCallback(() => setSharePayload(null), []);

  const enqueueSyncOp = useCallback((entry: SyncQueueEntry) => {
    setSyncQueue((prev) => {
      const next = [...prev.filter((item) => item.key !== entry.key), entry].slice(-150);
      syncQueueRef.current = next;
      writeSyncQueue(next);
      setPendingSyncCount(next.length);
      return next;
    });
  }, []);

  const flushSyncQueue = useCallback(
    async (uid: string): Promise<{ flushed: number; remaining: number }> => {
      if (flushingQueueRef.current || !uid || typeof navigator !== 'undefined' && !navigator.onLine) {
        return { flushed: 0, remaining: syncQueueRef.current.length };
      }
      const snapshotQueue = [...syncQueueRef.current];
      if (snapshotQueue.length === 0) {
        setPendingSyncCount(0);
        return { flushed: 0, remaining: 0 };
      }
      flushingQueueRef.current = true;
      setSyncStatus('syncing');
      const remaining: SyncQueueEntry[] = [];
      let flushed = 0;

      try {
        for (const item of snapshotQueue) {
          const path = `users/${uid}/${item.collectionName}/${item.docId}`;
          const docRef = doc(db, 'users', uid, item.collectionName, item.docId);
          try {
            if (item.op === 'delete') {
              await deleteDoc(docRef);
              flushed++;
            } else if (item.payload) {
              const snap = await getDoc(docRef);
              if (snap.exists()) {
                const remoteUpdatedMs =
                  snap.data().updatedAt && typeof snap.data().updatedAt.toMillis === 'function'
                    ? snap.data().updatedAt.toMillis()
                    : 0;
                // Conflict safety: do not overwrite a newer cloud edit with an older queued edit
                if (remoteUpdatedMs > item.clientUpdatedAt) {
                  flushed++;
                  continue;
                }
                await updateDoc(docRef, {
                  ...item.payload,
                  updatedAt: serverTimestamp(),
                });
              } else {
                await setDoc(docRef, {
                  ownerId: uid,
                  ...item.payload,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }
              flushed++;
            }
          } catch (err) {
            remaining.push(item);
            logFirestoreSyncError(
              err,
              item.op === 'delete' ? OperationType.DELETE : OperationType.WRITE,
              path,
              'OfflineQueueFlush'
            );
          }
        }
      } finally {
        flushingQueueRef.current = false;
      }

      setSyncQueue(remaining);
      syncQueueRef.current = remaining;
      writeSyncQueue(remaining);
      setPendingSyncCount(remaining.length);
      if (remaining.length === 0) {
        setLastSyncedAt(Date.now());
        setSyncError(null);
        setSyncStatus('synced');
      } else {
        setSyncStatus('error');
        setSyncError(
          `${remaining.length} pending change${remaining.length === 1 ? '' : 's'} still waiting to sync.`
        );
      }
      return { flushed, remaining: remaining.length };
    },
    []
  );

  const [userProfile, setUserProfile] = useState<UserProfileData>({
    displayName: '',
    fullName: '',
    bio: '',
    photoURL: '',
  });

  const [language, setLanguageState] = useState<LanguageCode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.language);
      if (isSupportedLanguage(saved)) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'en';
  });

  const [currency, setCurrencyState] = useState<string>(
    () => localStorage.getItem(STORAGE_KEYS.currency) || 'USD'
  );

  const [measurementSystem, setMeasurementSystemState] = useState<MeasurementSystem>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.measurement);
    return saved === 'imperial' ? 'imperial' : 'metric';
  });

  const [dateFormat, setDateFormatState] = useState<DateFormatPattern>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.dateFormat);
    if (saved === 'DD/MM/YYYY' || saved === 'MM/DD/YYYY' || saved === 'YYYY-MM-DD') {
      return saved;
    }
    return 'YYYY-MM-DD';
  });

  const setLanguage = useCallback(
    (lang: LanguageCode) => {
      const nextLang: LanguageCode = isSupportedLanguage(lang) ? lang : 'en';
      setLanguageState(nextLang);
      try {
        localStorage.setItem(STORAGE_KEYS.language, nextLang);
        document.documentElement.lang = nextLang;
        document.documentElement.dir = getLanguageOption(nextLang).dir;
      } catch {
        // ignore
      }
      if (user && user.emailVerified) {
        const path = `users/${user.uid}`;
        const userRef = doc(db, 'users', user.uid);
        getDoc(userRef)
          .then((snap) =>
            snap.exists()
              ? updateDoc(userRef, { language: nextLang, updatedAt: serverTimestamp() })
              : null
          )
          .then(() => {
            setLastSyncedAt(Date.now());
            setSyncStatus('synced');
          })
          .catch((err) => {
            setSyncStatus('error');
            setSyncError('Could not save language preference to cloud.');
            logFirestoreSyncError(err, OperationType.WRITE, path, 'Language');
          });
      }
    },
    [user]
  );

  useEffect(() => {
    try {
      document.documentElement.lang = language;
      document.documentElement.dir = getLanguageOption(language).dir;
    } catch {
      // ignore
    }
  }, [language]);

  const setAccentColor = useCallback(
    (preset: AccentColorPreset) => {
      setAccentColorState(preset);
      try {
        localStorage.setItem(STORAGE_KEYS.accentColor, preset);
        document.documentElement.setAttribute('data-accent', preset);
      } catch {
        // ignore
      }
      if (user && user.emailVerified) {
        const path = `users/${user.uid}`;
        const userRef = doc(db, 'users', user.uid);
        getDoc(userRef)
          .then((snap) =>
            snap.exists() ? updateDoc(userRef, { accentColor: preset, updatedAt: serverTimestamp() }) : null
          )
          .catch((err) => logFirestoreSyncError(err, OperationType.WRITE, path, 'AccentColor'));
      }
    },
    [user]
  );

  const setAppearance = useCallback(
    (patch: Partial<AppearanceSettings>) => {
      const prev = appearanceRef.current;
      const next: AppearanceSettings = {
        ...prev,
        ...patch,
        customAccentHex: normalizeHexColor(patch.customAccentHex ?? prev.customAccentHex),
      };
      appearanceRef.current = next;
      setAppearanceState(next);
      writeStoredAppearance(next);
      applyAppearanceToRoot(next, resolvedTheme);

      if (user && user.emailVerified) {
        const path = `users/${user.uid}`;
        const userRef = doc(db, 'users', user.uid);
        setSyncStatus('syncing');
        getDoc(userRef)
          .then((snap) => {
            const fields = {
              themeColorPreset: next.colorPreset,
              customAccentHex: next.customAccentHex,
              backgroundAppearance: next.backgroundAppearance,
              cardAppearance: next.cardAppearance,
              fontSize: next.fontSize,
              updatedAt: serverTimestamp(),
            };
            return snap.exists() ? updateDoc(userRef, fields) : null;
          })
          .then(() => {
            setLastSyncedAt(Date.now());
            setSyncStatus('synced');
            setSyncError(null);
          })
          .catch((err) => {
            setSyncStatus('error');
            setSyncError('Failed to sync appearance preferences.');
            logFirestoreSyncError(err, OperationType.WRITE, path, 'Appearance');
          });
      }
    },
    [resolvedTheme, user]
  );

  const setCurrency = useCallback((code: string) => {
    setCurrencyState(code);
    try {
      localStorage.setItem(STORAGE_KEYS.currency, code);
    } catch {
      // ignore
    }
  }, []);

  const setMeasurementSystem = useCallback((sys: MeasurementSystem) => {
    setMeasurementSystemState(sys);
    try {
      localStorage.setItem(STORAGE_KEYS.measurement, sys);
    } catch {
      // ignore
    }
  }, []);

  const setDateFormat = useCallback((fmt: DateFormatPattern) => {
    setDateFormatState(fmt);
    try {
      localStorage.setItem(STORAGE_KEYS.dateFormat, fmt);
    } catch {
      // ignore
    }
  }, []);

  const [favorites, setFavorites] = useState<string[]>(() =>
    dedupeIds(readLocalJson<string[]>(STORAGE_KEYS.favorites, []), 50)
  );

  const [pinnedTools, setPinnedTools] = useState<string[]>(() =>
    dedupeIds(readLocalJson<string[]>(STORAGE_KEYS.pinned, []), 24)
  );

  const [recentTools, setRecentTools] = useState<string[]>(() =>
    dedupeIds(readLocalJson<string[]>(STORAGE_KEYS.recent, []), 20)
  );

  const [searchHistory, setSearchHistory] = useState<string[]>(() =>
    sanitizeSearchHistory(readLocalJson<string[]>(STORAGE_KEYS.searchHistory, []), 15)
  );

  const themeRef = useRef<ThemeMode>(theme);
  themeRef.current = theme;
  const favoritesRef = useRef<string[]>(favorites);
  favoritesRef.current = favorites;
  const pinnedToolsRef = useRef<string[]>(pinnedTools);
  pinnedToolsRef.current = pinnedTools;
  const recentToolsRef = useRef<string[]>(recentTools);
  recentToolsRef.current = recentTools;
  const searchHistoryRef = useRef<string[]>(searchHistory);
  searchHistoryRef.current = searchHistory;

  const [calendarNotes, setCalendarNotes] = useState<CalendarNote[]>(() =>
    readLocalJson<CalendarNote[]>(STORAGE_KEYS.notes, [])
  );

  const [customDecks, setCustomDecks] = useState<FlashcardDeck[]>(() =>
    readLocalJson<FlashcardDeck[]>(STORAGE_KEYS.decks, [])
  );

  const [inventoryItems, setInventoryItems] = useState<InventoryItemRecord[]>(() => {
    const raw = readLocalJson<Array<Record<string, unknown>>>(STORAGE_KEYS.inventory, []);
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((x) => x && typeof x === 'object' && typeof x.name === 'string')
      .map((x) => ({
        id: sanitizeId(String(x.id || `inv_${Math.random().toString(36).slice(2, 8)}`)),
        sku: String(x.sku || 'SKU-001').slice(0, 40),
        name: String(x.name || 'Product').slice(0, 120),
        category: String(x.category || 'General').slice(0, 50),
        purchasePrice: Math.max(0, Number(x.purchasePrice ?? x.unitCost ?? 0) || 0),
        sellingPrice: Math.max(0, Number(x.sellingPrice ?? x.unitCost ?? 0) || 0),
        quantity: Math.max(0, Math.round(Number(x.quantity ?? x.qty ?? 0) || 0)),
        lowStockThreshold: Math.max(0, Math.round(Number(x.lowStockThreshold ?? x.minQty ?? 5) || 0)),
        updatedAt: Number(x.updatedAt || Date.now()),
      }));
  });

  const [expenseEntries, setExpenseEntries] = useState<ExpenseEntryRecord[]>(() => {
    const v2 = readLocalJson<ExpenseEntryRecord[] | null>(STORAGE_KEYS.expenses, null);
    if (Array.isArray(v2)) return v2;
    const legacy = readLocalJson<Array<Record<string, unknown>>>(STORAGE_KEYS.legacyExpenses, []);
    if (!Array.isArray(legacy) || legacy.length === 0) return [];
    const allowedSet = new Set<string>(EXPENSE_CATEGORIES);
    return legacy
      .filter((x) => x && typeof x === 'object' && x.type !== 'income' && typeof x.description === 'string')
      .map((x) => {
        const rawCat = String(x.category || 'Other expenses');
        const category: ExpenseCategory = allowedSet.has(rawCat)
          ? (rawCat as ExpenseCategory)
          : 'Other expenses';
        const rawDate = String(x.date || new Date().toISOString().slice(0, 10));
        const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : new Date().toISOString().slice(0, 10);
        return {
          id: sanitizeId(String(x.id || `exp_${Math.random().toString(36).slice(2, 8)}`)),
          date,
          category,
          description: String(x.description || 'Expense').slice(0, 200),
          amount: Math.max(0, Number(x.amount || 0) || 0),
          paymentMethod: String(x.paymentMethod || 'Card').slice(0, 50),
          updatedAt: Date.now(),
        };
      });
  });

  const [localCreations, setLocalCreations] = useState<SavedWallpaperCreation[]>([]);
  const [cloudCreations, setCloudCreations] = useState<SavedWallpaperCreation[]>([]);

  const [localDocs, setLocalDocs] = useState<DocumentHistoryRecord[]>([]);
  const [cloudDocs, setCloudDocs] = useState<DocumentHistoryRecord[]>([]);
  const [documentPrefs, setDocumentPrefs] = useState<DocumentWorkspacePreferences>(() =>
    readDocumentPrefs()
  );

  const [localGraphicDesigns, setLocalGraphicDesigns] = useState<DesignProject[]>([]);
  const [cloudGraphicDesigns, setCloudGraphicDesigns] = useState<DesignProject[]>([]);
  const [localPalettes, setLocalPalettes] = useState<SavedColorPalette[]>(() =>
    readLocalColorPalettes()
  );
  const [cloudPalettes, setCloudPalettes] = useState<SavedColorPalette[]>([]);

  const [localWritingDocs, setLocalWritingDocs] = useState<WritingDocument[]>([]);
  const [cloudWritingDocs, setCloudWritingDocs] = useState<WritingDocument[]>([]);
  const [localVocabProgress, setLocalVocabProgress] = useState<WritingVocabProgress>(() =>
    readLocalVocabProgress()
  );
  const [cloudVocabProgress, setCloudVocabProgress] = useState<WritingVocabProgress | null>(null);

  const [localStudyProgress, setLocalStudyProgress] = useState<StudyProgressState>(() =>
    readLocalStudyProgress()
  );
  const [cloudStudyProgress, setCloudStudyProgress] = useState<StudyProgressState | null>(null);
  const [localStudyQuizzes, setLocalStudyQuizzes] = useState<StudyQuiz[]>(() =>
    readLocalStudyQuizzes()
  );
  const [cloudStudyQuizzes, setCloudStudyQuizzes] = useState<StudyQuiz[]>([]);
  const [localStudyTimetable, setLocalStudyTimetable] = useState<StudyTimetableSession[]>(() =>
    readLocalTimetable()
  );
  const [cloudStudyTimetable, setCloudStudyTimetable] = useState<StudyTimetableSession[]>([]);
  const [localStudyPlans, setLocalStudyPlans] = useState<StudyPlanTask[]>(() =>
    readLocalStudyPlans()
  );
  const [cloudStudyPlans, setCloudStudyPlans] = useState<StudyPlanTask[]>([]);
  const [localStudyExams, setLocalStudyExams] = useState<StudyExamItem[]>(() =>
    readLocalStudyExams()
  );
  const [cloudStudyExams, setCloudStudyExams] = useState<StudyExamItem[]>([]);
  const [localCalendarEvents, setLocalCalendarEvents] = useState<CalendarEventRecord[]>(() =>
    readLocalCalendarEvents()
  );
  const [cloudCalendarEvents, setCloudCalendarEvents] = useState<CalendarEventRecord[]>([]);
  const [localEntertainmentProgress, setLocalEntertainmentProgress] =
    useState<EntertainmentProgressState>(() => readLocalEntertainmentProgress());
  const [cloudEntertainmentProgress, setCloudEntertainmentProgress] =
    useState<EntertainmentProgressState | null>(null);
  const [localCustomWheels, setLocalCustomWheels] = useState<CustomWheelRecord[]>(() =>
    readLocalCustomWheels()
  );
  const [cloudCustomWheels, setCloudCustomWheels] = useState<CustomWheelRecord[]>([]);
  const [triviaLeaderboard, setTriviaLeaderboard] = useState<TriviaLeaderboardRecord[]>([]);
  const [localSocialItems, setLocalSocialItems] = useState<SocialWorkspaceItem[]>(() =>
    readLocalSocialWorkspace()
  );
  const [cloudSocialItems, setCloudSocialItems] = useState<SocialWorkspaceItem[]>([]);
  const [localSocialCalendar, setLocalSocialCalendar] = useState<SocialCalendarPost[]>(() =>
    readLocalSocialCalendar()
  );
  const [cloudSocialCalendar, setCloudSocialCalendar] = useState<SocialCalendarPost[]>([]);
  const [localCareerItems, setLocalCareerItems] = useState<CareerRecordEnvelope[]>(() =>
    readLocalCareerItems()
  );
  const [cloudCareerItems, setCloudCareerItems] = useState<CareerRecordEnvelope[]>([]);

  const [localDashboardPrefs, setLocalDashboardPrefs] = useState<DashboardPreferences>(() =>
    readLocalDashboardPrefs()
  );
  const [cloudDashboardPrefs, setCloudDashboardPrefs] = useState<DashboardPreferences | null>(null);

  const [localAiConversations, setLocalAiConversations] = useState<AIConversation[]>(() =>
    readLocalAIConversations()
  );
  const [cloudAiConversations, setCloudAiConversations] = useState<AIConversation[]>([]);
  const [pendingAiHandoff, setPendingAiHandoff] = useState<AIHandoffContext | null>(null);

  const [localWorkspaceFolders, setLocalWorkspaceFolders] = useState<WorkspaceFolderRecord[]>(() =>
    readLocalWorkspaceFolders()
  );
  const [cloudWorkspaceFolders, setCloudWorkspaceFolders] = useState<WorkspaceFolderRecord[]>([]);
  const [localWorkspaceFiles] = useState<WorkspaceCloudFileRecord[]>(() =>
    readLocalWorkspaceCloudFiles()
  );
  const [cloudWorkspaceFiles, setCloudWorkspaceFiles] = useState<WorkspaceCloudFileRecord[]>([]);
  const [localAiCreations, setLocalAiCreations] = useState<SavedAiCreationRecord[]>(() =>
    readLocalAiCreations()
  );
  const [cloudAiCreations, setCloudAiCreations] = useState<SavedAiCreationRecord[]>([]);
  const [imageProjects, setImageProjects] = useState<SavedImageProject[]>([]);

  const refreshImageProjects = useCallback(async () => {
    const items = await listSavedImageProjects();
    setImageProjects(items);
  }, []);

  useEffect(() => {
    listLocalWallpaperCreations().then((items) => setLocalCreations(items));
    listLocalDocumentRecords().then((items) => setLocalDocs(items));
    listLocalGraphicDesigns().then((items) => setLocalGraphicDesigns(items));
    listLocalWritingDocuments().then((items) => setLocalWritingDocs(items));
    listSavedImageProjects().then((items) => setImageProjects(items));
  }, []);

  const wallpaperCreations = mergeWallpaperLists(localCreations, cloudCreations);
  const documentRecords = mergeDocumentLists(localDocs, cloudDocs);
  const graphicDesigns = mergeGraphicDesignLists(localGraphicDesigns, cloudGraphicDesigns);
  const savedColorPalettes = mergePaletteLists(localPalettes, cloudPalettes);
  const writingDocuments = mergeWritingDocumentLists(localWritingDocs, cloudWritingDocs);
  const writingVocabProgress =
    cloudVocabProgress && cloudVocabProgress.updatedAt >= localVocabProgress.updatedAt
      ? cloudVocabProgress
      : localVocabProgress;

  const studyProgress =
    cloudStudyProgress && cloudStudyProgress.updatedAt >= localStudyProgress.updatedAt
      ? cloudStudyProgress
      : localStudyProgress;
  const studyQuizzes =
    user && user.emailVerified ? cloudStudyQuizzes : localStudyQuizzes;
  const studyTimetable =
    user && user.emailVerified ? cloudStudyTimetable : localStudyTimetable;
  const studyPlans =
    user && user.emailVerified ? cloudStudyPlans : localStudyPlans;
  const studyExams =
    user && user.emailVerified ? cloudStudyExams : localStudyExams;
  const calendarEvents =
    user && user.emailVerified ? cloudCalendarEvents : localCalendarEvents;
  const entertainmentProgress =
    cloudEntertainmentProgress &&
    cloudEntertainmentProgress.updatedAt >= localEntertainmentProgress.updatedAt
      ? cloudEntertainmentProgress
      : localEntertainmentProgress;
  const customWheels =
    user && user.emailVerified ? cloudCustomWheels : localCustomWheels;
  const socialWorkspaceItems =
    user && user.emailVerified ? cloudSocialItems : localSocialItems;
  const socialCalendarPosts =
    user && user.emailVerified ? cloudSocialCalendar : localSocialCalendar;
  const isVerifiedCloud = Boolean(user && user.emailVerified);
  const pendingDeletesByCollection = React.useMemo(() => {
    const byCol: Record<SyncQueueCollection, Set<string>> = {
      careerItems: new Set(),
      workspaceFolders: new Set(),
      aiCreations: new Set(),
      aiConversations: new Set(),
    };
    for (const q of syncQueue) {
      if (q.op === 'delete' && byCol[q.collectionName]) {
        byCol[q.collectionName].add(q.docId);
      }
    }
    return byCol;
  }, [syncQueue]);

  const careerItems = React.useMemo(
    () =>
      mergeTimestampedRecords(
        localCareerItems,
        cloudCareerItems,
        isVerifiedCloud,
        pendingDeletesByCollection.careerItems
      ),
    [cloudCareerItems, isVerifiedCloud, localCareerItems, pendingDeletesByCollection.careerItems]
  );

  const dashboardPrefs =
    user && user.emailVerified && cloudDashboardPrefs
      ? cloudDashboardPrefs.updatedAt >= localDashboardPrefs.updatedAt
        ? cloudDashboardPrefs
        : localDashboardPrefs
      : localDashboardPrefs;

  const dashboardPrefsRef = useRef<DashboardPreferences>(dashboardPrefs);
  dashboardPrefsRef.current = dashboardPrefs;

  const aiConversations = React.useMemo(
    () =>
      mergeTimestampedRecords(
        localAiConversations,
        cloudAiConversations,
        isVerifiedCloud,
        pendingDeletesByCollection.aiConversations
      ),
    [
      cloudAiConversations,
      isVerifiedCloud,
      localAiConversations,
      pendingDeletesByCollection.aiConversations,
    ]
  );
  const workspaceFolders = React.useMemo(
    () =>
      mergeTimestampedRecords(
        localWorkspaceFolders,
        cloudWorkspaceFolders,
        isVerifiedCloud,
        pendingDeletesByCollection.workspaceFolders
      ),
    [
      cloudWorkspaceFolders,
      isVerifiedCloud,
      localWorkspaceFolders,
      pendingDeletesByCollection.workspaceFolders,
    ]
  );
  const workspaceCloudFiles =
    user && user.emailVerified ? cloudWorkspaceFiles : localWorkspaceFiles;
  const aiCreations = React.useMemo(
    () =>
      mergeTimestampedRecords(
        localAiCreations,
        cloudAiCreations,
        isVerifiedCloud,
        pendingDeletesByCollection.aiCreations
      ),
    [cloudAiCreations, isVerifiedCloud, localAiCreations, pendingDeletesByCollection.aiCreations]
  );

  const [localSupportFeedback, setLocalSupportFeedback] = useState<SupportFeedbackRecord[]>(() =>
    readLocalJson<SupportFeedbackRecord[]>(STORAGE_KEYS.supportFeedback, [])
  );
  const [cloudSupportFeedback, setCloudSupportFeedback] = useState<SupportFeedbackRecord[]>([]);
  const [migrationDismissedForUid, setMigrationDismissedForUid] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.dismissedMigration) || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setSyncError(null);
      resetFirestoreConnectionCache();
      retryAttemptsRef.current = 0;
      if (user && user.emailVerified) {
        if (!cloudConnectedRef.current) {
          setAuthVerificationTick((v) => v + 1);
        } else if (syncQueueRef.current.length > 0) {
          void flushSyncQueue(user.uid);
        } else {
          setSyncStatus('synced');
        }
      } else {
        setSyncStatus((prev) => (prev === 'offline' ? 'guest' : prev));
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      cloudConnectedRef.current = false;
      resetFirestoreConnectionCache();
      setSyncStatus('offline');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [flushSyncQueue, user]);

  const supportFeedbackList =
    user && user.emailVerified ? cloudSupportFeedback : localSupportFeedback;

  // Sync resolved theme, accent preset & full appearance customization to <html> & localStorage
  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.setAttribute('data-accent', accentColor);
    applyAppearanceToRoot(appearance, resolvedTheme);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // ignore
    }
  }, [accentColor, appearance, resolvedTheme, theme]);

  // Process any pending Google Sign-In redirect result on page load
  useEffect(() => {
    if (redirectCheckedRef.current) return;
    redirectCheckedRef.current = true;

    let cancelled = false;
    (async () => {
      try {
        await ensureAuthPersistence();
        const result = await getRedirectResult(auth);
        if (!cancelled && result?.user) {
          setUser(result.user);
          setAuthError(null);
          setAuthCanRetryRedirect(false);
          notify({
            title: 'Signed in with Google',
            message: `Welcome back, ${result.user.displayName || result.user.email || 'User'}.`,
            type: 'success',
          });
        }
      } catch (err) {
        if (!cancelled) {
          const mapped = mapFirebaseAuthError(err);
          setAuthError(mapped.message);
          setAuthCanRetryRedirect(mapped.canRetryWithRedirect);
          notify({
            title: 'Google Sign-In failed',
            message: mapped.message,
            type: 'error',
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [notify]);

  // Listen to Firebase Auth state & sync Firestore when signed in
  useEffect(() => {
    let activeSessionId = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const clearRetryTimer = () => {
      if (retryTimer !== undefined) {
        clearTimeout(retryTimer);
        retryTimer = undefined;
      }
    };
    const scheduleCloudRetry = () => {
      clearRetryTimer();
      if (retryAttemptsRef.current >= 3) return;
      const delayMs = Math.min(30000, 4000 * Math.pow(2, retryAttemptsRef.current));
      retryAttemptsRef.current += 1;
      retryTimer = setTimeout(() => {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        setAuthVerificationTick((v) => v + 1);
      }, delayMs);
    };
    const handleSnapshotError = (error: unknown, op: OperationType, path: string) => {
      if (isFirestoreOfflineOrNetworkError(error)) {
        resetFirestoreConnectionCache();
        cloudConnectedRef.current = false;
        setSyncStatus('offline');
        setSyncError('Device is offline or reconnecting to LifeHub Cloud. Local work remains safe on this device.');
        return;
      }
      setSyncStatus('error');
      setSyncError('Cloud sync paused due to a permission or configuration error.');
      try {
        handleFirestoreError(error, op, path);
      } catch (wrapped) {
        console.error('[LifeHub Firestore] Listener error:', wrapped);
      }
    };

    let unsubProfile: (() => void) | undefined;
    let unsubNotes: (() => void) | undefined;
    let unsubDecks: (() => void) | undefined;
    let unsubWallpapers: (() => void) | undefined;
    let unsubInventory: (() => void) | undefined;
    let unsubExpenses: (() => void) | undefined;
    let unsubDocHistory: (() => void) | undefined;
    let unsubGraphicDesigns: (() => void) | undefined;
    let unsubWritingDocs: (() => void) | undefined;
    let unsubWritingVocab: (() => void) | undefined;
    let unsubStudyProgress: (() => void) | undefined;
    let unsubStudyQuizzes: (() => void) | undefined;
    let unsubStudyTimetable: (() => void) | undefined;
    let unsubStudyPlans: (() => void) | undefined;
    let unsubStudyExams: (() => void) | undefined;
    let unsubCalendarEvents: (() => void) | undefined;
    let unsubEntertainmentProgress: (() => void) | undefined;
    let unsubEntertainmentWheels: (() => void) | undefined;
    let unsubTriviaLeaderboard: (() => void) | undefined;
    let unsubSocialWorkspace: (() => void) | undefined;
    let unsubSocialCalendar: (() => void) | undefined;
    let unsubCareerItems: (() => void) | undefined;
    let unsubDashboardPrefs: (() => void) | undefined;
    let unsubAiConversations: (() => void) | undefined;
    let unsubNotifications: (() => void) | undefined;
    let unsubNotificationSettings: (() => void) | undefined;
    let unsubSupportFeedback: (() => void) | undefined;
    let unsubWorkspaceFolders: (() => void) | undefined;
    let unsubWorkspaceFiles: (() => void) | undefined;
    let unsubAiCreations: (() => void) | undefined;

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      activeSessionId += 1;
      const mySession = activeSessionId;
      clearRetryTimer();
      cloudConnectedRef.current = false;

      setUser(firebaseUser);
      setAuthLoading(false);

      if (unsubProfile) unsubProfile();
      if (unsubNotes) unsubNotes();
      if (unsubDecks) unsubDecks();
      if (unsubWallpapers) unsubWallpapers();
      if (unsubInventory) unsubInventory();
      if (unsubExpenses) unsubExpenses();
      if (unsubDocHistory) unsubDocHistory();
      if (unsubGraphicDesigns) unsubGraphicDesigns();
      if (unsubWritingDocs) unsubWritingDocs();
      if (unsubWritingVocab) unsubWritingVocab();
      if (unsubStudyProgress) unsubStudyProgress();
      if (unsubStudyQuizzes) unsubStudyQuizzes();
      if (unsubStudyTimetable) unsubStudyTimetable();
      if (unsubStudyPlans) unsubStudyPlans();
      if (unsubStudyExams) unsubStudyExams();
      if (unsubCalendarEvents) unsubCalendarEvents();
      if (unsubEntertainmentProgress) unsubEntertainmentProgress();
      if (unsubEntertainmentWheels) unsubEntertainmentWheels();
      if (unsubTriviaLeaderboard) unsubTriviaLeaderboard();
      if (unsubSocialWorkspace) unsubSocialWorkspace();
      if (unsubSocialCalendar) unsubSocialCalendar();
      if (unsubCareerItems) unsubCareerItems();
      if (unsubDashboardPrefs) unsubDashboardPrefs();
      if (unsubAiConversations) unsubAiConversations();
      if (unsubNotifications) unsubNotifications();
      if (unsubNotificationSettings) unsubNotificationSettings();
      if (unsubSupportFeedback) unsubSupportFeedback();
      if (unsubWorkspaceFolders) unsubWorkspaceFolders();
      if (unsubWorkspaceFiles) unsubWorkspaceFiles();
      if (unsubAiCreations) unsubAiCreations();

      if (!firebaseUser) {
        registerCloudHandlers(null);
        setSyncStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'guest');
        setSyncError(null);
        setUserProfile({ displayName: '', fullName: '', bio: '', photoURL: '' });
        setCloudCreations([]);
        setCloudDocs([]);
        setCloudGraphicDesigns([]);
        setCloudPalettes([]);
        setCloudWritingDocs([]);
        setCloudVocabProgress(null);
        setCloudStudyProgress(null);
        setCloudStudyQuizzes([]);
        setCloudStudyTimetable([]);
        setCloudStudyPlans([]);
        setCloudStudyExams([]);
        setCloudCalendarEvents([]);
        setCloudEntertainmentProgress(null);
        setCloudCustomWheels([]);
        setTriviaLeaderboard([]);
        setCloudSocialItems([]);
        setCloudSocialCalendar([]);
        setCloudCareerItems([]);
        setCloudDashboardPrefs(null);
        setCloudAiConversations([]);
        setCloudSupportFeedback([]);
        setCloudWorkspaceFolders([]);
        setCloudWorkspaceFiles([]);
        setCloudAiCreations([]);

        // Shared-device privacy: if this browser previously cached a signed-in user's cloud data,
        // wipe those cached personal/financial records on sign-out so they never leak to guest mode
        // or the next account on this device. Pure guest data (no cloudOwnerUid) is left untouched.
        try {
          if (localStorage.getItem(STORAGE_KEYS.cloudOwnerUid)) {
            localStorage.removeItem(STORAGE_KEYS.cloudOwnerUid);
            localStorage.removeItem(STORAGE_KEYS.favorites);
            localStorage.removeItem(STORAGE_KEYS.recent);
            localStorage.removeItem(STORAGE_KEYS.searchHistory);
            localStorage.removeItem(STORAGE_KEYS.notes);
            localStorage.removeItem(STORAGE_KEYS.decks);
            localStorage.removeItem(STORAGE_KEYS.inventory);
            localStorage.removeItem(STORAGE_KEYS.expenses);
            localStorage.removeItem(STORAGE_KEYS.legacyExpenses);
            localStorage.removeItem(STORAGE_KEYS.syncQueue);
            localStorage.removeItem(STORAGE_KEYS.ownedShares);
            favoritesRef.current = [];
            recentToolsRef.current = [];
            searchHistoryRef.current = [];
            syncQueueRef.current = [];
            setFavorites([]);
            setRecentTools([]);
            setSearchHistory([]);
            setCalendarNotes([]);
            setCustomDecks([]);
            setInventoryItems([]);
            setExpenseEntries([]);
            setSyncQueue([]);
            setPendingSyncCount(0);
            setLastSyncedAt(null);
            window.dispatchEvent(new CustomEvent('lifehub-shares-changed'));
          } else {
            setPendingSyncCount(syncQueueRef.current.length);
          }
        } catch {
          setPendingSyncCount(syncQueueRef.current.length);
        }
        return;
      }

      // Account-switch guard: if a different cloud account previously used this browser,
      // clear the prior account's cached personal/financial records before hydrating the new user.
      try {
        const previousCloudUid = localStorage.getItem(STORAGE_KEYS.cloudOwnerUid);
        if (previousCloudUid && previousCloudUid !== firebaseUser.uid) {
          localStorage.removeItem(STORAGE_KEYS.cloudOwnerUid);
          localStorage.removeItem(STORAGE_KEYS.favorites);
          localStorage.removeItem(STORAGE_KEYS.recent);
          localStorage.removeItem(STORAGE_KEYS.searchHistory);
          localStorage.removeItem(STORAGE_KEYS.notes);
          localStorage.removeItem(STORAGE_KEYS.decks);
          localStorage.removeItem(STORAGE_KEYS.inventory);
          localStorage.removeItem(STORAGE_KEYS.expenses);
          localStorage.removeItem(STORAGE_KEYS.legacyExpenses);
          localStorage.removeItem(STORAGE_KEYS.syncQueue);
          localStorage.removeItem(STORAGE_KEYS.ownedShares);
          favoritesRef.current = [];
          recentToolsRef.current = [];
          searchHistoryRef.current = [];
          syncQueueRef.current = [];
          setFavorites([]);
          setRecentTools([]);
          setSearchHistory([]);
          setCalendarNotes([]);
          setCustomDecks([]);
          setInventoryItems([]);
          setExpenseEntries([]);
          setSyncQueue([]);
          setPendingSyncCount(0);
          setLastSyncedAt(null);
          window.dispatchEvent(new CustomEvent('lifehub-shares-changed'));
        }
      } catch {
        // ignore storage access errors
      }

      setUserProfile({
        displayName: firebaseUser.displayName || '',
        fullName: firebaseUser.displayName || '',
        bio: '',
        photoURL: firebaseUser.photoURL || '',
      });

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setSyncStatus(firebaseUser.emailVerified ? 'offline' : 'guest');
        if (firebaseUser.emailVerified) {
          setSyncError('You are currently offline. Local work remains saved and will sync once reconnected.');
        }
        return;
      }

      // Softly verify the Auth token before opening Firestore listeners so offline/token refresh
      // errors are caught cleanly without firing dozens of failing network streams.
      try {
        await firebaseUser.getIdToken(false);
      } catch (tokenErr) {
        if (mySession !== activeSessionId) return;
        if (isFirestoreOfflineOrNetworkError(tokenErr)) {
          resetFirestoreConnectionCache();
          setSyncStatus(firebaseUser.emailVerified ? 'offline' : 'guest');
          if (firebaseUser.emailVerified) {
            setSyncError('Unable to reach LifeHub Cloud right now. Operating in local mode until reconnected.');
            scheduleCloudRetry();
          }
          return;
        }
      }
      if (mySession !== activeSessionId) return;

      if (firebaseUser.emailVerified) {
        setSyncStatus('syncing');
      } else {
        setSyncStatus('guest');
      }

      const connStatus = await testFirestoreConnection(true);
      if (mySession !== activeSessionId) return;
      if (connStatus !== 'ok') {
        if (firebaseUser.emailVerified) {
          setSyncStatus(connStatus === 'offline' ? 'offline' : 'error');
          setSyncError(
            connStatus === 'offline'
              ? 'Device appears offline or reconnecting to LifeHub Cloud. Local work stays saved on this device.'
              : 'Unable to reach LifeHub Cloud right now. Local work stays saved on this device.'
          );
          scheduleCloudRetry();
        }
        return;
      }

      // Signed-in users can read verified Trivia Leaderboard scores once Firestore reachability is confirmed
      const lbPath = 'triviaLeaderboard';
      unsubTriviaLeaderboard = onSnapshot(
        collection(db, lbPath),
        (snapshot) => {
          const loaded: TriviaLeaderboardRecord[] = snapshot.docs.map((d) => {
            const data = d.data();
            const updatedTs =
              data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                ? data.updatedAt.toMillis()
                : Date.now();
            return {
              id: d.id,
              ownerId: String(data.ownerId || ''),
              displayName: String(data.displayName || 'LifeHub Player'),
              difficulty:
                data.difficulty === 'Easy' || data.difficulty === 'Hard'
                  ? data.difficulty
                  : 'Medium',
              score: Number(data.score || 0),
              accuracyPercent: Number(data.accuracyPercent || 0),
              questionsCount: Number(data.questionsCount || 5),
              updatedAt: updatedTs,
            };
          });
          setTriviaLeaderboard(sortLeaderboardEntries(loaded));
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, lbPath);
        }
      );

      if (!firebaseUser.emailVerified) {
        setSyncStatus('guest');
        return;
      }

      if (syncQueueRef.current.length > 0) {
        void flushSyncQueue(firebaseUser.uid);
      }

      const uid = firebaseUser.uid;
      const userDocPath = `users/${uid}`;
      const userRef = doc(db, 'users', uid);

      try {
        const snap = await getDoc(userRef);
        if (mySession !== activeSessionId) return;
        if (!snap.exists()) {
          const initialFavs = dedupeIds(readLocalJson<string[]>(STORAGE_KEYS.favorites, []), 50);
          const initialRecent = dedupeIds(readLocalJson<string[]>(STORAGE_KEYS.recent, []), 20);
          const savedThemeRaw = localStorage.getItem(STORAGE_KEYS.theme);
          const initialTheme: ThemeMode =
            savedThemeRaw === 'light' || savedThemeRaw === 'system' ? savedThemeRaw : 'dark';
          const initialAccentRaw = localStorage.getItem(STORAGE_KEYS.accentColor);
          const initialAccent: AccentColorPreset =
            initialAccentRaw === 'electric-blue' || initialAccentRaw === 'royal-violet'
              ? initialAccentRaw
              : 'blue-violet';
          const currApp = appearanceRef.current;

          await setDoc(userRef, {
            uid,
            displayName: (firebaseUser.displayName || 'LifeHub User').slice(0, 100),
            fullName: (firebaseUser.displayName || '').slice(0, 100),
            bio: '',
            photoURL:
              firebaseUser.photoURL && firebaseUser.photoURL.startsWith('https://')
                ? firebaseUser.photoURL.slice(0, 1000)
                : '',
            theme: initialTheme,
            accentColor: initialAccent,
            themeColorPreset: currApp.colorPreset,
            customAccentHex: currApp.customAccentHex,
            backgroundAppearance: currApp.backgroundAppearance,
            cardAppearance: currApp.cardAppearance,
            fontSize: currApp.fontSize,
            language,
            favorites: initialFavs,
            recentTools: initialRecent,
            searchHistory: searchHistoryRef.current.slice(0, 15),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        if (mySession !== activeSessionId) return;
        if (isFirestoreOfflineOrNetworkError(err)) {
          resetFirestoreConnectionCache();
          setSyncStatus('offline');
          setSyncError('Offline mode: cloud profile will sync automatically once reconnected.');
          scheduleCloudRetry();
          return;
        }
        setSyncStatus('error');
        setSyncError('Unable to bootstrap cloud user profile.');
        try {
          handleFirestoreError(err, OperationType.WRITE, userDocPath);
        } catch (wrapped) {
          console.error('[LifeHub Firestore] User profile bootstrap error:', wrapped);
        }
      }
      if (mySession !== activeSessionId) return;

      cloudConnectedRef.current = true;
      retryAttemptsRef.current = 0;
      try {
        localStorage.setItem(STORAGE_KEYS.cloudOwnerUid, uid);
      } catch {
        // ignore storage access errors
      }

      // Subscribe to user profile
      unsubProfile = onSnapshot(
        userRef,
        (docSnap) => {
          setLastSyncedAt(Date.now());
          setSyncStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'synced');
          setSyncError(null);
          if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.theme === 'dark' || data.theme === 'light' || data.theme === 'system') {
              setTheme(data.theme);
            }
            if (
              data.accentColor === 'blue-violet' ||
              data.accentColor === 'electric-blue' ||
              data.accentColor === 'royal-violet'
            ) {
              setAccentColorState(data.accentColor);
              try {
                localStorage.setItem(STORAGE_KEYS.accentColor, data.accentColor);
              } catch {
                // ignore
              }
            }
            const nextAppearance: AppearanceSettings = {
              colorPreset:
                data.themeColorPreset === 'default-navy' ||
                data.themeColorPreset === 'blue' ||
                data.themeColorPreset === 'purple' ||
                data.themeColorPreset === 'violet' ||
                data.themeColorPreset === 'green' ||
                data.themeColorPreset === 'pink' ||
                data.themeColorPreset === 'red' ||
                data.themeColorPreset === 'custom'
                  ? (data.themeColorPreset as ThemeColorPreset)
                  : appearanceRef.current.colorPreset,
              customAccentHex:
                typeof data.customAccentHex === 'string'
                  ? normalizeHexColor(data.customAccentHex, appearanceRef.current.customAccentHex)
                  : appearanceRef.current.customAccentHex,
              backgroundAppearance:
                data.backgroundAppearance === 'ambient-glow' ||
                data.backgroundAppearance === 'gradient' ||
                data.backgroundAppearance === 'solid'
                  ? (data.backgroundAppearance as BackgroundAppearance)
                  : appearanceRef.current.backgroundAppearance,
              cardAppearance:
                data.cardAppearance === 'glass' ||
                data.cardAppearance === 'bordered' ||
                data.cardAppearance === 'elevated'
                  ? (data.cardAppearance as CardAppearance)
                  : appearanceRef.current.cardAppearance,
              fontSize:
                data.fontSize === 'small' ||
                data.fontSize === 'medium' ||
                data.fontSize === 'large'
                  ? (data.fontSize as FontSizePreference)
                  : appearanceRef.current.fontSize,
            };
            appearanceRef.current = nextAppearance;
            setAppearanceState(nextAppearance);
            writeStoredAppearance(nextAppearance);

            if (isSupportedLanguage(data.language)) {
              const cloudLang = data.language;
              setLanguageState(cloudLang);
              try {
                localStorage.setItem(STORAGE_KEYS.language, cloudLang);
                document.documentElement.lang = cloudLang;
                document.documentElement.dir = getLanguageOption(cloudLang).dir;
              } catch {
                // ignore
              }
            }
            setUserProfile({
              displayName:
                typeof data.displayName === 'string'
                  ? data.displayName
                  : firebaseUser.displayName || '',
              fullName:
                typeof data.fullName === 'string'
                  ? data.fullName
                  : typeof data.displayName === 'string'
                  ? data.displayName
                  : firebaseUser.displayName || '',
              bio: typeof data.bio === 'string' ? data.bio : '',
              photoURL:
                typeof data.photoURL === 'string' && data.photoURL
                  ? data.photoURL
                  : firebaseUser.photoURL || '',
            });
            if (Array.isArray(data.favorites)) {
              const cleanFavs = dedupeIds(data.favorites, 50);
              setFavorites(cleanFavs);
              writeLocalJson(STORAGE_KEYS.favorites, cleanFavs);
            }
            if (Array.isArray(data.recentTools)) {
              const cleanRecent = dedupeIds(data.recentTools, 20);
              setRecentTools(cleanRecent);
              writeLocalJson(STORAGE_KEYS.recent, cleanRecent);
            }
            if (Array.isArray(data.searchHistory)) {
              const cleanSearchHistory = sanitizeSearchHistory(data.searchHistory, 15);
              searchHistoryRef.current = cleanSearchHistory;
              setSearchHistory(cleanSearchHistory);
              writeLocalJson(STORAGE_KEYS.searchHistory, cleanSearchHistory);
            }
          }
        },
        (error) => {
          handleSnapshotError(error, OperationType.GET, userDocPath);
        }
      );

      // Subscribe to calendar notes
      const notesPath = `users/${uid}/calendarNotes`;
      const notesQuery = query(collection(db, notesPath), where('ownerId', '==', uid));
      unsubNotes = onSnapshot(
        notesQuery,
        (snapshot) => {
          const loaded: CalendarNote[] = snapshot.docs.map((d) => ({
            id: d.id,
            dateKey: String(d.data().dateKey || ''),
            text: String(d.data().text || ''),
          }));
          setCalendarNotes(loaded);
          writeLocalJson(STORAGE_KEYS.notes, loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, notesPath);
        }
      );

      // Subscribe to custom flashcard decks
      const decksPath = `users/${uid}/flashcardDecks`;
      const decksQuery = query(collection(db, decksPath), where('ownerId', '==', uid));
      unsubDecks = onSnapshot(
        decksQuery,
        (snapshot) => {
          const loaded: FlashcardDeck[] = snapshot.docs.map((d) => ({
            id: d.id,
            title: String(d.data().title || 'Untitled Deck'),
            subject: typeof d.data().subject === 'string' ? d.data().subject : undefined,
            folder: typeof d.data().folder === 'string' ? d.data().folder : undefined,
            cards: Array.isArray(d.data().cards) ? (d.data().cards as FlashcardItem[]) : [],
          }));
          setCustomDecks(loaded);
          writeLocalJson(STORAGE_KEYS.decks, loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, decksPath);
        }
      );

      // Subscribe to Wallpaper Studio creations
      const wallpapersPath = `users/${uid}/wallpaperCreations`;
      const wallpapersQuery = query(collection(db, wallpapersPath), where('ownerId', '==', uid));
      unsubWallpapers = onSnapshot(
        wallpapersQuery,
        (snapshot) => {
          const loaded: SavedWallpaperCreation[] = snapshot.docs.map((d) => {
            const data = d.data();
            let parsedDesign: WallpaperDesign = DEFAULT_WALLPAPER_DESIGN;
            try {
              parsedDesign = {
                ...DEFAULT_WALLPAPER_DESIGN,
                ...(JSON.parse(String(data.designJson || '{}')) as Partial<WallpaperDesign>),
              };
            } catch {
              // ignore malformed json
            }
            const updatedTs =
              data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                ? data.updatedAt.toMillis()
                : Date.now();
            return {
              id: d.id,
              title: String(data.title || 'Untitled Wallpaper'),
              category: String(data.category || 'Abstract'),
              width: Number(data.width || parsedDesign.width || 1080),
              height: Number(data.height || parsedDesign.height || 2400),
              design: parsedDesign,
              previewDataUrl: typeof data.previewDataUrl === 'string' ? data.previewDataUrl : '',
              updatedAt: updatedTs,
              source: 'cloud',
            };
          });
          setCloudCreations(loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, wallpapersPath);
        }
      );

      // Subscribe to Stock Inventory Items
      const inventoryPath = `users/${uid}/inventoryItems`;
      const inventoryQuery = query(collection(db, inventoryPath), where('ownerId', '==', uid));
      unsubInventory = onSnapshot(
        inventoryQuery,
        (snapshot) => {
          const loaded: InventoryItemRecord[] = snapshot.docs.map((d) => {
            const data = d.data();
            const updatedTs =
              data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                ? data.updatedAt.toMillis()
                : Date.now();
            return {
              id: d.id,
              sku: String(data.sku || 'SKU-001'),
              name: String(data.name || 'Item'),
              category: String(data.category || 'General'),
              purchasePrice: Math.max(0, Number(data.purchasePrice || 0)),
              sellingPrice: Math.max(0, Number(data.sellingPrice || 0)),
              quantity: Math.max(0, Math.round(Number(data.quantity || 0))),
              lowStockThreshold: Math.max(0, Math.round(Number(data.lowStockThreshold || 0))),
              updatedAt: updatedTs,
            };
          });
          setInventoryItems(loaded);
          writeLocalJson(STORAGE_KEYS.inventory, loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, inventoryPath);
        }
      );

      // Subscribe to Expense Entries
      const expensesPath = `users/${uid}/expenseEntries`;
      const expensesQuery = query(collection(db, expensesPath), where('ownerId', '==', uid));
      unsubExpenses = onSnapshot(
        expensesQuery,
        (snapshot) => {
          const allowedSet = new Set<string>(EXPENSE_CATEGORIES);
          const loaded: ExpenseEntryRecord[] = snapshot.docs.map((d) => {
            const data = d.data();
            const rawCat = String(data.category || 'Other expenses');
            const category: ExpenseCategory = allowedSet.has(rawCat)
              ? (rawCat as ExpenseCategory)
              : 'Other expenses';
            const updatedTs =
              data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                ? data.updatedAt.toMillis()
                : Date.now();
            return {
              id: d.id,
              date: String(data.date || new Date().toISOString().slice(0, 10)),
              category,
              description: String(data.description || 'Expense'),
              amount: Math.max(0, Number(data.amount || 0)),
              paymentMethod: String(data.paymentMethod || 'Card'),
              updatedAt: updatedTs,
            };
          });
          setExpenseEntries(loaded);
          writeLocalJson(STORAGE_KEYS.expenses, loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, expensesPath);
        }
      );

      // Subscribe to PDF & Document Workspace History
      const docsPath = `users/${uid}/documentHistory`;
      const docsQuery = query(collection(db, docsPath), where('ownerId', '==', uid));
      unsubDocHistory = onSnapshot(
        docsQuery,
        (snapshot) => {
          const allowedKinds = new Set(['pdf', 'docx', 'doc', 'txt', 'image']);
          const allowedStatuses = new Set(['uploaded', 'processing', 'completed', 'error']);
          const loaded: DocumentHistoryRecord[] = snapshot.docs.map((d) => {
            const data = d.data();
            const createdTs =
              data.createdAt && typeof data.createdAt.toMillis === 'function'
                ? data.createdAt.toMillis()
                : Date.now();
            const updatedTs =
              data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                ? data.updatedAt.toMillis()
                : createdTs;
            const kindRaw = String(data.sourceKind || 'pdf');
            const statusRaw = String(data.status || 'completed');
            return {
              id: d.id,
              title: String(data.title || data.originalName || 'Document'),
              originalName: String(data.originalName || data.title || 'document.pdf'),
              mimeType: String(data.mimeType || 'application/pdf'),
              sourceKind: (allowedKinds.has(kindRaw) ? kindRaw : 'pdf') as DocumentHistoryRecord['sourceKind'],
              toolId: String(data.toolId || 'workspace-upload'),
              status: (allowedStatuses.has(statusRaw)
                ? statusRaw
                : 'completed') as DocumentProcessingStatus,
              favorite: Boolean(data.favorite),
              origSizeBytes: Math.max(0, Number(data.origSizeBytes || 0)),
              outputSizeBytes: Math.max(0, Number(data.outputSizeBytes || 0)),
              pageCount: Math.max(0, Number(data.pageCount || 0)),
              summaryNote: typeof data.summaryNote === 'string' ? data.summaryNote : undefined,
              previewThumbUrl:
                typeof data.previewThumbUrl === 'string' ? data.previewThumbUrl : undefined,
              hasCloudFile: Boolean(data.hasCloudFile) || typeof data.storageUrl === 'string',
              storageUrl: typeof data.storageUrl === 'string' ? data.storageUrl : undefined,
              createdAt: createdTs,
              updatedAt: updatedTs,
              source: 'cloud',
            };
          });
          setCloudDocs(loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, docsPath);
        }
      );

      // Subscribe to Graphic Design Studio projects & palettes
      const graphicPath = `users/${uid}/graphicDesigns`;
      const graphicQuery = query(collection(db, graphicPath), where('ownerId', '==', uid));
      unsubGraphicDesigns = onSnapshot(
        graphicQuery,
        (snapshot) => {
          const designs: DesignProject[] = [];
          const palettes: SavedColorPalette[] = [];
          snapshot.docs.forEach((d) => {
            const parsed = parseCloudGraphicDesignDoc(d.id, d.data());
            if (parsed.project) designs.push(parsed.project);
            if (parsed.palette) palettes.push(parsed.palette);
          });
          setCloudGraphicDesigns(designs);
          setCloudPalettes(palettes);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, graphicPath);
        }
      );

      // Subscribe to Shared Writing Workspace documents
      const writingDocsPath = `users/${uid}/writingDocuments`;
      const writingDocsQuery = query(collection(db, writingDocsPath), where('ownerId', '==', uid));
      unsubWritingDocs = onSnapshot(
        writingDocsQuery,
        (snapshot) => {
          const loaded: WritingDocument[] = snapshot.docs.map((d) => {
            const data = d.data();
            const createdTs =
              data.createdAt && typeof data.createdAt.toMillis === 'function'
                ? data.createdAt.toMillis()
                : Date.now();
            const updatedTs =
              data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                ? data.updatedAt.toMillis()
                : createdTs;
            const contentStr = String(data.content || '');
            return {
              id: d.id,
              title: String(data.title || 'Untitled Draft'),
              folder: String(data.folder || 'General'),
              toolId: String(data.toolId || 'shared-workspace') as WritingDocument['toolId'],
              content: contentStr,
              wordCount: Math.max(0, Number(data.wordCount || 0)),
              charCount: Math.max(0, Number(data.charCount || contentStr.length)),
              favorite: Boolean(data.favorite),
              createdAt: createdTs,
              updatedAt: updatedTs,
              source: 'cloud',
            };
          });
          setCloudWritingDocs(loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, writingDocsPath);
        }
      );

      // Subscribe to Writing Vocabulary & Captions progress
      const vocabDocPath = `users/${uid}/writingVocab/progress`;
      const vocabRef = doc(db, 'users', uid, 'writingVocab', 'progress');
      unsubWritingVocab = onSnapshot(
        vocabRef,
        (snap) => {
          if (!snap.exists()) {
            setCloudVocabProgress(defaultWritingVocabProgress());
            return;
          }
          const data = snap.data();
          const updatedTs =
            data.updatedAt && typeof data.updatedAt.toMillis === 'function'
              ? data.updatedAt.toMillis()
              : Date.now();
          setCloudVocabProgress(
            normalizeVocabProgress({
              favoriteWords: Array.isArray(data.favoriteWords) ? data.favoriteWords : [],
              masteredWords: Array.isArray(data.masteredWords) ? data.masteredWords : [],
              savedCaptions: Array.isArray(data.savedCaptions) ? data.savedCaptions : [],
              quizCorrect: Number(data.quizCorrect || 0),
              quizTotal: Number(data.quizTotal || 0),
              dailyChallengeDate: String(data.dailyChallengeDate || ''),
              dailyChallengeCompleted: Boolean(data.dailyChallengeCompleted),
              updatedAt: updatedTs,
            })
          );
        },
        (error) => {
          handleSnapshotError(error, OperationType.GET, vocabDocPath);
        }
      );

      // Subscribe to Education & Study Progress
      const studyStatePath = `users/${uid}/studyState/progress`;
      const studyStateRef = doc(db, 'users', uid, 'studyState', 'progress');
      unsubStudyProgress = onSnapshot(
        studyStateRef,
        (snap) => {
          if (!snap.exists()) {
            setCloudStudyProgress(defaultStudyProgress());
            return;
          }
          const data = snap.data();
          const updatedTs =
            data.updatedAt && typeof data.updatedAt.toMillis === 'function'
              ? data.updatedAt.toMillis()
              : Date.now();
          setCloudStudyProgress(normalizeStudyProgress({ ...data, updatedAt: updatedTs }));
        },
        (error) => {
          handleSnapshotError(error, OperationType.GET, studyStatePath);
        }
      );

      // Subscribe to Study Custom Quizzes
      const quizzesPath = `users/${uid}/studyCustomQuizzes`;
      const quizzesQuery = query(collection(db, quizzesPath), where('ownerId', '==', uid));
      unsubStudyQuizzes = onSnapshot(
        quizzesQuery,
        (snapshot) => {
          const loaded: StudyQuiz[] = snapshot.docs.map((d) => {
            const data = d.data();
            const updatedTs =
              data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                ? data.updatedAt.toMillis()
                : Date.now();
            return {
              id: d.id,
              title: String(data.title || 'Untitled Quiz'),
              subject: String(data.subject || 'General Knowledge'),
              difficulty:
                data.difficulty === 'Easy' || data.difficulty === 'Difficult'
                  ? data.difficulty
                  : 'Medium',
              timeLimitSeconds: Number(data.timeLimitSeconds || 0),
              questions: Array.isArray(data.questions) ? data.questions : [],
              updatedAt: updatedTs,
            };
          });
          setCloudStudyQuizzes(loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, quizzesPath);
        }
      );

      // Subscribe to Study Timetable Sessions
      const timetablePath = `users/${uid}/studyTimetable`;
      const timetableQuery = query(collection(db, timetablePath), where('ownerId', '==', uid));
      unsubStudyTimetable = onSnapshot(
        timetableQuery,
        (snapshot) => {
          const loaded: StudyTimetableSession[] = snapshot.docs.map((d) => {
            const data = d.data();
            const updatedTs =
              data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                ? data.updatedAt.toMillis()
                : Date.now();
            return {
              id: d.id,
              subject: String(data.subject || 'Subject'),
              day: (data.day || 'Monday') as StudyTimetableSession['day'],
              startTime: String(data.startTime || '09:00'),
              durationMinutes: Number(data.durationMinutes || 45),
              priority: (data.priority || 'Medium') as StudyTimetableSession['priority'],
              roomOrNote: String(data.roomOrNote || ''),
              updatedAt: updatedTs,
            };
          });
          setCloudStudyTimetable(loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, timetablePath);
        }
      );

      // Subscribe to Study Planner Tasks
      const plansPath = `users/${uid}/studyPlans`;
      const plansQuery = query(collection(db, plansPath), where('ownerId', '==', uid));
      unsubStudyPlans = onSnapshot(
        plansQuery,
        (snapshot) => {
          const loaded: StudyPlanTask[] = snapshot.docs.map((d) => {
            const data = d.data();
            const updatedTs =
              data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                ? data.updatedAt.toMillis()
                : Date.now();
            return {
              id: d.id,
              goalTitle: String(data.goalTitle || 'Study Goal'),
              subject: String(data.subject || 'General'),
              chapterTopic: String(data.chapterTopic || 'Topic'),
              dueDate: String(data.dueDate || new Date().toISOString().slice(0, 10)),
              estimatedMinutes: Number(data.estimatedMinutes || 30),
              loggedMinutes: Number(data.loggedMinutes || 0),
              completed: Boolean(data.completed),
              notes: String(data.notes || ''),
              updatedAt: updatedTs,
            };
          });
          setCloudStudyPlans(loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, plansPath);
        }
      );

      // Subscribe to Exam Countdowns
      const examsPath = `users/${uid}/studyExams`;
      const examsQuery = query(collection(db, examsPath), where('ownerId', '==', uid));
      unsubStudyExams = onSnapshot(
        examsQuery,
        (snapshot) => {
          const loaded: StudyExamItem[] = snapshot.docs.map((d) => {
            const data = d.data();
            const updatedTs =
              data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                ? data.updatedAt.toMillis()
                : Date.now();
            return {
              id: d.id,
              examName: String(data.examName || 'Exam'),
              subject: String(data.subject || 'Subject'),
              examDateTime: String(data.examDateTime || `${new Date().toISOString().slice(0, 10)}T09:00`),
              milestones: Array.isArray(data.milestones) ? data.milestones : [],
              notes: String(data.notes || ''),
              updatedAt: updatedTs,
            };
          });
          setCloudStudyExams(loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, examsPath);
        }
      );

      // Subscribe to Rich Calendar Events
      const calendarEventsPath = `users/${uid}/calendarEvents`;
      const calendarEventsQuery = query(
        collection(db, calendarEventsPath),
        where('ownerId', '==', uid)
      );
      unsubCalendarEvents = onSnapshot(
        calendarEventsQuery,
        (snapshot) => {
          const loaded: CalendarEventRecord[] = snapshot.docs.map((d) => {
            const data = d.data();
            const updatedTs =
              data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                ? data.updatedAt.toMillis()
                : Date.now();
            return sanitizeCalendarEventRecord({
              id: d.id,
              title: String(data.title || 'Event'),
              dateKey: String(data.dateKey || new Date().toISOString().slice(0, 10)),
              startTime: String(data.startTime || ''),
              endTime: String(data.endTime || ''),
              reminderMinutes: Number(data.reminderMinutes ?? -1),
              category: (data.category || 'Personal') as CalendarEventCategory,
              notes: String(data.notes || ''),
              updatedAt: updatedTs,
            });
          });
          setCloudCalendarEvents(loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, calendarEventsPath);
        }
      );

      // Subscribe to Entertainment Progress
      const entStatePath = `users/${uid}/entertainmentState/progress`;
      const entStateRef = doc(db, 'users', uid, 'entertainmentState', 'progress');
      unsubEntertainmentProgress = onSnapshot(
        entStateRef,
        (snap) => {
          if (!snap.exists()) {
            setCloudEntertainmentProgress(null);
            return;
          }
          const data = snap.data();
          const updatedTs =
            data.updatedAt && typeof data.updatedAt.toMillis === 'function'
              ? data.updatedAt.toMillis()
              : Date.now();
          setCloudEntertainmentProgress(
            normalizeEntertainmentProgress({ ...data, updatedAt: updatedTs })
          );
        },
        (error) => {
          handleSnapshotError(error, OperationType.GET, entStatePath);
        }
      );

      // Subscribe to Custom Spin Wheels
      const wheelsPath = `users/${uid}/entertainmentWheels`;
      const wheelsQuery = query(collection(db, wheelsPath), where('ownerId', '==', uid));
      unsubEntertainmentWheels = onSnapshot(
        wheelsQuery,
        (snapshot) => {
          const loaded: CustomWheelRecord[] = snapshot.docs.map((d) => {
            const data = d.data();
            const updatedTs =
              data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                ? data.updatedAt.toMillis()
                : Date.now();
            return sanitizeCustomWheelRecord({
              id: d.id,
              title: String(data.title || 'Custom Wheel'),
              slices: Array.isArray(data.slices) ? data.slices : [],
              updatedAt: updatedTs,
            });
          });
          setCloudCustomWheels(loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, wheelsPath);
        }
      );

      // Subscribe to Shared Social Workspace Items
      const socialItemsPath = `users/${uid}/socialWorkspaceItems`;
      const socialItemsQuery = query(
        collection(db, socialItemsPath),
        where('ownerId', '==', uid)
      );
      unsubSocialWorkspace = onSnapshot(
        socialItemsQuery,
        (snapshot) => {
          const loaded: SocialWorkspaceItem[] = snapshot.docs
            .map((d) => {
              const data = d.data();
              const createdTs =
                data.createdAt && typeof data.createdAt.toMillis === 'function'
                  ? data.createdAt.toMillis()
                  : Date.now();
              const updatedTs =
                data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                  ? data.updatedAt.toMillis()
                  : createdTs;
              return sanitizeSocialWorkspaceItem({
                id: d.id,
                kind: data.kind,
                platform: data.platform,
                toolId: data.toolId,
                title: data.title,
                folder: data.folder,
                content: data.content,
                tags: Array.isArray(data.tags) ? data.tags : [],
                favorite: Boolean(data.favorite),
                createdAt: createdTs,
                updatedAt: updatedTs,
              });
            })
            .sort((a, b) => b.updatedAt - a.updatedAt);
          setCloudSocialItems(loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, socialItemsPath);
        }
      );

      // Subscribe to Social Content Calendar Posts
      const socialCalPath = `users/${uid}/socialCalendarPosts`;
      const socialCalQuery = query(
        collection(db, socialCalPath),
        where('ownerId', '==', uid)
      );
      unsubSocialCalendar = onSnapshot(
        socialCalQuery,
        (snapshot) => {
          const loaded: SocialCalendarPost[] = snapshot.docs
            .map((d) => {
              const data = d.data();
              const createdTs =
                data.createdAt && typeof data.createdAt.toMillis === 'function'
                  ? data.createdAt.toMillis()
                  : Date.now();
              const updatedTs =
                data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                  ? data.updatedAt.toMillis()
                  : createdTs;
              return sanitizeSocialCalendarPost({
                id: d.id,
                title: data.title,
                description: data.description,
                platform: data.platform,
                contentType: data.contentType,
                dateKey: data.dateKey,
                time: data.time,
                status: data.status,
                folder: data.folder,
                notes: data.notes,
                createdAt: createdTs,
                updatedAt: updatedTs,
              });
            })
            .sort((a, b) => `${a.dateKey}${a.time}`.localeCompare(`${b.dateKey}${b.time}`));
          setCloudSocialCalendar(loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, socialCalPath);
        }
      );

      // Subscribe to Career & Productivity Items
      const careerPath = `users/${uid}/careerItems`;
      const careerQuery = query(collection(db, careerPath), where('ownerId', '==', uid));
      unsubCareerItems = onSnapshot(
        careerQuery,
        (snapshot) => {
          const loaded: CareerRecordEnvelope[] = snapshot.docs
            .map((d) => {
              const data = d.data();
              const createdTs =
                data.createdAt && typeof data.createdAt.toMillis === 'function'
                  ? data.createdAt.toMillis()
                  : Date.now();
              const updatedTs =
                data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                  ? data.updatedAt.toMillis()
                  : createdTs;
              return sanitizeCareerEnvelope({
                id: d.id,
                toolType: data.toolType,
                title: data.title,
                status: data.status,
                dateKey: data.dateKey,
                progress: data.progress,
                payloadJson: data.payloadJson,
                createdAt: createdTs,
                updatedAt: updatedTs,
              });
            })
            .sort((a, b) => b.updatedAt - a.updatedAt);
          setCloudCareerItems(loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, careerPath);
        }
      );

      // Subscribe to Personalized Dashboard Preferences
      const dashPrefsPath = `users/${uid}/dashboardPrefs/default`;
      const dashPrefsRef = doc(db, 'users', uid, 'dashboardPrefs', 'default');
      unsubDashboardPrefs = onSnapshot(
        dashPrefsRef,
        (snap) => {
          if (!snap.exists()) {
            setCloudDashboardPrefs(null);
            return;
          }
          const data = snap.data();
          const updatedTs =
            data.updatedAt && typeof data.updatedAt.toMillis === 'function'
              ? data.updatedAt.toMillis()
              : Date.now();
          const normalized = sanitizeDashboardPreferences({ ...data, updatedAt: updatedTs });
          setCloudDashboardPrefs(normalized);
          writeLocalDashboardPrefs(normalized);
        },
        (error) => {
          handleSnapshotError(error, OperationType.GET, dashPrefsPath);
        }
      );

      // Subscribe to LifeHub AI Assistant Conversations
      const aiConvPath = `users/${uid}/aiConversations`;
      const aiConvQuery = query(collection(db, aiConvPath), where('ownerId', '==', uid));
      unsubAiConversations = onSnapshot(
        aiConvQuery,
        (snapshot) => {
          const loaded = snapshot.docs
            .map((d) => {
              const data = d.data();
              const createdTs =
                data.createdAt && typeof data.createdAt.toMillis === 'function'
                  ? data.createdAt.toMillis()
                  : Date.now();
              const updatedTs =
                data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                  ? data.updatedAt.toMillis()
                  : createdTs;
              return sanitizeAIConversation({
                id: d.id,
                title: data.title,
                categoryFocus: data.categoryFocus,
                messagesJson: data.messagesJson,
                createdAt: createdTs,
                updatedAt: updatedTs,
              });
            })
            .filter((c): c is AIConversation => c !== null)
            .sort((a, b) => b.updatedAt - a.updatedAt);
          setCloudAiConversations(loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, aiConvPath);
        }
      );

      // Subscribe to Notification Centre items & settings, and bind cloud write handlers
      registerCloudHandlers({
        saveNotification: async (item) => {
          const cleanId = sanitizeId(item.id);
          const nPath = `users/${uid}/notifications/${cleanId}`;
          try {
            await setDoc(doc(db, 'users', uid, 'notifications', cleanId), {
              ownerId: uid,
              ...buildFirestoreNotificationPayload(item),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            logFirestoreSyncError(err, OperationType.CREATE, nPath, 'Notifications');
          }
        },
        markRead: async (id) => {
          const cleanId = sanitizeId(id);
          const nPath = `users/${uid}/notifications/${cleanId}`;
          try {
            const ref = doc(db, 'users', uid, 'notifications', cleanId);
            const snap = await getDoc(ref);
            if (snap.exists()) {
              await updateDoc(ref, { read: true, updatedAt: serverTimestamp() });
            }
          } catch (err) {
            logFirestoreSyncError(err, OperationType.UPDATE, nPath, 'Notifications');
          }
        },
        markAllRead: async (ids) => {
          for (const rawId of ids.slice(0, 50)) {
            const cleanId = sanitizeId(rawId);
            const ref = doc(db, 'users', uid, 'notifications', cleanId);
            try {
              const snap = await getDoc(ref);
              if (snap.exists()) {
                await updateDoc(ref, { read: true, updatedAt: serverTimestamp() });
              }
            } catch (err) {
              logFirestoreSyncError(err, OperationType.UPDATE, `users/${uid}/notifications/${cleanId}`, 'Notifications');
            }
          }
        },
        deleteNotification: async (id) => {
          const cleanId = sanitizeId(id);
          try {
            await deleteDoc(doc(db, 'users', uid, 'notifications', cleanId));
          } catch (err) {
            logFirestoreSyncError(err, OperationType.DELETE, `users/${uid}/notifications/${cleanId}`, 'Notifications');
          }
        },
        clearAll: async (ids) => {
          for (const rawId of ids.slice(0, 50)) {
            const cleanId = sanitizeId(rawId);
            try {
              await deleteDoc(doc(db, 'users', uid, 'notifications', cleanId));
            } catch (err) {
              logFirestoreSyncError(err, OperationType.DELETE, `users/${uid}/notifications/${cleanId}`, 'Notifications');
            }
          }
        },
        saveSettings: async (nextSettings) => {
          const sPath = `users/${uid}/notificationSettings/default`;
          const payload = buildFirestoreNotificationSettingsPayload(nextSettings);
          try {
            const ref = doc(db, 'users', uid, 'notificationSettings', 'default');
            const snap = await getDoc(ref);
            if (snap.exists()) {
              await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
            } else {
              await setDoc(ref, {
                ownerId: uid,
                ...payload,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          } catch (err) {
            logFirestoreSyncError(err, OperationType.WRITE, sPath, 'NotificationSettings');
          }
        },
      });

      const notifPath = `users/${uid}/notifications`;
      const notifQuery = query(collection(db, notifPath), where('ownerId', '==', uid));
      unsubNotifications = onSnapshot(
        notifQuery,
        (snapshot) => {
          const loaded: AppNotification[] = snapshot.docs
            .map((d) => {
              const data = d.data();
              const createdTs =
                data.createdAt && typeof data.createdAt.toMillis === 'function'
                  ? data.createdAt.toMillis()
                  : Date.now();
              return {
                id: d.id,
                title: String(data.title || 'Notification'),
                message: String(data.message || ''),
                category: sanitizeNotificationCategory(data.category),
                type: (data.type === 'success' || data.type === 'warning' || data.type === 'error'
                  ? data.type
                  : 'info') as AppNotification['type'],
                createdAt: createdTs,
                read: Boolean(data.read),
                targetRoute: typeof data.targetRoute === 'string' && data.targetRoute ? data.targetRoute : undefined,
                actionLabel: typeof data.actionLabel === 'string' && data.actionLabel ? data.actionLabel : undefined,
                dedupKey: typeof data.dedupKey === 'string' && data.dedupKey ? data.dedupKey : undefined,
              };
            })
            .sort((a, b) => b.createdAt - a.createdAt);
          hydrateFromCloud(loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, notifPath);
        }
      );

      const notifSettingsPath = `users/${uid}/notificationSettings/default`;
      const notifSettingsRef = doc(db, 'users', uid, 'notificationSettings', 'default');
      unsubNotificationSettings = onSnapshot(
        notifSettingsRef,
        (snap) => {
          if (!snap.exists()) return;
          const data = snap.data();
          const updatedTs =
            data.updatedAt && typeof data.updatedAt.toMillis === 'function'
              ? data.updatedAt.toMillis()
              : Date.now();
          hydrateSettingsFromCloud(
            sanitizeNotificationSettings({
              ...DEFAULT_NOTIFICATION_SETTINGS,
              ...data,
              updatedAt: updatedTs,
            })
          );
        },
        (error) => {
          handleSnapshotError(error, OperationType.GET, notifSettingsPath);
        }
      );

      const supportPath = `users/${uid}/supportFeedback`;
      const supportQuery = query(collection(db, supportPath), where('ownerId', '==', uid));
      unsubSupportFeedback = onSnapshot(
        supportQuery,
        (snapshot) => {
          const loaded: SupportFeedbackRecord[] = snapshot.docs
            .map((d) => {
              const data = d.data();
              const createdTs =
                data.createdAt && typeof data.createdAt.toMillis === 'function'
                  ? data.createdAt.toMillis()
                  : Date.now();
              const rawKind = data.kind ?? data.category;
              const cat =
                rawKind === 'bug' ||
                rawKind === 'feature' ||
                rawKind === 'assistance' ||
                rawKind === 'feedback'
                  ? (rawKind as SupportFeedbackCategory)
                  : 'feedback';
              return {
                id: d.id,
                category: cat,
                subject: String(data.subject || 'Support Request'),
                message: String(data.message || ''),
                contactEmail:
                  typeof data.contactEmail === 'string' && data.contactEmail
                    ? data.contactEmail
                    : undefined,
                status: 'submitted' as const,
                createdAt: createdTs,
              };
            })
            .sort((a, b) => b.createdAt - a.createdAt);
          setCloudSupportFeedback(loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, supportPath);
        }
      );

      // Subscribe to Personal Workspace Folders
      const foldersPath = `users/${uid}/workspaceFolders`;
      const foldersQuery = query(collection(db, foldersPath), where('ownerId', '==', uid));
      unsubWorkspaceFolders = onSnapshot(
        foldersQuery,
        (snapshot) => {
          const loaded = snapshot.docs
            .map((d) => {
              const data = d.data();
              const createdTs =
                data.createdAt && typeof data.createdAt.toMillis === 'function'
                  ? data.createdAt.toMillis()
                  : Date.now();
              const updatedTs =
                data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                  ? data.updatedAt.toMillis()
                  : createdTs;
              return sanitizeWorkspaceFolder({
                id: d.id,
                name: data.name,
                description: data.description,
                accent: data.accent,
                itemKeys: Array.isArray(data.itemKeys) ? data.itemKeys : [],
                createdAt: createdTs,
                updatedAt: updatedTs,
              });
            })
            .filter((f): f is WorkspaceFolderRecord => f !== null)
            .sort((a, b) => b.updatedAt - a.updatedAt);
          setCloudWorkspaceFolders(loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, foldersPath);
        }
      );

      // Subscribe to Personal Workspace Cloud Files
      const wsFilesPath = `users/${uid}/workspaceFiles`;
      const wsFilesQuery = query(collection(db, wsFilesPath), where('ownerId', '==', uid));
      unsubWorkspaceFiles = onSnapshot(
        wsFilesQuery,
        (snapshot) => {
          const loaded = snapshot.docs
            .map((d) => {
              const data = d.data();
              const createdTs =
                data.createdAt && typeof data.createdAt.toMillis === 'function'
                  ? data.createdAt.toMillis()
                  : Date.now();
              const updatedTs =
                data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                  ? data.updatedAt.toMillis()
                  : createdTs;
              return sanitizeWorkspaceCloudFile({
                id: d.id,
                name: data.name,
                mimeType: data.mimeType,
                sizeBytes: data.sizeBytes,
                storagePath: data.storagePath,
                storageUrl: data.storageUrl,
                createdAt: createdTs,
                updatedAt: updatedTs,
              });
            })
            .filter((f): f is WorkspaceCloudFileRecord => f !== null)
            .sort((a, b) => b.updatedAt - a.updatedAt);
          setCloudWorkspaceFiles(loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, wsFilesPath);
        }
      );

      // Subscribe to Bookmarked AI Creations
      const aiCreationsPath = `users/${uid}/aiCreations`;
      const aiCreationsQuery = query(collection(db, aiCreationsPath), where('ownerId', '==', uid));
      unsubAiCreations = onSnapshot(
        aiCreationsQuery,
        (snapshot) => {
          const loaded = snapshot.docs
            .map((d) => {
              const data = d.data();
              const createdTs =
                data.createdAt && typeof data.createdAt.toMillis === 'function'
                  ? data.createdAt.toMillis()
                  : Date.now();
              const updatedTs =
                data.updatedAt && typeof data.updatedAt.toMillis === 'function'
                  ? data.updatedAt.toMillis()
                  : createdTs;
              return sanitizeSavedAiCreation({
                id: d.id,
                title: data.title,
                prompt: data.prompt,
                content: data.content,
                categoryFocus: data.categoryFocus,
                sourceConvId: data.sourceConvId,
                favorite: Boolean(data.favorite),
                createdAt: createdTs,
                updatedAt: updatedTs,
              });
            })
            .filter((c): c is SavedAiCreationRecord => c !== null)
            .sort((a, b) => b.updatedAt - a.updatedAt);
          setCloudAiCreations(loaded);
        },
        (error) => {
          handleSnapshotError(error, OperationType.LIST, aiCreationsPath);
        }
      );
    });

    return () => {
      activeSessionId += 1;
      clearRetryTimer();
      cloudConnectedRef.current = false;
      unsubAuth();
      registerCloudHandlers(null);
      if (unsubProfile) unsubProfile();
      if (unsubNotes) unsubNotes();
      if (unsubDecks) unsubDecks();
      if (unsubWallpapers) unsubWallpapers();
      if (unsubInventory) unsubInventory();
      if (unsubExpenses) unsubExpenses();
      if (unsubDocHistory) unsubDocHistory();
      if (unsubGraphicDesigns) unsubGraphicDesigns();
      if (unsubWritingDocs) unsubWritingDocs();
      if (unsubWritingVocab) unsubWritingVocab();
      if (unsubStudyProgress) unsubStudyProgress();
      if (unsubStudyQuizzes) unsubStudyQuizzes();
      if (unsubStudyTimetable) unsubStudyTimetable();
      if (unsubStudyPlans) unsubStudyPlans();
      if (unsubStudyExams) unsubStudyExams();
      if (unsubCalendarEvents) unsubCalendarEvents();
      if (unsubEntertainmentProgress) unsubEntertainmentProgress();
      if (unsubEntertainmentWheels) unsubEntertainmentWheels();
      if (unsubTriviaLeaderboard) unsubTriviaLeaderboard();
      if (unsubSocialWorkspace) unsubSocialWorkspace();
      if (unsubSocialCalendar) unsubSocialCalendar();
      if (unsubCareerItems) unsubCareerItems();
      if (unsubDashboardPrefs) unsubDashboardPrefs();
      if (unsubAiConversations) unsubAiConversations();
      if (unsubNotifications) unsubNotifications();
      if (unsubNotificationSettings) unsubNotificationSettings();
      if (unsubSupportFeedback) unsubSupportFeedback();
      if (unsubWorkspaceFolders) unsubWorkspaceFolders();
      if (unsubWorkspaceFiles) unsubWorkspaceFiles();
      if (unsubAiCreations) unsubAiCreations();
    };
  }, [authVerificationTick, hydrateFromCloud, hydrateSettingsFromCloud, registerCloudHandlers]);

  const signInWithGoogleRedirect = useCallback(async () => {
    if (authInProgressRef.current) return;
    authInProgressRef.current = true;
    setAuthBusy(true);
    setAuthError(null);
    setAuthCanRetryRedirect(false);
    try {
      await ensureAuthPersistence();
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      setAuthError(mapped.message);
      setAuthCanRetryRedirect(false);
      notify({
        title: 'Redirect Sign-In unavailable',
        message: mapped.message,
        type: 'error',
      });
    } finally {
      authInProgressRef.current = false;
      setAuthBusy(false);
    }
  }, [notify]);

  const signInWithGoogle = useCallback(async () => {
    if (authInProgressRef.current) return;
    authInProgressRef.current = true;
    setAuthBusy(true);
    setAuthError(null);
    setAuthCanRetryRedirect(false);

    try {
      await ensureAuthPersistence();
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        notify({
          title: 'Signed in with Google',
          message: `Synced workspace as ${cred.user.displayName || cred.user.email || 'User'}.`,
          type: 'success',
        });
      }
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      if (
        (mapped.code === 'auth/popup-blocked' ||
          mapped.code === 'auth/operation-not-supported-in-environment') &&
        isLikelyMobileBrowser()
      ) {
        authInProgressRef.current = false;
        setAuthBusy(false);
        await signInWithGoogleRedirect();
        return;
      }
      setAuthError(mapped.message);
      setAuthCanRetryRedirect(mapped.canRetryWithRedirect);
      notify({
        title: 'Google Sign-In issue',
        message: mapped.message,
        type: 'warning',
      });
    } finally {
      authInProgressRef.current = false;
      setAuthBusy(false);
    }
  }, [notify, signInWithGoogleRedirect]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      if (authInProgressRef.current) return false;
      const trimmedEmail = email.trim();
      if (!trimmedEmail || !password) {
        setAuthError('Please enter both your email address and password.');
        return false;
      }
      authInProgressRef.current = true;
      setAuthBusy(true);
      setAuthError(null);
      setAuthCanRetryRedirect(false);
      try {
        await ensureAuthPersistence();
        const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
        if (cred.user) {
          notify({
            title: 'Signed in',
            message: cred.user.emailVerified
              ? `Synced workspace as ${cred.user.displayName || cred.user.email || 'User'}.`
              : `Signed in as ${cred.user.email}. Verify your email address in Profile -> Security to enable Cloud Sync.`,
            type: cred.user.emailVerified ? 'success' : 'info',
          });
        }
        return true;
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        setAuthError(mapped.message);
        setAuthCanRetryRedirect(false);
        return false;
      } finally {
        authInProgressRef.current = false;
        setAuthBusy(false);
      }
    },
    [notify]
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string, displayName?: string): Promise<boolean> => {
      if (authInProgressRef.current) return false;
      const trimmedEmail = email.trim();
      const trimmedName = (displayName || '').trim().slice(0, 80);
      if (!trimmedEmail) {
        setAuthError('Please enter a valid email address.');
        return false;
      }
      if (password.length < 6) {
        setAuthError('Password must be at least 6 characters long.');
        return false;
      }
      authInProgressRef.current = true;
      setAuthBusy(true);
      setAuthError(null);
      setAuthCanRetryRedirect(false);
      try {
        await ensureAuthPersistence();
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        if (trimmedName) {
          try {
            await updateProfile(cred.user, { displayName: trimmedName });
          } catch {
            // non-fatal if displayName update fails
          }
        }
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // user can resend later from Profile -> Security
        }
        notify({
          title: 'Account created',
          message: `Welcome to LifeHub! We sent a verification link to ${trimmedEmail} — verify your email to activate Cloud Sync.`,
          type: 'success',
        });
        return true;
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        setAuthError(mapped.message);
        setAuthCanRetryRedirect(false);
        return false;
      } finally {
        authInProgressRef.current = false;
        setAuthBusy(false);
      }
    },
    [notify]
  );

  const sendPasswordReset = useCallback(
    async (email: string): Promise<{ ok: boolean; message: string }> => {
      const trimmedEmail = email.trim();
      if (!trimmedEmail) {
        const msg = 'Enter your email address first so we can send a reset link.';
        setAuthError(msg);
        return { ok: false, message: msg };
      }
      setAuthBusy(true);
      setAuthError(null);
      setAuthCanRetryRedirect(false);
      try {
        await sendPasswordResetEmail(auth, trimmedEmail);
        const message = `If an account exists for ${trimmedEmail}, a password reset email has been sent. Check your inbox and spam folder.`;
        notify({
          title: 'Password reset sent',
          message,
          type: 'info',
        });
        return { ok: true, message };
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        setAuthError(mapped.message);
        return { ok: false, message: mapped.message };
      } finally {
        setAuthBusy(false);
      }
    },
    [notify]
  );

  const clearCloudCachedPersonalData = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEYS.cloudOwnerUid);
      localStorage.removeItem(STORAGE_KEYS.favorites);
      localStorage.removeItem(STORAGE_KEYS.recent);
      localStorage.removeItem(STORAGE_KEYS.searchHistory);
      localStorage.removeItem(STORAGE_KEYS.notes);
      localStorage.removeItem(STORAGE_KEYS.decks);
      localStorage.removeItem(STORAGE_KEYS.inventory);
      localStorage.removeItem(STORAGE_KEYS.expenses);
      localStorage.removeItem(STORAGE_KEYS.legacyExpenses);
      localStorage.removeItem(STORAGE_KEYS.syncQueue);
      localStorage.removeItem(STORAGE_KEYS.ownedShares);
    } catch {
      // ignore storage errors
    }
    favoritesRef.current = [];
    recentToolsRef.current = [];
    searchHistoryRef.current = [];
    syncQueueRef.current = [];
    setFavorites([]);
    setRecentTools([]);
    setSearchHistory([]);
    setCalendarNotes([]);
    setCustomDecks([]);
    setInventoryItems([]);
    setExpenseEntries([]);
    setSyncQueue([]);
    setPendingSyncCount(0);
    setLastSyncedAt(null);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('lifehub-shares-changed'));
    }
  }, []);

  const signOutUser = useCallback(async () => {
    if (authInProgressRef.current) return;
    setAuthError(null);
    setAuthCanRetryRedirect(false);
    try {
      const hadVerifiedCloud = Boolean(auth.currentUser?.emailVerified);
      await signOut(auth);
      if (hadVerifiedCloud) {
        clearCloudCachedPersonalData();
      }
      notify({
        title: 'Signed out',
        message: 'You are now using LifeHub in guest mode.',
        type: 'info',
      });
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      setAuthError(mapped.message);
    }
  }, [clearCloudCachedPersonalData, notify]);

  const setThemeMode = useCallback(
    (next: ThemeMode) => {
      themeRef.current = next;
      setTheme(next);
      if (user && user.emailVerified) {
        const path = `users/${user.uid}`;
        const userRef = doc(db, 'users', user.uid);
        getDoc(userRef)
          .then((snap) =>
            snap.exists()
              ? updateDoc(userRef, { theme: next, updatedAt: serverTimestamp() })
              : setDoc(userRef, {
                  uid: user.uid,
                  displayName: (user.displayName || 'LifeHub User').slice(0, 100),
                  theme: next,
                  favorites: favoritesRef.current.slice(0, 50),
                  recentTools: recentToolsRef.current.slice(0, 20),
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                })
          )
          .catch((err) => logFirestoreSyncError(err, OperationType.WRITE, path, 'Theme'));
      }
    },
    [user]
  );

  const toggleTheme = useCallback(() => {
    const currentlyDark =
      themeRef.current === 'system' ? systemPrefersDark : themeRef.current === 'dark';
    const next: ThemeMode = currentlyDark ? 'light' : 'dark';
    setThemeMode(next);
  }, [setThemeMode, systemPrefersDark]);

  const restoreDefaultAppearance = useCallback(() => {
    setThemeMode('dark');
    setAccentColor('blue-violet');
    setAppearance({ ...DEFAULT_APPEARANCE });
    notify({
      title: 'Default appearance restored',
      message: 'Restored official LifeHub Midnight Navy, Electric Blue, and Royal Violet styling.',
      category: 'features',
      type: 'info',
    });
  }, [notify, setAccentColor, setAppearance, setThemeMode]);

  const updateUserProfileDetails = useCallback(
    async (details: { displayName: string; fullName: string; bio: string }) => {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        return { ok: false, message: 'Sign in to update your profile.' };
      }
      const cleanDisplay = details.displayName.trim().slice(0, 100);
      const cleanFull = details.fullName.trim().slice(0, 100);
      const cleanBio = details.bio.trim().slice(0, 300);
      if (!cleanDisplay) {
        return { ok: false, message: 'Display name cannot be empty.' };
      }
      try {
        await updateProfile(currentUser, { displayName: cleanDisplay });
        if (currentUser.emailVerified) {
          const userRef = doc(db, 'users', currentUser.uid);
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            await updateDoc(userRef, {
              displayName: cleanDisplay,
              fullName: cleanFull,
              bio: cleanBio,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(userRef, {
              uid: currentUser.uid,
              displayName: cleanDisplay,
              fullName: cleanFull,
              bio: cleanBio,
              photoURL:
                currentUser.photoURL && currentUser.photoURL.startsWith('https://')
                  ? currentUser.photoURL.slice(0, 1000)
                  : '',
              theme: themeRef.current,
              accentColor,
              language,
              favorites: favoritesRef.current.slice(0, 50),
              recentTools: recentToolsRef.current.slice(0, 20),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }
        setUserProfile((prev) => ({
          ...prev,
          displayName: cleanDisplay,
          fullName: cleanFull,
          bio: cleanBio,
        }));
        notify({
          title: 'Profile updated',
          message: 'Your personal information has been saved.',
          category: 'account',
          type: 'success',
        });
        return { ok: true, message: 'Profile saved successfully.' };
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        return { ok: false, message: mapped.message };
      }
    },
    [accentColor, language, notify]
  );

  const uploadProfilePhoto = useCallback(
    async (file: File) => {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        return { ok: false, message: 'Sign in to upload a profile photo.' };
      }
      if (!file.type.startsWith('image/')) {
        return { ok: false, message: 'Please choose an image file (JPG, PNG, or WebP).' };
      }
      if (file.size > 10 * 1024 * 1024) {
        return { ok: false, message: 'Image must be smaller than 10 MB.' };
      }
      try {
        const blob = await new Promise<Blob>((resolve, reject) => {
          const img = new Image();
          const objectUrl = URL.createObjectURL(file);
          img.onload = () => {
            URL.revokeObjectURL(objectUrl);
            const size = 512;
            const canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              reject(new Error('Canvas context unavailable'));
              return;
            }
            const minSide = Math.min(img.width, img.height);
            const sx = (img.width - minSide) / 2;
            const sy = (img.height - minSide) / 2;
            ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
            canvas.toBlob(
              (result) => {
                if (result) resolve(result);
                else reject(new Error('Could not encode avatar image'));
              },
              'image/jpeg',
              0.86
            );
          };
          img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('Failed to load selected image'));
          };
          img.src = objectUrl;
        });

        const avatarRef = storageRef(storage, `users/${currentUser.uid}/profile/avatar.jpg`);
        await uploadBytes(avatarRef, blob, { contentType: 'image/jpeg' });
        const downloadUrl = await getDownloadURL(avatarRef);
        await updateProfile(currentUser, { photoURL: downloadUrl });
        if (currentUser.emailVerified) {
          const userRef = doc(db, 'users', currentUser.uid);
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            await updateDoc(userRef, {
              photoURL: downloadUrl.slice(0, 1000),
              updatedAt: serverTimestamp(),
            });
          }
        }
        setUserProfile((prev) => ({ ...prev, photoURL: downloadUrl }));
        notify({
          title: 'Profile photo updated',
          message: 'Your new avatar is saved to your LifeHub account.',
          category: 'account',
          type: 'success',
        });
        return { ok: true, message: 'Profile photo updated.' };
      } catch (err) {
        return { ok: false, message: mapFirebaseStorageError(err, 'avatar') };
      }
    },
    [notify]
  );

  const removeProfilePhoto = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      return { ok: false, message: 'Sign in to modify your profile photo.' };
    }
    try {
      await updateProfile(currentUser, { photoURL: '' });
      try {
        await deleteObject(storageRef(storage, `users/${currentUser.uid}/profile/avatar.jpg`));
      } catch {
        // Ignore if no custom uploaded file exists in storage
      }
      if (currentUser.emailVerified) {
        const userRef = doc(db, 'users', currentUser.uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          await updateDoc(userRef, { photoURL: '', updatedAt: serverTimestamp() });
        }
      }
      setUserProfile((prev) => ({ ...prev, photoURL: '' }));
      notify({
        title: 'Profile photo removed',
        message: 'Reverted to your default LifeHub initials avatar.',
        category: 'account',
        type: 'info',
      });
      return { ok: true, message: 'Profile photo removed.' };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Could not remove profile photo.',
      };
    }
  }, [notify]);

  const changeUserPassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const currentUser = auth.currentUser;
      if (!currentUser || !currentUser.email) {
        return { ok: false, message: 'Sign in with an email/password account first.' };
      }
      const hasPasswordProvider = currentUser.providerData.some(
        (p) => p.providerId === 'password'
      );
      if (!hasPasswordProvider) {
        return {
          ok: false,
          message:
            'Your account signs in via Google. Manage your password directly inside your Google Account security settings.',
        };
      }
      if (newPassword.length < 6) {
        return { ok: false, message: 'New password must be at least 6 characters.' };
      }
      try {
        const cred = EmailAuthProvider.credential(currentUser.email, currentPassword);
        await reauthenticateWithCredential(currentUser, cred);
        await updatePassword(currentUser, newPassword);
        notify({
          title: 'Password updated',
          message: 'Your account password was changed successfully.',
          category: 'security',
          type: 'success',
        });
        return { ok: true, message: 'Password updated successfully.' };
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        return { ok: false, message: mapped.message };
      }
    },
    [notify]
  );

  const resendVerificationEmail = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      return { ok: false, message: 'Sign in first to verify your email address.' };
    }
    if (currentUser.emailVerified) {
      return { ok: true, message: 'Your email address is already verified.' };
    }
    try {
      await sendEmailVerification(currentUser);
      notify({
        title: 'Verification email sent',
        message: `Check ${currentUser.email || 'your inbox'} for the verification link.`,
        category: 'security',
        type: 'success',
      });
      return { ok: true, message: 'Verification email sent. Check your inbox.' };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      return { ok: false, message: mapped.message };
    }
  }, [notify]);

  const refreshVerificationStatus = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      return { verified: false, message: 'Sign in first to check your verification status.' };
    }
    try {
      await currentUser.reload();
      const refreshed = auth.currentUser;
      if (refreshed?.emailVerified) {
        await refreshed.getIdToken(true);
        setUser(refreshed);
        setAuthVerificationTick((v) => v + 1);
        notify({
          title: 'Email verified',
          message: 'Cloud Sync and Firebase Storage are now active for your account.',
          category: 'security',
          type: 'success',
        });
        return {
          verified: true,
          message: 'Email verified! Cloud Sync and Cloud Storage are now active.',
        };
      }
      return {
        verified: false,
        message: 'Email is still pending verification. Open the link in your inbox, then tap Refresh Status.',
      };
    } catch (err) {
      const mapped = mapFirebaseAuthError(err);
      return { verified: false, message: mapped.message };
    }
  }, [notify]);

  useEffect(() => {
    if (!user || user.emailVerified || typeof window === 'undefined') return;
    let checking = false;
    const handleFocusCheck = async () => {
      if (checking) return;
      const currentUser = auth.currentUser;
      if (!currentUser || currentUser.emailVerified) return;
      checking = true;
      try {
        await currentUser.reload();
        const refreshed = auth.currentUser;
        if (refreshed?.emailVerified) {
          await refreshed.getIdToken(true);
          setUser(refreshed);
          setAuthVerificationTick((v) => v + 1);
          notify({
            title: 'Email verified',
            message: 'Your email verification was detected and Cloud Sync is now active.',
            category: 'security',
            type: 'success',
          });
        }
      } catch {
        // Ignore transient offline focus check errors
      } finally {
        checking = false;
      }
    };
    window.addEventListener('focus', handleFocusCheck);
    return () => window.removeEventListener('focus', handleFocusCheck);
  }, [notify, user]);

  const deleteUserAccount = useCallback(
    async (currentPassword?: string) => {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        return { ok: false, message: 'No authenticated account found.' };
      }
      const uid = currentUser.uid;
      try {
        const hasPasswordProvider = currentUser.providerData.some(
          (p) => p.providerId === 'password'
        );
        if (hasPasswordProvider && currentUser.email && currentPassword) {
          const cred = EmailAuthProvider.credential(currentUser.email, currentPassword);
          await reauthenticateWithCredential(currentUser, cred);
        } else if (currentUser.providerData.some((p) => p.providerId === 'google.com')) {
          await reauthenticateWithPopup(currentUser, googleProvider);
        }

        try {
          await deleteObject(storageRef(storage, `users/${uid}/profile/avatar.jpg`));
        } catch {
          // Ignore missing avatar file
        }

        if (currentUser.emailVerified) {
          for (const subCol of ['expenseEntries', 'inventoryItems', 'calendarNotes']) {
            try {
              const subSnap = await getDocs(
                query(collection(db, `users/${uid}/${subCol}`), where('ownerId', '==', uid))
              );
              for (const subDoc of subSnap.docs) {
                await deleteDoc(subDoc.ref);
              }
            } catch (err) {
              logFirestoreSyncError(err, OperationType.DELETE, `users/${uid}/${subCol}`, 'DeleteAccount');
            }
          }
          try {
            await deleteDoc(doc(db, 'users', uid));
          } catch (err) {
            logFirestoreSyncError(err, OperationType.DELETE, `users/${uid}`, 'DeleteAccount');
          }
        }

        await deleteUser(currentUser);
        clearCloudCachedPersonalData();
        setUserProfile({ displayName: '', fullName: '', bio: '', photoURL: '' });
        notify({
          title: 'Account deleted',
          message: 'Your LifeHub account has been permanently deleted.',
          category: 'security',
          type: 'info',
        });
        return { ok: true, message: 'Account permanently deleted.' };
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        return { ok: false, message: mapped.message };
      }
    },
    [clearCloudCachedPersonalData, notify]
  );

  const toggleFavorite = useCallback(
    (toolId: string) => {
      const cleanId = sanitizeId(toolId);
      const prev = dedupeIds(favoritesRef.current, 50);
      const exists = prev.includes(cleanId);
      const added = !exists;
      const next = exists
        ? prev.filter((id) => id !== cleanId)
        : dedupeIds([cleanId, ...prev], 50);
      favoritesRef.current = next;
      setFavorites(next);
      writeLocalJson(STORAGE_KEYS.favorites, next);
      if (user && user.emailVerified) {
        const path = `users/${user.uid}`;
        const userRef = doc(db, 'users', user.uid);
        getDoc(userRef)
          .then((snap) =>
            snap.exists()
              ? updateDoc(userRef, { favorites: next, updatedAt: serverTimestamp() })
              : setDoc(userRef, {
                  uid: user.uid,
                  displayName: (user.displayName || 'LifeHub User').slice(0, 100),
                  theme: themeRef.current,
                  favorites: next,
                  recentTools: recentToolsRef.current.slice(0, 20),
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                })
          )
          .catch((err) => logFirestoreSyncError(err, OperationType.WRITE, path, 'Favorites'));
      }
      notify({
        title: added ? 'Saved to Favourites' : 'Removed from Favourites',
        message: added
          ? user
            ? 'Pinned to your Favourites and synced across devices.'
            : 'Pinned to your local browser Favourites.'
          : 'Tool removed from your Favourites list.',
        type: 'info',
        silentToast: true,
      });
    },
    [notify, user]
  );

  const togglePinnedTool = useCallback(
    (toolId: string) => {
      const cleanId = sanitizeId(toolId);
      const prev = pinnedToolsRef.current;
      const exists = prev.includes(cleanId);
      const next = exists
        ? prev.filter((id) => id !== cleanId)
        : [cleanId, ...prev].slice(0, 8);
      pinnedToolsRef.current = next;
      setPinnedTools(next);
      writeLocalJson(STORAGE_KEYS.pinned, next);
      notify({
        title: exists ? 'Removed from Quick Dock' : 'Pinned to Quick Dock',
        message: exists
          ? 'Tool removed from your Homepage Quick Dock.'
          : 'Tool pinned for 1-click access on Home.',
        type: 'info',
        silentToast: true,
      });
    },
    [notify]
  );

  const updateDashboardPrefs = useCallback(
    async (updater: (prev: DashboardPreferences) => DashboardPreferences) => {
      const next = sanitizeDashboardPreferences({
        ...updater(dashboardPrefsRef.current),
        updatedAt: Date.now(),
      });
      dashboardPrefsRef.current = next;
      setLocalDashboardPrefs(next);
      writeLocalDashboardPrefs(next);

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/dashboardPrefs/default`;
        const payload = buildFirestoreDashboardPrefsPayload(next);
        try {
          const ref = doc(db, 'users', user.uid, 'dashboardPrefs', 'default');
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          setCloudDashboardPrefs(next);
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'DashboardPrefs');
        }
      }
    },
    [user]
  );

  const restoreDefaultDashboard = useCallback(async () => {
    await updateDashboardPrefs((prev) => ({
      ...DEFAULT_DASHBOARD_PREFERENCES,
      toolUsageCounts: prev.toolUsageCounts,
    }));
    notify({
      title: 'Dashboard restored',
      message: 'Homepage sections, categories, and card layout have been reset to defaults.',
      category: 'features',
      type: 'info',
      targetRoute: '#home',
      actionLabel: 'View Dashboard',
    });
  }, [notify, updateDashboardPrefs]);

  const toggleSectionVisibility = useCallback(
    async (sectionId: DashboardSectionId) => {
      await updateDashboardPrefs((prev) => {
        const hidden = prev.hiddenSections.includes(sectionId)
          ? prev.hiddenSections.filter((s) => s !== sectionId)
          : [...prev.hiddenSections, sectionId];
        return { ...prev, hiddenSections: hidden };
      });
    },
    [updateDashboardPrefs]
  );

  const moveSectionOrder = useCallback(
    async (sectionId: DashboardSectionId, direction: 'up' | 'down') => {
      await updateDashboardPrefs((prev) => {
        const order = [...prev.sectionOrder];
        const idx = order.indexOf(sectionId);
        if (idx === -1) return prev;
        const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= order.length) return prev;
        [order[idx], order[swapIdx]] = [order[swapIdx], order[idx]];
        return { ...prev, sectionOrder: order };
      });
    },
    [updateDashboardPrefs]
  );

  const toggleCategoryVisibility = useCallback(
    async (categoryId: CategoryId) => {
      await updateDashboardPrefs((prev) => {
        const hidden = prev.hiddenCategories.includes(categoryId)
          ? prev.hiddenCategories.filter((c) => c !== categoryId)
          : [...prev.hiddenCategories, categoryId];
        return { ...prev, hiddenCategories: hidden };
      });
    },
    [updateDashboardPrefs]
  );

  const toggleQuickAccessTool = useCallback(
    async (toolId: string) => {
      const cleanId = sanitizeId(toolId);
      await updateDashboardPrefs((prev) => {
        const exists = prev.quickAccessTools.includes(cleanId);
        const nextQuick = exists
          ? prev.quickAccessTools.filter((id) => id !== cleanId)
          : [cleanId, ...prev.quickAccessTools].slice(0, 24);
        return { ...prev, quickAccessTools: nextQuick };
      });
    },
    [updateDashboardPrefs]
  );

  const moveFavoriteOrder = useCallback(
    async (toolId: string, direction: 'up' | 'down') => {
      const cleanId = sanitizeId(toolId);
      await updateDashboardPrefs((prev) => {
        const currentFavs = favoritesRef.current;
        const base = [
          ...prev.favoriteOrder.filter((id) => currentFavs.includes(id)),
          ...currentFavs.filter((id) => !prev.favoriteOrder.includes(id)),
        ];
        const idx = base.indexOf(cleanId);
        if (idx === -1) return prev;
        const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= base.length) return prev;
        [base[idx], base[swapIdx]] = [base[swapIdx], base[idx]];
        return { ...prev, favoriteOrder: base };
      });
    },
    [updateDashboardPrefs]
  );

  const toggleInterestCategory = useCallback(
    async (categoryId: CategoryId) => {
      await updateDashboardPrefs((prev) => {
        const exists = prev.interestCategories.includes(categoryId);
        const nextInterests = exists
          ? prev.interestCategories.filter((c) => c !== categoryId)
          : [...prev.interestCategories, categoryId].slice(0, 15);
        return { ...prev, interestCategories: nextInterests };
      });
    },
    [updateDashboardPrefs]
  );

  const setDashboardCardLayout = useCallback(
    async (layout: CardLayoutMode) => {
      await updateDashboardPrefs((prev) => ({ ...prev, cardLayout: layout }));
    },
    [updateDashboardPrefs]
  );

  const recordToolUsage = useCallback(
    (toolId: string) => {
      const cleanId = sanitizeId(toolId);
      const prev = recentToolsRef.current;
      const next = [cleanId, ...prev.filter((id) => id !== cleanId)].slice(0, 20);
      recentToolsRef.current = next;
      setRecentTools(next);
      writeLocalJson(STORAGE_KEYS.recent, next);

      // Update usage counts in dashboardPrefs for honest activity-driven recommendations
      void updateDashboardPrefs((cur) => ({
        ...cur,
        toolUsageCounts: {
          ...cur.toolUsageCounts,
          [cleanId]: (cur.toolUsageCounts[cleanId] ?? 0) + 1,
        },
      }));

      if (user && user.emailVerified) {
        const path = `users/${user.uid}`;
        const userRef = doc(db, 'users', user.uid);
        getDoc(userRef)
          .then((snap) =>
            snap.exists()
              ? updateDoc(userRef, { recentTools: next, updatedAt: serverTimestamp() })
              : setDoc(userRef, {
                  uid: user.uid,
                  displayName: (user.displayName || 'LifeHub User').slice(0, 100),
                  theme: themeRef.current,
                  favorites: favoritesRef.current.slice(0, 50),
                  recentTools: next,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                })
          )
          .catch((err) => logFirestoreSyncError(err, OperationType.WRITE, path, 'RecentTools'));
      }
    },
    [updateDashboardPrefs, user]
  );

  const removeRecentTool = useCallback(
    async (toolId: string) => {
      const cleanId = sanitizeId(toolId);
      const next = recentToolsRef.current.filter((id) => id !== cleanId);
      recentToolsRef.current = next;
      setRecentTools(next);
      writeLocalJson(STORAGE_KEYS.recent, next);
      if (user && user.emailVerified) {
        const path = `users/${user.uid}`;
        const userRef = doc(db, 'users', user.uid);
        try {
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            await updateDoc(userRef, { recentTools: next, updatedAt: serverTimestamp() });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'RemoveRecent');
        }
      }
    },
    [user]
  );

  const clearRecentTools = useCallback(async () => {
    recentToolsRef.current = [];
    setRecentTools([]);
    writeLocalJson(STORAGE_KEYS.recent, []);
    if (user && user.emailVerified) {
      const path = `users/${user.uid}`;
      const userRef = doc(db, 'users', user.uid);
      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          await updateDoc(userRef, { recentTools: [], updatedAt: serverTimestamp() });
        }
      } catch (err) {
        logFirestoreSyncError(err, OperationType.WRITE, path, 'ClearRecent');
      }
    }
    notify({
      title: 'Recent history cleared',
      message: 'Your recently used tools history has been cleared.',
      category: 'security',
      type: 'info',
    });
  }, [notify, user]);

  const recordSearchQuery = useCallback(
    (queryText: string) => {
      const trimmed = queryText.trim().slice(0, 100);
      if (trimmed.length < 2) return;
      const lower = trimmed.toLowerCase();
      const prev = searchHistoryRef.current;
      const next = [trimmed, ...prev.filter((item) => item.toLowerCase() !== lower)].slice(0, 15);
      searchHistoryRef.current = next;
      setSearchHistory(next);
      writeLocalJson(STORAGE_KEYS.searchHistory, next);

      if (user && user.emailVerified) {
        const path = `users/${user.uid}`;
        const userRef = doc(db, 'users', user.uid);
        getDoc(userRef)
          .then((snap) =>
            snap.exists()
              ? updateDoc(userRef, { searchHistory: next, updatedAt: serverTimestamp() })
              : null
          )
          .catch((err) => logFirestoreSyncError(err, OperationType.WRITE, path, 'SearchHistory'));
      }
    },
    [user]
  );

  const removeSearchHistoryItem = useCallback(
    async (queryText: string) => {
      const lower = queryText.trim().toLowerCase();
      const next = searchHistoryRef.current.filter((item) => item.toLowerCase() !== lower);
      searchHistoryRef.current = next;
      setSearchHistory(next);
      writeLocalJson(STORAGE_KEYS.searchHistory, next);

      if (user && user.emailVerified) {
        const path = `users/${user.uid}`;
        const userRef = doc(db, 'users', user.uid);
        try {
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            await updateDoc(userRef, { searchHistory: next, updatedAt: serverTimestamp() });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'RemoveSearchHistory');
        }
      }
    },
    [user]
  );

  const clearSearchHistory = useCallback(async () => {
    searchHistoryRef.current = [];
    setSearchHistory([]);
    writeLocalJson(STORAGE_KEYS.searchHistory, []);

    if (user && user.emailVerified) {
      const path = `users/${user.uid}`;
      const userRef = doc(db, 'users', user.uid);
      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          await updateDoc(userRef, { searchHistory: [], updatedAt: serverTimestamp() });
        }
      } catch (err) {
        logFirestoreSyncError(err, OperationType.WRITE, path, 'ClearSearchHistory');
      }
    }
  }, [user]);

  const addCalendarNote = useCallback(
    async (dateKey: string, text: string) => {
      const trimmed = text.trim().slice(0, 300);
      if (!trimmed || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return;
      const noteId = sanitizeId(`note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/calendarNotes/${noteId}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'calendarNotes', noteId), {
            ownerId: user.uid,
            dateKey,
            text: trimmed,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          logFirestoreSyncError(err, OperationType.CREATE, path, 'CalendarNotes');
        }
      } else {
        setCalendarNotes((prev) => {
          const next = [{ id: noteId, dateKey, text: trimmed }, ...prev];
          writeLocalJson(STORAGE_KEYS.notes, next);
          return next;
        });
      }
    },
    [user]
  );

  const deleteCalendarNote = useCallback(
    async (noteId: string) => {
      const cleanId = sanitizeId(noteId);
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/calendarNotes/${cleanId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'calendarNotes', cleanId));
        } catch (err) {
          logFirestoreSyncError(err, OperationType.DELETE, path, 'CalendarNotes');
        }
      } else {
        setCalendarNotes((prev) => {
          const next = prev.filter((n) => n.id !== cleanId);
          writeLocalJson(STORAGE_KEYS.notes, next);
          return next;
        });
      }
    },
    [user]
  );

  const saveCalendarEvent = useCallback(
    async (event: Omit<CalendarEventRecord, 'updatedAt'>): Promise<CalendarEventRecord> => {
      const cleanId = sanitizeId(
        event.id || `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
      );
      const payload = buildFirestoreCalendarEventPayload({ ...event, id: cleanId });
      const normalized: CalendarEventRecord = sanitizeCalendarEventRecord({
        id: cleanId,
        ...payload,
        updatedAt: Date.now(),
      });

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/calendarEvents/${cleanId}`;
        try {
          const ref = doc(db, 'users', user.uid, 'calendarEvents', cleanId);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'CalendarEvents');
        }
      } else {
        setLocalCalendarEvents((prev) => {
          const next = [normalized, ...prev.filter((e) => e.id !== cleanId)];
          writeLocalCalendarEvents(next);
          return next;
        });
      }
      return normalized;
    },
    [user]
  );

  const deleteCalendarEvent = useCallback(
    async (eventId: string) => {
      const cleanId = sanitizeId(eventId);
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/calendarEvents/${cleanId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'calendarEvents', cleanId));
        } catch (err) {
          logFirestoreSyncError(err, OperationType.DELETE, path, 'CalendarEvents');
        }
      } else {
        setLocalCalendarEvents((prev) => {
          const next = prev.filter((e) => e.id !== cleanId);
          writeLocalCalendarEvents(next);
          return next;
        });
      }
    },
    [user]
  );

  const saveCustomDeck = useCallback(
    async (deck: FlashcardDeck) => {
      const cleanDeckId = sanitizeId(deck.id || `deck_${Date.now()}`);
      const cleanTitle = deck.title.trim().slice(0, 80) || 'Untitled Deck';
      const cleanSubject = (deck.subject || 'General').trim().slice(0, 40);
      const cleanFolder = (deck.folder || 'My Decks').trim().slice(0, 50);
      const cleanCards: FlashcardItem[] = deck.cards
        .slice(0, 50)
        .filter((c) => c.front.trim().length > 0 && c.back.trim().length > 0)
        .map((c) => ({
          id: sanitizeId(c.id),
          front: c.front.trim().slice(0, 300),
          back: c.back.trim().slice(0, 500),
          mastered: Boolean(c.mastered || c.status === 'learned'),
          status: c.status || (c.mastered ? 'learned' : 'new'),
          hasImage: Boolean(c.hasImage),
        }));

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/flashcardDecks/${cleanDeckId}`;
        try {
          const ref = doc(db, 'users', user.uid, 'flashcardDecks', cleanDeckId);
          const existingSnap = await getDoc(ref);
          if (existingSnap.exists()) {
            await updateDoc(ref, {
              title: cleanTitle,
              subject: cleanSubject,
              folder: cleanFolder,
              cards: cleanCards,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              title: cleanTitle,
              subject: cleanSubject,
              folder: cleanFolder,
              cards: cleanCards,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'Flashcards');
        }
      } else {
        setCustomDecks((prev) => {
          const exists = prev.some((d) => d.id === cleanDeckId);
          const updated: FlashcardDeck = {
            id: cleanDeckId,
            title: cleanTitle,
            subject: cleanSubject,
            folder: cleanFolder,
            cards: cleanCards,
          };
          const next = exists
            ? prev.map((d) => (d.id === cleanDeckId ? updated : d))
            : [updated, ...prev];
          writeLocalJson(STORAGE_KEYS.decks, next);
          return next;
        });
      }
    },
    [user]
  );

  const deleteCustomDeck = useCallback(
    async (deckId: string) => {
      const cleanId = sanitizeId(deckId);
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/flashcardDecks/${cleanId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'flashcardDecks', cleanId));
        } catch (err) {
          logFirestoreSyncError(err, OperationType.DELETE, path, 'Flashcards');
        }
      } else {
        setCustomDecks((prev) => {
          const next = prev.filter((d) => d.id !== cleanId);
          writeLocalJson(STORAGE_KEYS.decks, next);
          return next;
        });
      }
    },
    [user]
  );

  const saveWallpaperCreation = useCallback(
    async (creation: SavedWallpaperCreation): Promise<SavedWallpaperCreation> => {
      const cleanId = sanitizeId(creation.id || `wp_${Date.now()}`);
      const normalized: SavedWallpaperCreation = {
        ...creation,
        id: cleanId,
        title: (creation.title.trim() || 'Untitled Wallpaper').slice(0, 80),
        category: (creation.category.trim() || 'Abstract').slice(0, 40),
        updatedAt: Date.now(),
        hasCustomPhoto: Boolean(creation.design.photoDataUrl),
      };

      // Always save full fidelity copy locally in IndexedDB (supports custom uploaded photos)
      await putLocalWallpaperCreation(normalized);
      setLocalCreations((prev) => {
        const filtered = prev.filter((item) => item.id !== cleanId);
        return [normalized, ...filtered];
      });

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/wallpaperCreations/${cleanId}`;
        const payload = buildFirestoreWallpaperPayload(normalized);
        try {
          const ref = doc(db, 'users', user.uid, 'wallpaperCreations', cleanId);
          const existingSnap = await getDoc(ref);
          if (existingSnap.exists()) {
            await updateDoc(ref, {
              ...payload,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'Wallpapers');
        }
      }

      notify({
        title: 'Wallpaper saved',
        message: `"${normalized.title}" saved to My Creations${user ? ' & synced to your account' : ' locally'}.`,
        type: 'success',
      });

      return normalized;
    },
    [notify, user]
  );

  const deleteWallpaperCreation = useCallback(
    async (creationId: string) => {
      const cleanId = sanitizeId(creationId);
      await removeLocalWallpaperCreation(cleanId);
      setLocalCreations((prev) => prev.filter((item) => item.id !== cleanId));
      setCloudCreations((prev) => prev.filter((item) => item.id !== cleanId));

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/wallpaperCreations/${cleanId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'wallpaperCreations', cleanId));
        } catch (err) {
          logFirestoreSyncError(err, OperationType.DELETE, path, 'Wallpapers');
        }
      }

      notify({
        title: 'Creation deleted',
        message: 'Removed wallpaper design from My Creations.',
        type: 'info',
      });
    },
    [notify, user]
  );

  const saveInventoryItem = useCallback(
    async (item: Omit<InventoryItemRecord, 'updatedAt'>): Promise<InventoryItemRecord> => {
      const cleanId = sanitizeId(item.id || `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      const normalized: InventoryItemRecord = {
        id: cleanId,
        sku: (item.sku.trim() || `SKU-${cleanId.slice(-4).toUpperCase()}`).slice(0, 40),
        name: (item.name.trim() || 'Unnamed Product').slice(0, 120),
        category: (item.category.trim() || 'General').slice(0, 50),
        purchasePrice: Math.min(1000000000, Math.max(0, Number(item.purchasePrice) || 0)),
        sellingPrice: Math.min(1000000000, Math.max(0, Number(item.sellingPrice) || 0)),
        quantity: Math.min(10000000, Math.max(0, Math.round(Number(item.quantity) || 0))),
        lowStockThreshold: Math.min(10000000, Math.max(0, Math.round(Number(item.lowStockThreshold) || 0))),
        updatedAt: Date.now(),
      };

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/inventoryItems/${cleanId}`;
        try {
          const ref = doc(db, 'users', user.uid, 'inventoryItems', cleanId);
          const existingSnap = await getDoc(ref);
          const fields = {
            sku: normalized.sku,
            name: normalized.name,
            category: normalized.category,
            purchasePrice: normalized.purchasePrice,
            sellingPrice: normalized.sellingPrice,
            quantity: normalized.quantity,
            lowStockThreshold: normalized.lowStockThreshold,
            updatedAt: serverTimestamp(),
          };
          if (existingSnap.exists()) {
            await updateDoc(ref, fields);
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...fields,
              createdAt: serverTimestamp(),
            });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'Inventory');
        }
      } else {
        setInventoryItems((prev) => {
          const exists = prev.some((x) => x.id === cleanId);
          const next = exists
            ? prev.map((x) => (x.id === cleanId ? normalized : x))
            : [normalized, ...prev];
          writeLocalJson(STORAGE_KEYS.inventory, next);
          return next;
        });
      }

      return normalized;
    },
    [user]
  );

  const deleteInventoryItem = useCallback(
    async (itemId: string) => {
      const cleanId = sanitizeId(itemId);
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/inventoryItems/${cleanId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'inventoryItems', cleanId));
        } catch (err) {
          logFirestoreSyncError(err, OperationType.DELETE, path, 'Inventory');
        }
      } else {
        setInventoryItems((prev) => {
          const next = prev.filter((x) => x.id !== cleanId);
          writeLocalJson(STORAGE_KEYS.inventory, next);
          return next;
        });
      }
    },
    [user]
  );

  const saveExpenseEntry = useCallback(
    async (entry: Omit<ExpenseEntryRecord, 'updatedAt'>): Promise<ExpenseEntryRecord> => {
      const cleanId = sanitizeId(entry.id || `exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      const validCat = EXPENSE_CATEGORIES.includes(entry.category) ? entry.category : 'Other expenses';
      const validDate = /^\d{4}-\d{2}-\d{2}$/.test(entry.date)
        ? entry.date
        : new Date().toISOString().slice(0, 10);

      const normalized: ExpenseEntryRecord = {
        id: cleanId,
        date: validDate,
        category: validCat,
        description: (entry.description.trim() || 'Expense').slice(0, 200),
        amount: Math.min(1000000000, Math.max(0, Number(entry.amount) || 0)),
        paymentMethod: (entry.paymentMethod.trim() || 'Card').slice(0, 50),
        updatedAt: Date.now(),
      };

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/expenseEntries/${cleanId}`;
        try {
          const ref = doc(db, 'users', user.uid, 'expenseEntries', cleanId);
          const existingSnap = await getDoc(ref);
          const fields = {
            date: normalized.date,
            category: normalized.category,
            description: normalized.description,
            amount: normalized.amount,
            paymentMethod: normalized.paymentMethod,
            updatedAt: serverTimestamp(),
          };
          if (existingSnap.exists()) {
            await updateDoc(ref, fields);
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...fields,
              createdAt: serverTimestamp(),
            });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'Expenses');
        }
      } else {
        setExpenseEntries((prev) => {
          const exists = prev.some((x) => x.id === cleanId);
          const next = exists
            ? prev.map((x) => (x.id === cleanId ? normalized : x))
            : [normalized, ...prev];
          writeLocalJson(STORAGE_KEYS.expenses, next);
          return next;
        });
      }

      return normalized;
    },
    [user]
  );

  const deleteExpenseEntry = useCallback(
    async (entryId: string) => {
      const cleanId = sanitizeId(entryId);
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/expenseEntries/${cleanId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'expenseEntries', cleanId));
        } catch (err) {
          logFirestoreSyncError(err, OperationType.DELETE, path, 'Expenses');
        }
      } else {
        setExpenseEntries((prev) => {
          const next = prev.filter((x) => x.id !== cleanId);
          writeLocalJson(STORAGE_KEYS.expenses, next);
          return next;
        });
      }
    },
    [user]
  );

  const updateDocumentPrefs = useCallback((patch: Partial<DocumentWorkspacePreferences>) => {
    setDocumentPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveDocumentPrefs(next);
      return next;
    });
  }, []);

  const saveDocumentEntry = useCallback(
    async (
      entry: Omit<DocumentHistoryRecord, 'id' | 'createdAt' | 'updatedAt'> & {
        id?: string;
        createdAt?: number;
        updatedAt?: number;
      },
      blob?: Blob | null
    ): Promise<DocumentHistoryRecord> => {
      const cleanId = sanitizeId(
        entry.id || `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
      );
      const now = Date.now();
      const record: DocumentHistoryRecord = {
        ...entry,
        id: cleanId,
        title: (entry.title.trim() || entry.originalName || 'Document').slice(0, 120),
        originalName: (entry.originalName.trim() || entry.title || 'document.pdf').slice(0, 120),
        mimeType: (entry.mimeType || 'application/pdf').slice(0, 120),
        toolId: (entry.toolId || 'workspace-upload').slice(0, 64),
        origSizeBytes: Math.min(500000000, Math.max(0, Math.round(entry.origSizeBytes || 0))),
        outputSizeBytes: Math.min(500000000, Math.max(0, Math.round(entry.outputSizeBytes || 0))),
        pageCount: Math.min(10000, Math.max(0, Math.round(entry.pageCount || 0))),
        summaryNote: entry.summaryNote?.slice(0, 300),
        previewThumbUrl:
          entry.previewThumbUrl && entry.previewThumbUrl.length <= 60000
            ? entry.previewThumbUrl
            : undefined,
        createdAt: entry.createdAt || now,
        updatedAt: now,
        hasLocalBlob: Boolean(blob) || Boolean(entry.hasLocalBlob),
      };

      const savedLocal = await putLocalDocumentRecord(record, blob);
      setLocalDocs((prev) => [savedLocal, ...prev.filter((d) => d.id !== cleanId)]);

      if (user && user.emailVerified) {
        let storageUrl = savedLocal.storageUrl;
        let hasCloudFile = Boolean(savedLocal.hasCloudFile);

        if (blob && blob.size <= 10 * 1024 * 1024) {
          try {
            const docFileRef = storageRef(storage, `users/${user.uid}/documents/${cleanId}`);
            await uploadBytes(docFileRef, blob, {
              contentType: savedLocal.mimeType || 'application/octet-stream',
            });
            const downloadUrl = await getDownloadURL(docFileRef);
            if (downloadUrl && downloadUrl.startsWith('https://')) {
              storageUrl = downloadUrl.slice(0, 1000);
              hasCloudFile = true;
            }
          } catch (storageErr) {
            console.warn('[LifeHub DocWorkspace] Storage binary upload skipped:', storageErr);
          }
        }

        const cloudReadyRecord: DocumentHistoryRecord = {
          ...savedLocal,
          storageUrl,
          hasCloudFile,
        };
        if (hasCloudFile && storageUrl) {
          await putLocalDocumentRecord(cloudReadyRecord);
          setLocalDocs((prev) => [cloudReadyRecord, ...prev.filter((d) => d.id !== cleanId)]);
        }

        const path = `users/${user.uid}/documentHistory/${cleanId}`;
        const payload = buildFirestoreDocumentPayload(cloudReadyRecord);
        setSyncStatus('syncing');
        try {
          const ref = doc(db, 'users', user.uid, 'documentHistory', cleanId);
          const existingSnap = await getDoc(ref);
          if (existingSnap.exists()) {
            await updateDoc(ref, {
              ...payload,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          setLastSyncedAt(Date.now());
          setSyncStatus('synced');
          setSyncError(null);
        } catch (err) {
          if (isFirestoreOfflineOrNetworkError(err)) {
            setSyncStatus('offline');
            setSyncError('Offline mode: document saved locally and will sync when online.');
          } else {
            setSyncStatus('error');
            setSyncError('Document metadata failed to sync to cloud.');
          }
          logFirestoreSyncError(err, OperationType.WRITE, path, 'DocWorkspace');
        }
        return cloudReadyRecord;
      }

      return savedLocal;
    },
    [user]
  );

  const renameDocumentEntry = useCallback(
    async (docId: string, newTitle: string) => {
      const cleanId = sanitizeId(docId);
      const trimmed = newTitle.trim().slice(0, 120);
      if (!trimmed) return;

      const existing = documentRecords.find((d) => d.id === cleanId);
      if (!existing) return;

      const updated: DocumentHistoryRecord = {
        ...existing,
        title: trimmed,
        updatedAt: Date.now(),
      };
      await putLocalDocumentRecord(updated);
      setLocalDocs((prev) => [updated, ...prev.filter((d) => d.id !== cleanId)]);

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/documentHistory/${cleanId}`;
        try {
          const ref = doc(db, 'users', user.uid, 'documentHistory', cleanId);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              title: trimmed,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...buildFirestoreDocumentPayload(updated),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'DocRename');
        }
      }
    },
    [documentRecords, user]
  );

  const toggleDocumentFavorite = useCallback(
    async (docId: string) => {
      const cleanId = sanitizeId(docId);
      const existing = documentRecords.find((d) => d.id === cleanId);
      if (!existing) return;

      const nextFav = !existing.favorite;
      const updated: DocumentHistoryRecord = {
        ...existing,
        favorite: nextFav,
        updatedAt: Date.now(),
      };
      await putLocalDocumentRecord(updated);
      setLocalDocs((prev) => [updated, ...prev.filter((d) => d.id !== cleanId)]);

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/documentHistory/${cleanId}`;
        try {
          const ref = doc(db, 'users', user.uid, 'documentHistory', cleanId);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              favorite: nextFav,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...buildFirestoreDocumentPayload(updated),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'DocFavorite');
        }
      }
    },
    [documentRecords, user]
  );

  const deleteDocumentEntry = useCallback(
    async (docId: string) => {
      const cleanId = sanitizeId(docId);
      await removeLocalDocumentRecord(cleanId);
      setLocalDocs((prev) => prev.filter((d) => d.id !== cleanId));
      setCloudDocs((prev) => prev.filter((d) => d.id !== cleanId));

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/documentHistory/${cleanId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'documentHistory', cleanId));
        } catch (err) {
          logFirestoreSyncError(err, OperationType.DELETE, path, 'DocHistory');
        }
      }
    },
    [user]
  );

  const saveGraphicDesign = useCallback(
    async (project: DesignProject): Promise<DesignProject> => {
      const cleanId = sanitizeId(project.id || `gd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      const normalized: DesignProject = {
        ...project,
        id: cleanId,
        title: (project.title.trim() || 'Untitled Design').slice(0, 80),
        updatedAt: Date.now(),
        hasCustomMedia: projectHasCustomMedia(project.pages),
      };

      await putLocalGraphicDesign(normalized);
      setLocalGraphicDesigns((prev) => [normalized, ...prev.filter((item) => item.id !== cleanId)]);

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/graphicDesigns/${cleanId}`;
        const payload = buildFirestoreGraphicDesignPayload(normalized);
        try {
          const ref = doc(db, 'users', user.uid, 'graphicDesigns', cleanId);
          const existingSnap = await getDoc(ref);
          if (existingSnap.exists()) {
            await updateDoc(ref, {
              ...payload,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'GraphicDesign');
        }
      }

      notify({
        title: 'Design saved',
        message: `"${normalized.title}" saved to My Designs${user ? ' & synced' : ' locally'}.`,
        type: 'success',
      });

      return normalized;
    },
    [notify, user]
  );

  const deleteGraphicDesign = useCallback(
    async (designId: string) => {
      const cleanId = sanitizeId(designId);
      await removeLocalGraphicDesign(cleanId);
      setLocalGraphicDesigns((prev) => prev.filter((d) => d.id !== cleanId));
      setCloudGraphicDesigns((prev) => prev.filter((d) => d.id !== cleanId));

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/graphicDesigns/${cleanId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'graphicDesigns', cleanId));
        } catch (err) {
          logFirestoreSyncError(err, OperationType.DELETE, path, 'GraphicDesign');
        }
      }
    },
    [user]
  );

  const saveColorPalette = useCallback(
    async (palette: SavedColorPalette): Promise<SavedColorPalette> => {
      const cleanId = sanitizeId(palette.id || `pal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      const normalized: SavedColorPalette = {
        ...palette,
        id: cleanId,
        title: (palette.title.trim() || 'Color Palette').slice(0, 80),
        colors: palette.colors.slice(0, 12),
        createdAt: palette.createdAt || Date.now(),
        updatedAt: Date.now(),
      };

      setLocalPalettes((prev) => {
        const next = [normalized, ...prev.filter((p) => p.id !== cleanId)];
        writeLocalColorPalettes(next);
        return next;
      });

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/graphicDesigns/${cleanId}`;
        const payload = buildFirestorePalettePayload(normalized);
        try {
          const ref = doc(db, 'users', user.uid, 'graphicDesigns', cleanId);
          const existingSnap = await getDoc(ref);
          if (existingSnap.exists()) {
            await updateDoc(ref, {
              ...payload,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'Palette');
        }
      }

      notify({
        title: 'Palette saved',
        message: `"${normalized.title}" added to your saved palettes.`,
        type: 'success',
      });

      return normalized;
    },
    [notify, user]
  );

  const deleteColorPalette = useCallback(
    async (paletteId: string) => {
      const cleanId = sanitizeId(paletteId);
      setLocalPalettes((prev) => {
        const next = prev.filter((p) => p.id !== cleanId);
        writeLocalColorPalettes(next);
        return next;
      });
      setCloudPalettes((prev) => prev.filter((p) => p.id !== cleanId));

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/graphicDesigns/${cleanId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'graphicDesigns', cleanId));
        } catch (err) {
          logFirestoreSyncError(err, OperationType.DELETE, path, 'Palette');
        }
      }
    },
    [user]
  );

  const saveWritingDocument = useCallback(
    async (
      entry: Omit<WritingDocument, 'id' | 'createdAt' | 'updatedAt' | 'wordCount' | 'charCount'> & {
        id?: string;
        createdAt?: number;
        updatedAt?: number;
      }
    ): Promise<WritingDocument> => {
      const cleanId = sanitizeId(
        entry.id || `wd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
      );
      const now = Date.now();
      const safeContent = String(entry.content ?? '').slice(0, 250000);
      const wordCount = safeContent.trim() ? safeContent.trim().split(/\s+/).length : 0;
      const charCount = safeContent.length;

      const normalized: WritingDocument = {
        id: cleanId,
        title: (entry.title.trim() || 'Untitled Draft').slice(0, 120),
        folder: (entry.folder.trim() || 'General').slice(0, 50),
        toolId: (entry.toolId || 'shared-workspace') as WritingDocument['toolId'],
        content: safeContent,
        wordCount,
        charCount,
        favorite: Boolean(entry.favorite),
        createdAt: entry.createdAt || now,
        updatedAt: now,
        source: user ? 'cloud' : 'local',
      };

      await putLocalWritingDocument(normalized);
      setLocalWritingDocs((prev) => [normalized, ...prev.filter((d) => d.id !== cleanId)]);

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/writingDocuments/${cleanId}`;
        const payload = buildFirestoreWritingDocPayload(normalized);
        try {
          const ref = doc(db, 'users', user.uid, 'writingDocuments', cleanId);
          const existingSnap = await getDoc(ref);
          if (existingSnap.exists()) {
            await updateDoc(ref, {
              ...payload,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'Writing');
        }
      }

      notify({
        title: 'Draft saved',
        message: `"${normalized.title}" saved to ${normalized.folder}${user ? ' & synced' : ' locally'}.`,
        type: 'success',
      });

      return normalized;
    },
    [notify, user]
  );

  const toggleWritingDocumentFavorite = useCallback(
    async (docId: string) => {
      const cleanId = sanitizeId(docId);
      const target = writingDocuments.find((d) => d.id === cleanId);
      if (!target) return;

      const nextFav = !target.favorite;
      const updated: WritingDocument = {
        ...target,
        favorite: nextFav,
        updatedAt: Date.now(),
      };
      await putLocalWritingDocument(updated);
      setLocalWritingDocs((prev) => [updated, ...prev.filter((d) => d.id !== cleanId)]);

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/writingDocuments/${cleanId}`;
        try {
          const ref = doc(db, 'users', user.uid, 'writingDocuments', cleanId);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              favorite: nextFav,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...buildFirestoreWritingDocPayload(updated),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'WritingFavorite');
        }
      }
    },
    [user, writingDocuments]
  );

  const deleteWritingDocument = useCallback(
    async (docId: string) => {
      const cleanId = sanitizeId(docId);
      await removeLocalWritingDocument(cleanId);
      setLocalWritingDocs((prev) => prev.filter((d) => d.id !== cleanId));
      setCloudWritingDocs((prev) => prev.filter((d) => d.id !== cleanId));

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/writingDocuments/${cleanId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'writingDocuments', cleanId));
        } catch (err) {
          logFirestoreSyncError(err, OperationType.DELETE, path, 'Writing');
        }
      }
    },
    [user]
  );

  const updateWritingVocabProgress = useCallback(
    async (
      updater: (prev: WritingVocabProgress) => WritingVocabProgress
    ): Promise<WritingVocabProgress> => {
      const next = normalizeVocabProgress({
        ...updater(writingVocabProgress),
        updatedAt: Date.now(),
      });
      setLocalVocabProgress(next);
      writeLocalVocabProgress(next);

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/writingVocab/progress`;
        const payload = buildFirestoreVocabStatePayload(next);
        try {
          const ref = doc(db, 'users', user.uid, 'writingVocab', 'progress');
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              ...payload,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          setCloudVocabProgress(next);
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'WritingVocab');
        }
      }

      return next;
    },
    [user, writingVocabProgress]
  );

  const updateStudyProgress = useCallback(
    async (
      updater: (prev: StudyProgressState) => StudyProgressState
    ): Promise<StudyProgressState> => {
      const next = normalizeStudyProgress({
        ...updater(studyProgress),
        updatedAt: Date.now(),
      });
      setLocalStudyProgress(next);
      writeLocalStudyProgress(next);

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/studyState/progress`;
        const payload = buildFirestoreStudyProgressPayload(next);
        try {
          const ref = doc(db, 'users', user.uid, 'studyState', 'progress');
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              ...payload,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          setCloudStudyProgress(next);
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'StudyProgress');
        }
      }

      return next;
    },
    [studyProgress, user]
  );

  const saveStudyQuiz = useCallback(
    async (quiz: Omit<StudyQuiz, 'updatedAt'>): Promise<StudyQuiz> => {
      const cleanId = sanitizeId(quiz.id || `quiz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      const payload = buildFirestoreCustomQuizPayload({ ...quiz, id: cleanId, updatedAt: Date.now() });
      const normalized: StudyQuiz = {
        id: cleanId,
        ...payload,
        updatedAt: Date.now(),
      };

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/studyCustomQuizzes/${cleanId}`;
        try {
          const ref = doc(db, 'users', user.uid, 'studyCustomQuizzes', cleanId);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'StudyQuiz');
        }
      } else {
        setLocalStudyQuizzes((prev) => {
          const next = [normalized, ...prev.filter((q) => q.id !== cleanId)];
          writeLocalStudyQuizzes(next);
          return next;
        });
      }
      return normalized;
    },
    [user]
  );

  const deleteStudyQuiz = useCallback(
    async (quizId: string) => {
      const cleanId = sanitizeId(quizId);
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/studyCustomQuizzes/${cleanId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'studyCustomQuizzes', cleanId));
        } catch (err) {
          logFirestoreSyncError(err, OperationType.DELETE, path, 'StudyQuiz');
        }
      } else {
        setLocalStudyQuizzes((prev) => {
          const next = prev.filter((q) => q.id !== cleanId);
          writeLocalStudyQuizzes(next);
          return next;
        });
      }
    },
    [user]
  );

  const saveTimetableSession = useCallback(
    async (session: Omit<StudyTimetableSession, 'updatedAt'>): Promise<StudyTimetableSession> => {
      const cleanId = sanitizeId(session.id || `tt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      const payload = buildFirestoreTimetablePayload({ ...session, id: cleanId, updatedAt: Date.now() });
      const normalized: StudyTimetableSession = {
        id: cleanId,
        subject: payload.subject,
        day: payload.day as StudyTimetableSession['day'],
        startTime: payload.startTime,
        durationMinutes: payload.durationMinutes,
        priority: payload.priority as StudyTimetableSession['priority'],
        roomOrNote: payload.roomOrNote,
        updatedAt: Date.now(),
      };

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/studyTimetable/${cleanId}`;
        try {
          const ref = doc(db, 'users', user.uid, 'studyTimetable', cleanId);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'StudyTimetable');
        }
      } else {
        setLocalStudyTimetable((prev) => {
          const next = [normalized, ...prev.filter((s) => s.id !== cleanId)];
          writeLocalTimetable(next);
          return next;
        });
      }
      return normalized;
    },
    [user]
  );

  const deleteTimetableSession = useCallback(
    async (sessionId: string) => {
      const cleanId = sanitizeId(sessionId);
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/studyTimetable/${cleanId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'studyTimetable', cleanId));
        } catch (err) {
          logFirestoreSyncError(err, OperationType.DELETE, path, 'StudyTimetable');
        }
      } else {
        setLocalStudyTimetable((prev) => {
          const next = prev.filter((s) => s.id !== cleanId);
          writeLocalTimetable(next);
          return next;
        });
      }
    },
    [user]
  );

  const saveStudyPlanTask = useCallback(
    async (task: Omit<StudyPlanTask, 'updatedAt'>): Promise<StudyPlanTask> => {
      const cleanId = sanitizeId(task.id || `sp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      const payload = buildFirestoreStudyPlanPayload({ ...task, id: cleanId, updatedAt: Date.now() });
      const normalized: StudyPlanTask = {
        id: cleanId,
        ...payload,
        updatedAt: Date.now(),
      };

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/studyPlans/${cleanId}`;
        try {
          const ref = doc(db, 'users', user.uid, 'studyPlans', cleanId);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'StudyPlan');
        }
      } else {
        setLocalStudyPlans((prev) => {
          const next = [normalized, ...prev.filter((p) => p.id !== cleanId)];
          writeLocalStudyPlans(next);
          return next;
        });
      }
      return normalized;
    },
    [user]
  );

  const deleteStudyPlanTask = useCallback(
    async (taskId: string) => {
      const cleanId = sanitizeId(taskId);
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/studyPlans/${cleanId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'studyPlans', cleanId));
        } catch (err) {
          logFirestoreSyncError(err, OperationType.DELETE, path, 'StudyPlan');
        }
      } else {
        setLocalStudyPlans((prev) => {
          const next = prev.filter((p) => p.id !== cleanId);
          writeLocalStudyPlans(next);
          return next;
        });
      }
    },
    [user]
  );

  const saveStudyExam = useCallback(
    async (exam: Omit<StudyExamItem, 'updatedAt'>): Promise<StudyExamItem> => {
      const cleanId = sanitizeId(exam.id || `ex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      const payload = buildFirestoreExamPayload({ ...exam, id: cleanId, updatedAt: Date.now() });
      const normalized: StudyExamItem = {
        id: cleanId,
        ...payload,
        updatedAt: Date.now(),
      };

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/studyExams/${cleanId}`;
        try {
          const ref = doc(db, 'users', user.uid, 'studyExams', cleanId);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'StudyExam');
        }
      } else {
        setLocalStudyExams((prev) => {
          const next = [normalized, ...prev.filter((e) => e.id !== cleanId)];
          writeLocalStudyExams(next);
          return next;
        });
      }
      return normalized;
    },
    [user]
  );

  const deleteStudyExam = useCallback(
    async (examId: string) => {
      const cleanId = sanitizeId(examId);
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/studyExams/${cleanId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'studyExams', cleanId));
        } catch (err) {
          logFirestoreSyncError(err, OperationType.DELETE, path, 'StudyExam');
        }
      } else {
        setLocalStudyExams((prev) => {
          const next = prev.filter((e) => e.id !== cleanId);
          writeLocalStudyExams(next);
          return next;
        });
      }
    },
    [user]
  );

  const updateEntertainmentProgress = useCallback(
    async (
      updater: (prev: EntertainmentProgressState) => EntertainmentProgressState
    ): Promise<EntertainmentProgressState> => {
      const next = normalizeEntertainmentProgress({
        ...updater(entertainmentProgress),
        updatedAt: Date.now(),
      });
      setLocalEntertainmentProgress(next);
      writeLocalEntertainmentProgress(next);

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/entertainmentState/progress`;
        const payload = buildFirestoreEntertainmentProgressPayload(next);
        try {
          const ref = doc(db, 'users', user.uid, 'entertainmentState', 'progress');
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              ...payload,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          setCloudEntertainmentProgress(next);
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'EntertainmentProgress');
        }
      }

      return next;
    },
    [entertainmentProgress, user]
  );

  const recordEntertainmentSession = useCallback(
    async (params: {
      toolId: string;
      label: string;
      points: number;
      statPatch?: Partial<EntertainmentProgressState>;
      dailyKind?: DailyChallengeKind;
    }): Promise<EntertainmentProgressState> => {
      return updateEntertainmentProgress((prev) => {
        const today = getLocalIsoDate();
        const earnedPoints = Math.max(0, Math.round(params.points));
        const dailyKey = params.dailyKind ? makeDailyKey(today, params.dailyKind) : null;
        const completedDailyKeys =
          dailyKey && !prev.completedDailyKeys.includes(dailyKey)
            ? [dailyKey, ...prev.completedDailyKeys].slice(0, 250)
            : prev.completedDailyKeys;
        const dailyStreak =
          dailyKey && !prev.completedDailyKeys.includes(dailyKey)
            ? computeNextDailyStreak(prev.lastDailyDate, prev.dailyStreak, today)
            : prev.dailyStreak;
        const lastDailyDate = dailyKey ? today : prev.lastDailyDate;
        const historyEntry = {
          id: `ent_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          toolId: params.toolId,
          label: params.label,
          score: earnedPoints,
          playedAt: Date.now(),
        };
        return {
          ...prev,
          ...(params.statPatch || {}),
          totalScore: prev.totalScore + earnedPoints,
          dailyStreak,
          lastDailyDate,
          completedDailyKeys,
          recentHistory: [historyEntry, ...prev.recentHistory].slice(0, 30),
          updatedAt: Date.now(),
        };
      });
    },
    [updateEntertainmentProgress]
  );

  const saveCustomWheel = useCallback(
    async (wheel: Omit<CustomWheelRecord, 'updatedAt'>): Promise<CustomWheelRecord> => {
      const cleanId = sanitizeId(
        wheel.id || `wheel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
      );
      const payload = buildFirestoreEntertainmentWheelPayload({
        ...wheel,
        id: cleanId,
        updatedAt: Date.now(),
      });
      const normalized = sanitizeCustomWheelRecord({
        id: cleanId,
        ...payload,
        updatedAt: Date.now(),
      });

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/entertainmentWheels/${cleanId}`;
        try {
          const ref = doc(db, 'users', user.uid, 'entertainmentWheels', cleanId);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'CustomWheel');
        }
      } else {
        setLocalCustomWheels((prev) => {
          const next = [normalized, ...prev.filter((w) => w.id !== cleanId)];
          writeLocalCustomWheels(next);
          return next;
        });
      }
      return normalized;
    },
    [user]
  );

  const deleteCustomWheel = useCallback(
    async (wheelId: string) => {
      const cleanId = sanitizeId(wheelId);
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/entertainmentWheels/${cleanId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'entertainmentWheels', cleanId));
        } catch (err) {
          logFirestoreSyncError(err, OperationType.DELETE, path, 'CustomWheel');
        }
      } else {
        setLocalCustomWheels((prev) => {
          const next = prev.filter((w) => w.id !== cleanId);
          writeLocalCustomWheels(next);
          return next;
        });
      }
    },
    [user]
  );

  const submitVerifiedTriviaScore = useCallback(
    async (params: {
      difficulty: TriviaDifficulty;
      score: number;
      accuracyPercent: number;
      questionsCount: number;
    }): Promise<{ submitted: boolean; reason?: string }> => {
      if (!user || !user.emailVerified) {
        return {
          submitted: false,
          reason: 'Sign in with a verified account to post scores to the verified leaderboard.',
        };
      }
      const payload = buildFirestoreTriviaLeaderboardPayload({
        displayName: user.displayName || 'LifeHub Player',
        difficulty: params.difficulty,
        score: params.score,
        accuracyPercent: params.accuracyPercent,
        questionsCount: params.questionsCount,
      });
      const entryId = sanitizeId(`${user.uid}_${payload.difficulty}`);
      const path = `triviaLeaderboard/${entryId}`;
      try {
        const ref = doc(db, 'triviaLeaderboard', entryId);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const prevScore = Number(snap.data().score || 0);
          if (payload.score < prevScore) {
            return {
              submitted: false,
              reason: `Your saved ${payload.difficulty} personal best on the leaderboard is higher (${prevScore} pts).`,
            };
          }
          await updateDoc(ref, {
            displayName: payload.displayName,
            score: payload.score,
            accuracyPercent: payload.accuracyPercent,
            questionsCount: payload.questionsCount,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ownerId: user.uid,
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        return { submitted: true };
      } catch (err) {
        logFirestoreSyncError(err, OperationType.WRITE, path, 'TriviaLeaderboard');
        return { submitted: false, reason: 'Failed to submit leaderboard score.' };
      }
    },
    [user]
  );

  const saveSocialWorkspaceItem = useCallback(
    async (
      item: Omit<SocialWorkspaceItem, 'id' | 'createdAt' | 'updatedAt'> & {
        id?: string;
        createdAt?: number;
        updatedAt?: number;
      }
    ): Promise<SocialWorkspaceItem> => {
      const cleanId = sanitizeId(
        item.id || `soc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
      );
      const now = Date.now();
      const normalized = sanitizeSocialWorkspaceItem({
        ...item,
        id: cleanId,
        createdAt: item.createdAt || now,
        updatedAt: now,
      });

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/socialWorkspaceItems/${cleanId}`;
        const payload = buildFirestoreSocialWorkspacePayload(normalized);
        try {
          const ref = doc(db, 'users', user.uid, 'socialWorkspaceItems', cleanId);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'SocialWorkspace');
        }
      } else {
        setLocalSocialItems((prev) => {
          const next = [normalized, ...prev.filter((x) => x.id !== cleanId)];
          writeLocalSocialWorkspace(next);
          return next;
        });
      }
      return normalized;
    },
    [user]
  );

  const toggleSocialWorkspaceFavorite = useCallback(
    async (itemId: string) => {
      const cleanId = sanitizeId(itemId);
      const existing = socialWorkspaceItems.find((x) => x.id === cleanId);
      if (!existing) return;
      const nextFav = !existing.favorite;
      const updated: SocialWorkspaceItem = {
        ...existing,
        favorite: nextFav,
        updatedAt: Date.now(),
      };

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/socialWorkspaceItems/${cleanId}`;
        try {
          const ref = doc(db, 'users', user.uid, 'socialWorkspaceItems', cleanId);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, {
              favorite: nextFav,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...buildFirestoreSocialWorkspacePayload(updated),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'SocialFavorite');
        }
      } else {
        setLocalSocialItems((prev) => {
          const next = prev.map((x) =>
            x.id === cleanId ? updated : x
          );
          writeLocalSocialWorkspace(next);
          return next;
        });
      }
    },
    [socialWorkspaceItems, user]
  );

  const deleteSocialWorkspaceItem = useCallback(
    async (itemId: string) => {
      const cleanId = sanitizeId(itemId);
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/socialWorkspaceItems/${cleanId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'socialWorkspaceItems', cleanId));
        } catch (err) {
          logFirestoreSyncError(err, OperationType.DELETE, path, 'SocialWorkspace');
        }
      } else {
        setLocalSocialItems((prev) => {
          const next = prev.filter((x) => x.id !== cleanId);
          writeLocalSocialWorkspace(next);
          return next;
        });
      }
    },
    [user]
  );

  const saveSocialCalendarPost = useCallback(
    async (
      post: Omit<SocialCalendarPost, 'id' | 'createdAt' | 'updatedAt'> & {
        id?: string;
        createdAt?: number;
        updatedAt?: number;
      }
    ): Promise<SocialCalendarPost> => {
      const cleanId = sanitizeId(
        post.id || `calpost_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
      );
      const now = Date.now();
      const normalized = sanitizeSocialCalendarPost({
        ...post,
        id: cleanId,
        createdAt: post.createdAt || now,
        updatedAt: now,
      });

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/socialCalendarPosts/${cleanId}`;
        const payload = buildFirestoreSocialCalendarPayload(normalized);
        try {
          const ref = doc(db, 'users', user.uid, 'socialCalendarPosts', cleanId);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          logFirestoreSyncError(err, OperationType.WRITE, path, 'SocialCalendar');
        }
      } else {
        setLocalSocialCalendar((prev) => {
          const next = [normalized, ...prev.filter((p) => p.id !== cleanId)].sort((a, b) =>
            `${a.dateKey}${a.time}`.localeCompare(`${b.dateKey}${b.time}`)
          );
          writeLocalSocialCalendar(next);
          return next;
        });
      }
      return normalized;
    },
    [user]
  );

  const deleteSocialCalendarPost = useCallback(
    async (postId: string) => {
      const cleanId = sanitizeId(postId);
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/socialCalendarPosts/${cleanId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'socialCalendarPosts', cleanId));
        } catch (err) {
          logFirestoreSyncError(err, OperationType.DELETE, path, 'SocialCalendar');
        }
      } else {
        setLocalSocialCalendar((prev) => {
          const next = prev.filter((p) => p.id !== cleanId);
          writeLocalSocialCalendar(next);
          return next;
        });
      }
    },
    [user]
  );

  const saveCareerItem = useCallback(
    async (
      item: Omit<CareerRecordEnvelope, 'createdAt' | 'updatedAt'> & {
        createdAt?: number;
        updatedAt?: number;
      }
    ): Promise<CareerRecordEnvelope> => {
      const cleanId = sanitizeCareerId(item.id, item.toolType);
      const now = Date.now();
      const normalized = sanitizeCareerEnvelope({
        ...item,
        id: cleanId,
        createdAt: item.createdAt || now,
        updatedAt: now,
      });

      // Always keep local storage warm for instant UI & offline safety
      setLocalCareerItems((prev) => {
        const next = [normalized, ...prev.filter((c) => c.id !== cleanId)].sort(
          (a, b) => b.updatedAt - a.updatedAt
        );
        writeLocalCareerItems(next);
        return next;
      });

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/careerItems/${cleanId}`;
        const payload = buildFirestoreCareerItemPayload(normalized);
        if (!isOnline) {
          enqueueSyncOp({
            key: `careerItems:${cleanId}`,
            collectionName: 'careerItems',
            docId: cleanId,
            op: 'upsert',
            payload,
            clientUpdatedAt: now,
          });
          setSyncStatus('offline');
          return normalized;
        }
        try {
          setSyncStatus('syncing');
          const ref = doc(db, 'users', user.uid, 'careerItems', cleanId);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          setLastSyncedAt(Date.now());
          setSyncStatus(syncQueueRef.current.length > 0 ? 'error' : 'synced');
        } catch (err) {
          enqueueSyncOp({
            key: `careerItems:${cleanId}`,
            collectionName: 'careerItems',
            docId: cleanId,
            op: 'upsert',
            payload,
            clientUpdatedAt: now,
          });
          setSyncStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
          logFirestoreSyncError(err, OperationType.WRITE, path, 'CareerItem');
        }
      }
      return normalized;
    },
    [enqueueSyncOp, isOnline, user]
  );

  const deleteCareerItem = useCallback(
    async (itemId: string) => {
      const cleanId = sanitizeCareerId(itemId);
      setLocalCareerItems((prev) => {
        const next = prev.filter((c) => c.id !== cleanId);
        writeLocalCareerItems(next);
        return next;
      });

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/careerItems/${cleanId}`;
        if (!isOnline) {
          enqueueSyncOp({
            key: `careerItems:${cleanId}`,
            collectionName: 'careerItems',
            docId: cleanId,
            op: 'delete',
            clientUpdatedAt: Date.now(),
          });
          setSyncStatus('offline');
          return;
        }
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'careerItems', cleanId));
          setLastSyncedAt(Date.now());
        } catch (err) {
          enqueueSyncOp({
            key: `careerItems:${cleanId}`,
            collectionName: 'careerItems',
            docId: cleanId,
            op: 'delete',
            clientUpdatedAt: Date.now(),
          });
          setSyncStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
          logFirestoreSyncError(err, OperationType.DELETE, path, 'CareerItem');
        }
      }
    },
    [enqueueSyncOp, isOnline, user]
  );

  const saveAiConversation = useCallback(
    async (conv: AIConversation): Promise<AIConversation> => {
      const cleanId = sanitizeId(conv.id || `ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      const now = Date.now();
      const normalized =
        sanitizeAIConversation({
          ...conv,
          id: cleanId,
          updatedAt: now,
        }) || {
          ...conv,
          id: cleanId,
          updatedAt: now,
        };

      setLocalAiConversations((prev) => {
        const next = [normalized, ...prev.filter((c) => c.id !== cleanId)]
          .sort((a, b) => b.updatedAt - a.updatedAt)
          .slice(0, 40);
        writeLocalAIConversations(next);
        return next;
      });

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/aiConversations/${cleanId}`;
        const payload = buildFirestoreAIConversationPayload(normalized);
        if (!isOnline) {
          enqueueSyncOp({
            key: `aiConversations:${cleanId}`,
            collectionName: 'aiConversations',
            docId: cleanId,
            op: 'upsert',
            payload,
            clientUpdatedAt: now,
          });
          setSyncStatus('offline');
          return normalized;
        }
        try {
          const ref = doc(db, 'users', user.uid, 'aiConversations', cleanId);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          setLastSyncedAt(Date.now());
        } catch (err) {
          enqueueSyncOp({
            key: `aiConversations:${cleanId}`,
            collectionName: 'aiConversations',
            docId: cleanId,
            op: 'upsert',
            payload,
            clientUpdatedAt: now,
          });
          logFirestoreSyncError(err, OperationType.WRITE, path, 'AIConversation');
        }
      }
      return normalized;
    },
    [enqueueSyncOp, isOnline, user]
  );

  const renameAiConversation = useCallback(
    async (convId: string, title: string) => {
      const cleanId = sanitizeId(convId);
      const trimmed = title.trim().slice(0, 120);
      if (!trimmed) return;
      const existing = aiConversations.find((c) => c.id === cleanId);
      if (!existing) return;
      const now = Date.now();
      const updated = { ...existing, title: trimmed, updatedAt: now };

      setLocalAiConversations((prev) => {
        const has = prev.some((c) => c.id === cleanId);
        const next = has
          ? prev.map((c) => (c.id === cleanId ? updated : c))
          : [updated, ...prev].slice(0, 40);
        writeLocalAIConversations(next);
        return next;
      });

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/aiConversations/${cleanId}`;
        if (!isOnline) {
          enqueueSyncOp({
            key: `aiConversations:${cleanId}`,
            collectionName: 'aiConversations',
            docId: cleanId,
            op: 'upsert',
            payload: buildFirestoreAIConversationPayload(updated),
            clientUpdatedAt: now,
          });
          setSyncStatus('offline');
          return;
        }
        try {
          await updateDoc(doc(db, 'users', user.uid, 'aiConversations', cleanId), {
            title: trimmed,
            updatedAt: serverTimestamp(),
          });
          setLastSyncedAt(Date.now());
        } catch (err) {
          enqueueSyncOp({
            key: `aiConversations:${cleanId}`,
            collectionName: 'aiConversations',
            docId: cleanId,
            op: 'upsert',
            payload: buildFirestoreAIConversationPayload(updated),
            clientUpdatedAt: now,
          });
          logFirestoreSyncError(err, OperationType.UPDATE, path, 'AIConversationRename');
        }
      }
    },
    [aiConversations, enqueueSyncOp, isOnline, user]
  );

  const deleteAiConversation = useCallback(
    async (convId: string) => {
      const cleanId = sanitizeId(convId);
      setLocalAiConversations((prev) => {
        const next = prev.filter((c) => c.id !== cleanId);
        writeLocalAIConversations(next);
        return next;
      });
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/aiConversations/${cleanId}`;
        if (!isOnline) {
          enqueueSyncOp({
            key: `aiConversations:${cleanId}`,
            collectionName: 'aiConversations',
            docId: cleanId,
            op: 'delete',
            clientUpdatedAt: Date.now(),
          });
          setSyncStatus('offline');
          return;
        }
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'aiConversations', cleanId));
          setLastSyncedAt(Date.now());
        } catch (err) {
          enqueueSyncOp({
            key: `aiConversations:${cleanId}`,
            collectionName: 'aiConversations',
            docId: cleanId,
            op: 'delete',
            clientUpdatedAt: Date.now(),
          });
          logFirestoreSyncError(err, OperationType.DELETE, path, 'AIConversationDelete');
        }
      }
    },
    [enqueueSyncOp, isOnline, user]
  );

  const clearAllAiConversations = useCallback(async () => {
    const idsToDelete = aiConversations.map((c) => sanitizeId(c.id));
    setLocalAiConversations([]);
    writeLocalAIConversations([]);
    if (user && user.emailVerified) {
      for (const cleanId of idsToDelete) {
        const path = `users/${user.uid}/aiConversations/${cleanId}`;
        if (!isOnline) {
          enqueueSyncOp({
            key: `aiConversations:${cleanId}`,
            collectionName: 'aiConversations',
            docId: cleanId,
            op: 'delete',
            clientUpdatedAt: Date.now(),
          });
          setSyncStatus('offline');
          continue;
        }
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'aiConversations', cleanId));
        } catch (err) {
          enqueueSyncOp({
            key: `aiConversations:${cleanId}`,
            collectionName: 'aiConversations',
            docId: cleanId,
            op: 'delete',
            clientUpdatedAt: Date.now(),
          });
          logFirestoreSyncError(err, OperationType.DELETE, path, 'AIConversationClearAll');
        }
      }
      if (isOnline && idsToDelete.length > 0) {
        setLastSyncedAt(Date.now());
      }
    }
  }, [aiConversations, enqueueSyncOp, isOnline, user]);

  const clearAiHandoff = useCallback(() => {
    setPendingAiHandoff(null);
  }, []);

  // Personal Workspace CRUD: Folders, Cloud Storage Files, Saved AI Creations, Image Projects & Rename/Duplicate Helpers
  const createWorkspaceFolder = useCallback(
    async (input: {
      name: string;
      description?: string;
      accent?: WorkspaceFolderAccent;
    }): Promise<WorkspaceFolderRecord | null> => {
      const cleanName = input.name.trim().slice(0, 60);
      if (!cleanName) return null;
      const cleanId = sanitizeWorkspaceId(
        `fld_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
      );
      const now = Date.now();
      const normalized = sanitizeWorkspaceFolder({
        id: cleanId,
        name: cleanName,
        description: input.description || '',
        accent: input.accent || 'blue',
        itemKeys: [],
        createdAt: now,
        updatedAt: now,
      });
      if (!normalized) return null;

      setLocalWorkspaceFolders((prev) => {
        const next = [normalized, ...prev.filter((f) => f.id !== cleanId)];
        writeLocalWorkspaceFolders(next);
        return next;
      });

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/workspaceFolders/${cleanId}`;
        const payload = buildFirestoreWorkspaceFolderPayload(normalized);
        if (!isOnline) {
          enqueueSyncOp({
            key: `workspaceFolders:${cleanId}`,
            collectionName: 'workspaceFolders',
            docId: cleanId,
            op: 'upsert',
            payload,
            clientUpdatedAt: now,
          });
          setSyncStatus('offline');
          return normalized;
        }
        try {
          await setDoc(doc(db, 'users', user.uid, 'workspaceFolders', cleanId), {
            ownerId: user.uid,
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setLastSyncedAt(Date.now());
        } catch (err) {
          enqueueSyncOp({
            key: `workspaceFolders:${cleanId}`,
            collectionName: 'workspaceFolders',
            docId: cleanId,
            op: 'upsert',
            payload,
            clientUpdatedAt: now,
          });
          logFirestoreSyncError(err, OperationType.CREATE, path, 'WorkspaceFolder');
        }
      }
      return normalized;
    },
    [enqueueSyncOp, isOnline, user]
  );

  const renameWorkspaceFolder = useCallback(
    async (folderId: string, name: string, description?: string) => {
      const cleanId = sanitizeWorkspaceId(folderId);
      const cleanName = name.trim().slice(0, 60);
      if (!cleanName) return;
      const existing = workspaceFolders.find((f) => f.id === cleanId);
      if (!existing) return;
      const nextDesc =
        description !== undefined ? description.trim().slice(0, 240) : existing.description;
      const now = Date.now();
      const updated: WorkspaceFolderRecord = {
        ...existing,
        name: cleanName,
        description: nextDesc,
        updatedAt: now,
      };

      setLocalWorkspaceFolders((prev) => {
        const has = prev.some((f) => f.id === cleanId);
        const next = has ? prev.map((f) => (f.id === cleanId ? updated : f)) : [updated, ...prev];
        writeLocalWorkspaceFolders(next);
        return next;
      });

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/workspaceFolders/${cleanId}`;
        const payload = buildFirestoreWorkspaceFolderPayload(updated);
        if (!isOnline) {
          enqueueSyncOp({
            key: `workspaceFolders:${cleanId}`,
            collectionName: 'workspaceFolders',
            docId: cleanId,
            op: 'upsert',
            payload,
            clientUpdatedAt: now,
          });
          setSyncStatus('offline');
          return;
        }
        try {
          await updateDoc(doc(db, 'users', user.uid, 'workspaceFolders', cleanId), {
            name: cleanName,
            description: nextDesc,
            updatedAt: serverTimestamp(),
          });
          setLastSyncedAt(Date.now());
        } catch (err) {
          enqueueSyncOp({
            key: `workspaceFolders:${cleanId}`,
            collectionName: 'workspaceFolders',
            docId: cleanId,
            op: 'upsert',
            payload,
            clientUpdatedAt: now,
          });
          logFirestoreSyncError(err, OperationType.UPDATE, path, 'WorkspaceFolderRename');
        }
      }
    },
    [enqueueSyncOp, isOnline, user, workspaceFolders]
  );

  const deleteWorkspaceFolder = useCallback(
    async (folderId: string) => {
      const cleanId = sanitizeWorkspaceId(folderId);
      setLocalWorkspaceFolders((prev) => {
        const next = prev.filter((f) => f.id !== cleanId);
        writeLocalWorkspaceFolders(next);
        return next;
      });
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/workspaceFolders/${cleanId}`;
        if (!isOnline) {
          enqueueSyncOp({
            key: `workspaceFolders:${cleanId}`,
            collectionName: 'workspaceFolders',
            docId: cleanId,
            op: 'delete',
            clientUpdatedAt: Date.now(),
          });
          setSyncStatus('offline');
          return;
        }
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'workspaceFolders', cleanId));
          setLastSyncedAt(Date.now());
        } catch (err) {
          enqueueSyncOp({
            key: `workspaceFolders:${cleanId}`,
            collectionName: 'workspaceFolders',
            docId: cleanId,
            op: 'delete',
            clientUpdatedAt: Date.now(),
          });
          logFirestoreSyncError(err, OperationType.DELETE, path, 'WorkspaceFolderDelete');
        }
      }
    },
    [enqueueSyncOp, isOnline, user]
  );

  const assignItemToWorkspaceFolder = useCallback(
    async (itemKey: string, targetFolderId: string | null) => {
      const cleanKey = itemKey.trim().slice(0, 140);
      if (!cleanKey || !cleanKey.includes(':')) return;
      const cleanTargetId = targetFolderId ? sanitizeWorkspaceId(targetFolderId) : null;
      const now = Date.now();
      const updatedFolders: WorkspaceFolderRecord[] = [];

      for (const folder of workspaceFolders) {
        const hasItem = folder.itemKeys.includes(cleanKey);
        const isTarget = cleanTargetId !== null && folder.id === cleanTargetId;
        if ((!hasItem && !isTarget) || (hasItem && isTarget)) continue;
        const nextKeys = isTarget
          ? [cleanKey, ...folder.itemKeys.filter((k) => k !== cleanKey)].slice(0, 200)
          : folder.itemKeys.filter((k) => k !== cleanKey);
        updatedFolders.push({ ...folder, itemKeys: nextKeys, updatedAt: now });
      }

      if (updatedFolders.length === 0) return;

      const updatedById = new Map(updatedFolders.map((f) => [f.id, f]));
      setLocalWorkspaceFolders((prev) => {
        const merged = [...prev];
        for (const uf of updatedFolders) {
          const idx = merged.findIndex((x) => x.id === uf.id);
          if (idx >= 0) merged[idx] = uf;
          else merged.unshift(uf);
        }
        writeLocalWorkspaceFolders(merged);
        return merged;
      });

      if (user && user.emailVerified) {
        for (const folder of updatedFolders) {
          const path = `users/${user.uid}/workspaceFolders/${folder.id}`;
          const payload = buildFirestoreWorkspaceFolderPayload(updatedById.get(folder.id)!);
          if (!isOnline) {
            enqueueSyncOp({
              key: `workspaceFolders:${folder.id}`,
              collectionName: 'workspaceFolders',
              docId: folder.id,
              op: 'upsert',
              payload,
              clientUpdatedAt: now,
            });
            setSyncStatus('offline');
            continue;
          }
          try {
            await updateDoc(doc(db, 'users', user.uid, 'workspaceFolders', folder.id), {
              itemKeys: folder.itemKeys,
              updatedAt: serverTimestamp(),
            });
            setLastSyncedAt(Date.now());
          } catch (err) {
            enqueueSyncOp({
              key: `workspaceFolders:${folder.id}`,
              collectionName: 'workspaceFolders',
              docId: folder.id,
              op: 'upsert',
              payload,
              clientUpdatedAt: now,
            });
            logFirestoreSyncError(err, OperationType.UPDATE, path, 'WorkspaceFolderAssign');
          }
        }
      }
    },
    [enqueueSyncOp, isOnline, user, workspaceFolders]
  );

  const uploadWorkspaceCloudFile = useCallback(
    async (
      file: File,
      onProgress?: (percent: number) => void
    ): Promise<{ ok: boolean; message: string; file?: WorkspaceCloudFileRecord }> => {
      if (!user || !user.emailVerified) {
        return {
          ok: false,
          message: 'Sign in with a verified account to upload files to Firebase Cloud Storage.',
        };
      }
      if (!isOnline) {
        return {
          ok: false,
          message: 'Your device is offline. Reconnect to upload files to cloud storage.',
        };
      }
      if (file.size > WORKSPACE_CLOUD_MAX_FILE_BYTES) {
        return {
          ok: false,
          message: 'Maximum cloud file size is 25 MB per file.',
        };
      }

      const cleanId = sanitizeWorkspaceId(
        `file_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
      );
      const safeFilename = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'file';
      const storagePath = `users/${user.uid}/workspace/${cleanId}/${safeFilename}`.slice(0, 300);
      const fileRef = storageRef(storage, storagePath);

      try {
        const downloadUrl = await new Promise<string>((resolve, reject) => {
          const task = uploadBytesResumable(fileRef, file, {
            contentType: file.type || 'application/octet-stream',
          });
          task.on(
            'state_changed',
            (snapshot) => {
              if (snapshot.totalBytes > 0) {
                const pct = Math.min(
                  99,
                  Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
                );
                onProgress?.(pct);
              }
            },
            (err) => reject(err),
            async () => {
              try {
                const url = await getDownloadURL(task.snapshot.ref);
                onProgress?.(100);
                resolve(url);
              } catch (urlErr) {
                reject(urlErr);
              }
            }
          );
        });

        const record = sanitizeWorkspaceCloudFile({
          id: cleanId,
          name: file.name.slice(0, 140),
          mimeType: file.type || 'application/octet-stream',
          sizeBytes: file.size,
          storagePath,
          storageUrl: downloadUrl,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });

        if (!record) {
          return { ok: false, message: 'Uploaded file metadata validation failed.' };
        }

        const docPath = `users/${user.uid}/workspaceFiles/${cleanId}`;
        await setDoc(doc(db, 'users', user.uid, 'workspaceFiles', cleanId), {
          ownerId: user.uid,
          ...buildFirestoreWorkspaceCloudFilePayload(record),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          logFirestoreSyncError(err, OperationType.CREATE, docPath, 'WorkspaceCloudFile');
          throw err;
        });

        notify({
          title: 'File uploaded to Cloud Storage',
          message: `"${record.name}" is saved in your private LifeHub cloud storage.`,
          category: 'account',
          type: 'success',
        });

        return { ok: true, message: 'Uploaded to Firebase Cloud Storage.', file: record };
      } catch (err) {
        return { ok: false, message: mapFirebaseStorageError(err, 'workspace') };
      }
    },
    [isOnline, notify, user]
  );

  const renameWorkspaceCloudFile = useCallback(
    async (fileId: string, newName: string) => {
      if (!user || !user.emailVerified) return;
      const cleanId = sanitizeWorkspaceId(fileId);
      const trimmed = newName.trim().slice(0, 140);
      if (!trimmed) return;
      const path = `users/${user.uid}/workspaceFiles/${cleanId}`;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'workspaceFiles', cleanId), {
          name: trimmed,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        logFirestoreSyncError(err, OperationType.UPDATE, path, 'WorkspaceCloudFileRename');
      }
    },
    [user]
  );

  const deleteWorkspaceCloudFile = useCallback(
    async (fileId: string): Promise<{ ok: boolean; message: string }> => {
      if (!user || !user.emailVerified) {
        return { ok: false, message: 'Sign in with a verified account to delete cloud files.' };
      }
      const cleanId = sanitizeWorkspaceId(fileId);
      const target = cloudWorkspaceFiles.find((f) => f.id === cleanId);
      try {
        if (target?.storagePath) {
          try {
            await deleteObject(storageRef(storage, target.storagePath));
          } catch {
            // Continue deleting metadata if object was already removed
          }
        }
        await deleteDoc(doc(db, 'users', user.uid, 'workspaceFiles', cleanId));
        return { ok: true, message: 'Cloud file deleted.' };
      } catch (err) {
        logFirestoreSyncError(
          err,
          OperationType.DELETE,
          `users/${user.uid}/workspaceFiles/${cleanId}`,
          'WorkspaceCloudFileDelete'
        );
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Unable to delete cloud file.',
        };
      }
    },
    [cloudWorkspaceFiles, user]
  );

  const saveAiCreation = useCallback(
    async (input: {
      id?: string;
      title: string;
      prompt?: string;
      content: string;
      categoryFocus?: AIConversation['categoryFocus'];
      sourceConvId?: string;
      favorite?: boolean;
    }): Promise<SavedAiCreationRecord | null> => {
      const cleanId = sanitizeWorkspaceId(
        input.id || `aic_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
      );
      const now = Date.now();
      const normalized = sanitizeSavedAiCreation({
        id: cleanId,
        title: input.title,
        prompt: input.prompt || '',
        content: input.content,
        categoryFocus: input.categoryFocus || 'general',
        sourceConvId: input.sourceConvId || '',
        favorite: Boolean(input.favorite),
        createdAt: now,
        updatedAt: now,
      });
      if (!normalized) return null;

      setLocalAiCreations((prev) => {
        const next = [normalized, ...prev.filter((c) => c.id !== cleanId)].slice(0, 100);
        writeLocalAiCreations(next);
        return next;
      });

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/aiCreations/${cleanId}`;
        const payload = buildFirestoreAiCreationPayload(normalized);
        if (!isOnline) {
          enqueueSyncOp({
            key: `aiCreations:${cleanId}`,
            collectionName: 'aiCreations',
            docId: cleanId,
            op: 'upsert',
            payload,
            clientUpdatedAt: now,
          });
          setSyncStatus('offline');
        } else {
          try {
            await setDoc(doc(db, 'users', user.uid, 'aiCreations', cleanId), {
              ownerId: user.uid,
              ...payload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            setLastSyncedAt(Date.now());
          } catch (err) {
            enqueueSyncOp({
              key: `aiCreations:${cleanId}`,
              collectionName: 'aiCreations',
              docId: cleanId,
              op: 'upsert',
              payload,
              clientUpdatedAt: now,
            });
            logFirestoreSyncError(err, OperationType.CREATE, path, 'AICreation');
          }
        }
      }

      notify({
        title: 'Saved to AI Creations',
        message: `"${normalized.title}" added to My Workspace.`,
        type: 'success',
        silentToast: true,
      });

      return normalized;
    },
    [enqueueSyncOp, isOnline, notify, user]
  );

  const renameAiCreation = useCallback(
    async (creationId: string, newTitle: string) => {
      const cleanId = sanitizeWorkspaceId(creationId);
      const trimmed = newTitle.trim().slice(0, 120);
      if (!trimmed) return;
      const existing = aiCreations.find((c) => c.id === cleanId);
      const now = Date.now();
      const updated = existing ? { ...existing, title: trimmed, updatedAt: now } : null;

      setLocalAiCreations((prev) => {
        const has = prev.some((c) => c.id === cleanId);
        const next = has
          ? prev.map((c) => (c.id === cleanId ? { ...c, title: trimmed, updatedAt: now } : c))
          : updated
          ? [updated, ...prev].slice(0, 100)
          : prev;
        writeLocalAiCreations(next);
        return next;
      });

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/aiCreations/${cleanId}`;
        if (!isOnline && updated) {
          enqueueSyncOp({
            key: `aiCreations:${cleanId}`,
            collectionName: 'aiCreations',
            docId: cleanId,
            op: 'upsert',
            payload: buildFirestoreAiCreationPayload(updated),
            clientUpdatedAt: now,
          });
          setSyncStatus('offline');
          return;
        }
        try {
          await updateDoc(doc(db, 'users', user.uid, 'aiCreations', cleanId), {
            title: trimmed,
            updatedAt: serverTimestamp(),
          });
          setLastSyncedAt(Date.now());
        } catch (err) {
          if (updated) {
            enqueueSyncOp({
              key: `aiCreations:${cleanId}`,
              collectionName: 'aiCreations',
              docId: cleanId,
              op: 'upsert',
              payload: buildFirestoreAiCreationPayload(updated),
              clientUpdatedAt: now,
            });
          }
          logFirestoreSyncError(err, OperationType.UPDATE, path, 'AICreationRename');
        }
      }
    },
    [aiCreations, enqueueSyncOp, isOnline, user]
  );

  const toggleAiCreationFavorite = useCallback(
    async (creationId: string) => {
      const cleanId = sanitizeWorkspaceId(creationId);
      const target = aiCreations.find((c) => c.id === cleanId);
      if (!target) return;
      const nextFav = !target.favorite;
      const now = Date.now();
      const updated = { ...target, favorite: nextFav, updatedAt: now };

      setLocalAiCreations((prev) => {
        const has = prev.some((c) => c.id === cleanId);
        const next = has
          ? prev.map((c) => (c.id === cleanId ? updated : c))
          : [updated, ...prev].slice(0, 100);
        writeLocalAiCreations(next);
        return next;
      });

      if (user && user.emailVerified) {
        const path = `users/${user.uid}/aiCreations/${cleanId}`;
        if (!isOnline) {
          enqueueSyncOp({
            key: `aiCreations:${cleanId}`,
            collectionName: 'aiCreations',
            docId: cleanId,
            op: 'upsert',
            payload: buildFirestoreAiCreationPayload(updated),
            clientUpdatedAt: now,
          });
          setSyncStatus('offline');
          return;
        }
        try {
          await updateDoc(doc(db, 'users', user.uid, 'aiCreations', cleanId), {
            favorite: nextFav,
            updatedAt: serverTimestamp(),
          });
          setLastSyncedAt(Date.now());
        } catch (err) {
          enqueueSyncOp({
            key: `aiCreations:${cleanId}`,
            collectionName: 'aiCreations',
            docId: cleanId,
            op: 'upsert',
            payload: buildFirestoreAiCreationPayload(updated),
            clientUpdatedAt: now,
          });
          logFirestoreSyncError(err, OperationType.UPDATE, path, 'AICreationFavorite');
        }
      }
    },
    [aiCreations, enqueueSyncOp, isOnline, user]
  );

  const deleteAiCreation = useCallback(
    async (creationId: string) => {
      const cleanId = sanitizeWorkspaceId(creationId);
      setLocalAiCreations((prev) => {
        const next = prev.filter((c) => c.id !== cleanId);
        writeLocalAiCreations(next);
        return next;
      });
      if (user && user.emailVerified) {
        const path = `users/${user.uid}/aiCreations/${cleanId}`;
        if (!isOnline) {
          enqueueSyncOp({
            key: `aiCreations:${cleanId}`,
            collectionName: 'aiCreations',
            docId: cleanId,
            op: 'delete',
            clientUpdatedAt: Date.now(),
          });
          setSyncStatus('offline');
          return;
        }
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'aiCreations', cleanId));
          setLastSyncedAt(Date.now());
        } catch (err) {
          enqueueSyncOp({
            key: `aiCreations:${cleanId}`,
            collectionName: 'aiCreations',
            docId: cleanId,
            op: 'delete',
            clientUpdatedAt: Date.now(),
          });
          logFirestoreSyncError(err, OperationType.DELETE, path, 'AICreationDelete');
        }
      }
    },
    [enqueueSyncOp, isOnline, user]
  );

  const renameImageProject = useCallback(async (projectId: string, newTitle: string) => {
    await renameSavedImageProject(projectId, newTitle);
    const refreshed = await listSavedImageProjects();
    setImageProjects(refreshed);
  }, []);

  const deleteImageProject = useCallback(async (projectId: string) => {
    await deleteSavedImageProject(projectId);
    setImageProjects((prev) => prev.filter((p) => p.id !== projectId));
  }, []);

  const renameWallpaperCreation = useCallback(
    async (creationId: string, newTitle: string) => {
      const cleanId = sanitizeId(creationId);
      const trimmed = newTitle.trim().slice(0, 80);
      if (!trimmed) return;
      const existing = wallpaperCreations.find((w) => w.id === cleanId);
      if (!existing) return;
      await saveWallpaperCreation({
        ...existing,
        title: trimmed,
        updatedAt: Date.now(),
      });
    },
    [saveWallpaperCreation, wallpaperCreations]
  );

  const renameGraphicDesign = useCallback(
    async (designId: string, newTitle: string) => {
      const cleanId = sanitizeId(designId);
      const trimmed = newTitle.trim().slice(0, 80);
      if (!trimmed) return;
      const existing = graphicDesigns.find((g) => g.id === cleanId);
      if (!existing) return;
      await saveGraphicDesign({
        ...existing,
        title: trimmed,
        updatedAt: Date.now(),
      });
    },
    [graphicDesigns, saveGraphicDesign]
  );

  const duplicateGraphicDesign = useCallback(
    async (designId: string): Promise<DesignProject | null> => {
      const cleanId = sanitizeId(designId);
      const existing = graphicDesigns.find((g) => g.id === cleanId);
      if (!existing) return null;
      const copyId = sanitizeId(`gd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      return await saveGraphicDesign({
        ...existing,
        id: copyId,
        title: `${existing.title} (Copy)`.slice(0, 80),
        updatedAt: Date.now(),
      });
    },
    [graphicDesigns, saveGraphicDesign]
  );

  const renameWritingDocument = useCallback(
    async (docId: string, newTitle: string) => {
      const cleanId = sanitizeId(docId);
      const trimmed = newTitle.trim().slice(0, 120);
      if (!trimmed) return;
      const existing = writingDocuments.find((w) => w.id === cleanId);
      if (!existing) return;
      await saveWritingDocument({
        ...existing,
        title: trimmed,
      });
    },
    [saveWritingDocument, writingDocuments]
  );

  // Genuine reminder watcher: only triggers for actual real upcoming exams, events, tasks, or untouched saved docs
  useEffect(() => {
    const todayKey = getLocalIsoDate();
    if (notificationSettings.taskRemindersEnabled) {
      const upcomingExam = studyExams.find((ex) => {
        const datePart = ex.examDateTime.slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return false;
        const diffDays = Math.ceil(
          (new Date(`${datePart}T00:00:00`).getTime() - new Date(`${todayKey}T00:00:00`).getTime()) /
            86400000
        );
        return diffDays >= 0 && diffDays <= 3;
      });
      if (upcomingExam) {
        notify({
          title: `Upcoming Exam: ${upcomingExam.examName}`,
          message: `Scheduled for ${upcomingExam.examDateTime.replace('T', ' ')}. Open Exam Countdown to review milestones.`,
          category: 'task-reminder',
          type: 'warning',
          targetRoute: '#tool/exam-countdown',
          actionLabel: 'Open Countdown',
          dedupKey: `reminder_exam_${upcomingExam.id}_${upcomingExam.examDateTime.slice(0, 10)}`,
          silentToast: true,
        });
      }

      const todayEvent = calendarEvents.find((ev) => ev.dateKey === todayKey);
      if (todayEvent) {
        notify({
          title: `Today on Calendar: ${todayEvent.title}`,
          message: `${todayEvent.category} event${todayEvent.startTime ? ` at ${todayEvent.startTime}` : ''} is scheduled for today.`,
          category: 'task-reminder',
          type: 'info',
          targetRoute: '#tool/calendar',
          actionLabel: 'Open Calendar',
          dedupKey: `reminder_event_${todayEvent.id}_${todayKey}`,
          silentToast: true,
        });
      }

      const dueCareerTask = careerItems.find(
        (c) =>
          (c.toolType === 'todo' || c.toolType === 'goal' || c.toolType === 'project') &&
          c.dateKey === todayKey &&
          c.progress < 100
      );
      if (dueCareerTask) {
        notify({
          title: `Due Today: ${dueCareerTask.title}`,
          message: `You have an active ${dueCareerTask.toolType} scheduled for ${todayKey} (${dueCareerTask.progress}% complete).`,
          category: 'task-reminder',
          type: 'info',
          targetRoute: `#tool/${
            dueCareerTask.toolType === 'goal'
              ? 'goal-tracker'
              : dueCareerTask.toolType === 'project'
              ? 'project-planner'
              : 'to-do-list'
          }`,
          actionLabel: 'Open Tracker',
          dedupKey: `reminder_career_${dueCareerTask.id}_${todayKey}`,
          silentToast: true,
        });
      }
    }

    if (notificationSettings.documentRemindersEnabled && documentRecords.length > 0) {
      const latestDoc = documentRecords[0];
      if (latestDoc && Date.now() - latestDoc.updatedAt > 24 * 60 * 60 * 1000) {
        notify({
          title: `Saved Document Ready: ${latestDoc.title}`,
          message: `Your saved ${latestDoc.sourceKind.toUpperCase()} record in Workspace is ready to review or export.`,
          category: 'document-reminder',
          type: 'info',
          targetRoute: '#workspace',
          actionLabel: 'Open Workspace',
          dedupKey: `reminder_doc_${latestDoc.id}_${todayKey}`,
          silentToast: true,
        });
      }
    }
  }, [
    calendarEvents,
    careerItems,
    documentRecords,
    notificationSettings.documentRemindersEnabled,
    notificationSettings.taskRemindersEnabled,
    notify,
    studyExams,
  ]);

  const guestDataSummary = React.useMemo<GuestDataSummary>(() => {
    const cloudWallpaperIds = new Set(cloudCreations.map((c) => c.id));
    const cloudDocIds = new Set(cloudDocs.map((d) => d.id));
    const cloudDesignIds = new Set(cloudGraphicDesigns.map((g) => g.id));
    const cloudWritingIds = new Set(cloudWritingDocs.map((w) => w.id));
    const cloudQuizIds = new Set(cloudStudyQuizzes.map((q) => q.id));
    const cloudPlanIds = new Set(cloudStudyPlans.map((p) => p.id));
    const cloudExamIds = new Set(cloudStudyExams.map((e) => e.id));
    const cloudSocialIds = new Set(cloudSocialItems.map((s) => s.id));
    const cloudCareerIds = new Set(cloudCareerItems.map((c) => c.id));
    const cloudFolderIds = new Set(cloudWorkspaceFolders.map((f) => f.id));
    const cloudAiCreationIds = new Set(cloudAiCreations.map((a) => a.id));
    const cloudAiConvIds = new Set(cloudAiConversations.map((a) => a.id));

    const wallpapers = localCreations.filter((x) => !cloudWallpaperIds.has(x.id)).length;
    const docs = localDocs.filter((x) => !cloudDocIds.has(x.id)).length;
    const designs = localGraphicDesigns.filter((x) => !cloudDesignIds.has(x.id)).length;
    const writing = localWritingDocs.filter((x) => !cloudWritingIds.has(x.id)).length;
    const studyItems =
      localStudyQuizzes.filter((x) => !cloudQuizIds.has(x.id)).length +
      localStudyPlans.filter((x) => !cloudPlanIds.has(x.id)).length +
      localStudyExams.filter((x) => !cloudExamIds.has(x.id)).length;
    const socialItems = localSocialItems.filter((x) => !cloudSocialIds.has(x.id)).length;
    const career = localCareerItems.filter((x) => !cloudCareerIds.has(x.id)).length;
    const folders = localWorkspaceFolders.filter((x) => !cloudFolderIds.has(x.id)).length;
    const aiItems =
      localAiCreations.filter((x) => !cloudAiCreationIds.has(x.id)).length +
      localAiConversations.filter((x) => !cloudAiConvIds.has(x.id)).length;
    const localFavList = readLocalJson<string[]>(STORAGE_KEYS.favorites, []);
    const cloudFavSet = new Set(favorites);
    const favDelta = user && user.emailVerified ? localFavList.filter((id) => !cloudFavSet.has(id)).length : 0;
    const notesCount = 0;
    const decksCount = 0;
    const totalCount =
      wallpapers +
      docs +
      designs +
      writing +
      studyItems +
      socialItems +
      career +
      folders +
      aiItems +
      favDelta;

    return {
      favorites: favDelta,
      notes: notesCount,
      decks: decksCount,
      wallpapers,
      docs,
      designs,
      writing,
      career,
      studyItems,
      socialItems,
      folders,
      aiItems,
      totalCount,
    };
  }, [
    cloudAiConversations,
    cloudAiCreations,
    cloudCareerItems,
    cloudCreations,
    cloudDocs,
    cloudGraphicDesigns,
    cloudSocialItems,
    cloudStudyExams,
    cloudStudyPlans,
    cloudStudyQuizzes,
    cloudWorkspaceFolders,
    cloudWritingDocs,
    favorites,
    localAiConversations,
    localAiCreations,
    localCareerItems,
    localCreations,
    localDocs,
    localGraphicDesigns,
    localSocialItems,
    localStudyExams,
    localStudyPlans,
    localStudyQuizzes,
    localWorkspaceFolders,
    localWritingDocs,
    user,
  ]);

  const hasLocalGuestData = Boolean(
    user &&
      user.emailVerified &&
      guestDataSummary.totalCount > 0 &&
      migrationDismissedForUid !== user.uid
  );

  const dismissGuestMigration = useCallback(() => {
    if (!user) return;
    setMigrationDismissedForUid(user.uid);
    try {
      localStorage.setItem(STORAGE_KEYS.dismissedMigration, user.uid);
    } catch {
      // ignore
    }
  }, [user]);

  const migrateGuestDataToCloud = useCallback(async () => {
    if (!user || !user.emailVerified) {
      return { migratedCount: 0, message: 'Sign in with a verified account to sync local data.' };
    }
    const uid = user.uid;
    let migrated = 0;
    setSyncStatus('syncing');
    setSyncError(null);

    try {
      const cloudWpIds = new Set(cloudCreations.map((x) => x.id));
      for (const wp of localCreations) {
        if (cloudWpIds.has(wp.id)) continue;
        const payload = buildFirestoreWallpaperPayload(wp);
        await setDoc(doc(db, 'users', uid, 'wallpaperCreations', sanitizeId(wp.id)), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        migrated++;
      }

      const cloudDocIds = new Set(cloudDocs.map((x) => x.id));
      for (const d of localDocs) {
        if (cloudDocIds.has(d.id)) continue;
        const payload = buildFirestoreDocumentPayload(d);
        await setDoc(doc(db, 'users', uid, 'documentHistory', sanitizeId(d.id)), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        migrated++;
      }

      const cloudDesignIds = new Set(cloudGraphicDesigns.map((x) => x.id));
      for (const g of localGraphicDesigns) {
        if (cloudDesignIds.has(g.id)) continue;
        const payload = buildFirestoreGraphicDesignPayload(g);
        await setDoc(doc(db, 'users', uid, 'graphicDesigns', sanitizeId(g.id)), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        migrated++;
      }

      const cloudWritingIds = new Set(cloudWritingDocs.map((x) => x.id));
      for (const w of localWritingDocs) {
        if (cloudWritingIds.has(w.id)) continue;
        const payload = buildFirestoreWritingDocPayload(w);
        await setDoc(doc(db, 'users', uid, 'writingDocuments', sanitizeId(w.id)), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        migrated++;
      }

      const cloudQuizIds = new Set(cloudStudyQuizzes.map((x) => x.id));
      for (const q of localStudyQuizzes) {
        if (cloudQuizIds.has(q.id)) continue;
        const payload = buildFirestoreCustomQuizPayload(q);
        await setDoc(doc(db, 'users', uid, 'studyCustomQuizzes', sanitizeId(q.id)), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        migrated++;
      }

      const cloudPlanIds = new Set(cloudStudyPlans.map((x) => x.id));
      for (const p of localStudyPlans) {
        if (cloudPlanIds.has(p.id)) continue;
        const payload = buildFirestoreStudyPlanPayload(p);
        await setDoc(doc(db, 'users', uid, 'studyPlans', sanitizeId(p.id)), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        migrated++;
      }

      const cloudExamIds = new Set(cloudStudyExams.map((x) => x.id));
      for (const ex of localStudyExams) {
        if (cloudExamIds.has(ex.id)) continue;
        const payload = buildFirestoreExamPayload(ex);
        await setDoc(doc(db, 'users', uid, 'studyExams', sanitizeId(ex.id)), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        migrated++;
      }

      const cloudSocialIds = new Set(cloudSocialItems.map((x) => x.id));
      for (const s of localSocialItems) {
        if (cloudSocialIds.has(s.id)) continue;
        const payload = buildFirestoreSocialWorkspacePayload(s);
        await setDoc(doc(db, 'users', uid, 'socialWorkspaceItems', sanitizeId(s.id)), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        migrated++;
      }

      const cloudCareerIds = new Set(cloudCareerItems.map((x) => x.id));
      for (const c of localCareerItems) {
        if (cloudCareerIds.has(c.id)) continue;
        const payload = buildFirestoreCareerItemPayload(c);
        await setDoc(doc(db, 'users', uid, 'careerItems', sanitizeCareerId(c.id, c.toolType)), {
          ownerId: uid,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        migrated++;
      }

      const cloudFolderIds = new Set(cloudWorkspaceFolders.map((x) => x.id));
      for (const f of localWorkspaceFolders) {
        if (cloudFolderIds.has(f.id)) continue;
        await setDoc(doc(db, 'users', uid, 'workspaceFolders', sanitizeWorkspaceId(f.id)), {
          ownerId: uid,
          ...buildFirestoreWorkspaceFolderPayload(f),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        migrated++;
      }

      const cloudAiCreationIds = new Set(cloudAiCreations.map((x) => x.id));
      for (const a of localAiCreations) {
        if (cloudAiCreationIds.has(a.id)) continue;
        await setDoc(doc(db, 'users', uid, 'aiCreations', sanitizeWorkspaceId(a.id)), {
          ownerId: uid,
          ...buildFirestoreAiCreationPayload(a),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        migrated++;
      }

      const cloudAiConvIds = new Set(cloudAiConversations.map((x) => x.id));
      for (const conv of localAiConversations) {
        if (cloudAiConvIds.has(conv.id)) continue;
        await setDoc(doc(db, 'users', uid, 'aiConversations', sanitizeId(conv.id)), {
          ownerId: uid,
          ...buildFirestoreAIConversationPayload(conv),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        migrated++;
      }

      const localFavs = dedupeIds(readLocalJson<string[]>(STORAGE_KEYS.favorites, []), 50);
      const existingFavs = dedupeIds(favoritesRef.current, 50);
      const existingFavSet = new Set(existingFavs);
      const newFavs = localFavs.filter((id) => !existingFavSet.has(id));
      const mergedFavs = dedupeIds([...existingFavs, ...newFavs], 50);

      const localRecent = dedupeIds(readLocalJson<string[]>(STORAGE_KEYS.recent, []), 20);
      const existingRecent = dedupeIds(recentToolsRef.current, 20);
      const existingRecentSet = new Set(existingRecent);
      const newRecent = localRecent.filter((id) => !existingRecentSet.has(id));
      const mergedRecent = dedupeIds([...existingRecent, ...newRecent], 20);

      if (newFavs.length > 0 || newRecent.length > 0) {
        const userRef = doc(db, 'users', uid);
        await updateDoc(userRef, {
          favorites: mergedFavs,
          recentTools: mergedRecent,
          updatedAt: serverTimestamp(),
        });
        favoritesRef.current = mergedFavs;
        setFavorites(mergedFavs);
        writeLocalJson(STORAGE_KEYS.favorites, mergedFavs);
        recentToolsRef.current = mergedRecent;
        setRecentTools(mergedRecent);
        writeLocalJson(STORAGE_KEYS.recent, mergedRecent);
        migrated += newFavs.length;
      }

      dismissGuestMigration();
      setLastSyncedAt(Date.now());
      setSyncStatus('synced');
      setPendingSyncCount(syncQueueRef.current.length);
      notify({
        title: 'Local data transferred',
        message:
          migrated > 0
            ? `${migrated} local guest item${migrated === 1 ? '' : 's'} merged safely into your LifeHub account.`
            : 'All local items were already present in your cloud account.',
        category: 'account',
        type: 'success',
      });
      return {
        migratedCount: migrated,
        message:
          migrated > 0
            ? `Successfully transferred ${migrated} local item${migrated === 1 ? '' : 's'} to your cloud account.`
            : 'No new guest items needed transferring.',
      };
    } catch (err) {
      setSyncStatus('error');
      setSyncError('Guest data migration encountered a sync issue.');
      logFirestoreSyncError(err, OperationType.WRITE, `users/${uid}`, 'GuestMigration');
      return {
        migratedCount: migrated,
        message: 'Partial or interrupted migration. Please verify your connection and click Sync Now.',
      };
    }
  }, [
    cloudAiConversations,
    cloudAiCreations,
    cloudCareerItems,
    cloudCreations,
    cloudDocs,
    cloudGraphicDesigns,
    cloudSocialItems,
    cloudStudyExams,
    cloudStudyPlans,
    cloudStudyQuizzes,
    cloudWorkspaceFolders,
    cloudWritingDocs,
    dismissGuestMigration,
    localAiConversations,
    localAiCreations,
    localCareerItems,
    localCreations,
    localDocs,
    localGraphicDesigns,
    localSocialItems,
    localStudyExams,
    localStudyPlans,
    localStudyQuizzes,
    localWorkspaceFolders,
    localWritingDocs,
    notify,
    user,
  ]);

  const syncNow = useCallback(async () => {
    if (!isOnline) {
      setSyncStatus('offline');
      setSyncError('Device appears offline. Changes remain queued locally for auto-sync.');
      return;
    }
    if (!user || !user.emailVerified) {
      setSyncStatus('guest');
      return;
    }
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const conn = await testFirestoreConnection(true);
      if (conn !== 'ok') {
        setSyncStatus(conn === 'offline' ? 'offline' : 'error');
        setSyncError(
          conn === 'offline'
            ? 'Device appears offline. Changes remain queued locally for auto-sync.'
            : 'Unable to reach LifeHub Cloud right now. Changes remain queued locally.'
        );
        return;
      }
      await flushSyncQueue(user.uid);
      const userRef = doc(db, 'users', user.uid);
      const currApp = appearanceRef.current;
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        await updateDoc(userRef, {
          theme: themeRef.current,
          accentColor,
          themeColorPreset: currApp.colorPreset,
          customAccentHex: currApp.customAccentHex,
          backgroundAppearance: currApp.backgroundAppearance,
          cardAppearance: currApp.cardAppearance,
          fontSize: currApp.fontSize,
          language,
          favorites: favoritesRef.current.slice(0, 50),
          recentTools: recentToolsRef.current.slice(0, 20),
          searchHistory: searchHistoryRef.current.slice(0, 15),
          updatedAt: serverTimestamp(),
        });
      }
      setLastSyncedAt(Date.now());
      setPendingSyncCount(syncQueueRef.current.length);
      setSyncStatus(syncQueueRef.current.length > 0 ? 'error' : 'synced');
      notify({
        title: 'Cloud sync complete',
        message: 'Your preferences, favorites, and workspace records are synced across devices.',
        category: 'account',
        type: 'success',
        silentToast: true,
      });
    } catch (err) {
      if (isFirestoreOfflineOrNetworkError(err)) {
        setSyncStatus('offline');
        setSyncError('Device appears offline. Local work remains safe and will sync automatically.');
      } else {
        setSyncStatus('error');
        setSyncError('Unable to reach LifeHub Cloud. Local work remains safe on this device.');
      }
      logFirestoreSyncError(err, OperationType.WRITE, `users/${user.uid}`, 'ManualSync');
    }
  }, [accentColor, flushSyncQueue, isOnline, language, notify, user]);

  const submitSupportFeedback = useCallback(
    async (input: {
      category: SupportFeedbackCategory;
      issueLabel?: string;
      senderName?: string;
      subject: string;
      message: string;
      contactEmail?: string;
    }) => {
      const cleanId = sanitizeId(`fb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      const cleanSender = input.senderName?.trim().slice(0, 80);
      const cleanIssue = input.issueLabel?.trim().slice(0, 40);
      const cleanSubject = (
        cleanIssue ? `[${cleanIssue}] ${input.subject.trim()}` : input.subject.trim()
      ).slice(0, 120) || 'Support Feedback';
      const headerLine =
        cleanSender || cleanIssue
          ? `${cleanSender ? `From: ${cleanSender}` : ''}${cleanSender && cleanIssue ? ' · ' : ''}${cleanIssue ? `Category: ${cleanIssue}` : ''}\n\n`
          : '';
      const cleanMessage = `${headerLine}${input.message.trim()}`.slice(0, 2000);
      const cleanEmail = input.contactEmail?.trim().slice(0, 120);
      const now = Date.now();

      if (user && user.emailVerified && isOnline) {
        const record: SupportFeedbackRecord = {
          id: cleanId,
          category: input.category,
          issueLabel: cleanIssue,
          senderName: cleanSender,
          subject: cleanSubject,
          message: cleanMessage,
          contactEmail: cleanEmail || user.email || undefined,
          status: 'submitted',
          createdAt: now,
        };
        const fbPath = `users/${user.uid}/supportFeedback/${cleanId}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'supportFeedback', cleanId), {
            ownerId: user.uid,
            kind: record.category,
            subject: record.subject,
            message: record.message,
            ...(record.contactEmail ? { contactEmail: record.contactEmail } : {}),
            status: 'submitted',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          notify({
            title: 'Support entry saved to Firebase',
            message: 'Recorded in your verified Firebase account support history.',
            category: 'account',
            type: 'success',
          });
          return {
            ok: true,
            syncedToCloud: true,
            message:
              'Saved to your verified Firebase Cloud Support Log. Automated email forwarding is not configured on this server—use "Open Email Draft" if you also wish to email support directly.',
            record,
          };
        } catch (err) {
          logFirestoreSyncError(err, OperationType.CREATE, fbPath, 'SupportFeedback');
        }
      }

      const localRecord: SupportFeedbackRecord = {
        id: cleanId,
        category: input.category,
        issueLabel: cleanIssue,
        senderName: cleanSender,
        subject: cleanSubject,
        message: cleanMessage,
        contactEmail: cleanEmail || undefined,
        status: 'saved-local',
        createdAt: now,
      };
      setLocalSupportFeedback((prev) => {
        const next = [localRecord, ...prev].slice(0, 30);
        writeLocalJson(STORAGE_KEYS.supportFeedback, next);
        return next;
      });
      return {
        ok: true,
        syncedToCloud: false,
        message:
          'Saved locally in this browser (guest mode or offline). No email was sent because server email delivery is not configured—sign in with Google to save to Firebase Cloud, or click "Open Email Draft".',
        record: localRecord,
      };
    },
    [isOnline, notify, user]
  );

  return (
    <WorkspaceContext.Provider
      value={{
        user,
        authLoading,
        authBusy,
        authError,
        authCanRetryRedirect,
        clearAuthError: () => {
          setAuthError(null);
          setAuthCanRetryRedirect(false);
        },
        signInWithGoogle,
        signInWithGoogleRedirect,
        signInWithEmail,
        signUpWithEmail,
        sendPasswordReset,
        signOutUser,
        theme,
        resolvedTheme,
        toggleTheme,
        setThemeMode,
        accentColor,
        setAccentColor,
        appearance,
        setAppearance,
        restoreDefaultAppearance,
        syncStatus,
        lastSyncedAt,
        syncError,
        pendingSyncCount,
        isOnline,
        syncNow,
        hasLocalGuestData,
        guestDataSummary,
        migrateGuestDataToCloud,
        dismissGuestMigration,
        supportFeedbackList,
        submitSupportFeedback,
        userProfile,
        updateUserProfileDetails,
        uploadProfilePhoto,
        removeProfilePhoto,
        changeUserPassword,
        resendVerificationEmail,
        refreshVerificationStatus,
        deleteUserAccount,
        favorites,
        toggleFavorite,
        pinnedTools,
        togglePinnedTool,
        recentTools,
        recordToolUsage,
        removeRecentTool,
        clearRecentTools,
        searchHistory,
        recordSearchQuery,
        removeSearchHistoryItem,
        clearSearchHistory,
        calendarNotes,
        addCalendarNote,
        deleteCalendarNote,
        calendarEvents,
        saveCalendarEvent,
        deleteCalendarEvent,
        customDecks,
        saveCustomDeck,
        deleteCustomDeck,
        wallpaperCreations,
        saveWallpaperCreation,
        deleteWallpaperCreation,
        inventoryItems,
        saveInventoryItem,
        deleteInventoryItem,
        expenseEntries,
        saveExpenseEntry,
        deleteExpenseEntry,
        documentRecords,
        saveDocumentEntry,
        renameDocumentEntry,
        toggleDocumentFavorite,
        deleteDocumentEntry,
        documentPrefs,
        updateDocumentPrefs,
        graphicDesigns,
        saveGraphicDesign,
        deleteGraphicDesign,
        savedColorPalettes,
        saveColorPalette,
        deleteColorPalette,
        writingDocuments,
        saveWritingDocument,
        toggleWritingDocumentFavorite,
        deleteWritingDocument,
        writingVocabProgress,
        updateWritingVocabProgress,
        studyProgress,
        updateStudyProgress,
        studyQuizzes,
        saveStudyQuiz,
        deleteStudyQuiz,
        studyTimetable,
        saveTimetableSession,
        deleteTimetableSession,
        studyPlans,
        saveStudyPlanTask,
        deleteStudyPlanTask,
        studyExams,
        saveStudyExam,
        deleteStudyExam,
        entertainmentProgress,
        updateEntertainmentProgress,
        recordEntertainmentSession,
        customWheels,
        saveCustomWheel,
        deleteCustomWheel,
        triviaLeaderboard,
        submitVerifiedTriviaScore,
        socialWorkspaceItems,
        saveSocialWorkspaceItem,
        toggleSocialWorkspaceFavorite,
        deleteSocialWorkspaceItem,
        socialCalendarPosts,
        saveSocialCalendarPost,
        deleteSocialCalendarPost,
        careerItems,
        saveCareerItem,
        deleteCareerItem,
        language,
        setLanguage,
        t: getTranslations(language),
        currency,
        setCurrency,
        measurementSystem,
        setMeasurementSystem,
        dateFormat,
        setDateFormat,
        dashboardPrefs,
        updateDashboardPrefs,
        restoreDefaultDashboard,
        toggleSectionVisibility,
        moveSectionOrder,
        toggleCategoryVisibility,
        toggleQuickAccessTool,
        moveFavoriteOrder,
        toggleInterestCategory,
        setDashboardCardLayout,
        aiConversations,
        saveAiConversation,
        renameAiConversation,
        deleteAiConversation,
        clearAllAiConversations,
        pendingAiHandoff,
        setAiHandoff: setPendingAiHandoff,
        clearAiHandoff,
        sharePayload,
        openShareModal,
        closeShareModal,
        workspaceFolders,
        createWorkspaceFolder,
        renameWorkspaceFolder,
        deleteWorkspaceFolder,
        assignItemToWorkspaceFolder,
        workspaceCloudFiles,
        uploadWorkspaceCloudFile,
        renameWorkspaceCloudFile,
        deleteWorkspaceCloudFile,
        aiCreations,
        saveAiCreation,
        renameAiCreation,
        toggleAiCreationFavorite,
        deleteAiCreation,
        imageProjects,
        refreshImageProjects,
        renameImageProject,
        deleteImageProject,
        renameWallpaperCreation,
        renameGraphicDesign,
        duplicateGraphicDesign,
        renameWritingDocument,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
}
