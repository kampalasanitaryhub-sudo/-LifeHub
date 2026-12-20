export type EverydayToolId =
  | 'calculator'
  | 'scientific-calculator'
  | 'age-calculator'
  | 'date-calculator'
  | 'unit-converter'
  | 'stopwatch'
  | 'timer'
  | 'password-generator'
  | 'calendar-planner'
  | 'percentage-calculator'
  | 'timezone-converter'
  | 'qr-scanner';

export interface CalcHistoryEntry {
  id: string;
  expression: string;
  result: string;
  timestamp: number;
  angleMode?: 'DEG' | 'RAD';
}

export type UnitCategoryKey =
  | 'length'
  | 'weight'
  | 'temperature'
  | 'volume'
  | 'area'
  | 'speed'
  | 'data';

export interface UnitDefinition {
  id: string;
  name: string;
  symbol: string;
  toBase: (value: number) => number;
  fromBase: (baseValue: number) => number;
}

export interface AgeCalculationResult {
  valid: boolean;
  error?: string;
  years: number;
  months: number;
  days: number;
  totalMonths: number;
  totalWeeks: number;
  remainingWeekDays: number;
  totalDays: number;
  nextBirthdayIso: string;
  daysUntilBirthday: number;
  isBirthdayToday: boolean;
  leapYearNote?: string;
}

export interface DateDiffResult {
  valid: boolean;
  error?: string;
  totalDays: number;
  signedDays: number;
  weeks: number;
  remainingDays: number;
  approxYears: number;
  approxMonths: number;
  approxDays: number;
  workingDaysInclusive: number;
  weekendDaysInclusive: number;
}

export type CalendarEventCategory =
  | 'Personal'
  | 'Work'
  | 'Appointment'
  | 'Birthday'
  | 'Reminder';

export interface CalendarEventRecord {
  id: string;
  title: string;
  dateKey: string; // YYYY-MM-DD
  startTime: string; // HH:MM or ''
  endTime: string; // HH:MM or ''
  reminderMinutes: number; // -1 for none, 0..10080
  category: CalendarEventCategory;
  notes: string;
  updatedAt: number;
}

export interface StopwatchLap {
  lapNumber: number;
  elapsedMs: number;
  splitMs: number;
}

export interface CustomTimerPreset {
  id: string;
  label: string;
  hours: number;
  minutes: number;
  seconds: number;
}

export type PercentCalcMode =
  | 'percent-of'
  | 'what-percent'
  | 'increase'
  | 'decrease'
  | 'difference'
  | 'reverse';

export interface PercentageCalculationOutput {
  valid: boolean;
  error?: string;
  primaryLabel: string;
  primaryValue: string;
  secondaryLabel?: string;
  secondaryValue?: string;
  steps: string[];
}

export interface TimeZoneOption {
  iana: string;
  cityLabel: string;
  regionLabel: string;
  searchText: string;
}

export interface ZonedConversionResult {
  valid: boolean;
  error?: string;
  sourceDateIso: string;
  sourceTime24: string;
  sourceFormatted: string;
  sourceOffsetLabel: string;
  targetDateIso: string;
  targetTime24: string;
  targetTime12: string;
  targetFormatted: string;
  targetOffsetLabel: string;
  offsetDifferenceLabel: string;
  dayDifference: number;
  dayDifferenceLabel: string;
}

export type QrPayloadKind = 'url' | 'email' | 'phone' | 'wifi' | 'text';

export interface QrScanParsedResult {
  raw: string;
  kind: QrPayloadKind;
  safeUrlHostname?: string;
  unsafeSchemeWarning?: string;
  wifi?: {
    ssid: string;
    security: string;
    password: string;
    hidden: boolean;
  };
  emailAddress?: string;
  phoneNumber?: string;
}
