import type {
  CalcHistoryEntry,
  CalendarEventCategory,
  CalendarEventRecord,
  CustomTimerPreset,
  StopwatchLap,
} from '../types/everyday';

const STORAGE_KEYS = {
  standardHistory: 'lifehub_calc_history_v1',
  scientificHistory: 'lifehub_sci_calc_history_v1',
  stopwatchState: 'lifehub_stopwatch_state_v1',
  timerState: 'lifehub_timer_state_v1',
  timerPresets: 'lifehub_timer_presets_v1',
  calendarEvents: 'lifehub_calendar_events_v1',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in private browsing mode
  }
}

// Calculator Histories
export function readCalcHistory(kind: 'standard' | 'scientific'): CalcHistoryEntry[] {
  const key = kind === 'standard' ? STORAGE_KEYS.standardHistory : STORAGE_KEYS.scientificHistory;
  const list = readJson<CalcHistoryEntry[]>(key, []);
  return Array.isArray(list) ? list.slice(0, 40) : [];
}

export function writeCalcHistory(
  kind: 'standard' | 'scientific',
  entries: CalcHistoryEntry[]
): void {
  const key = kind === 'standard' ? STORAGE_KEYS.standardHistory : STORAGE_KEYS.scientificHistory;
  writeJson(key, entries.slice(0, 40));
}

// Stopwatch Local Persistence (supports inactive-tab accuracy + page reload survival)
export interface PersistedStopwatchState {
  running: boolean;
  accumulatedMs: number;
  startedAtMs: number | null;
  laps: StopwatchLap[];
}

export function readPersistedStopwatch(): PersistedStopwatchState {
  const raw = readJson<PersistedStopwatchState>(STORAGE_KEYS.stopwatchState, {
    running: false,
    accumulatedMs: 0,
    startedAtMs: null,
    laps: [],
  });
  return {
    running: Boolean(raw.running),
    accumulatedMs: Math.max(0, Number(raw.accumulatedMs || 0)),
    startedAtMs: typeof raw.startedAtMs === 'number' ? raw.startedAtMs : null,
    laps: Array.isArray(raw.laps) ? raw.laps.slice(0, 200) : [],
  };
}

export function writePersistedStopwatch(state: PersistedStopwatchState): void {
  writeJson(STORAGE_KEYS.stopwatchState, state);
}

// Timer Local Persistence & Custom User Presets
export interface PersistedTimerState {
  status: 'idle' | 'running' | 'paused' | 'alarming';
  durationMs: number;
  remainingMs: number;
  endTimestampMs: number | null;
  label: string;
}

export function readPersistedTimer(): PersistedTimerState {
  const raw = readJson<PersistedTimerState>(STORAGE_KEYS.timerState, {
    status: 'idle',
    durationMs: 300_000,
    remainingMs: 300_000,
    endTimestampMs: null,
    label: '5m Focus',
  });
  return {
    status:
      raw.status === 'running' || raw.status === 'paused' || raw.status === 'alarming'
        ? raw.status
        : 'idle',
    durationMs: Math.max(1000, Number(raw.durationMs || 300_000)),
    remainingMs: Math.max(0, Number(raw.remainingMs ?? 300_000)),
    endTimestampMs: typeof raw.endTimestampMs === 'number' ? raw.endTimestampMs : null,
    label: String(raw.label || 'Timer').slice(0, 60),
  };
}

export function writePersistedTimer(state: PersistedTimerState): void {
  writeJson(STORAGE_KEYS.timerState, state);
}

export function readCustomTimerPresets(): CustomTimerPreset[] {
  const list = readJson<CustomTimerPreset[]>(STORAGE_KEYS.timerPresets, []);
  return Array.isArray(list) ? list.slice(0, 20) : [];
}

export function writeCustomTimerPresets(presets: CustomTimerPreset[]): void {
  writeJson(STORAGE_KEYS.timerPresets, presets.slice(0, 20));
}

// Calendar Events Local Storage & Strict Firestore Payload Normalization
const ALLOWED_EVENT_CATEGORIES = new Set<CalendarEventCategory>([
  'Personal',
  'Work',
  'Appointment',
  'Birthday',
  'Reminder',
]);

export function sanitizeCalendarEventRecord(
  raw: Partial<CalendarEventRecord> & { id?: string }
): CalendarEventRecord {
  const cleanId =
    String(raw.id || `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 64) || 'ev_item';
  const rawDate = String(raw.dateKey || new Date().toISOString().slice(0, 10));
  const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
    ? rawDate
    : new Date().toISOString().slice(0, 10);
  const startTime =
    typeof raw.startTime === 'string' && /^[0-2]\d:[0-5]\d$/.test(raw.startTime)
      ? raw.startTime
      : '';
  const endTime =
    typeof raw.endTime === 'string' && /^[0-2]\d:[0-5]\d$/.test(raw.endTime)
      ? raw.endTime
      : '';
  const reminderRaw = Math.round(Number(raw.reminderMinutes ?? -1));
  const reminderMinutes = Number.isFinite(reminderRaw)
    ? Math.max(-1, Math.min(10080, reminderRaw))
    : -1;
  const cat = ALLOWED_EVENT_CATEGORIES.has(raw.category as CalendarEventCategory)
    ? (raw.category as CalendarEventCategory)
    : 'Personal';

  return {
    id: cleanId,
    title: String(raw.title || 'Untitled Event').trim().slice(0, 120) || 'Untitled Event',
    dateKey,
    startTime,
    endTime,
    reminderMinutes,
    category: cat,
    notes: String(raw.notes || '').slice(0, 500),
    updatedAt: Number(raw.updatedAt || Date.now()),
  };
}

export function readLocalCalendarEvents(): CalendarEventRecord[] {
  const list = readJson<CalendarEventRecord[]>(STORAGE_KEYS.calendarEvents, []);
  if (!Array.isArray(list)) return [];
  return list.map((item) => sanitizeCalendarEventRecord(item));
}

export function writeLocalCalendarEvents(events: CalendarEventRecord[]): void {
  writeJson(STORAGE_KEYS.calendarEvents, events.slice(0, 500));
}

export function buildFirestoreCalendarEventPayload(
  event: Omit<CalendarEventRecord, 'updatedAt'>
): Omit<CalendarEventRecord, 'id' | 'updatedAt'> {
  const clean = sanitizeCalendarEventRecord(event);
  return {
    title: clean.title,
    dateKey: clean.dateKey,
    startTime: clean.startTime,
    endTime: clean.endTime,
    reminderMinutes: clean.reminderMinutes,
    category: clean.category,
    notes: clean.notes,
  };
}
