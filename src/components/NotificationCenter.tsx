import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Bell,
  BellOff,
  BellRing,
  Check,
  CheckCheck,
  CheckCircle2,
  Info,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import { useNotifications, type NotificationType } from '../context/NotificationContext';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  NOTIFICATION_CATEGORIES,
  type AppNotification,
  type NotificationCategory,
} from '../types/notifications';

function typeIcon(type: NotificationType) {
  switch (type) {
    case 'success':
      return <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />;
    case 'warning':
      return <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />;
    case 'error':
      return <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />;
    default:
      return <Info className="h-4 w-4 text-blue-500 shrink-0" />;
  }
}

function getCategoryLabel(cat: NotificationCategory): string {
  return NOTIFICATION_CATEGORIES.find((c) => c.id === cat)?.label ?? 'System';
}

function formatTimestamp(
  ts: number,
  labels: { justNow: string; m: string; h: string; d: string }
): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return labels.justNow;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} ${labels.m}`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} ${labels.h}`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} ${labels.d}`;
  try {
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return `${days} ${labels.d}`;
  }
}

function formatFullDateTime(ts: number): string {
  try {
    return new Date(ts).toLocaleString();
  } catch {
    return '';
  }
}

interface NotificationBellProps {
  onNavigateRoute?: (route: string) => void;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({ onNavigateRoute }) => {
  const { t } = useWorkspace();
  const {
    notifications,
    unreadCount,
    settings,
    browserPushStatus,
    markAllRead,
    markRead,
    deleteNotification,
    clearNotifications,
    updateSettings,
    toggleCategorySetting,
    requestBrowserPushPermission,
    sendBrowserTestNotification,
  } = useNotifications();

  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'inbox' | 'preferences'>('inbox');
  const [readFilter, setReadFilter] = useState<'all' | 'unread'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | NotificationCategory>('all');
  const [pushFeedback, setPushFeedback] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const filteredNotifications = useMemo(() => {
    return notifications.filter((item) => {
      if (readFilter === 'unread' && item.read) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      return true;
    });
  }, [categoryFilter, notifications, readFilter]);

  const categoryCounts = useMemo(() => {
    const map = new Map<NotificationCategory, number>();
    for (const item of notifications) {
      map.set(item.category, (map.get(item.category) ?? 0) + 1);
    }
    return map;
  }, [notifications]);

  const handleOpenItem = (item: AppNotification) => {
    if (!item.read) {
      markRead(item.id);
    }
    if (item.targetRoute && onNavigateRoute) {
      onNavigateRoute(item.targetRoute);
      setOpen(false);
    }
  };

  const handleRequestPush = async () => {
    const res = await requestBrowserPushPermission();
    if (res === 'granted') {
      setPushFeedback('Browser notification permission granted.');
    } else if (res === 'denied') {
      setPushFeedback('Browser permission denied. You can enable notifications in your browser site settings.');
    } else if (res === 'unsupported') {
      setPushFeedback('Browser notifications API is not supported in this browser.');
    } else {
      setPushFeedback('Permission dialog was dismissed.');
    }
  };

  const handleTestPush = async () => {
    const result = await sendBrowserTestNotification();
    setPushFeedback(result.detail);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`${t.notificationsTitle}${unreadCount > 0 ? ` (${unreadCount})` : ''}`}
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] text-slate-700 dark:text-white hover:border-[#2878FF] transition"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -end-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-1 text-[10px] font-bold text-white tabular-nums">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t.notificationsTitle}
          className="fixed sm:absolute start-3 end-3 sm:start-auto sm:end-0 top-16 sm:top-auto sm:mt-2 sm:w-[440px] max-h-[82vh] flex flex-col rounded-2xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#081426] shadow-2xl z-50 overflow-hidden"
        >
          {/* Header + Mode Tabs */}
          <div className="border-b border-slate-200 dark:border-[#2878FF]/20 px-4 pt-3 pb-2.5 space-y-2.5 bg-slate-50/70 dark:bg-[#102442]/80">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <BellRing className="h-4 w-4 text-blue-600 dark:text-[#2878FF] shrink-0" />
                  <span>{t.notificationsTitle}</span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-[#AFC4E8] tabular-nums">
                  {unreadCount} · {t.notificationsTitle}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {activeTab === 'inbox' && unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    title={t.notificationsMarkAllRead}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>{t.notificationsMarkAllRead}</span>
                  </button>
                )}
                {activeTab === 'inbox' && notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={clearNotifications}
                    aria-label={t.notificationsClearAll}
                    title={t.notificationsClearAll}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{t.commonClear}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={t.commonClose}
                  className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#081426] p-1">
              <button
                type="button"
                onClick={() => setActiveTab('inbox')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                  activeTab === 'inbox'
                    ? 'bg-gradient-to-r from-[#2878FF] to-[#7654E8] text-white'
                    : 'text-slate-600 dark:text-[#AFC4E8] hover:bg-slate-100 dark:hover:bg-[#172C49]'
                }`}
              >
                <Bell className="h-3.5 w-3.5" />
                <span>{t.notificationsTitle} ({notifications.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('preferences')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                  activeTab === 'preferences'
                    ? 'bg-gradient-to-r from-[#2878FF] to-[#7654E8] text-white'
                    : 'text-slate-600 dark:text-[#AFC4E8] hover:bg-slate-100 dark:hover:bg-[#172C49]'
                }`}
              >
                <Sliders className="h-3.5 w-3.5" />
                <span>{t.profileTabSettings}</span>
              </button>
            </div>
          </div>

          {activeTab === 'inbox' ? (
            <>
              {/* Read & Category Filters */}
              <div className="border-b border-slate-200 dark:border-[#2878FF]/20 px-3 py-2 space-y-2 bg-white dark:bg-[#081426]">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-0.5">
                    <button
                      type="button"
                      onClick={() => setReadFilter('all')}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                        readFilter === 'all'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {t.commonAll} ({notifications.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setReadFilter('unread')}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                        readFilter === 'unread'
                          ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Unread ({unreadCount})
                    </button>
                  </div>

                  <select
                    aria-label="Filter notifications by category"
                    value={categoryFilter}
                    onChange={(e) =>
                      setCategoryFilter(e.target.value as 'all' | NotificationCategory)
                    }
                    className="max-w-[200px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500"
                  >
                    <option value="all">{t.commonAll} ({notifications.length})</option>
                    {NOTIFICATION_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label} ({categoryCounts.get(cat.id) ?? 0})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Scrollable Feed */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredNotifications.length === 0 ? (
                  <div className="px-5 py-10 text-center space-y-2">
                    <BellOff className="h-7 w-7 mx-auto text-slate-400" />
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {t.notificationsEmpty}
                    </div>
                  </div>
                ) : (
                  filteredNotifications.map((item) => (
                    <div
                      key={item.id}
                      className={`group px-4 py-3 flex items-start gap-3 transition ${
                        item.read
                          ? 'opacity-80 hover:bg-slate-50 dark:hover:bg-slate-900/60'
                          : 'bg-blue-50/50 dark:bg-blue-950/25 border-s-2 border-s-blue-500 hover:bg-blue-50/80 dark:hover:bg-blue-950/40'
                      }`}
                    >
                      <div className="mt-0.5">{typeIcon(item.type)}</div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400 truncate">
                            {getCategoryLabel(item.category)}
                          </span>
                          <span
                            title={formatFullDateTime(item.createdAt)}
                            className="text-[10px] text-slate-400 shrink-0 tabular-nums"
                          >
                            {formatTimestamp(item.createdAt, {
                              justNow: t.justNowLabel,
                              m: t.minutesAgoSuffix,
                              h: t.hoursAgoSuffix,
                              d: t.daysAgoSuffix,
                            })}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenItem(item)}
                          className="mt-0.5 block w-full text-start"
                        >
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                            {item.title}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                            {item.message}
                          </p>
                          {item.targetRoute && onNavigateRoute && (
                            <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline">
                              <span>{item.actionLabel || t.commonOpen}</span>
                              <ArrowUpRight className="h-3 w-3 rtl:-scale-x-100" />
                            </span>
                          )}
                        </button>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        {!item.read && (
                          <button
                            type="button"
                            onClick={() => markRead(item.id)}
                            aria-label={`Mark "${item.title}" as read`}
                            title="Mark as read"
                            className="rounded-md p-1 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteNotification(item.id)}
                          aria-label={t.commonDelete}
                          title={t.commonDelete}
                          className="rounded-md p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            /* Preferences & Browser Notifications Tab */
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {/* General Delivery Switches */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {t.notificationsSettingsHeading}
                </div>
                {[
                  {
                    key: 'taskRemindersEnabled' as const,
                    label: 'Task, Exam & Calendar Reminders',
                    desc: 'Notify when exams, calendar events, or tasks are due soon.',
                    value: settings.taskRemindersEnabled,
                  },
                  {
                    key: 'documentRemindersEnabled' as const,
                    label: 'Saved Document Reminders',
                    desc: 'Periodic reminder when PDFs or workspace items await review.',
                    value: settings.documentRemindersEnabled,
                  },
                  {
                    key: 'inAppToastsEnabled' as const,
                    label: 'In-App Toast Banners',
                    desc: 'Show brief pop-up banners at bottom-right for new alerts.',
                    value: settings.inAppToastsEnabled,
                  },
                ].map((toggle) => (
                  <div
                    key={toggle.key}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 p-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {toggle.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {toggle.desc}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={toggle.value}
                      aria-label={toggle.label}
                      onClick={() => updateSettings({ [toggle.key]: !toggle.value })}
                      className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
                        toggle.value ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                          toggle.value
                            ? 'translate-x-4 rtl:-translate-x-4 ms-0.5'
                            : 'translate-x-0.5 rtl:-translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>

              {/* Browser Web Notifications */}
              <div className="rounded-xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/25 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Browser Notifications
                  </div>
                  <span className="text-[11px] font-mono font-semibold text-blue-700 dark:text-blue-300">
                    {browserPushStatus.permission}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  {browserPushStatus.supported
                    ? 'Uses the browser Web Notifications API for active-session alerts. Remote background server push when closed is not active without a dedicated push server.'
                    : 'This browser does not support the Web Notifications API.'}
                </p>
                {browserPushStatus.supported && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleRequestPush}
                      className="rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-[11px] font-semibold text-white transition"
                    >
                      {browserPushStatus.permission === 'granted'
                        ? 'Permission Granted'
                        : 'Enable Browser Notifications'}
                    </button>
                    <button
                      type="button"
                      onClick={handleTestPush}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition"
                    >
                      Send Test Alert
                    </button>
                  </div>
                )}
                {pushFeedback && (
                  <div className="text-[11px] font-medium text-blue-700 dark:text-blue-300">
                    {pushFeedback}
                  </div>
                )}
              </div>

              {/* 8 Category Toggles */}
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Notification Categories ({settings.enabledCategories.length}/8 enabled)
                </div>
                <div className="space-y-1.5">
                  {NOTIFICATION_CATEGORIES.map((cat) => {
                    const enabled = settings.enabledCategories.includes(cat.id);
                    return (
                      <div
                        key={cat.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-slate-800 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {cat.label}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                            {cat.description}
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          aria-label={`Toggle ${cat.label}`}
                          onClick={() => toggleCategorySetting(cat.id)}
                          className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
                            enabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                              enabled
                                ? 'translate-x-4 rtl:-translate-x-4 ms-0.5'
                                : 'translate-x-0.5 rtl:-translate-x-0.5'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useNotifications();
  const { t } = useWorkspace();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-16 md:bottom-20 end-4 z-50 flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none no-print"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-slate-200 dark:border-[#2878FF]/30 bg-white/95 dark:bg-[#172C49]/95 backdrop-blur-xl px-4 py-3 shadow-xl"
        >
          <div className="mt-0.5">{typeIcon(toast.type)}</div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-slate-900 dark:text-white">{toast.title}</div>
            <div className="text-xs text-slate-600 dark:text-[#AFC4E8] leading-snug mt-0.5">
              {toast.message}
            </div>
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label={t.commonClose}
            className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
