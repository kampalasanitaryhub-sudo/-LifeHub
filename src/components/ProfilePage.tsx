import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Bell,
  BookOpen,
  Briefcase,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  FileText,
  FolderOpen,
  Globe,
  Heart,
  HelpCircle,
  Info,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MessageSquarePlus,
  Pin,
  RefreshCw,
  Share2,
  Shield,
  ShieldCheck,
  ShieldOff,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserCheck,
  UserCircle2,
  UserPlus,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useNotifications } from '../context/NotificationContext';
import {
  INTERNATIONAL_CURRENCIES,
  getLanguageOption,
  type DateFormatPattern,
  type MeasurementSystem,
} from '../i18n/translations';
import { NOTIFICATION_CATEGORIES } from '../types/notifications';
import type { InfoModalPage } from './InfoModal';
import type { HelpTab } from './HelpCentrePage';
import { LifeHubLogo } from './LifeHubLogo';
import { AppearanceCentre } from './AppearanceCentre';
import { CloudSyncPanel } from './CloudSyncPanel';
import { LanguageSelector } from './LanguageSelector';
import {
  buildAbsoluteShareUrl,
  buildInviteSharePayload,
} from '../utils/shareUtils';
import {
  SHARES_CHANGED_EVENT,
  getOwnedSharesSnapshot,
  revokeConfirmedPublicShare,
  syncOwnedSharesFromCloud,
  type OwnedShareRecord,
} from '../utils/shareService';
import { setPendingWorkspaceSection } from '../utils/workspaceStorage';

interface ProfilePageProps {
  onBackHome: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onNavigateFavorites: () => void;
  onNavigateWorkspace: () => void;
  onOpenCustomizer: () => void;
  onOpenAssistant: () => void;
  onOpenHelpCentre: (tab?: HelpTab) => void;
  onOpenInfoModal: (page: Exclude<InfoModalPage, null>) => void;
}

const PROFILE_FAQS: Array<{ q: string; a: string }> = [
  {
    q: 'Do my photos, PDFs, or CVs get uploaded to remote servers?',
    a: 'No. Core creation, PDF, image, developer, and wallpaper tools run directly in your browser. Your local files stay on your device.',
  },
  {
    q: 'How does LifeHub cloud synchronization work?',
    a: 'When you sign in with your account, your profile details, favourites, pinned Quick Dock, recent history, dashboard preferences, and saved workspace projects sync securely to Firebase Firestore.',
  },
  {
    q: 'Where did Recent Activity move?',
    a: 'Recent Activity is preserved and lives inside My Workspace so you can quickly resume recently opened tools or clear your history from Profile Privacy Settings.',
  },
  {
    q: 'Can I customize my homepage and theme?',
    a: 'Yes. Use the Appearance section below to choose Midnight Navy (Dark), Crisp Daylight (Light), or System Theme, pick an accent preset, or open the Dashboard Customizer to reorder sections.',
  },
];

const PROFILE_TUTORIALS: Array<{
  title: string;
  step: string;
  description: string;
}> = [
  {
    title: 'Pin Your Daily Tools',
    step: 'Step 1',
    description:
      'Tap the bookmark icon on any tool card to add it to Favourites, or pin up to 8 essentials to your Homepage Quick Dock.',
  },
  {
    title: 'Customize Your Dashboard',
    step: 'Step 2',
    description:
      'Open Dashboard Customizer from Appearance or the Homepage to show/hide sections, reorder cards, and pick your card density.',
  },
  {
    title: 'Work Cross-Tool in Workspace',
    step: 'Step 3',
    description:
      'Save drafts, wallpapers, flashcards, PDFs, and plans into My Workspace—plus export or restore a full JSON backup anytime.',
  },
  {
    title: 'Ask LifeHub AI Assistant',
    step: 'Step 4',
    description:
      'Launch LifeHub AI from the top navigation or floating button to brainstorm ideas, draft resumes, plan study sessions, or jump to tools.',
  },
];

function formatDateReadable(raw?: string | null): string {
  if (!raw) return 'Not available';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return 'Not available';
  try {
    return d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  onBackHome,
  onOpenAuth,
  onNavigateFavorites,
  onNavigateWorkspace,
  onOpenCustomizer,
  onOpenAssistant,
  onOpenHelpCentre,
  onOpenInfoModal,
}) => {
  const {
    user,
    authBusy,
    signOutUser,
    userProfile,
    updateUserProfileDetails,
    uploadProfilePhoto,
    removeProfilePhoto,
    changeUserPassword,
    resendVerificationEmail,
    refreshVerificationStatus,
    deleteUserAccount,
    favorites,
    pinnedTools,
    recentTools,
    clearRecentTools,
    language,
    currency,
    setCurrency,
    measurementSystem,
    setMeasurementSystem,
    dateFormat,
    setDateFormat,
    openShareModal,
    t,
  } = useWorkspace();
  const activeLanguageMeta = getLanguageOption(language);
  const [activeProfileTab, setActiveProfileTab] = useState<
    'overview' | 'settings' | 'appearance' | 'notifications' | 'security'
  >('overview');
  const settingsSectionRef = useRef<HTMLElement | null>(null);

  const {
    settings: notifSettings,
    browserPushStatus,
    updateSettings: updateNotifSettings,
    toggleCategorySetting,
    requestBrowserPushPermission,
    sendBrowserTestNotification,
  } = useNotifications();

  // Personal Information Edit state
  const [editingProfile, setEditingProfile] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [profileFeedback, setProfileFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const personalInfoRef = useRef<HTMLElement | null>(null);

  // Account & Security state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [securityFeedback, setSecurityFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [changingPassword, setChangingPassword] = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);
  const [refreshingVerification, setRefreshingVerification] = useState(false);

  // Delete account confirmation modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Support / FAQ / Tutorials / Privacy UI state
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [tutorialsOpen, setTutorialsOpen] = useState(false);
  const [recentClearedNotice, setRecentClearedNotice] = useState(false);
  const [pushNotice, setPushNotice] = useState<string | null>(null);
  const [ownedShares, setOwnedShares] = useState<OwnedShareRecord[]>(() =>
    getOwnedSharesSnapshot()
  );
  const [revokingShareId, setRevokingShareId] = useState<string | null>(null);
  const [copiedShareId, setCopiedShareId] = useState<string | null>(null);

  useEffect(() => {
    const refreshShares = () => setOwnedShares(getOwnedSharesSnapshot());
    refreshShares();
    void syncOwnedSharesFromCloud().then((list) => setOwnedShares(list));
    window.addEventListener(SHARES_CHANGED_EVENT, refreshShares);
    return () => window.removeEventListener(SHARES_CHANGED_EVENT, refreshShares);
  }, [user?.uid, user?.emailVerified]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [userProfile.photoURL, user?.photoURL]);

  useEffect(() => {
    if (user) {
      setEditDisplayName(userProfile.displayName || user.displayName || '');
      setEditFullName(userProfile.fullName || user.displayName || '');
      setEditBio(userProfile.bio || '');
    }
  }, [user, userProfile.bio, userProfile.displayName, userProfile.fullName]);

  const effectivePhotoUrl = userProfile.photoURL || user?.photoURL || '';
  const effectiveDisplayName =
    userProfile.displayName || user?.displayName || user?.email?.split('@')[0] || 'LifeHub User';
  const effectiveFullName = userProfile.fullName || user?.displayName || 'Not set';
  const providerList = useMemo(() => {
    if (!user) return [];
    return user.providerData.map((p) => {
      if (p.providerId === 'google.com') return 'Google';
      if (p.providerId === 'password') return 'Email & Password';
      return p.providerId;
    });
  }, [user]);
  const hasPasswordProvider = useMemo(
    () => Boolean(user?.providerData.some((p) => p.providerId === 'password')),
    [user]
  );

  const handleStartEditProfile = () => {
    setEditDisplayName(userProfile.displayName || user?.displayName || '');
    setEditFullName(userProfile.fullName || user?.displayName || '');
    setEditBio(userProfile.bio || '');
    setProfileFeedback(null);
    setEditingProfile(true);
    personalInfoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileFeedback(null);
    const res = await updateUserProfileDetails({
      displayName: editDisplayName,
      fullName: editFullName,
      bio: editBio,
    });
    setSavingProfile(false);
    setProfileFeedback({
      type: res.ok ? 'success' : 'error',
      text: res.message,
    });
    if (res.ok) {
      setEditingProfile(false);
    }
  };

  const handlePhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingPhoto(true);
    setProfileFeedback(null);
    const res = await uploadProfilePhoto(file);
    setUploadingPhoto(false);
    setProfileFeedback({
      type: res.ok ? 'success' : 'error',
      text: res.message,
    });
  };

  const handleRemovePhoto = async () => {
    setUploadingPhoto(true);
    setProfileFeedback(null);
    const res = await removeProfilePhoto();
    setUploadingPhoto(false);
    setProfileFeedback({
      type: res.ok ? 'success' : 'error',
      text: res.message,
    });
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecurityFeedback(null);
    if (newPassword !== confirmNewPassword) {
      setSecurityFeedback({ type: 'error', text: 'New passwords do not match.' });
      return;
    }
    setChangingPassword(true);
    const res = await changeUserPassword(currentPassword, newPassword);
    setChangingPassword(false);
    setSecurityFeedback({ type: res.ok ? 'success' : 'error', text: res.message });
    if (res.ok) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    }
  };

  const handleResendVerification = async () => {
    setResendingVerification(true);
    setSecurityFeedback(null);
    const res = await resendVerificationEmail();
    setResendingVerification(false);
    setSecurityFeedback({ type: res.ok ? 'success' : 'error', text: res.message });
  };

  const handleRefreshVerification = async () => {
    setRefreshingVerification(true);
    setSecurityFeedback(null);
    const res = await refreshVerificationStatus();
    setRefreshingVerification(false);
    setSecurityFeedback({ type: res.verified ? 'success' : 'error', text: res.message });
  };

  const handleConfirmDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      setDeleteError('Type DELETE in capital letters to confirm permanent account deletion.');
      return;
    }
    setDeletingAccount(true);
    setDeleteError(null);
    const res = await deleteUserAccount(hasPasswordProvider ? deletePassword : undefined);
    setDeletingAccount(false);
    if (res.ok) {
      setDeleteModalOpen(false);
      setDeleteConfirmText('');
      setDeletePassword('');
    } else {
      setDeleteError(res.message);
    }
  };

  const cardSurface =
    'lh-card rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/90 dark:bg-[#102442]/88 p-5 sm:p-6 shadow-sm dark:shadow-[0_14px_34px_-18px_rgba(8,20,38,0.85)]';
  const subSurface =
    'rounded-xl border border-slate-200/80 dark:border-[#2878FF]/20 bg-slate-50/80 dark:bg-[#172C49]/85';
  const inputSurface =
    'w-full rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#081426] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-[#AFC4E8]/60 focus:border-[#2878FF] focus:outline-none';

  const showPersonalAndSecurity =
    activeProfileTab === 'overview' || activeProfileTab === 'security';
  const showAppearance =
    activeProfileTab === 'overview' || activeProfileTab === 'appearance';
  const showCloudSync =
    activeProfileTab === 'overview' || activeProfileTab === 'settings';
  const showSettings =
    activeProfileTab === 'overview' ||
    activeProfileTab === 'settings' ||
    activeProfileTab === 'notifications';
  const showMyLifeHub = activeProfileTab === 'overview';
  const showSupport = activeProfileTab === 'overview';

  const jumpToLanguageSettings = () => {
    setActiveProfileTab('settings');
    window.setTimeout(() => {
      settingsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  return (
    <div className="space-y-8">
      {/* Top Breadcrumb + Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-[#66A3FF] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" /> {t.backHome}
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
            {t.profileTitle}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8]">
            {t.profileSubtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={jumpToLanguageSettings}
            data-testid="profile-language-shortcut"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#172C49] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF] transition"
          >
            <Globe className="h-3.5 w-3.5 text-[#2878FF] dark:text-[#66A3FF]" />
            <span aria-hidden="true">{activeLanguageMeta.flag}</span>
            <span>{activeLanguageMeta.nativeName}</span>
            <span className="text-[#2878FF] dark:text-[#66A3FF]">· {t.profileChangeLanguageBtn}</span>
          </button>
          {user && (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void signOutUser()}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50/80 dark:bg-rose-950/30 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/50 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t.signOut}
            </button>
          )}
        </div>
      </div>

      {/* Profile Section Navigation Tabs (Profile -> Overview / Settings / Appearance / Notifications / Security) */}
      <div
        role="tablist"
        aria-label={t.profileTitle}
        className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
      >
        {[
          { id: 'overview' as const, label: t.profileTabOverview },
          { id: 'settings' as const, label: t.profileTabSettings },
          { id: 'appearance' as const, label: t.profileTabAppearance },
          { id: 'notifications' as const, label: t.profileTabNotifications },
          { id: 'security' as const, label: t.profileTabSecurity },
        ].map((tab) => {
          const active = activeProfileTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`profile-tab-${tab.id}`}
              onClick={() => setActiveProfileTab(tab.id)}
              className={`shrink-0 rounded-xl px-4 py-2 text-xs font-semibold border transition ${
                active
                  ? 'border-[#2878FF] bg-gradient-to-r from-[#2878FF] to-[#7654E8] text-white shadow-sm'
                  : 'border-slate-200 dark:border-[#2878FF]/25 bg-white/90 dark:bg-[#102442] text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* HERO PROFILE HEADER OR GUEST WELCOME CARD */}
      {!user ? (
        <section className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-[#2878FF]/35 bg-gradient-to-br from-white via-slate-50 to-blue-50/70 dark:from-[#081426] dark:via-[#102442] dark:to-[#18174A] p-6 sm:p-10 shadow-lg">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -end-24 h-64 w-64 rounded-full bg-[#2878FF]/18 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -start-24 h-64 w-64 rounded-full bg-[#7654E8]/18 blur-3xl"
          />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-xl">
              <div className="inline-flex items-center gap-2.5">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2878FF] to-[#7654E8] text-white shadow-[0_8px_22px_-6px_rgba(40,120,255,0.65)]">
                  <UserCircle2 className="h-7 w-7" />
                </span>
                <LifeHubLogo variant="compact" />
              </div>

              <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                {t.authWelcomeTitle}
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-[#AFC4E8]">
                {t.authWelcomeSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                disabled={authBusy}
                onClick={() => onOpenAuth('login')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] hover:brightness-110 px-5 py-3 text-xs sm:text-sm font-semibold text-white shadow-[0_8px_22px_-6px_rgba(40,120,255,0.6)] transition"
              >
                <LogIn className="h-4 w-4" />
                {t.signIn}
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => onOpenAuth('register')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-[#2878FF]/40 bg-white/90 dark:bg-[#172C49] px-5 py-3 text-xs sm:text-sm font-semibold text-slate-800 dark:text-white hover:border-[#2878FF] transition"
              >
                <UserPlus className="h-4 w-4 text-[#2878FF] dark:text-[#66A3FF]" />
                {t.commonCreate}
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50/90 dark:bg-[#102442] px-4 py-3 text-xs sm:text-sm font-semibold text-slate-700 dark:text-[#AFC4E8] hover:text-slate-950 dark:hover:text-white hover:border-[#2878FF] transition"
              >
                {t.exploreToolsCta}
                <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" />
              </button>
            </div>
          </div>
        </section>
      ) : (
        <section className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-[#2878FF]/35 bg-gradient-to-br from-white via-slate-50 to-blue-50/70 dark:from-[#081426] dark:via-[#102442] dark:to-[#18174A] p-6 sm:p-8 shadow-lg">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-20 h-60 w-60 rounded-full bg-[#2878FF]/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-20 h-60 w-60 rounded-full bg-[#7654E8]/18 blur-3xl"
          />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5 min-w-0">
              <div className="relative shrink-0 self-start sm:self-auto">
                {effectivePhotoUrl && !avatarFailed ? (
                  <img
                    src={effectivePhotoUrl}
                    alt={effectiveDisplayName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="h-20 w-20 sm:h-24 sm:w-24 rounded-2xl object-cover border-2 border-[#2878FF]/60 shadow-[0_10px_28px_-8px_rgba(40,120,255,0.6)]"
                  />
                ) : (
                  <div className="flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2878FF] to-[#7654E8] text-2xl sm:text-3xl font-extrabold text-white shadow-[0_10px_28px_-8px_rgba(40,120,255,0.6)]">
                    {effectiveDisplayName.charAt(0).toUpperCase()}
                  </div>
                )}
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => photoInputRef.current?.click()}
                  aria-label="Upload profile photo"
                  className="absolute -bottom-2 -end-2 flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 dark:border-[#2878FF]/40 bg-white dark:bg-[#172C49] text-slate-700 dark:text-white shadow-md hover:border-[#2878FF] transition"
                >
                  <Camera className="h-4 w-4 text-[#2878FF] dark:text-[#66A3FF]" />
                </button>
              </div>

              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-950 dark:text-white truncate">
                    {effectiveDisplayName}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                      user.emailVerified
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    <ShieldCheck className="h-3 w-3" />
                    {user.emailVerified ? 'Verified Account' : 'Email Unverified'}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8] truncate">
                  <Mail className="h-4 w-4 text-[#2878FF] shrink-0" />
                  <span className="truncate">{user.email || 'Email not provided'}</span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-[#AFC4E8]">
                  <span>
                    Sign-in: <strong className="text-slate-700 dark:text-white">{providerList.join(', ') || 'Authenticated'}</strong>
                  </span>
                  {user.metadata?.creationTime && (
                    <span>
                      Member since <strong className="text-slate-700 dark:text-white">{formatDateReadable(user.metadata.creationTime)}</strong>
                    </span>
                  )}
                </div>

                {userProfile.bio && (
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-[#AFC4E8] max-w-xl">
                    {userProfile.bio}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleStartEditProfile}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] hover:brightness-110 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_8px_20px_-6px_rgba(40,120,255,0.6)] transition"
              >
                <Edit3 className="h-3.5 w-3.5" />
                {t.commonEdit}
              </button>
              <button
                type="button"
                onClick={onNavigateWorkspace}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white/90 dark:bg-[#172C49] px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF] transition"
              >
                <Briefcase className="h-3.5 w-3.5 text-[#2878FF]" />
                {t.navWorkspace}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Hidden Photo Input */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => void handlePhotoSelected(e)}
        className="hidden"
      />

      {/* ORGANIZED PROFILE SECTIONS */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* A. PERSONAL INFORMATION (Authenticated Users) */}
        {user && showPersonalAndSecurity && (
          <section ref={personalInfoRef} className={cardSurface}>
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-[#2878FF]/20 pb-4 mb-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2878FF]/15 text-[#2878FF] dark:text-[#66A3FF]">
                  <UserCheck className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    Personal Information
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
                    Manage your photo, display name, full name, and bio
                  </p>
                </div>
              </div>
              {!editingProfile && (
                <button
                  type="button"
                  onClick={handleStartEditProfile}
                  className="rounded-xl border border-slate-200 dark:border-[#2878FF]/30 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF] transition"
                >
                  {t.commonEdit}
                </button>
              )}
            </div>

            {profileFeedback && (
              <div
                className={`mb-4 flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  profileFeedback.type === 'success'
                    ? 'border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                    : 'border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
                }`}
              >
                <span>{profileFeedback.text}</span>
                <button type="button" onClick={() => setProfileFeedback(null)} aria-label={t.commonClose}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Photo Actions Row */}
            <div className={`${subSurface} p-3.5 mb-4 flex flex-wrap items-center justify-between gap-3`}>
              <div className="flex items-center gap-3">
                {effectivePhotoUrl && !avatarFailed ? (
                  <img
                    src={effectivePhotoUrl}
                    alt={effectiveDisplayName}
                    referrerPolicy="no-referrer"
                    className="h-11 w-11 rounded-xl object-cover border border-[#2878FF]/30"
                  />
                ) : (
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#2878FF]/20 text-sm font-bold text-[#2878FF] dark:text-[#66A3FF]">
                    {effectiveDisplayName.charAt(0).toUpperCase()}
                  </span>
                )}
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    Profile Photo
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#AFC4E8]">
                    Auto-cropped to 512×512 JPEG
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => photoInputRef.current?.click()}
                  className="rounded-lg bg-[#2878FF] hover:bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50 transition"
                >
                  {uploadingPhoto ? t.commonLoading : t.commonEdit}
                </button>
                {effectivePhotoUrl && (
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => void handleRemovePhoto()}
                    className="rounded-lg border border-slate-200 dark:border-[#2878FF]/30 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-[#AFC4E8] hover:text-rose-500 transition"
                  >
                    {t.commonDelete}
                  </button>
                )}
              </div>
            </div>

            {editingProfile ? (
              <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-3.5">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-[#AFC4E8]">
                    {t.profileEditName} *
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={editDisplayName}
                    onChange={(e) => setEditDisplayName(e.target.value)}
                    placeholder={t.profileEditName}
                    className={inputSurface}
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-[#AFC4E8]">
                    Full Name
                  </span>
                  <input
                    type="text"
                    maxLength={100}
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    placeholder="Your full legal or professional name"
                    className={inputSurface}
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-[#AFC4E8]">
                    {t.helpFeedbackEmail}
                  </span>
                  <input
                    type="email"
                    disabled
                    value={user.email || ''}
                    className={`${inputSurface} opacity-70 cursor-not-allowed`}
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-[#AFC4E8]">
                    {t.profileEditBio} ({editBio.length}/300)
                  </span>
                  <textarea
                    rows={3}
                    maxLength={300}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    placeholder={t.profileEditBio}
                    className={inputSurface}
                  />
                </label>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50 transition"
                  >
                    {savingProfile ? t.commonSaving : t.profileSaveChanges}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProfile(false);
                      setProfileFeedback(null);
                    }}
                    className="rounded-xl border border-slate-200 dark:border-[#2878FF]/30 px-4 py-2 text-xs font-semibold text-slate-600 dark:text-[#AFC4E8] hover:border-[#2878FF]"
                  >
                    {t.commonCancel}
                  </button>
                </div>
              </form>
            ) : (
              <dl className="grid gap-3 sm:grid-cols-2">
                <div className={`${subSurface} p-3`}>
                  <dt className="text-[11px] font-medium text-slate-500 dark:text-[#AFC4E8]">
                    Full Name
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {effectiveFullName}
                  </dd>
                </div>
                <div className={`${subSurface} p-3`}>
                  <dt className="text-[11px] font-medium text-slate-500 dark:text-[#AFC4E8]">
                    Display Name
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {effectiveDisplayName}
                  </dd>
                </div>
                <div className={`${subSurface} p-3 sm:col-span-2`}>
                  <dt className="text-[11px] font-medium text-slate-500 dark:text-[#AFC4E8]">
                    Email Address
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {user.email || 'Not available'}
                  </dd>
                </div>
                <div className={`${subSurface} p-3 sm:col-span-2`}>
                  <dt className="text-[11px] font-medium text-slate-500 dark:text-[#AFC4E8]">
                    Bio
                  </dt>
                  <dd className="mt-1 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    {userProfile.bio || 'No bio added yet. Click Edit to add a short personal bio.'}
                  </dd>
                </div>
              </dl>
            )}
          </section>
        )}

        {/* B. ACCOUNT & SECURITY (Authenticated Users) */}
        {user && showPersonalAndSecurity && (
          <section className={cardSurface}>
            <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-[#2878FF]/20 pb-4 mb-5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7654E8]/15 text-[#7654E8] dark:text-[#A78FFF]">
                <Shield className="h-4.5 w-4.5" />
              </span>
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  {t.profileTabSecurity}
                </h2>
                <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
                  Verification status, credentials, and account controls
                </p>
              </div>
            </div>

            {securityFeedback && (
              <div
                className={`mb-4 flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  securityFeedback.type === 'success'
                    ? 'border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                    : 'border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
                }`}
              >
                <span>{securityFeedback.text}</span>
                <button type="button" onClick={() => setSecurityFeedback(null)} aria-label="Dismiss">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div className="space-y-4">
              {/* Email Verification Status */}
              <div className={`${subSurface} p-3.5 flex flex-wrap items-center justify-between gap-3`}>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2
                    className={`h-4.5 w-4.5 ${
                      user.emailVerified ? 'text-emerald-500' : 'text-amber-500'
                    }`}
                  />
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Email Verification: {user.emailVerified ? 'Verified' : 'Pending Verification'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-[#AFC4E8]">
                      {user.emailVerified
                        ? 'Your email address is verified and cloud workspace sync is active.'
                        : 'Verify your email address to enable full Firestore cloud sync.'}
                    </div>
                  </div>
                </div>
                {!user.emailVerified && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={resendingVerification || refreshingVerification}
                      onClick={() => void handleResendVerification()}
                      className="rounded-lg bg-[#2878FF] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-600 disabled:opacity-50"
                    >
                      {resendingVerification ? 'Sending…' : 'Send Verification Email'}
                    </button>
                    <button
                      type="button"
                      disabled={resendingVerification || refreshingVerification}
                      onClick={() => void handleRefreshVerification()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-[#2878FF]/40 bg-white dark:bg-[#172C49] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF] disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${refreshingVerification ? 'animate-spin' : ''}`} />
                      {refreshingVerification ? 'Checking…' : 'Refresh Status'}
                    </button>
                  </div>
                )}
              </div>

              {/* Password Management */}
              <div className={`${subSurface} p-3.5 space-y-3`}>
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-[#2878FF]" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Password &amp; Sign-In Method
                  </span>
                </div>
                {hasPasswordProvider ? (
                  <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-2.5">
                    <input
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Current password"
                      className={inputSurface}
                    />
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="New password (min 6 chars)"
                        className={inputSurface}
                      />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Confirm new password"
                        className={inputSurface}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={changingPassword}
                      className="rounded-xl bg-[#2878FF] hover:bg-blue-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 transition"
                    >
                      {changingPassword ? 'Updating…' : 'Update Password'}
                    </button>
                  </form>
                ) : (
                  <p className="text-xs text-slate-600 dark:text-[#AFC4E8] leading-relaxed">
                    You sign in with <strong className="text-slate-900 dark:text-white">Google Authentication</strong>. Password and 2-Step Verification are protected directly by your Google Account security settings.
                  </p>
                )}
              </div>

              {/* Security Metadata */}
              <dl className="grid gap-2.5 sm:grid-cols-2 text-xs">
                <div className={`${subSurface} p-3`}>
                  <dt className="text-[11px] text-slate-500 dark:text-[#AFC4E8]">Account UID</dt>
                  <dd className="mt-1 font-mono text-[11px] text-slate-800 dark:text-white truncate">
                    {user.uid}
                  </dd>
                </div>
                <div className={`${subSurface} p-3`}>
                  <dt className="text-[11px] text-slate-500 dark:text-[#AFC4E8]">Last Sign-In</dt>
                  <dd className="mt-1 font-semibold text-slate-800 dark:text-white">
                    {formatDateReadable(user.metadata?.lastSignInTime)}
                  </dd>
                </div>
              </dl>

              {/* Login/Logout + Delete Account */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void signOutUser()}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#172C49] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF] transition"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {t.signOut}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDeleteError(null);
                    setDeleteConfirmText('');
                    setDeletePassword('');
                    setDeleteModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/50 transition"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t.commonDelete}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* C. APPEARANCE CUSTOMIZATION CENTRE */}
        {showAppearance && (
          <section className={cardSurface}>
            <div className="space-y-5">
              <AppearanceCentre />

              {/* Dashboard Customizer Trigger */}
              <div className={`${subSurface} p-3.5 flex flex-wrap items-center justify-between gap-3`}>
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {t.customizerTitle}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#AFC4E8]">
                    {t.customizerSubtitle}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenCustomizer}
                  className="inline-flex items-center gap-1.5 rounded-xl lh-accent-bg px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 transition"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  {t.customizeDashboardBtn}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* C2. CLOUD SYNCHRONIZATION & BACKUP */}
        {showCloudSync && (
          <section className={cardSurface}>
            <CloudSyncPanel />
          </section>
        )}

        {/* D. PREFERENCES & SETTINGS (Language Selector + Regional + Notifications + Privacy) */}
        {showSettings && (
          <section
            ref={settingsSectionRef}
            id="profile-settings-section"
            className={`${cardSurface} ${activeProfileTab === 'settings' ? 'lg:col-span-2' : ''}`}
          >
            <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-[#2878FF]/20 pb-4 mb-5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7654E8]/15 text-[#7654E8] dark:text-[#A78FFF]">
                <Globe className="h-4.5 w-4.5" />
              </span>
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  {t.profileTabSettings}
                </h2>
                <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
                  {t.profileLanguageDesc}
                </p>
              </div>
            </div>

            <div className="space-y-6">
              {/* Global Language Selector inside Profile -> Settings */}
              {activeProfileTab !== 'notifications' && (
                <div className="space-y-2" data-testid="profile-settings-language-selector">
                  <LanguageSelector variant="panel" />
                </div>
              )}

              {/* Regional Controls */}
              {activeProfileTab !== 'notifications' && (
                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#AFC4E8]">
                    {t.regionalSettingsLabel}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="block text-xs space-y-1">
                      <span className="font-semibold text-slate-600 dark:text-[#AFC4E8]">{t.currencyLabel}</span>
                      <select
                        value={currency}
                        onChange={(e) => setCurrency(e.target.value)}
                        className={inputSurface}
                      >
                        {INTERNATIONAL_CURRENCIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-xs space-y-1">
                      <span className="font-semibold text-slate-600 dark:text-[#AFC4E8]">{t.measurementLabel}</span>
                      <select
                        value={measurementSystem}
                        onChange={(e) => setMeasurementSystem(e.target.value as MeasurementSystem)}
                        className={inputSurface}
                      >
                        <option value="metric">{t.metricLabel}</option>
                        <option value="imperial">{t.imperialLabel}</option>
                      </select>
                    </label>
                    <label className="block text-xs space-y-1">
                      <span className="font-semibold text-slate-600 dark:text-[#AFC4E8]">{t.dateFormatLabel}</span>
                      <select
                        value={dateFormat}
                        onChange={(e) => setDateFormat(e.target.value as DateFormatPattern)}
                        className={inputSurface}
                      >
                        <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                        <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                        <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                      </select>
                    </label>
                  </div>
                </div>
              )}

            {/* Notification Preferences */}
            <div className={`${subSurface} p-3.5 space-y-3`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-[#2878FF]" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {t.notificationsSettingsHeading}
                  </span>
                </div>
                {browserPushStatus.supported && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (browserPushStatus.permission === 'granted') {
                        const res = await sendBrowserTestNotification();
                        setPushNotice(res.detail);
                      } else {
                        const perm = await requestBrowserPushPermission();
                        setPushNotice(
                          perm === 'granted'
                            ? 'Browser alerts enabled.'
                            : 'Browser permission not granted.'
                        );
                      }
                    }}
                    className="rounded-lg border border-slate-200 dark:border-[#2878FF]/30 px-2.5 py-1 text-[11px] font-semibold text-blue-600 dark:text-[#66A3FF] hover:border-[#2878FF]"
                  >
                    {browserPushStatus.permission === 'granted' ? 'Send Test Alert' : 'Enable Browser Alerts'}
                  </button>
                )}
              </div>

              {pushNotice && (
                <p className="text-[11px] text-slate-600 dark:text-[#AFC4E8]">{pushNotice}</p>
              )}

              <div className="grid gap-2 sm:grid-cols-3 text-xs">
                {[
                  {
                    key: 'inAppToastsEnabled' as const,
                    label: 'In-App Toasts',
                    value: notifSettings.inAppToastsEnabled,
                  },
                  {
                    key: 'taskRemindersEnabled' as const,
                    label: 'Task Reminders',
                    value: notifSettings.taskRemindersEnabled,
                  },
                  {
                    key: 'documentRemindersEnabled' as const,
                    label: 'Doc Reminders',
                    value: notifSettings.documentRemindersEnabled,
                  },
                ].map((toggle) => (
                  <button
                    key={toggle.key}
                    type="button"
                    aria-pressed={toggle.value}
                    onClick={() =>
                      void updateNotifSettings({ [toggle.key]: !toggle.value })
                    }
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 font-semibold transition ${
                      toggle.value
                        ? 'border-[#2878FF]/50 bg-blue-50/70 dark:bg-[#102442] text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-[#2878FF]/15 text-slate-500 dark:text-[#AFC4E8]'
                    }`}
                  >
                    <span>{toggle.label}</span>
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        toggle.value ? 'bg-emerald-500' : 'bg-slate-400'
                      }`}
                    />
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {NOTIFICATION_CATEGORIES.map((cat) => {
                  const enabled = notifSettings.enabledCategories.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      aria-pressed={enabled}
                      onClick={() => void toggleCategorySetting(cat.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition ${
                        enabled
                          ? 'border-[#2878FF]/45 bg-[#2878FF]/12 text-blue-700 dark:text-white'
                          : 'border-slate-200 dark:border-[#2878FF]/20 text-slate-500 dark:text-[#AFC4E8]/70'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Privacy Settings */}
            <div className={`${subSurface} p-3.5 space-y-2.5`}>
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-emerald-500" />
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {t.footerPrivacy}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-[#AFC4E8] leading-relaxed">
                {t.toolPrivacyNote}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={recentTools.length === 0}
                  onClick={async () => {
                    await clearRecentTools();
                    setRecentClearedNotice(true);
                    window.setTimeout(() => setRecentClearedNotice(false), 3000);
                  }}
                  className="rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF] disabled:opacity-45 transition"
                >
                  {t.searchClearHistory} ({recentTools.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingWorkspaceSection('overview');
                    onNavigateWorkspace();
                  }}
                  className="rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#102442] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-white hover:border-[#2878FF] transition"
                >
                  {t.commonExport} · {t.navWorkspace}
                </button>
                {recentClearedNotice && (
                  <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    {t.commonSuccess}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>
        )}

        {/* E. MY LIFEHUB */}
        {showMyLifeHub && (
        <section className={cardSurface}>
          <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-[#2878FF]/20 pb-4 mb-5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2878FF]/15 text-[#2878FF] dark:text-[#66A3FF]">
              <Sparkles className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                LifeHub
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
                {t.navWorkspace} · {t.navFavorites} · {t.navHelp}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {[
              {
                title: t.navWorkspace,
                desc: t.workspaceSubtitle,
                icon: FolderOpen,
                badge: t.commonOpen,
                onClick: onNavigateWorkspace,
              },
              {
                title: t.navFavorites,
                desc: `${favorites.length} · ${t.savedFavorites}`,
                icon: Heart,
                badge: String(favorites.length),
                onClick: onNavigateFavorites,
              },
              {
                title: t.pinnedDockHeading,
                desc: `${pinnedTools.length} · ${t.quickAccessHeading}`,
                icon: Pin,
                badge: String(pinnedTools.length),
                onClick: onNavigateFavorites,
              },
              {
                title: t.recentlyUsed,
                desc: `${recentTools.length} · ${t.navRecent}`,
                icon: Clock,
                badge: String(recentTools.length),
                onClick: () => {
                  setPendingWorkspaceSection('recent');
                  onNavigateWorkspace();
                },
              },
              {
                title: t.navHelp,
                desc: t.helpSubtitle,
                icon: HelpCircle,
                badge: t.commonOpen,
                onClick: () => onOpenHelpCentre('all'),
              },
              {
                title: t.inviteFriendsBtn,
                desc: t.inviteFriendsDesc,
                icon: Share2,
                badge: t.footerShare,
                onClick: () => openShareModal(buildInviteSharePayload()),
              },
              {
                title: t.footerTutorials,
                desc: t.helpTabTutorials,
                icon: BookOpen,
                badge: tutorialsOpen ? t.commonClose : t.commonOpen,
                onClick: () => setTutorialsOpen((v) => !v),
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.title}
                  type="button"
                  onClick={item.onClick}
                  className={`${subSurface} p-3.5 text-start hover:border-[#2878FF] transition flex items-start justify-between gap-3`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2878FF]/15 text-[#2878FF] dark:text-[#66A3FF] shrink-0">
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-[#AFC4E8]">
                        {item.desc}
                      </div>
                    </div>
                  </div>
                  <span className="rounded-md bg-[#2878FF]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-blue-700 dark:text-[#66A3FF] shrink-0">
                    {item.badge}
                  </span>
                </button>
              );
            })}
          </div>

          {tutorialsOpen && (
            <div className="mt-4 rounded-2xl border border-[#2878FF]/30 bg-slate-50 dark:bg-[#081426] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  LifeHub Quick-Start Tutorials
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenHelpCentre('tutorials')}
                    className="text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
                  >
                    View All 32 Tool Tutorials →
                  </button>
                  <button
                    type="button"
                    onClick={onOpenAssistant}
                    className="text-xs font-semibold text-[#7654E8] dark:text-[#B49EFF] hover:underline"
                  >
                    Ask LifeHub AI →
                  </button>
                </div>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {PROFILE_TUTORIALS.map((tut) => (
                  <div
                    key={tut.title}
                    className="rounded-xl border border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#172C49]/80 p-3 space-y-1"
                  >
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#2878FF] dark:text-[#66A3FF]">
                      {tut.step}
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {tut.title}
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-[#AFC4E8] leading-relaxed">
                      {tut.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
        )}

        {/* E2. SHARED LINKS & INVITATION ACCESS */}
        {(showMyLifeHub || activeProfileTab === 'security') && (
          <section className={cardSurface}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-[#2878FF]/20 pb-4 mb-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2878FF]/15 text-[#2878FF] dark:text-[#66A3FF]">
                  <Share2 className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    {t.shareManageLinksTitle}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
                    {t.shareManageLinksSubtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openShareModal(buildInviteSharePayload())}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#172C49] px-3 py-1.5 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:border-[#2878FF] transition"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>{t.inviteFriendsBtn}</span>
              </button>
            </div>

            {ownedShares.length === 0 ? (
              <div className={`${subSurface} p-5 text-center text-xs text-slate-600 dark:text-[#AFC4E8]`}>
                {t.shareNoLinksEmpty}
              </div>
            ) : (
              <div className="space-y-2.5 max-h-80 overflow-y-auto pe-1">
                {ownedShares.map((item) => {
                  const shareUrl = buildAbsoluteShareUrl(`#share/${item.shareId}`);
                  return (
                    <div
                      key={item.shareId}
                      className={`${subSurface} p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                            {item.title}
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                              item.revoked
                                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {item.revoked ? t.shareRevokedBadge : t.shareActiveBadge}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-[#AFC4E8] truncate">
                          {item.subtitle || item.itemKind}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {!item.revoked && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                window.location.hash = `#share/${item.shareId}`;
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#102442] px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-[#E2EBFA] hover:border-[#2878FF]"
                            >
                              <ExternalLink className="h-3 w-3" />
                              <span>{t.commonOpen}</span>
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await navigator.clipboard.writeText(shareUrl);
                                  setCopiedShareId(item.shareId);
                                  window.setTimeout(() => setCopiedShareId(null), 1800);
                                } catch {
                                  // ignore clipboard error
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#102442] px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-[#E2EBFA] hover:border-[#2878FF]"
                            >
                              {copiedShareId === item.shareId ? (
                                <Check className="h-3 w-3 text-emerald-500" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              <span>
                                {copiedShareId === item.shareId ? t.copiedLabel : t.copyLinkLabel}
                              </span>
                            </button>
                            <button
                              type="button"
                              disabled={revokingShareId === item.shareId}
                              onClick={async () => {
                                setRevokingShareId(item.shareId);
                                try {
                                  await revokeConfirmedPublicShare(item.shareId);
                                  setOwnedShares(getOwnedSharesSnapshot());
                                } finally {
                                  setRevokingShareId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                            >
                              <ShieldOff className="h-3 w-3" />
                              <span>{t.shareRevokeAccessBtn}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* F. SUPPORT */}
        {showSupport && (
        <section className={cardSurface}>
          <div className="flex items-center gap-2.5 border-b border-slate-100 dark:border-[#2878FF]/20 pb-4 mb-5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7654E8]/15 text-[#7654E8] dark:text-[#A78FFF]">
              <HelpCircle className="h-4.5 w-4.5" />
            </span>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {t.helpTabContact}
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#AFC4E8]">
                {t.helpSubtitle}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {/* Support Quick Actions */}
            <div className="grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onOpenHelpCentre('all')}
                className={`${subSurface} px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-slate-800 dark:text-white hover:border-[#2878FF] transition`}
              >
                <span className="flex items-center gap-2">
                  <HelpCircle className="h-4 w-4 text-[#2878FF] dark:text-[#66A3FF]" />
                  {t.navHelp}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 opacity-70 rtl:-scale-x-100" />
              </button>
              <button
                type="button"
                onClick={() => onOpenHelpCentre('support')}
                className={`${subSurface} px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-slate-800 dark:text-white hover:border-[#2878FF] transition`}
              >
                <span className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-[#2878FF] dark:text-[#66A3FF]" />
                  {t.footerContact}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 opacity-70 rtl:-scale-x-100" />
              </button>
              <button
                type="button"
                onClick={() => onOpenHelpCentre('support')}
                className={`${subSurface} px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-slate-800 dark:text-white hover:border-[#2878FF] transition`}
              >
                <span className="flex items-center gap-2">
                  <MessageSquarePlus className="h-4 w-4 text-[#2878FF] dark:text-[#66A3FF]" />
                  {t.footerFeedback}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 opacity-70 rtl:-scale-x-100" />
              </button>
              {[
                { label: t.footerAbout, icon: Info, page: 'about' as const },
                { label: t.footerPrivacy, icon: ShieldCheck, page: 'privacy' as const },
                { label: t.footerTerms, icon: FileText, page: 'terms' as const },
              ].map((link) => {
                const Icon = link.icon;
                return (
                  <button
                    key={link.page}
                    type="button"
                    onClick={() => onOpenInfoModal(link.page)}
                    className={`${subSurface} px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-slate-800 dark:text-white hover:border-[#2878FF] transition`}
                  >
                    <span className="flex items-center gap-2">
                      <Icon className="h-4 w-4 text-[#2878FF] dark:text-[#66A3FF]" />
                      {link.label}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 opacity-70 rtl:-scale-x-100" />
                  </button>
                );
              })}
            </div>

            {/* Frequently Asked Questions Accordion */}
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#AFC4E8]">
                {t.helpTabFaq}
              </div>
              <div className="divide-y divide-slate-200 dark:divide-[#2878FF]/20 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 overflow-hidden">
                {PROFILE_FAQS.map((faq, idx) => {
                  const isOpen = openFaqIdx === idx;
                  return (
                    <div key={faq.q} className="bg-slate-50/60 dark:bg-[#172C49]/70">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                        className="w-full flex items-center justify-between gap-3 px-3.5 py-3 text-start text-xs font-semibold text-slate-900 dark:text-white hover:bg-slate-100/70 dark:hover:bg-[#102442]/70 transition"
                      >
                        <span>{faq.q}</span>
                        {isOpen ? (
                          <ChevronUp className="h-4 w-4 shrink-0 text-[#2878FF]" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0 opacity-70" />
                        )}
                      </button>
                      {isOpen && (
                        <div className="px-3.5 pb-3 text-xs leading-relaxed text-slate-600 dark:text-[#AFC4E8]">
                          {faq.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
        )}
      </div>

      {/* Delete Account Confirmation Modal */}
      {deleteModalOpen && user && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-heading"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
          onClick={() => !deletingAccount && setDeleteModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-rose-300 dark:border-rose-500/40 bg-white dark:bg-[#081426] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-500 shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div>
                <h3
                  id="delete-account-heading"
                  className="font-display text-lg font-bold text-slate-950 dark:text-white"
                >
                  Delete Account Permanently
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-[#AFC4E8] leading-relaxed">
                  This permanently deletes your LifeHub authentication account and profile settings. You will be asked to re-confirm your sign-in before deletion.
                </p>
              </div>
            </div>

            {deleteError && (
              <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-200">
                {deleteError}
              </div>
            )}

            <form onSubmit={(e) => void handleConfirmDeleteAccount(e)} className="space-y-3">
              {hasPasswordProvider && (
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700 dark:text-[#AFC4E8]">
                    Current Password
                  </span>
                  <input
                    type="password"
                    required
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Enter current password"
                    className={inputSurface}
                  />
                </label>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-[#AFC4E8]">
                  Type <span className="font-mono text-rose-500">DELETE</span> to confirm
                </span>
                <input
                  type="text"
                  required
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className={inputSurface}
                />
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={() => setDeleteModalOpen(false)}
                  className="rounded-xl border border-slate-200 dark:border-[#2878FF]/30 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8]"
                >
                  {t.commonCancel}
                </button>
                <button
                  type="submit"
                  disabled={deletingAccount || deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                  className="rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 transition"
                >
                  {deletingAccount ? t.commonLoading : t.commonConfirm}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
