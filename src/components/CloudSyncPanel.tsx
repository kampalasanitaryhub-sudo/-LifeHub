import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Cloud,
  CloudOff,
  Loader2,
  RefreshCw,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

export const CloudSyncPanel: React.FC = () => {
  const {
    user,
    signInWithGoogle,
    authBusy,
    syncStatus,
    lastSyncedAt,
    syncError,
    pendingSyncCount,
    isOnline,
    syncNow,
    resendVerificationEmail,
    refreshVerificationStatus,
    hasLocalGuestData,
    guestDataSummary,
    migrateGuestDataToCloud,
    dismissGuestMigration,
    favorites,
    wallpaperCreations,
    documentRecords,
    graphicDesigns,
    writingDocuments,
    careerItems,
    t,
  } = useWorkspace();

  const [migrating, setMigrating] = useState(false);
  const [migrationFeedback, setMigrationFeedback] = useState<string | null>(null);
  const [verificationBusy, setVerificationBusy] = useState(false);
  const [verificationFeedback, setVerificationFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleMigrate = async () => {
    setMigrating(true);
    setMigrationFeedback(null);
    const res = await migrateGuestDataToCloud();
    setMigrationFeedback(res.message);
    setMigrating(false);
  };

  const handleResendVerification = async () => {
    setVerificationBusy(true);
    setVerificationFeedback(null);
    const res = await resendVerificationEmail();
    setVerificationBusy(false);
    setVerificationFeedback({ ok: res.ok, text: res.message });
  };

  const handleCheckVerification = async () => {
    setVerificationBusy(true);
    setVerificationFeedback(null);
    const res = await refreshVerificationStatus();
    setVerificationBusy(false);
    setVerificationFeedback({ ok: res.verified, text: res.message });
  };

  const statusMeta = (() => {
    if (!isOnline || syncStatus === 'offline') {
      return {
        label: t.pwaOfflineBanner,
        tone: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60',
        icon: CloudOff,
      };
    }
    if (!user) {
      return {
        label: t.wsSyncStatusLocal,
        tone: 'text-slate-700 dark:text-[#AFC4E8] bg-slate-100 dark:bg-[#102442] border-slate-200 dark:border-[#2878FF]/25',
        icon: Cloud,
      };
    }
    if (!user.emailVerified) {
      return {
        label: 'Verification Needed',
        tone: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60',
        icon: AlertTriangle,
      };
    }
    if (syncStatus === 'syncing') {
      return {
        label: t.commonLoading,
        tone: 'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-[#2878FF]/20 border-blue-200 dark:border-[#2878FF]/40',
        icon: Loader2,
      };
    }
    if (syncStatus === 'error') {
      return {
        label: t.commonError,
        tone: 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60',
        icon: AlertTriangle,
      };
    }
    return {
      label: t.wsSyncStatusSynced,
      tone: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60',
      icon: CheckCircle2,
    };
  })();

  const StatusIcon = statusMeta.icon;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Cloud className="h-5 w-5 text-blue-600 dark:text-[#66A3FF]" />
            {t.syncStatusLabel}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-[#AFC4E8]">
            {user
              ? `${t.wsSyncStatusSynced} · ${user.email || t.signedInLabel}`
              : t.wsCloudSignInNotice}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${statusMeta.tone}`}
          >
            <StatusIcon className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
            {statusMeta.label}
          </span>

          {user && user.emailVerified ? (
            <button
              type="button"
              onClick={() => void syncNow()}
              disabled={syncStatus === 'syncing'}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl lh-accent-bg px-3.5 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
              {t.syncNowBtn}
            </button>
          ) : !user ? (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={authBusy}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl lh-accent-bg px-3.5 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-60"
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              {t.signIn}
            </button>
          ) : null}
        </div>
      </div>

      {syncError && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200">
          {syncError}
        </div>
      )}

      {user && !user.emailVerified && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/35 px-4 py-3 text-xs text-amber-900 dark:text-amber-100 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Verify your email address ({user.email}) to activate live Firestore Cloud Sync and Firebase Storage uploads.
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={verificationBusy}
                onClick={() => void handleResendVerification()}
                className="rounded-lg bg-[#2878FF] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-600 disabled:opacity-50"
              >
                {verificationBusy ? t.commonLoading : 'Resend Email'}
              </button>
              <button
                type="button"
                disabled={verificationBusy}
                onClick={() => void handleCheckVerification()}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-white/80 dark:bg-[#102442] px-3 py-1.5 text-[11px] font-semibold text-slate-800 dark:text-white hover:border-[#2878FF] disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${verificationBusy ? 'animate-spin' : ''}`} />
                Refresh Status
              </button>
            </div>
          </div>
          {verificationFeedback && (
            <p className={verificationFeedback.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-800 dark:text-amber-200'}>
              {verificationFeedback.text}
            </p>
          )}
        </div>
      )}

      {/* Synced Records Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {[
          { label: t.navFavorites, count: favorites.length },
          { label: 'Wallpapers', count: wallpaperCreations.length },
          { label: t.wsNavDocuments, count: documentRecords.length },
          { label: t.wsNavDesigns, count: graphicDesigns.length },
          { label: t.aiTopicWriting, count: writingDocuments.length },
          { label: t.aiTopicCareer, count: careerItems.length },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-200/80 dark:border-[#2878FF]/20 bg-slate-50/80 dark:bg-[#102442] px-3 py-2.5"
          >
            <p className="text-[11px] font-medium text-slate-500 dark:text-[#AFC4E8]">{item.label}</p>
            <p className="mt-0.5 font-display text-lg font-bold text-slate-900 dark:text-white">
              {item.count}
            </p>
          </div>
        ))}
      </div>

      {pendingSyncCount > 0 && user && user.emailVerified && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/35 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
          <span className="font-semibold tabular-nums">
            {pendingSyncCount} change{pendingSyncCount === 1 ? '' : 's'} queued offline
          </span>{' '}
          — will sync automatically when reconnected or when you tap Sync Now.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#AFC4E8]">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
          Timestamp-safe merging preserves newer edits and keeps device files private.
        </span>
        {lastSyncedAt && (
          <span>Last synced: {new Date(lastSyncedAt).toLocaleTimeString()}</span>
        )}
      </div>

      {/* Safe Guest Data Transfer Prompt */}
      {hasLocalGuestData && (
        <div className="rounded-2xl border border-blue-200 dark:border-[#2878FF]/40 bg-blue-50/70 dark:bg-[#102442] p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <UploadCloud className="h-5 w-5 text-blue-600 dark:text-[#66A3FF] shrink-0 mt-0.5" />
              <div>
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Local Guest Data Detected ({guestDataSummary.totalCount} items)
                </h4>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-[#AFC4E8]">
                  Safely merge your locally created items into your signed-in cloud account without
                  overwriting existing cloud records:
                  {guestDataSummary.wallpapers > 0 ? ` ${guestDataSummary.wallpapers} wallpapers` : ''}
                  {guestDataSummary.docs > 0 ? ` · ${guestDataSummary.docs} documents` : ''}
                  {guestDataSummary.designs > 0 ? ` · ${guestDataSummary.designs} designs` : ''}
                  {guestDataSummary.writing > 0 ? ` · ${guestDataSummary.writing} drafts` : ''}
                  {guestDataSummary.studyItems > 0 ? ` · ${guestDataSummary.studyItems} study items` : ''}
                  {guestDataSummary.career > 0 ? ` · ${guestDataSummary.career} career items` : ''}
                  {guestDataSummary.folders > 0 ? ` · ${guestDataSummary.folders} folders` : ''}
                  {guestDataSummary.aiItems > 0 ? ` · ${guestDataSummary.aiItems} AI items` : ''}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={dismissGuestMigration}
                className="min-h-[36px] rounded-xl border border-slate-300 dark:border-[#2878FF]/30 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8]"
              >
                Skip
              </button>
              <button
                type="button"
                disabled={migrating}
                onClick={() => void handleMigrate()}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl lh-accent-bg px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm disabled:opacity-60"
              >
                {migrating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Transfer Local Data
              </button>
            </div>
          </div>
          {migrationFeedback && (
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
              {migrationFeedback}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
