import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  sanitizeNotificationCategory,
  sanitizeNotificationSettings,
  type AppNotification,
  type NotificationCategory,
  type NotificationSettings,
  type NotificationType,
} from '../types/notifications';

export type { AppNotification, NotificationCategory, NotificationSettings, NotificationType };

export interface ToastItem extends AppNotification {}

export interface BrowserPushStatus {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  serviceWorkerReady: boolean;
}

export interface CloudNotificationHandlers {
  saveNotification: (item: AppNotification) => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: (ids: string[]) => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  clearAll: (ids: string[]) => Promise<void>;
  saveSettings: (settings: NotificationSettings) => Promise<void>;
}

interface NotifyOptions {
  title: string;
  message: string;
  type?: NotificationType;
  category?: NotificationCategory;
  targetRoute?: string;
  actionLabel?: string;
  dedupKey?: string;
  silentToast?: boolean;
}

interface NotificationContextValue {
  notifications: AppNotification[];
  toasts: ToastItem[];
  unreadCount: number;
  settings: NotificationSettings;
  browserPushStatus: BrowserPushStatus;
  notify: (opts: NotifyOptions) => void;
  dismissToast: (id: string) => void;
  markAllRead: () => void;
  markRead: (id: string) => void;
  deleteNotification: (id: string) => void;
  clearNotifications: () => void;
  updateSettings: (patch: Partial<NotificationSettings>) => Promise<void>;
  toggleCategorySetting: (category: NotificationCategory) => Promise<void>;
  requestBrowserPushPermission: () => Promise<NotificationPermission | 'unsupported'>;
  sendBrowserTestNotification: () => Promise<{ ok: boolean; detail: string }>;
  registerCloudHandlers: (handlers: CloudNotificationHandlers | null) => void;
  hydrateFromCloud: (cloudItems: AppNotification[], mergeWithLocal?: boolean) => void;
  hydrateSettingsFromCloud: (cloudSettings: NotificationSettings) => void;
}

const NOTIF_STORAGE_KEY = 'lifehub_notifications_v2';
const LEGACY_NOTIF_STORAGE_KEY = 'lifehub_notifications_v1';
const SETTINGS_STORAGE_KEY = 'lifehub_notification_settings_v1';
const INITIAL_ANNOUNCEMENT_KEY = 'lifehub_notif_seeded_v2';

function inferCategory(title: string, message: string): NotificationCategory {
  const combined = `${title} ${message}`.toLowerCase();
  if (combined.includes('sign-in') || combined.includes('signed in') || combined.includes('signed out')) {
    return 'security';
  }
  if (combined.includes('account') || combined.includes('google')) {
    return 'account';
  }
  if (combined.includes('lifehub ai') || combined.includes('assistant')) {
    return 'ai-updates';
  }
  if (combined.includes('reminder') || combined.includes('due') || combined.includes('exam')) {
    return 'task-reminder';
  }
  if (combined.includes('saved') || combined.includes('draft') || combined.includes('design') || combined.includes('wallpaper') || combined.includes('palette')) {
    return 'document-reminder';
  }
  return 'features';
}

function sanitizeStoredNotification(raw: unknown): AppNotification | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 100) : '';
  const message = typeof obj.message === 'string' ? obj.message.trim().slice(0, 400) : '';
  if (!title || !message) return null;
  const type: NotificationType =
    obj.type === 'success' || obj.type === 'warning' || obj.type === 'error' ? obj.type : 'info';
  const id =
    typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64)
      : `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  return {
    id,
    title,
    message,
    category: obj.category ? sanitizeNotificationCategory(obj.category) : inferCategory(title, message),
    type,
    createdAt:
      typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt)
        ? obj.createdAt
        : Date.now(),
    read: Boolean(obj.read),
    targetRoute: typeof obj.targetRoute === 'string' ? obj.targetRoute.slice(0, 120) : undefined,
    actionLabel: typeof obj.actionLabel === 'string' ? obj.actionLabel.slice(0, 40) : undefined,
    dedupKey: typeof obj.dedupKey === 'string' ? obj.dedupKey.slice(0, 100) : undefined,
  };
}

function readStoredNotifications(): AppNotification[] {
  try {
    const rawV2 = localStorage.getItem(NOTIF_STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2);
      if (Array.isArray(parsed)) {
        return parsed
          .map(sanitizeStoredNotification)
          .filter((x): x is AppNotification => x !== null)
          .slice(0, 50);
      }
    }
    const rawLegacy = localStorage.getItem(LEGACY_NOTIF_STORAGE_KEY);
    if (rawLegacy) {
      const parsed = JSON.parse(rawLegacy);
      if (Array.isArray(parsed)) {
        return parsed
          .map(sanitizeStoredNotification)
          .filter((x): x is AppNotification => x !== null)
          .slice(0, 50);
      }
    }
  } catch {
    // ignore storage read errors
  }

  // First-run genuine release welcome notifications (seeded once, non-spammy)
  try {
    if (!localStorage.getItem(INITIAL_ANNOUNCEMENT_KEY)) {
      localStorage.setItem(INITIAL_ANNOUNCEMENT_KEY, '1');
      const now = Date.now();
      return [
        {
          id: 'notif_welcome_lifehub_suite',
          title: 'Personalized Dashboard & LifeHub AI Ready',
          message:
            'Customize your homepage layout, explore LifeHub AI Assistant, and manage notification categories right here.',
          category: 'new-tools',
          type: 'info',
          createdAt: now,
          read: false,
          targetRoute: '#assistant',
          actionLabel: 'Open LifeHub AI',
          dedupKey: 'lifehub_release_v3_welcome',
        },
        {
          id: 'notif_privacy_system_note',
          title: 'Local-First Privacy Active',
          message:
            'Your files process directly in your browser. Preferences save locally for guests or sync privately when signed in.',
          category: 'system',
          type: 'success',
          createdAt: now - 1000,
          read: false,
          targetRoute: '#dashboard-customizer',
          actionLabel: 'Customize Dashboard',
          dedupKey: 'lifehub_privacy_system_v1',
        },
      ];
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

function writeStoredNotifications(list: AppNotification[]): void {
  try {
    localStorage.setItem(NOTIF_STORAGE_KEY, JSON.stringify(list.slice(0, 50)));
  } catch {
    // Ignore storage quota errors
  }
}

function readStoredSettings(): NotificationSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_NOTIFICATION_SETTINGS };
    return sanitizeNotificationSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
}

function writeStoredSettings(settings: NotificationSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

async function deliverBrowserNotification(title: string, body: string, tag?: string): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: tag || 'lifehub-notification',
        });
        return true;
      }
    }
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag: tag || 'lifehub-notification',
    });
    return true;
  } catch {
    return false;
  }
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    readStoredNotifications()
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [settings, setSettings] = useState<NotificationSettings>(() => readStoredSettings());
  const [browserPushStatus, setBrowserPushStatus] = useState<BrowserPushStatus>(() => ({
    supported: typeof window !== 'undefined' && 'Notification' in window,
    permission:
      typeof window !== 'undefined' && 'Notification' in window
        ? Notification.permission
        : 'unsupported',
    serviceWorkerReady: false,
  }));

  const cloudHandlersRef = useRef<CloudNotificationHandlers | null>(null);
  const notificationsRef = useRef(notifications);
  notificationsRef.current = notifications;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    writeStoredNotifications(notifications);
  }, [notifications]);

  useEffect(() => {
    writeStoredSettings(settings);
  }, [settings]);

  useEffect(() => {
    let active = true;
    const refreshPushStatus = async () => {
      const supported = typeof window !== 'undefined' && 'Notification' in window;
      const permission = supported ? Notification.permission : 'unsupported';
      let swReady = false;
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        try {
          const reg = await navigator.serviceWorker.getRegistration();
          swReady = Boolean(reg?.active || reg?.installing || reg?.waiting);
        } catch {
          swReady = false;
        }
      }
      if (active) {
        setBrowserPushStatus({ supported, permission, serviceWorkerReady: swReady });
      }
    };
    refreshPushStatus();
    return () => {
      active = false;
    };
  }, []);

  const registerCloudHandlers = useCallback((handlers: CloudNotificationHandlers | null) => {
    cloudHandlersRef.current = handlers;
  }, []);

  const hydrateFromCloud = useCallback((cloudItems: AppNotification[]) => {
    setNotifications((prev) => {
      const map = new Map<string, AppNotification>();
      for (const item of cloudItems) {
        map.set(item.id, item);
      }
      for (const localItem of prev) {
        if (!map.has(localItem.id)) {
          // Keep pre-seeded or recent un-synced local items cleanly without losing them
          if (localItem.dedupKey && cloudItems.some((c) => c.dedupKey === localItem.dedupKey)) {
            continue;
          }
          map.set(localItem.id, localItem);
        }
      }
      return Array.from(map.values())
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 50);
    });
  }, []);

  const hydrateSettingsFromCloud = useCallback((cloudSettings: NotificationSettings) => {
    setSettings((prev) =>
      cloudSettings.updatedAt >= prev.updatedAt ? sanitizeNotificationSettings(cloudSettings) : prev
    );
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    ({
      title,
      message,
      type = 'info',
      category,
      targetRoute,
      actionLabel,
      dedupKey,
      silentToast = false,
    }: NotifyOptions) => {
      const resolvedCategory = category || inferCategory(title, message);
      const curSettings = settingsRef.current;

      if (!curSettings.enabledCategories.includes(resolvedCategory)) {
        return;
      }
      if (resolvedCategory === 'task-reminder' && !curSettings.taskRemindersEnabled) {
        return;
      }
      if (resolvedCategory === 'document-reminder' && !curSettings.documentRemindersEnabled) {
        return;
      }
      if (
        dedupKey &&
        notificationsRef.current.some((item) => item.dedupKey === dedupKey)
      ) {
        return;
      }

      const id = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const entry: AppNotification = {
        id,
        title: title.trim().slice(0, 100),
        message: message.trim().slice(0, 400),
        category: resolvedCategory,
        type,
        createdAt: Date.now(),
        read: false,
        targetRoute: targetRoute?.slice(0, 120),
        actionLabel: actionLabel?.slice(0, 40),
        dedupKey: dedupKey?.slice(0, 100),
      };

      setNotifications((prev) => [entry, ...prev].slice(0, 50));

      if (cloudHandlersRef.current) {
        void cloudHandlersRef.current.saveNotification(entry);
      }

      if (!silentToast && curSettings.inAppToastsEnabled) {
        setToasts((prev) => [...prev, entry].slice(-4));
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, 4500);
      }

      if (curSettings.browserPushEnabled && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        void deliverBrowserNotification(entry.title, entry.message, entry.id);
      }
    },
    []
  );

  const markAllRead = useCallback(() => {
    const unreadIds = notificationsRef.current.filter((n) => !n.read).map((n) => n.id);
    if (unreadIds.length === 0) return;
    setNotifications((prev) => prev.map((n) => (n.read ? n : { ...n, read: true })));
    if (cloudHandlersRef.current) {
      void cloudHandlersRef.current.markAllRead(unreadIds);
    }
  }, []);

  const markRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    if (cloudHandlersRef.current) {
      void cloudHandlersRef.current.markRead(id);
    }
  }, []);

  const deleteNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    setToasts((prev) => prev.filter((t) => t.id !== id));
    if (cloudHandlersRef.current) {
      void cloudHandlersRef.current.deleteNotification(id);
    }
  }, []);

  const clearNotifications = useCallback(() => {
    const ids = notificationsRef.current.map((n) => n.id);
    setNotifications([]);
    setToasts([]);
    if (cloudHandlersRef.current && ids.length > 0) {
      void cloudHandlersRef.current.clearAll(ids);
    }
  }, []);

  const updateSettings = useCallback(async (patch: Partial<NotificationSettings>) => {
    const next = sanitizeNotificationSettings({
      ...settingsRef.current,
      ...patch,
      updatedAt: Date.now(),
    });
    setSettings(next);
    if (cloudHandlersRef.current) {
      await cloudHandlersRef.current.saveSettings(next);
    }
  }, []);

  const toggleCategorySetting = useCallback(
    async (category: NotificationCategory) => {
      const current = settingsRef.current.enabledCategories;
      const exists = current.includes(category);
      const nextCategories = exists
        ? current.filter((c) => c !== category)
        : [...current, category];
      await updateSettings({ enabledCategories: nextCategories });
    },
    [updateSettings]
  );

  const requestBrowserPushPermission = useCallback(async (): Promise<
    NotificationPermission | 'unsupported'
  > => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    try {
      const perm = await Notification.requestPermission();
      let swReady = false;
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        swReady = Boolean(reg?.active || reg?.installing || reg?.waiting);
      }
      setBrowserPushStatus({ supported: true, permission: perm, serviceWorkerReady: swReady });
      if (perm === 'granted') {
        await updateSettings({ browserPushEnabled: true });
      } else if (perm === 'denied') {
        await updateSettings({ browserPushEnabled: false });
      }
      return perm;
    } catch {
      return Notification.permission;
    }
  }, [updateSettings]);

  const sendBrowserTestNotification = useCallback(async (): Promise<{
    ok: boolean;
    detail: string;
  }> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return {
        ok: false,
        detail: 'This browser does not support the Web Notifications API.',
      };
    }
    if (Notification.permission !== 'granted') {
      return {
        ok: false,
        detail:
          Notification.permission === 'denied'
            ? 'Browser notifications are currently blocked in site settings.'
            : 'Click "Enable Browser Notifications" first to grant permission.',
      };
    }
    const ok = await deliverBrowserNotification(
      'LifeHub Notifications Active',
      'Browser alerts are enabled for your LifeHub reminders and updates.',
      'lifehub-test-push'
    );
    return ok
      ? { ok: true, detail: 'Test browser notification sent.' }
      : { ok: false, detail: 'Unable to display browser notification in this iframe/browser context.' };
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        toasts,
        unreadCount,
        settings,
        browserPushStatus,
        notify,
        dismissToast,
        markAllRead,
        markRead,
        deleteNotification,
        clearNotifications,
        updateSettings,
        toggleCategorySetting,
        requestBrowserPushPermission,
        sendBrowserTestNotification,
        registerCloudHandlers,
        hydrateFromCloud,
        hydrateSettingsFromCloud,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export function useNotifications(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used within NotificationProvider');
  return ctx;
}
