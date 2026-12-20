import type {
  AgeCalculationResult,
  DateDiffResult,
  PercentageCalculationOutput,
  PercentCalcMode,
  QrScanParsedResult,
  TimeZoneOption,
  UnitCategoryKey,
  UnitDefinition,
  ZonedConversionResult,
} from '../types/everyday';

// ============================================================================
// 1. SAFE RECURSIVE-DESCENT SCIENTIFIC & STANDARD EXPRESSION EVALUATOR
// ============================================================================

export function formatCalcNumber(num: number): string {
  if (!Number.isFinite(num)) return 'Error';
  const cleaned = Math.abs(num) < 1e-12 ? 0 : num;
  if (Math.abs(cleaned) >= 1e12 || (cleaned !== 0 && Math.abs(cleaned) < 1e-9)) {
    return cleaned.toExponential(8).replace(/\.?0+e/, 'e');
  }
  const rounded = Number(cleaned.toPrecision(12));
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

type Token =
  | { type: 'num'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: string }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' };

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

const FUNCTIONS = new Set([
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'log',
  'ln',
  'sqrt',
  'cbrt',
  'abs',
  'round',
  'root',
]);

function normalizeExpressionText(raw: string): string {
  return raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√\(/g, 'sqrt(')
    .replace(/√(\d+(?:\.\d+)?)/g, 'sqrt($1)')
    .trim();
}

function tokenizeMathExpression(rawInput: string): Token[] {
  const input = normalizeExpressionText(rawInput);
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if ((ch >= '0' && ch <= '9') || ch === '.') {
      const start = i;
      let dotCount = 0;
      while (i < input.length && ((input[i] >= '0' && input[i] <= '9') || input[i] === '.')) {
        if (input[i] === '.') dotCount += 1;
        i += 1;
      }
      if (dotCount > 1) {
        throw new Error('Invalid number format with multiple decimals.');
      }
      // Support scientific notation like 1.5e-4 or 2e5 when immediately followed by digits or +/- digits
      if (
        i < input.length &&
        (input[i] === 'e' || input[i] === 'E') &&
        ((i + 1 < input.length && input[i + 1] >= '0' && input[i + 1] <= '9') ||
          (i + 2 < input.length &&
            (input[i + 1] === '+' || input[i + 1] === '-') &&
            input[i + 2] >= '0' &&
            input[i + 2] <= '9'))
      ) {
        i += 1;
        if (input[i] === '+' || input[i] === '-') i += 1;
        while (i < input.length && input[i] >= '0' && input[i] <= '9') {
          i += 1;
        }
      }
      const numStr = input.slice(start, i);
      const val = Number(numStr);
      if (!Number.isFinite(val)) {
        throw new Error(`Invalid number "${numStr}".`);
      }
      tokens.push({ type: 'num', value: val });
      continue;
    }

    if (/[a-zA-Z]/.test(ch)) {
      const start = i;
      while (i < input.length && /[a-zA-Z0-9_]/.test(input[i])) {
        i += 1;
      }
      const ident = input.slice(start, i).toLowerCase();
      tokens.push({ type: 'ident', value: ident });
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i += 1;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i += 1;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i += 1;
      continue;
    }
    if ('+-*/^%!'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i += 1;
      continue;
    }

    throw new Error(`Unsupported character "${ch}" in expression.`);
  }

  // Insert implicit multiplication tokens where mathematically standard:
  // e.g. 2pi, 2(3+4), (2)(3), pi(2), 5!2, 2sin(30)
  const expanded: Token[] = [];
  const canEndFactor = (t: Token) =>
    t.type === 'num' ||
    t.type === 'rparen' ||
    (t.type === 'op' && (t.value === '!' || t.value === '%')) ||
    (t.type === 'ident' && t.value in CONSTANTS);
  const canStartFactor = (t: Token) =>
    t.type === 'num' || t.type === 'lparen' || t.type === 'ident';

  for (let idx = 0; idx < tokens.length; idx += 1) {
    const curr = tokens[idx];
    if (expanded.length > 0) {
      const prev = expanded[expanded.length - 1];
      if (canEndFactor(prev) && canStartFactor(curr)) {
        // Note: function name followed by '(' is NOT implicit multiplication
        if (!(prev.type === 'ident' && FUNCTIONS.has(prev.value) && curr.type === 'lparen')) {
          expanded.push({ type: 'op', value: '*' });
        }
      }
    }
    expanded.push(curr);
  }

  return expanded;
}

function factorialInteger(n: number): number {
  if (!Number.isFinite(n) || n < 0 || Math.abs(n - Math.round(n)) > 1e-12) {
    throw new Error('Factorial requires a non-negative integer.');
  }
  const intVal = Math.round(n);
  if (intVal > 170) {
    throw new Error('Factorial exceeds floating-point limit (max 170!).');
  }
  let acc = 1;
  for (let i = 2; i <= intVal; i += 1) {
    acc *= i;
  }
  return acc;
}

export function evaluateScientificExpression(
  rawExpression: string,
  angleMode: 'DEG' | 'RAD' = 'DEG'
): { ok: true; value: number; formatted: string } | { ok: false; error: string } {
  try {
    const tokens = tokenizeMathExpression(rawExpression);
    if (tokens.length === 0) {
      return { ok: false, error: 'Enter an expression to calculate.' };
    }

    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const toRad = (v: number) => (angleMode === 'DEG' ? (v * Math.PI) / 180 : v);
    const fromRad = (v: number) => (angleMode === 'DEG' ? (v * 180) / Math.PI : v);

    function parseExpression(): number {
      return parseAddSub();
    }

    function parseAddSub(): number {
      let left = parseMulDiv();
      while (peek()?.type === 'op' && (peek() as { type: 'op'; value: string }).value.match(/^[+-]$/)) {
        const op = (consume() as { type: 'op'; value: string }).value;
        const right = parseMulDiv();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }

    function parseMulDiv(): number {
      let left = parseUnary();
      while (peek()?.type === 'op') {
        const opVal = (peek() as { type: 'op'; value: string }).value;
        if (opVal !== '*' && opVal !== '/') break;
        consume();
        const right = parseUnary();
        if (opVal === '/') {
          if (Math.abs(right) < 1e-15) {
            throw new Error('Cannot divide by zero.');
          }
          left = left / right;
        } else {
          left = left * right;
        }
      }
      return left;
    }

    function parseUnary(): number {
      const next = peek();
      if (next?.type === 'op' && (next.value === '+' || next.value === '-')) {
        consume();
        const val = parseUnary();
        return next.value === '-' ? -val : val;
      }
      return parsePower();
    }

    function parsePower(): number {
      const base = parsePostfix();
      const next = peek();
      if (next?.type === 'op' && next.value === '^') {
        consume();
        const exponent = parseUnary();
        const res = Math.pow(base, exponent);
        if (!Number.isFinite(res)) {
          throw new Error('Exponentiation produced an undefined or infinite result.');
        }
        return res;
      }
      return base;
    }

    function parsePostfix(): number {
      let val = parsePrimary();
      while (peek()?.type === 'op') {
        const opVal = (peek() as { type: 'op'; value: string }).value;
        if (opVal === '!') {
          consume();
          val = factorialInteger(val);
        } else if (opVal === '%') {
          consume();
          val = val / 100;
        } else {
          break;
        }
      }
      return val;
    }

    function parsePrimary(): number {
      const tok = peek();
      if (!tok) {
        throw new Error('Unexpected end of expression.');
      }

      if (tok.type === 'num') {
        consume();
        return tok.value;
      }

      if (tok.type === 'lparen') {
        consume();
        const inner = parseExpression();
        if (peek()?.type !== 'rparen') {
          throw new Error('Missing closing parenthesis ")".');
        }
        consume();
        return inner;
      }

      if (tok.type === 'ident') {
        consume();
        if (tok.value in CONSTANTS) {
          return CONSTANTS[tok.value];
        }
        if (FUNCTIONS.has(tok.value)) {
          if (peek()?.type !== 'lparen') {
            throw new Error(`Function "${tok.value}" must be followed by "(".`);
          }
          consume(); // consume '('
          const args: number[] = [];
          if (peek()?.type !== 'rparen') {
            args.push(parseExpression());
            while (peek()?.type === 'comma') {
              consume();
              args.push(parseExpression());
            }
          }
          if (peek()?.type !== 'rparen') {
            throw new Error(`Missing closing ")" for ${tok.value}().`);
          }
          consume();

          if (tok.value === 'root') {
            if (args.length !== 2) {
              throw new Error('root(n, x) requires two arguments: degree n and value x.');
            }
            const [nDeg, val] = args;
            if (nDeg === 0) throw new Error('Root degree cannot be zero.');
            if (val < 0 && Math.abs(nDeg % 2) === 1 && Number.isInteger(nDeg)) {
              return -Math.pow(-val, 1 / nDeg);
            }
            if (val < 0) {
              throw new Error('Even root of a negative number is undefined in real numbers.');
            }
            return Math.pow(val, 1 / nDeg);
          }

          if (args.length !== 1) {
            throw new Error(`Function "${tok.value}" expects 1 argument.`);
          }
          const x = args[0];
          switch (tok.value) {
            case 'sin': {
              const r = Math.sin(toRad(x));
              return Math.abs(r) < 1e-12 ? 0 : r;
            }
            case 'cos': {
              const r = Math.cos(toRad(x));
              return Math.abs(r) < 1e-12 ? 0 : r;
            }
            case 'tan': {
              const rad = toRad(x);
              const cosVal = Math.cos(rad);
              if (Math.abs(cosVal) < 1e-12) {
                throw new Error('Tangent is undefined at odd multiples of 90° (π/2 rad).');
              }
              const r = Math.tan(rad);
              return Math.abs(r) < 1e-12 ? 0 : r;
            }
            case 'asin': {
              if (x < -1 || x > 1) {
                throw new Error('asin(x) domain error: input must be between -1 and 1.');
              }
              return fromRad(Math.asin(x));
            }
            case 'acos': {
              if (x < -1 || x > 1) {
                throw new Error('acos(x) domain error: input must be between -1 and 1.');
              }
              return fromRad(Math.acos(x));
            }
            case 'atan':
              return fromRad(Math.atan(x));
            case 'log':
              if (x <= 0) {
                throw new Error('log(x) domain error: input must be greater than 0.');
              }
              return Math.log10(x);
            case 'ln':
              if (x <= 0) {
                throw new Error('ln(x) domain error: input must be greater than 0.');
              }
              return Math.log(x);
            case 'sqrt':
              if (x < 0) {
                throw new Error('Square root of a negative number is undefined.');
              }
              return Math.sqrt(x);
            case 'cbrt':
              return Math.cbrt(x);
            case 'abs':
              return Math.abs(x);
            case 'round':
              return Math.round(x);
            default:
              throw new Error(`Unknown function "${tok.value}".`);
          }
        }
        throw new Error(`Unknown identifier "${tok.value}".`);
      }

      throw new Error('Unexpected syntax in expression.');
    }

    const result = parseExpression();
    if (pos < tokens.length) {
      throw new Error('Unexpected trailing input in expression.');
    }
    if (!Number.isFinite(result)) {
      throw new Error('Calculation result is out of range.');
    }

    return { ok: true, value: result, formatted: formatCalcNumber(result) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid expression.',
    };
  }
}

// ============================================================================
// 2. AGE & DATE CALCULATORS (UTC Calendar Safe)
// ============================================================================

export function parseIsoDateParts(iso: string): { year: number; month: number; day: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [yStr, mStr, dStr] = iso.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() + 1 !== month ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function formatIsoDateParts(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInCalendarMonth(year: number, month1to12: number): number {
  return new Date(Date.UTC(year, month1to12, 0)).getUTCDate();
}

export function todayLocalIsoDate(): string {
  const now = new Date();
  return formatIsoDateParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function calculateExactAge(dobIso: string, referenceIso: string): AgeCalculationResult {
  const dob = parseIsoDateParts(dobIso);
  const ref = parseIsoDateParts(referenceIso);
  if (!dob || !ref) {
    return {
      valid: false,
      error: 'Please enter valid birth and reference dates (YYYY-MM-DD).',
      years: 0,
      months: 0,
      days: 0,
      totalMonths: 0,
      totalWeeks: 0,
      remainingWeekDays: 0,
      totalDays: 0,
      nextBirthdayIso: '',
      daysUntilBirthday: 0,
      isBirthdayToday: false,
    };
  }

  const dobUtc = Date.UTC(dob.year, dob.month - 1, dob.day);
  const refUtc = Date.UTC(ref.year, ref.month - 1, ref.day);
  if (dobUtc > refUtc) {
    return {
      valid: false,
      error: 'Date of birth cannot be after the reference date.',
      years: 0,
      months: 0,
      days: 0,
      totalMonths: 0,
      totalWeeks: 0,
      remainingWeekDays: 0,
      totalDays: 0,
      nextBirthdayIso: '',
      daysUntilBirthday: 0,
      isBirthdayToday: false,
    };
  }

  let years = ref.year - dob.year;
  let months = ref.month - dob.month;
  let days = ref.day - dob.day;

  if (days < 0) {
    months -= 1;
    const prevMonth = ref.month === 1 ? 12 : ref.month - 1;
    const prevMonthYear = ref.month === 1 ? ref.year - 1 : ref.year;
    days += daysInCalendarMonth(prevMonthYear, prevMonth);
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const totalDays = Math.round((refUtc - dobUtc) / 86_400_000);
  const totalMonths = years * 12 + months;
  const totalWeeks = Math.floor(totalDays / 7);
  const remainingWeekDays = totalDays % 7;

  // Next birthday handling including Feb 29 leap-day births
  const getBirthdayInYear = (targetYear: number): { year: number; month: number; day: number } => {
    if (dob.month === 2 && dob.day === 29 && !isLeapYear(targetYear)) {
      return { year: targetYear, month: 2, day: 28 };
    }
    return { year: targetYear, month: dob.month, day: dob.day };
  };

  const thisYearBday = getBirthdayInYear(ref.year);
  const thisYearBdayUtc = Date.UTC(thisYearBday.year, thisYearBday.month - 1, thisYearBday.day);
  const isBirthdayToday = thisYearBdayUtc === refUtc;
  const nextBday =
    thisYearBdayUtc > refUtc ? thisYearBday : getBirthdayInYear(ref.year + 1);
  const nextBdayUtc = Date.UTC(nextBday.year, nextBday.month - 1, nextBday.day);
  const daysUntilBirthday = isBirthdayToday
    ? 0
    : Math.round((nextBdayUtc - refUtc) / 86_400_000);

  const leapYearNote =
    dob.month === 2 && dob.day === 29
      ? 'Born on Leap Day (Feb 29): non-leap year birthdays are observed on Feb 28 for countdown calculations.'
      : undefined;

  return {
    valid: true,
    years,
    months,
    days,
    totalMonths,
    totalWeeks,
    remainingWeekDays,
    totalDays,
    nextBirthdayIso: formatIsoDateParts(nextBday.year, nextBday.month, nextBday.day),
    daysUntilBirthday,
    isBirthdayToday,
    leapYearNote,
  };
}

export function calculateDateDifference(startIso: string, endIso: string): DateDiffResult {
  const start = parseIsoDateParts(startIso);
  const end = parseIsoDateParts(endIso);
  if (!start || !end) {
    return {
      valid: false,
      error: 'Please enter valid start and end dates.',
      totalDays: 0,
      signedDays: 0,
      weeks: 0,
      remainingDays: 0,
      approxYears: 0,
      approxMonths: 0,
      approxDays: 0,
      workingDaysInclusive: 0,
      weekendDaysInclusive: 0,
    };
  }

  const startUtc = Date.UTC(start.year, start.month - 1, start.day);
  const endUtc = Date.UTC(end.year, end.month - 1, end.day);
  const signedDays = Math.round((endUtc - startUtc) / 86_400_000);
  const totalDays = Math.abs(signedDays);

  const earlier = startUtc <= endUtc ? start : end;
  const later = startUtc <= endUtc ? end : start;

  let approxYears = later.year - earlier.year;
  let approxMonths = later.month - earlier.month;
  let approxDays = later.day - earlier.day;
  if (approxDays < 0) {
    approxMonths -= 1;
    const prevMonth = later.month === 1 ? 12 : later.month - 1;
    const prevYear = later.month === 1 ? later.year - 1 : later.year;
    approxDays += daysInCalendarMonth(prevYear, prevMonth);
  }
  if (approxMonths < 0) {
    approxYears -= 1;
    approxMonths += 12;
  }

  const minUtc = Math.min(startUtc, endUtc);
  const maxUtc = Math.max(startUtc, endUtc);
  const inclusiveSpanDays = totalDays + 1;
  const fullWeeks = Math.floor(inclusiveSpanDays / 7);
  let workingDaysInclusive = fullWeeks * 5;
  let weekendDaysInclusive = fullWeeks * 2;
  const leftover = inclusiveSpanDays % 7;
  const startDow = new Date(minUtc).getUTCDay(); // 0=Sun..6=Sat
  for (let offset = 0; offset < leftover; offset += 1) {
    const dow = (startDow + offset) % 7;
    if (dow === 0 || dow === 6) {
      weekendDaysInclusive += 1;
    } else {
      workingDaysInclusive += 1;
    }
  }
  void maxUtc;

  return {
    valid: true,
    totalDays,
    signedDays,
    weeks: Math.floor(totalDays / 7),
    remainingDays: totalDays % 7,
    approxYears,
    approxMonths,
    approxDays,
    workingDaysInclusive,
    weekendDaysInclusive,
  };
}

export function addSubtractDate(
  baseIso: string,
  operation: 'add' | 'subtract',
  delta: { years?: number; months?: number; weeks?: number; days?: number }
): { valid: true; iso: string; dayOfWeek: string } | { valid: false; error: string } {
  const base = parseIsoDateParts(baseIso);
  if (!base) {
    return { valid: false, error: 'Please select a valid base date.' };
  }

  const sign = operation === 'add' ? 1 : -1;
  const addYears = Math.max(0, Math.round(delta.years || 0)) * sign;
  const addMonths = Math.max(0, Math.round(delta.months || 0)) * sign;
  const addWeeks = Math.max(0, Math.round(delta.weeks || 0)) * sign;
  const addDays = Math.max(0, Math.round(delta.days || 0)) * sign;

  // Apply years + months cleanly with end-of-month clamping (e.g. Jan 31 + 1 month => Feb 28/29)
  const totalMonthsFromEpoch = base.year * 12 + (base.month - 1) + addYears * 12 + addMonths;
  const targetYear = Math.floor(totalMonthsFromEpoch / 12);
  const targetMonth = ((totalMonthsFromEpoch % 12) + 12) % 12 + 1;
  const clampedDay = Math.min(base.day, daysInCalendarMonth(targetYear, targetMonth));

  const shiftedUtc =
    Date.UTC(targetYear, targetMonth - 1, clampedDay) + (addWeeks * 7 + addDays) * 86_400_000;
  const resultDate = new Date(shiftedUtc);
  const iso = formatIsoDateParts(
    resultDate.getUTCFullYear(),
    resultDate.getUTCMonth() + 1,
    resultDate.getUTCDate()
  );
  const dayOfWeek = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    timeZone: 'UTC',
  }).format(resultDate);

  return { valid: true, iso, dayOfWeek };
}

// ============================================================================
// 3. UNIT CONVERTER ENGINE (7 Complete Categories)
// ============================================================================

export const UNIT_GROUPS: Record<UnitCategoryKey, { label: string; units: UnitDefinition[] }> = {
  length: {
    label: 'Length',
    units: [
      { id: 'mm', name: 'Millimeters', symbol: 'mm', toBase: (v) => v / 1000, fromBase: (b) => b * 1000 },
      { id: 'cm', name: 'Centimeters', symbol: 'cm', toBase: (v) => v / 100, fromBase: (b) => b * 100 },
      { id: 'm', name: 'Meters', symbol: 'm', toBase: (v) => v, fromBase: (b) => b },
      { id: 'km', name: 'Kilometers', symbol: 'km', toBase: (v) => v * 1000, fromBase: (b) => b / 1000 },
      { id: 'in', name: 'Inches', symbol: 'in', toBase: (v) => v * 0.0254, fromBase: (b) => b / 0.0254 },
      { id: 'ft', name: 'Feet', symbol: 'ft', toBase: (v) => v * 0.3048, fromBase: (b) => b / 0.3048 },
      { id: 'yd', name: 'Yards', symbol: 'yd', toBase: (v) => v * 0.9144, fromBase: (b) => b / 0.9144 },
      { id: 'mi', name: 'Miles', symbol: 'mi', toBase: (v) => v * 1609.344, fromBase: (b) => b / 1609.344 },
    ],
  },
  weight: {
    label: 'Weight & Mass',
    units: [
      { id: 'mg', name: 'Milligrams', symbol: 'mg', toBase: (v) => v / 1_000_000, fromBase: (b) => b * 1_000_000 },
      { id: 'g', name: 'Grams', symbol: 'g', toBase: (v) => v / 1000, fromBase: (b) => b * 1000 },
      { id: 'kg', name: 'Kilograms', symbol: 'kg', toBase: (v) => v, fromBase: (b) => b },
      { id: 'tonnes', name: 'Metric Tonnes', symbol: 't', toBase: (v) => v * 1000, fromBase: (b) => b / 1000 },
      { id: 'oz', name: 'Ounces', symbol: 'oz', toBase: (v) => v * 0.028349523125, fromBase: (b) => b / 0.028349523125 },
      { id: 'lb', name: 'Pounds', symbol: 'lb', toBase: (v) => v * 0.45359237, fromBase: (b) => b / 0.45359237 },
    ],
  },
  temperature: {
    label: 'Temperature',
    units: [
      { id: 'c', name: 'Celsius', symbol: '°C', toBase: (v) => v, fromBase: (b) => b },
      { id: 'f', name: 'Fahrenheit', symbol: '°F', toBase: (v) => (v - 32) * (5 / 9), fromBase: (b) => b * (9 / 5) + 32 },
      { id: 'k', name: 'Kelvin', symbol: 'K', toBase: (v) => v - 273.15, fromBase: (b) => b + 273.15 },
    ],
  },
  volume: {
    label: 'Volume',
    units: [
      { id: 'ml', name: 'Milliliters', symbol: 'mL', toBase: (v) => v / 1000, fromBase: (b) => b * 1000 },
      { id: 'l', name: 'Liters', symbol: 'L', toBase: (v) => v, fromBase: (b) => b },
      { id: 'gal', name: 'US Gallons', symbol: 'US gal', toBase: (v) => v * 3.785411784, fromBase: (b) => b / 3.785411784 },
      { id: 'cup', name: 'US Cups', symbol: 'cups', toBase: (v) => v * 0.2365882365, fromBase: (b) => b / 0.2365882365 },
      { id: 'floz', name: 'US Fluid Ounces', symbol: 'fl oz', toBase: (v) => v * 0.0295735295625, fromBase: (b) => b / 0.0295735295625 },
    ],
  },
  area: {
    label: 'Area',
    units: [
      { id: 'sqm', name: 'Square Meters', symbol: 'm²', toBase: (v) => v, fromBase: (b) => b },
      { id: 'sqkm', name: 'Square Kilometers', symbol: 'km²', toBase: (v) => v * 1_000_000, fromBase: (b) => b / 1_000_000 },
      { id: 'sqft', name: 'Square Feet', symbol: 'sq ft', toBase: (v) => v * 0.09290304, fromBase: (b) => b / 0.09290304 },
      { id: 'acres', name: 'Acres', symbol: 'acres', toBase: (v) => v * 4046.8564224, fromBase: (b) => b / 4046.8564224 },
      { id: 'ha', name: 'Hectares', symbol: 'ha', toBase: (v) => v * 10_000, fromBase: (b) => b / 10_000 },
    ],
  },
  speed: {
    label: 'Speed',
    units: [
      { id: 'mps', name: 'Meters per Second', symbol: 'm/s', toBase: (v) => v, fromBase: (b) => b },
      { id: 'kph', name: 'Kilometers per Hour', symbol: 'km/h', toBase: (v) => v / 3.6, fromBase: (b) => b * 3.6 },
      { id: 'mph', name: 'Miles per Hour', symbol: 'mph', toBase: (v) => v * 0.44704, fromBase: (b) => b / 0.44704 },
    ],
  },
  data: {
    label: 'Data Storage (Binary 1024)',
    units: [
      { id: 'bytes', name: 'Bytes', symbol: 'B', toBase: (v) => v, fromBase: (b) => b },
      { id: 'kb', name: 'Kilobytes', symbol: 'KB', toBase: (v) => v * 1024, fromBase: (b) => b / 1024 },
      { id: 'mb', name: 'Megabytes', symbol: 'MB', toBase: (v) => v * 1024 ** 2, fromBase: (b) => b / 1024 ** 2 },
      { id: 'gb', name: 'Gigabytes', symbol: 'GB', toBase: (v) => v * 1024 ** 3, fromBase: (b) => b / 1024 ** 3 },
      { id: 'tb', name: 'Terabytes', symbol: 'TB', toBase: (v) => v * 1024 ** 4, fromBase: (b) => b / 1024 ** 4 },
    ],
  },
};

export function convertUnitValue(
  category: UnitCategoryKey,
  fromUnitId: string,
  toUnitId: string,
  value: number
): number {
  if (!Number.isFinite(value)) return NaN;
  const group = UNIT_GROUPS[category];
  const fromDef = group.units.find((u) => u.id === fromUnitId);
  const toDef = group.units.find((u) => u.id === toUnitId);
  if (!fromDef || !toDef) return NaN;
  const baseVal = fromDef.toBase(value);
  return toDef.fromBase(baseVal);
}

// ============================================================================
// 4. PERCENTAGE CALCULATOR ENGINE (All 6 Modes)
// ============================================================================

export function computePercentageCalculation(
  mode: PercentCalcMode,
  a: number,
  b: number,
  subOption: 'apply' | 'between' = 'apply'
): PercentageCalculationOutput {
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    return {
      valid: false,
      error: 'Enter valid numeric inputs.',
      primaryLabel: 'Result',
      primaryValue: '—',
      steps: [],
    };
  }

  switch (mode) {
    case 'percent-of': {
      // a% of b
      const val = (a / 100) * b;
      return {
        valid: true,
        primaryLabel: `${formatCalcNumber(a)}% of ${formatCalcNumber(b)}`,
        primaryValue: formatCalcNumber(val),
        steps: [
          `Convert percentage to decimal: ${formatCalcNumber(a)} ÷ 100 = ${formatCalcNumber(a / 100)}`,
          `Multiply by base value: ${formatCalcNumber(a / 100)} × ${formatCalcNumber(b)} = ${formatCalcNumber(val)}`,
        ],
      };
    }
    case 'what-percent': {
      // a is what % of b
      if (b === 0) {
        return {
          valid: false,
          error: 'Total (Y) cannot be zero when dividing X by Y.',
          primaryLabel: 'Percentage',
          primaryValue: '—',
          steps: [],
        };
      }
      const pct = (a / b) * 100;
      return {
        valid: true,
        primaryLabel: `${formatCalcNumber(a)} out of ${formatCalcNumber(b)}`,
        primaryValue: `${formatCalcNumber(pct)}%`,
        steps: [
          `Divide part by whole: ${formatCalcNumber(a)} ÷ ${formatCalcNumber(b)} = ${formatCalcNumber(a / b)}`,
          `Multiply by 100: ${formatCalcNumber(a / b)} × 100 = ${formatCalcNumber(pct)}%`,
        ],
      };
    }
    case 'increase': {
      if (subOption === 'apply') {
        // Increase a by b%
        const delta = (a * b) / 100;
        const next = a + delta;
        return {
          valid: true,
          primaryLabel: `${formatCalcNumber(a)} increased by ${formatCalcNumber(b)}%`,
          primaryValue: formatCalcNumber(next),
          secondaryLabel: 'Increase Amount',
          secondaryValue: `+${formatCalcNumber(delta)}`,
          steps: [
            `Calculate ${formatCalcNumber(b)}% of ${formatCalcNumber(a)}: ${formatCalcNumber(delta)}`,
            `Add to original: ${formatCalcNumber(a)} + ${formatCalcNumber(delta)} = ${formatCalcNumber(next)}`,
          ],
        };
      }
      // % increase from a to b
      if (a === 0) {
        return {
          valid: false,
          error: 'Original value cannot be zero when calculating percentage increase.',
          primaryLabel: 'Percentage Increase',
          primaryValue: '—',
          steps: [],
        };
      }
      const diff = b - a;
      const pct = (diff / Math.abs(a)) * 100;
      return {
        valid: true,
        primaryLabel: `Change from ${formatCalcNumber(a)} to ${formatCalcNumber(b)}`,
        primaryValue: `${pct >= 0 ? '+' : ''}${formatCalcNumber(pct)}%`,
        secondaryLabel: 'Absolute Difference',
        secondaryValue: `${diff >= 0 ? '+' : ''}${formatCalcNumber(diff)}`,
        steps: [
          `Find difference: ${formatCalcNumber(b)} - ${formatCalcNumber(a)} = ${formatCalcNumber(diff)}`,
          `Divide by |${formatCalcNumber(a)}| and × 100 = ${formatCalcNumber(pct)}%`,
        ],
      };
    }
    case 'decrease': {
      if (subOption === 'apply') {
        // Decrease a by b%
        const delta = (a * b) / 100;
        const next = a - delta;
        return {
          valid: true,
          primaryLabel: `${formatCalcNumber(a)} decreased by ${formatCalcNumber(b)}%`,
          primaryValue: formatCalcNumber(next),
          secondaryLabel: 'Discount / Reduction',
          secondaryValue: `-${formatCalcNumber(delta)}`,
          steps: [
            `Calculate ${formatCalcNumber(b)}% of ${formatCalcNumber(a)}: ${formatCalcNumber(delta)}`,
            `Subtract from original: ${formatCalcNumber(a)} - ${formatCalcNumber(delta)} = ${formatCalcNumber(next)}`,
          ],
        };
      }
      if (a === 0) {
        return {
          valid: false,
          error: 'Original value cannot be zero when calculating percentage decrease.',
          primaryLabel: 'Percentage Decrease',
          primaryValue: '—',
          steps: [],
        };
      }
      const reduction = a - b;
      const pct = (reduction / Math.abs(a)) * 100;
      return {
        valid: true,
        primaryLabel: `Decrease from ${formatCalcNumber(a)} to ${formatCalcNumber(b)}`,
        primaryValue: `${formatCalcNumber(pct)}%`,
        secondaryLabel: 'Reduction Amount',
        secondaryValue: formatCalcNumber(reduction),
        steps: [
          `Find decrease: ${formatCalcNumber(a)} - ${formatCalcNumber(b)} = ${formatCalcNumber(reduction)}`,
          `Divide by |${formatCalcNumber(a)}| and × 100 = ${formatCalcNumber(pct)}%`,
        ],
      };
    }
    case 'difference': {
      const avg = (a + b) / 2;
      if (avg === 0) {
        return {
          valid: false,
          error: 'Average of A and B is zero; percentage difference is undefined.',
          primaryLabel: 'Percentage Difference',
          primaryValue: '—',
          steps: [],
        };
      }
      const absDiff = Math.abs(a - b);
      const pctDiff = (absDiff / Math.abs(avg)) * 100;
      return {
        valid: true,
        primaryLabel: `Difference between ${formatCalcNumber(a)} and ${formatCalcNumber(b)}`,
        primaryValue: `${formatCalcNumber(pctDiff)}%`,
        secondaryLabel: 'Absolute Difference',
        secondaryValue: formatCalcNumber(absDiff),
        steps: [
          `Absolute difference: |${formatCalcNumber(a)} - ${formatCalcNumber(b)}| = ${formatCalcNumber(absDiff)}`,
          `Average: (${formatCalcNumber(a)} + ${formatCalcNumber(b)}) ÷ 2 = ${formatCalcNumber(avg)}`,
          `Ratio × 100: (${formatCalcNumber(absDiff)} ÷ |${formatCalcNumber(avg)}|) × 100 = ${formatCalcNumber(pctDiff)}%`,
        ],
      };
    }
    case 'reverse': {
      // a = final value, b = percentage rate; subOption 'apply' => before +b% increase, 'between' => before -b% decrease
      const isBeforeIncrease = subOption === 'apply';
      const factor = isBeforeIncrease ? 1 + b / 100 : 1 - b / 100;
      if (Math.abs(factor) < 1e-12) {
        return {
          valid: false,
          error: isBeforeIncrease
            ? 'Cannot reverse a -100% change.'
            : 'Cannot reverse a 100% decrease (divisor becomes zero).',
          primaryLabel: 'Original Value',
          primaryValue: '—',
          steps: [],
        };
      }
      const original = a / factor;
      return {
        valid: true,
        primaryLabel: isBeforeIncrease
          ? `Original value before +${formatCalcNumber(b)}% increase`
          : `Original value before -${formatCalcNumber(b)}% decrease`,
        primaryValue: formatCalcNumber(original),
        secondaryLabel: 'Difference',
        secondaryValue: formatCalcNumber(Math.abs(a - original)),
        steps: [
          `Multiplier factor: ${isBeforeIncrease ? `1 + (${formatCalcNumber(b)} ÷ 100)` : `1 - (${formatCalcNumber(b)} ÷ 100)`} = ${formatCalcNumber(factor)}`,
          `Divide final value by factor: ${formatCalcNumber(a)} ÷ ${formatCalcNumber(factor)} = ${formatCalcNumber(original)}`,
        ],
      };
    }
  }
}

// ============================================================================
// 5. CRYPTOGRAPHIC PASSWORD GENERATOR
// ============================================================================

const UPPER_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWER_CHARS = 'abcdefghijklmnopqrstuvwxyz';
const NUM_CHARS = '0123456789';
const SYM_CHARS = '!@#$%^&*()-_=+[]{};:,.?/';
const AMBIGUOUS_SET = new Set(['0', 'O', 'o', 'I', 'l', '1']);

function cryptoRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  const maxUint32 = 0xffffffff;
  const limit = maxUint32 - ((maxUint32 + 1) % maxExclusive);
  const buf = new Uint32Array(1);
  while (true) {
    globalThis.crypto.getRandomValues(buf);
    if (buf[0] <= limit) {
      return buf[0] % maxExclusive;
    }
  }
}

export function generateCryptoPassword(options: {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}): { password: string; entropyBits: number; strengthLabel: 'Weak' | 'Fair' | 'Strong' | 'Very Strong'; error?: string } {
  const filterAmbiguous = (chars: string) =>
    options.excludeAmbiguous
      ? chars
          .split('')
          .filter((c) => !AMBIGUOUS_SET.has(c))
          .join('')
      : chars;

  const activePools: string[] = [];
  if (options.uppercase) activePools.push(filterAmbiguous(UPPER_CHARS));
  if (options.lowercase) activePools.push(filterAmbiguous(LOWER_CHARS));
  if (options.numbers) activePools.push(filterAmbiguous(NUM_CHARS));
  if (options.symbols) activePools.push(filterAmbiguous(SYM_CHARS));

  const nonEmptyPools = activePools.filter((p) => p.length > 0);
  if (nonEmptyPools.length === 0) {
    return {
      password: '',
      entropyBits: 0,
      strengthLabel: 'Weak',
      error: 'Select at least one character group.',
    };
  }

  const len = Math.max(4, Math.min(64, Math.round(options.length)));
  const combinedPool = nonEmptyPools.join('');
  const resultChars: string[] = [];

  // Guarantee at least one char from each selected pool when length permits
  for (let i = 0; i < nonEmptyPools.length && i < len; i += 1) {
    const pool = nonEmptyPools[i];
    resultChars.push(pool[cryptoRandomInt(pool.length)]);
  }
  while (resultChars.length < len) {
    resultChars.push(combinedPool[cryptoRandomInt(combinedPool.length)]);
  }

  // Cryptographic Fisher-Yates shuffle
  for (let i = resultChars.length - 1; i > 0; i -= 1) {
    const j = cryptoRandomInt(i + 1);
    const tmp = resultChars[i];
    resultChars[i] = resultChars[j];
    resultChars[j] = tmp;
  }

  const entropyBits = Math.round(len * Math.log2(combinedPool.length));
  const strengthLabel =
    entropyBits >= 80
      ? 'Very Strong'
      : entropyBits >= 60
        ? 'Strong'
        : entropyBits >= 40
          ? 'Fair'
          : 'Weak';

  return {
    password: resultChars.join(''),
    entropyBits,
    strengthLabel,
  };
}

// ============================================================================
// 6. TIME ZONE CONVERTER ENGINE (IANA + DST Automatic Resolution)
// ============================================================================

const FEATURED_CITY_ALIASES: Record<string, string> = {
  UTC: 'Coordinated Universal Time (UTC)',
  'America/New_York': 'New York (Eastern Time)',
  'America/Chicago': 'Chicago (Central Time)',
  'America/Denver': 'Denver (Mountain Time)',
  'America/Los_Angeles': 'Los Angeles (Pacific Time)',
  'America/Toronto': 'Toronto',
  'America/Sao_Paulo': 'São Paulo',
  'Europe/London': 'London (GMT / BST)',
  'Europe/Paris': 'Paris (CET / CEST)',
  'Europe/Berlin': 'Berlin',
  'Europe/Madrid': 'Madrid',
  'Europe/Rome': 'Rome',
  'Africa/Kampala': 'Kampala (East Africa Time)',
  'Africa/Nairobi': 'Nairobi (East Africa Time)',
  'Africa/Lagos': 'Lagos (West Africa Time)',
  'Africa/Johannesburg': 'Johannesburg',
  'Africa/Cairo': 'Cairo',
  'Asia/Dubai': 'Dubai',
  'Asia/Riyadh': 'Riyadh',
  'Asia/Kolkata': 'Mumbai / New Delhi (IST)',
  'Asia/Singapore': 'Singapore',
  'Asia/Shanghai': 'Beijing / Shanghai',
  'Asia/Tokyo': 'Tokyo (JST)',
  'Asia/Seoul': 'Seoul',
  'Australia/Sydney': 'Sydney',
  'Pacific/Auckland': 'Auckland',
};

export function getAllTimeZoneOptions(): TimeZoneOption[] {
  const intlWithSupported = Intl as unknown as {
    supportedValuesOf?: (key: string) => string[];
  };
  let zones: string[] = [];
  if (typeof intlWithSupported.supportedValuesOf === 'function') {
    try {
      zones = intlWithSupported.supportedValuesOf('timeZone');
    } catch {
      zones = [];
    }
  }
  const merged = Array.from(new Set([...Object.keys(FEATURED_CITY_ALIASES), ...zones]));

  return merged
    .map((iana) => {
      const parts = iana.split('/');
      const rawCity = parts[parts.length - 1]?.replace(/_/g, ' ') || iana;
      const cityLabel = FEATURED_CITY_ALIASES[iana] || rawCity;
      const regionLabel = parts.length > 1 ? parts[0] : 'Global';
      return {
        iana,
        cityLabel,
        regionLabel,
        searchText: `${iana} ${cityLabel} ${regionLabel}`.toLowerCase(),
      };
    })
    .sort((a, b) => {
      const aFeatured = a.iana in FEATURED_CITY_ALIASES ? 0 : 1;
      const bFeatured = b.iana in FEATURED_CITY_ALIASES ? 0 : 1;
      if (aFeatured !== bFeatured) return aFeatured - bFeatured;
      return a.cityLabel.localeCompare(b.cityLabel);
    });
}

function getZonedWallComponents(epochMs: number, timeZone: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = dtf.formatToParts(new Date(epochMs));
  const lookup: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== 'literal') {
      lookup[p.type] = Number(p.value);
    }
  }
  // Handle Intl '24' midnight edge case cleanly
  const hour = lookup.hour === 24 ? 0 : lookup.hour || 0;
  return {
    year: lookup.year,
    month: lookup.month,
    day: lookup.day,
    hour,
    minute: lookup.minute || 0,
    second: lookup.second || 0,
  };
}

export function getTimeZoneOffsetMinutesAt(epochMs: number, timeZone: string): number {
  const w = getZonedWallComponents(epochMs, timeZone);
  const zonedAsUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  const roundedEpoch = Math.floor(epochMs / 1000) * 1000;
  return Math.round((zonedAsUtc - roundedEpoch) / 60_000);
}

export function formatUtcOffsetLabel(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const h = String(Math.floor(abs / 60)).padStart(2, '0');
  const m = String(abs % 60).padStart(2, '0');
  return `UTC${sign}${h}:${m}`;
}

export function zonedWallTimeToUtcMs(dateIso: string, time24: string, timeZone: string): number {
  const dateParts = parseIsoDateParts(dateIso);
  if (!dateParts || !/^\d{2}:\d{2}$/.test(time24)) {
    throw new Error('Invalid date or time value.');
  }
  const [hh, mm] = time24.split(':').map(Number);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    throw new Error('Invalid 24-hour clock time.');
  }
  const desiredUtcWall = Date.UTC(dateParts.year, dateParts.month - 1, dateParts.day, hh, mm, 0);
  // Two-pass fixed-point offset resolution handles DST transitions accurately
  const offset1 = getTimeZoneOffsetMinutesAt(desiredUtcWall, timeZone);
  let guess = desiredUtcWall - offset1 * 60_000;
  const offset2 = getTimeZoneOffsetMinutesAt(guess, timeZone);
  guess = desiredUtcWall - offset2 * 60_000;
  return guess;
}

export function convertZonedDateTime(
  dateIso: string,
  time24: string,
  fromTz: string,
  toTz: string
): ZonedConversionResult {
  try {
    const utcMs = zonedWallTimeToUtcMs(dateIso, time24, fromTz);
    const srcComp = getZonedWallComponents(utcMs, fromTz);
    const dstComp = getZonedWallComponents(utcMs, toTz);

    const srcDateIso = formatIsoDateParts(srcComp.year, srcComp.month, srcComp.day);
    const dstDateIso = formatIsoDateParts(dstComp.year, dstComp.month, dstComp.day);

    const srcOffsetMin = getTimeZoneOffsetMinutesAt(utcMs, fromTz);
    const dstOffsetMin = getTimeZoneOffsetMinutesAt(utcMs, toTz);

    const diffMin = dstOffsetMin - srcOffsetMin;
    const diffSign = diffMin >= 0 ? '+' : '-';
    const absDiffMin = Math.abs(diffMin);
    const diffH = Math.floor(absDiffMin / 60);
    const diffM = absDiffMin % 60;
    const offsetDifferenceLabel =
      diffMin === 0
        ? 'Same offset (0h)'
        : `${diffSign}${diffH}h${diffM > 0 ? ` ${diffM}m` : ''}`;

    const srcDayUtc = Date.UTC(srcComp.year, srcComp.month - 1, srcComp.day);
    const dstDayUtc = Date.UTC(dstComp.year, dstComp.month - 1, dstComp.day);
    const dayDifference = Math.round((dstDayUtc - srcDayUtc) / 86_400_000);
    const dayDifferenceLabel =
      dayDifference === 0
        ? 'Same day'
        : dayDifference > 0
          ? `+${dayDifference} day${dayDifference > 1 ? 's' : ''}`
          : `${dayDifference} day${dayDifference < -1 ? 's' : ''}`;

    const srcFmt = new Intl.DateTimeFormat('en-US', {
      timeZone: fromTz,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(utcMs));

    const dstFmt = new Intl.DateTimeFormat('en-US', {
      timeZone: toTz,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(utcMs));

    const dstTime12 = new Intl.DateTimeFormat('en-US', {
      timeZone: toTz,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(utcMs));

    return {
      valid: true,
      sourceDateIso: srcDateIso,
      sourceTime24: `${String(srcComp.hour).padStart(2, '0')}:${String(srcComp.minute).padStart(2, '0')}`,
      sourceFormatted: srcFmt,
      sourceOffsetLabel: formatUtcOffsetLabel(srcOffsetMin),
      targetDateIso: dstDateIso,
      targetTime24: `${String(dstComp.hour).padStart(2, '0')}:${String(dstComp.minute).padStart(2, '0')}`,
      targetTime12: dstTime12,
      targetFormatted: dstFmt,
      targetOffsetLabel: formatUtcOffsetLabel(dstOffsetMin),
      offsetDifferenceLabel,
      dayDifference,
      dayDifferenceLabel,
    };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Unable to convert selected time zone.',
      sourceDateIso: dateIso,
      sourceTime24: time24,
      sourceFormatted: '—',
      sourceOffsetLabel: '',
      targetDateIso: dateIso,
      targetTime24: time24,
      targetTime12: '—',
      targetFormatted: '—',
      targetOffsetLabel: '',
      offsetDifferenceLabel: '',
      dayDifference: 0,
      dayDifferenceLabel: '',
    };
  }
}

// ============================================================================
// 7. QR CODE PAYLOAD PARSER & SAFETY CLASSIFIER
// ============================================================================

function unescapeWifiField(val: string): string {
  return val.replace(/\\([\\;,:])/g, '$1');
}

export function parseQrPayload(rawText: string): QrScanParsedResult {
  const trimmed = rawText.trim();

  // Wi-Fi payload: WIFI:T:WPA;S:MyNetwork;P:secret;;
  if (/^WIFI:/i.test(trimmed)) {
    const body = trimmed.slice(5);
    const fields: Record<string, string> = {};
    // Split on unescaped semicolons
    const parts = body.split(/(?<!\\);/);
    for (const part of parts) {
      if (!part) continue;
      const idx = part.indexOf(':');
      if (idx > 0) {
        const key = part.slice(0, idx).toUpperCase();
        const val = unescapeWifiField(part.slice(idx + 1));
        fields[key] = val;
      }
    }
    return {
      raw: trimmed,
      kind: 'wifi',
      wifi: {
        ssid: fields.S || '(Hidden / Unspecified Network)',
        security: fields.T || 'nopass',
        password: fields.P || '',
        hidden: fields.H === 'true',
      },
    };
  }

  // Unsafe executable schemes (javascript:, data:, vbscript:)
  if (/^(javascript|vbscript|data):/i.test(trimmed)) {
    return {
      raw: trimmed,
      kind: 'text',
      unsafeSchemeWarning:
        'Warning: This QR code contains an active script or data URI scheme. Opening it automatically is blocked for your safety.',
    };
  }

  // HTTP / HTTPS URL
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      return {
        raw: trimmed,
        kind: 'url',
        safeUrlHostname: parsed.hostname,
      };
    } catch {
      return {
        raw: trimmed,
        kind: 'text',
        unsafeSchemeWarning: 'Malformed URL detected in QR payload; review text carefully before visiting.',
      };
    }
  }

  // Mailto / bare email
  if (/^mailto:/i.test(trimmed)) {
    return {
      raw: trimmed,
      kind: 'email',
      emailAddress: trimmed.replace(/^mailto:/i, '').split('?')[0],
    };
  }

  // Tel / Phone
  if (/^tel:/i.test(trimmed)) {
    return {
      raw: trimmed,
      kind: 'phone',
      phoneNumber: trimmed.replace(/^tel:/i, ''),
    };
  }

  return {
    raw: trimmed,
    kind: 'text',
  };
}

// ============================================================================
// 8. SHARED DURATION FORMATTER
// ============================================================================

export function formatElapsedClockMs(ms: number, includeMillis = true): string {
  const safe = Math.max(0, Math.floor(ms));
  const millis = safe % 1000;
  const totalSec = Math.floor(safe / 1000);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60) % 60;
  const hr = Math.floor(totalSec / 3600);
  const p2 = (n: number) => String(n).padStart(2, '0');
  const p3 = (n: number) => String(n).padStart(3, '0');

  const hms = hr > 0 ? `${p2(hr)}:${p2(min)}:${p2(sec)}` : `${p2(min)}:${p2(sec)}`;
  return includeMillis ? `${hms}.${p3(millis)}` : hms;
}
