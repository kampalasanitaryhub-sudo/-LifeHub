export type NotificationType = 'success' | 'info' | 'warning' | 'error';

export type NotificationCategory =
  | 'account'
  | 'new-tools'
  | 'features'
  | 'document-reminder'
  | 'task-reminder'
  | 'ai-updates'
  | 'security'
  | 'system';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  type: NotificationType;
  createdAt: number;
  read: boolean;
  targetRoute?: string;
  actionLabel?: string;
  dedupKey?: string;
}

export interface NotificationSettings {
  enabledCategories: NotificationCategory[];
  taskRemindersEnabled: boolean;
  documentRemindersEnabled: boolean;
  inAppToastsEnabled: boolean;
  browserPushEnabled: boolean;
  updatedAt: number;
}

export const NOTIFICATION_CATEGORIES: Array<{
  id: NotificationCategory;
  label: string;
  description: string;
}> = [
  {
    id: 'account',
    label: 'Account Updates',
    description: 'Google sign-in/out and cross-device workspace sync status.',
  },
  {
    id: 'new-tools',
    label: 'New LifeHub Tools',
    description: 'Announcements when new tool suites or utilities join LifeHub.',
  },
  {
    id: 'features',
    label: 'Features & Improvements',
    description: 'Dashboard customizations, upgrades, and saved project confirmations.',
  },
  {
    id: 'document-reminder',
    label: 'Saved Document Reminders',
    description: 'Helpful reminders about your saved CVs, PDFs, designs, and drafts.',
  },
  {
    id: 'task-reminder',
    label: 'Task & Study Reminders',
    description: 'Reminders for upcoming study exams, calendar events, and to-dos.',
  },
  {
    id: 'ai-updates',
    label: 'AI Assistant Updates',
    description: 'LifeHub AI status notices and tool-handoff completions.',
  },
  {
    id: 'security',
    label: 'Security & Sign-In Alerts',
    description: 'Sign-in activity, authentication notices, and local privacy confirmations.',
  },
  {
    id: 'system',
    label: 'System Announcements',
    description: 'General LifeHub platform notices and offline readiness updates.',
  },
];

export const ALL_NOTIFICATION_CATEGORIES: NotificationCategory[] = NOTIFICATION_CATEGORIES.map(
  (c) => c.id
);

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabledCategories: [...ALL_NOTIFICATION_CATEGORIES],
  taskRemindersEnabled: true,
  documentRemindersEnabled: true,
  inAppToastsEnabled: true,
  browserPushEnabled: false,
  updatedAt: 0,
};

const VALID_CATEGORIES = new Set<string>(ALL_NOTIFICATION_CATEGORIES);

export function sanitizeNotificationCategory(raw: unknown): NotificationCategory {
  if (typeof raw === 'string' && VALID_CATEGORIES.has(raw)) {
    return raw as NotificationCategory;
  }
  return 'system';
}

export function sanitizeNotificationSettings(raw: unknown): NotificationSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  const enabledCategories = Array.isArray(obj.enabledCategories)
    ? Array.from(
        new Set(
          obj.enabledCategories.filter(
            (c): c is NotificationCategory => typeof c === 'string' && VALID_CATEGORIES.has(c)
          )
        )
      )
    : [...ALL_NOTIFICATION_CATEGORIES];

  return {
    enabledCategories,
    taskRemindersEnabled:
      typeof obj.taskRemindersEnabled === 'boolean' ? obj.taskRemindersEnabled : true,
    documentRemindersEnabled:
      typeof obj.documentRemindersEnabled === 'boolean' ? obj.documentRemindersEnabled : true,
    inAppToastsEnabled:
      typeof obj.inAppToastsEnabled === 'boolean' ? obj.inAppToastsEnabled : true,
    browserPushEnabled:
      typeof obj.browserPushEnabled === 'boolean' ? obj.browserPushEnabled : false,
    updatedAt:
      typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : Date.now(),
  };
}

export function buildFirestoreNotificationPayload(item: AppNotification) {
  return {
    title: (item.title.trim() || 'Notification').slice(0, 100),
    message: (item.message.trim() || 'LifeHub update').slice(0, 400),
    category: sanitizeNotificationCategory(item.category),
    type: item.type,
    read: Boolean(item.read),
    targetRoute: (item.targetRoute || '').slice(0, 120),
    actionLabel: (item.actionLabel || '').slice(0, 40),
    dedupKey: (item.dedupKey || '').slice(0, 100),
  };
}

export function buildFirestoreNotificationSettingsPayload(settings: NotificationSettings) {
  return {
    enabledCategories: settings.enabledCategories.slice(0, 10),
    taskRemindersEnabled: Boolean(settings.taskRemindersEnabled),
    documentRemindersEnabled: Boolean(settings.documentRemindersEnabled),
    inAppToastsEnabled: Boolean(settings.inAppToastsEnabled),
    browserPushEnabled: Boolean(settings.browserPushEnabled),
  };
}
