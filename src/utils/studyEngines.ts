import type {
  DailyChallengeItem,
  QuizQuestionItem,
  QuizQuestionType,
  StudyAchievement,
  StudyDifficulty,
  StudyProgressState,
  StudyQuiz,
} from '../types/study';

// ---------------------------------------------------------------------------
// 1. Safe Recursive-Descent Math Expression Evaluator (Zero eval)
// ---------------------------------------------------------------------------

interface MathEvalResult {
  ok: boolean;
  value?: number;
  formatted?: string;
  error?: string;
}

export function evaluateMathExpression(rawExpr: string): MathEvalResult {
  const input = rawExpr
    .trim()
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi');

  if (!input) return { ok: false, error: 'Enter a mathematical expression.' };
  if (input.length > 180) return { ok: false, error: 'Expression exceeds 180 characters.' };

  type Token =
    | { type: 'num'; val: number }
    | { type: 'id'; val: string }
    | { type: 'op'; val: string }
    | { type: 'paren'; val: '(' | ')' };

  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dots = 0;
      while (i < input.length && /[0-9.]/.test(input[i])) {
        if (input[i] === '.') dots += 1;
        if (dots > 1) return { ok: false, error: 'Invalid decimal number format.' };
        numStr += input[i];
        i += 1;
      }
      const num = Number(numStr);
      if (!Number.isFinite(num)) return { ok: false, error: `Invalid number "${numStr}".` };
      tokens.push({ type: 'num', val: num });
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let id = '';
      while (i < input.length && /[a-zA-Z0-9]/.test(input[i])) {
        id += input[i];
        i += 1;
      }
      tokens.push({ type: 'id', val: id.toLowerCase() });
      continue;
    }
    if ('+-*/^%'.includes(ch)) {
      tokens.push({ type: 'op', val: ch });
      i += 1;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ type: 'paren', val: ch });
      i += 1;
      continue;
    }
    return { ok: false, error: `Unsupported symbol "${ch}".` };
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpression = (): number => parseAddSub();

  const parseAddSub = (): number => {
    let left = parseMulDiv();
    while (peek()?.type === 'op' && (peek()!.val === '+' || peek()!.val === '-')) {
      const op = consume().val;
      const right = parseMulDiv();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseMulDiv = (): number => {
    let left = parsePower();
    while (
      peek()?.type === 'op' &&
      (peek()!.val === '*' || peek()!.val === '/' || peek()!.val === '%')
    ) {
      const op = consume().val;
      const right = parsePower();
      if (op === '/') {
        if (right === 0) throw new Error('Division by zero is undefined.');
        left /= right;
      } else if (op === '%') {
        if (right === 0) throw new Error('Modulo by zero is undefined.');
        left %= right;
      } else {
        left *= right;
      }
    }
    return left;
  };

  const parsePower = (): number => {
    const base = parseUnary();
    if (peek()?.type === 'op' && peek()!.val === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    const next = peek();
    if (next?.type === 'op' && (next.val === '+' || next.val === '-')) {
      consume();
      const val = parseUnary();
      return next.val === '-' ? -val : val;
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    const tok = consume();
    if (!tok) throw new Error('Unexpected end of expression.');
    if (tok.type === 'num') return tok.val;
    if (tok.type === 'paren' && tok.val === '(') {
      const inner = parseExpression();
      const close = consume();
      if (!close || close.type !== 'paren' || close.val !== ')') {
        throw new Error('Missing closing parenthesis ")".');
      }
      return inner;
    }
    if (tok.type === 'id') {
      if (tok.val === 'pi') return Math.PI;
      if (tok.val === 'e') return Math.E;

      const openParen = consume();
      if (!openParen || openParen.type !== 'paren' || openParen.val !== '(') {
        throw new Error(`Function "${tok.val}" requires parentheses, e.g. ${tok.val}(9).`);
      }
      const arg = parseExpression();
      const closeParen = consume();
      if (!closeParen || closeParen.type !== 'paren' || closeParen.val !== ')') {
        throw new Error(`Missing ")" after "${tok.val}(...".`);
      }

      switch (tok.val) {
        case 'sqrt':
          if (arg < 0) throw new Error('Square root of a negative number is not real.');
          return Math.sqrt(arg);
        case 'cbrt':
          return Math.cbrt(arg);
        case 'abs':
          return Math.abs(arg);
        case 'sin':
          return Math.sin((arg * Math.PI) / 180);
        case 'cos':
          return Math.cos((arg * Math.PI) / 180);
        case 'tan':
          return Math.tan((arg * Math.PI) / 180);
        case 'log':
          if (arg <= 0) throw new Error('Logarithm input must be greater than 0.');
          return Math.log10(arg);
        case 'ln':
          if (arg <= 0) throw new Error('Natural logarithm input must be greater than 0.');
          return Math.log(arg);
        case 'round':
          return Math.round(arg);
        default:
          throw new Error(`Unknown function "${tok.val}".`);
      }
    }
    throw new Error('Invalid expression syntax.');
  };

  try {
    const result = parseExpression();
    if (pos < tokens.length) {
      return { ok: false, error: 'Unexpected extra tokens in expression.' };
    }
    if (!Number.isFinite(result)) {
      return { ok: false, error: 'Result is outside finite numerical bounds.' };
    }
    const clean = Math.abs(result) < 1e-12 ? 0 : Number(result.toPrecision(12));
    return { ok: true, value: clean, formatted: String(clean) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to evaluate expression.',
    };
  }
}

// ---------------------------------------------------------------------------
// 2. Step-by-Step Math Topic Solvers
// ---------------------------------------------------------------------------

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export interface StepSolution {
  result: string;
  steps: string[];
  error?: string;
}

export function solveFractionOperation(
  n1: number,
  d1: number,
  op: '+' | '-' | '*' | '/',
  n2: number,
  d2: number
): StepSolution {
  if (d1 === 0 || d2 === 0) {
    return { result: 'Undefined', steps: [], error: 'Denominators cannot be zero.' };
  }
  if (op === '/' && n2 === 0) {
    return { result: 'Undefined', steps: [], error: 'Cannot divide by a zero fraction.' };
  }

  let resNum = 0;
  let resDen = 1;
  const steps: string[] = [`Input fractions: ${n1}/${d1} and ${n2}/${d2}`];

  if (op === '+' || op === '-') {
    const commonDen = d1 * d2;
    const adj1 = n1 * d2;
    const adj2 = n2 * d1;
    resNum = op === '+' ? adj1 + adj2 : adj1 - adj2;
    resDen = commonDen;
    steps.push(`Common denominator: ${d1} × ${d2} = ${commonDen}`);
    steps.push(`Rewrite as: ${adj1}/${commonDen} ${op} ${adj2}/${commonDen} = ${resNum}/${resDen}`);
  } else if (op === '*') {
    resNum = n1 * n2;
    resDen = d1 * d2;
    steps.push(`Multiply numerators and denominators: (${n1}×${n2}) / (${d1}×${d2}) = ${resNum}/${resDen}`);
  } else {
    resNum = n1 * d2;
    resDen = d1 * n2;
    steps.push(`Multiply by reciprocal: (${n1}/${d1}) × (${d2}/${n2}) = ${resNum}/${resDen}`);
  }

  if (resDen < 0) {
    resNum = -resNum;
    resDen = -resDen;
  }

  const divisor = gcd(resNum, resDen);
  const simNum = resNum / divisor;
  const simDen = resDen / divisor;
  if (divisor > 1) {
    steps.push(`Simplify by dividing top & bottom by GCD (${divisor}): ${simNum}/${simDen}`);
  }
  const decimalVal = Number((simNum / simDen).toFixed(6));
  const result = simDen === 1 ? `${simNum} (or decimal ${decimalVal})` : `${simNum}/${simDen} (decimal ≈ ${decimalVal})`;
  return { result, steps };
}

export function solveLinearEquation(a: number, b: number, c: number): StepSolution {
  if (a === 0) {
    if (b === c) {
      return {
        result: 'Infinite solutions (identity)',
        steps: [`${b} = ${c} is always true for every x.`],
      };
    }
    return {
      result: 'No solution',
      steps: [`0x + ${b} = ${c} simplifies to ${b} = ${c}, which is false.`],
    };
  }
  const rhsAfterSub = c - b;
  const x = rhsAfterSub / a;
  const cleanX = Number(x.toFixed(6));
  const steps = [
    `Start with equation: ${a}x ${b >= 0 ? '+' : '-'} ${Math.abs(b)} = ${c}`,
    `Isolate ${a}x by subtracting ${b} from both sides: ${a}x = ${c} - (${b}) = ${rhsAfterSub}`,
    `Divide both sides by ${a}: x = ${rhsAfterSub} / ${a} = ${cleanX}`,
  ];
  return { result: `x = ${cleanX}`, steps };
}

export function solveRatioSplit(partA: number, partB: number, totalAmount: number): StepSolution {
  if (partA <= 0 || partB <= 0) {
    return { result: 'Invalid ratio', steps: [], error: 'Both ratio parts must be greater than 0.' };
  }
  const g = gcd(Math.round(partA * 100), Math.round(partB * 100));
  const simA = Number(((partA * 100) / g).toFixed(4));
  const simB = Number(((partB * 100) / g).toFixed(4));
  const sumParts = partA + partB;
  const shareA = Number(((partA / sumParts) * totalAmount).toFixed(4));
  const shareB = Number(((partB / sumParts) * totalAmount).toFixed(4));
  return {
    result: `Simplified ${simA}:${simB} · Shares: ${shareA} and ${shareB}`,
    steps: [
      `Total ratio parts: ${partA} + ${partB} = ${sumParts}`,
      `One unit equals ${totalAmount} ÷ ${sumParts} = ${Number((totalAmount / sumParts).toFixed(4))}`,
      `First share: ${partA} × (${totalAmount}/${sumParts}) = ${shareA}`,
      `Second share: ${partB} × (${totalAmount}/${sumParts}) = ${shareB}`,
    ],
  };
}

export function solveGeometryShape(
  shape: 'rectangle' | 'circle' | 'triangle' | 'cylinder' | 'sphere' | 'box',
  a: number,
  b: number,
  c: number
): StepSolution {
  if (a <= 0 || (shape !== 'circle' && shape !== 'sphere' && b <= 0) || (shape === 'box' && c <= 0)) {
    return { result: 'Invalid dimensions', steps: [], error: 'All required dimensions must be positive numbers.' };
  }
  switch (shape) {
    case 'rectangle': {
      const area = a * b;
      const perimeter = 2 * (a + b);
      return {
        result: `Area = ${Number(area.toFixed(4))} sq units · Perimeter = ${Number(perimeter.toFixed(4))} units`,
        steps: [
          `Area formula: length × width = ${a} × ${b} = ${Number(area.toFixed(4))}`,
          `Perimeter formula: 2 × (length + width) = 2 × (${a} + ${b}) = ${Number(perimeter.toFixed(4))}`,
        ],
      };
    }
    case 'circle': {
      const area = Math.PI * a * a;
      const circum = 2 * Math.PI * a;
      return {
        result: `Area = ${Number(area.toFixed(4))} · Circumference = ${Number(circum.toFixed(4))}`,
        steps: [
          `Area formula: π × r² = π × ${a}² ≈ ${Number(area.toFixed(4))}`,
          `Circumference formula: 2 × π × r = 2 × π × ${a} ≈ ${Number(circum.toFixed(4))}`,
        ],
      };
    }
    case 'triangle': {
      const area = 0.5 * a * b;
      return {
        result: `Area = ${Number(area.toFixed(4))} sq units`,
        steps: [`Area formula: ½ × base × height = 0.5 × ${a} × ${b} = ${Number(area.toFixed(4))}`],
      };
    }
    case 'cylinder': {
      const vol = Math.PI * a * a * b;
      const surface = 2 * Math.PI * a * (a + b);
      return {
        result: `Volume = ${Number(vol.toFixed(4))} · Surface Area = ${Number(surface.toFixed(4))}`,
        steps: [
          `Volume formula: π × r² × h = π × ${a}² × ${b} ≈ ${Number(vol.toFixed(4))}`,
          `Surface area formula: 2πr(r + h) = 2π(${a})(${a} + ${b}) ≈ ${Number(surface.toFixed(4))}`,
        ],
      };
    }
    case 'sphere': {
      const vol = (4 / 3) * Math.PI * a * a * a;
      const surface = 4 * Math.PI * a * a;
      return {
        result: `Volume = ${Number(vol.toFixed(4))} · Surface Area = ${Number(surface.toFixed(4))}`,
        steps: [
          `Volume formula: (4/3)πr³ = (4/3)π(${a}³) ≈ ${Number(vol.toFixed(4))}`,
          `Surface area formula: 4πr² = 4π(${a}²) ≈ ${Number(surface.toFixed(4))}`,
        ],
      };
    }
    case 'box': {
      const vol = a * b * c;
      const surface = 2 * (a * b + b * c + a * c);
      return {
        result: `Volume = ${Number(vol.toFixed(4))} · Surface Area = ${Number(surface.toFixed(4))}`,
        steps: [
          `Volume formula: l × w × h = ${a} × ${b} × ${c} = ${Number(vol.toFixed(4))}`,
          `Surface area: 2(lw + wh + lh) = 2(${a * b} + ${b * c} + ${a * c}) = ${Number(surface.toFixed(4))}`,
        ],
      };
    }
  }
}

// ---------------------------------------------------------------------------
// 3. Quiz Safe Shareable Link Encoder / Decoder (No eval, strict schema)
// ---------------------------------------------------------------------------

export function encodeShareableQuiz(quiz: StudyQuiz): string {
  const compact = {
    t: quiz.title.slice(0, 100),
    s: quiz.subject.slice(0, 50),
    d: quiz.difficulty,
    l: Math.max(0, Math.min(7200, Math.round(quiz.timeLimitSeconds || 0))),
    q: quiz.questions.slice(0, 40).map((item) => ({
      i: item.id.slice(0, 40),
      y: item.type,
      p: item.prompt.slice(0, 400),
      o: Array.isArray(item.options) ? item.options.slice(0, 6).map((x) => String(x).slice(0, 160)) : undefined,
      a: item.correctAnswer.slice(0, 200),
      e: item.explanation.slice(0, 400),
    })),
  };
  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let idx = 0; idx < bytes.length; idx += 1) {
    binary += String.fromCharCode(bytes[idx]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function decodeShareableQuiz(token: string): StudyQuiz | null {
  try {
    const clean = token.trim().replace(/-/g, '+').replace(/_/g, '/');
    if (!clean || clean.length > 24000) return null;
    const pad = clean.length % 4 === 0 ? '' : '='.repeat(4 - (clean.length % 4));
    const binary = atob(clean + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    if (!parsed || typeof parsed.t !== 'string' || !Array.isArray(parsed.q)) return null;

    const difficulty: StudyDifficulty =
      parsed.d === 'Easy' || parsed.d === 'Difficult' ? parsed.d : 'Medium';

    const questions: QuizQuestionItem[] = parsed.q
      .slice(0, 40)
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, idx) => {
        const type: QuizQuestionType =
          item.y === 'true-false' || item.y === 'fill-blank' ? item.y : 'mcq';
        return {
          id: String(item.i || `shared_q_${idx + 1}`).slice(0, 64),
          type,
          prompt: String(item.p || '').slice(0, 400),
          options: Array.isArray(item.o)
            ? item.o.slice(0, 6).map((x) => String(x).slice(0, 160))
            : type === 'true-false'
              ? ['True', 'False']
              : undefined,
          correctAnswer: String(item.a || '').slice(0, 200),
          explanation: String(item.e || '').slice(0, 400),
        };
      })
      .filter((q) => q.prompt.length > 0 && q.correctAnswer.length > 0);

    if (questions.length === 0) return null;
    return {
      id: `shared_${Date.now()}`,
      title: String(parsed.t).slice(0, 100) || 'Shared Quiz',
      subject: String(parsed.s || 'General Knowledge').slice(0, 50),
      difficulty,
      timeLimitSeconds: Math.max(0, Math.min(7200, Math.round(Number(parsed.l || 0)))),
      questions,
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// 4. Local Date Key, Deterministic Daily Challenges & Earned Achievements
// ---------------------------------------------------------------------------

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(date = new Date()): string {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return getLocalDateKey(copy);
}

export function selectDailyChallengesForDate(
  pool: DailyChallengeItem[],
  dateKey: string
): DailyChallengeItem[] {
  if (pool.length === 0) return [];
  let hash = 0;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const bySubject = new Map<string, DailyChallengeItem[]>();
  pool.forEach((item) => {
    const arr = bySubject.get(item.subject) ?? [];
    arr.push(item);
    bySubject.set(item.subject, arr);
  });

  const selected: DailyChallengeItem[] = [];
  let offset = 0;
  for (const [, items] of bySubject.entries()) {
    const pickIndex = (hash + offset) % items.length;
    selected.push(items[pickIndex]);
    offset += 3;
  }
  return selected;
}

export function computeExamCountdownParts(
  examDateTime: string,
  nowMs = Date.now()
): {
  valid: boolean;
  isPast: boolean;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  diffMs: number;
} {
  const targetMs = new Date(examDateTime).getTime();
  if (!Number.isFinite(targetMs)) {
    return { valid: false, isPast: false, days: 0, hours: 0, minutes: 0, seconds: 0, diffMs: 0 };
  }
  const rawDiff = targetMs - nowMs;
  const isPast = rawDiff <= 0;
  const abs = Math.max(0, rawDiff);
  const days = Math.floor(abs / (1000 * 60 * 60 * 24));
  const hours = Math.floor((abs / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((abs / (1000 * 60)) % 60);
  const seconds = Math.floor((abs / 1000) % 60);
  return { valid: true, isPast, days, hours, minutes, seconds, diffMs: rawDiff };
}

export function computeEarnedAchievements(progress: StudyProgressState): StudyAchievement[] {
  return [
    {
      id: 'first-lesson',
      title: 'First English Milestone',
      description: 'Complete at least 1 English Learning Centre lesson.',
      unlocked: progress.completedLessonIds.length >= 1,
    },
    {
      id: 'grammar-pro',
      title: 'Grammar Builder',
      description: 'Answer 10 grammar exercises correctly.',
      unlocked: progress.grammarCorrect >= 10,
    },
    {
      id: 'math-solver',
      title: 'Problem Solver',
      description: 'Solve 5 math practice exercises accurately.',
      unlocked: progress.mathCorrect >= 5,
    },
    {
      id: 'word-collector',
      title: 'Word Collector',
      description: 'Learn 10 vocabulary words in Vocabulary Trainer.',
      unlocked: progress.vocabLearnedIds.length >= 10,
    },
    {
      id: 'spelling-champ',
      title: 'Accurate Speller',
      description: 'Spell 8 words correctly in Spelling Practice.',
      unlocked: progress.spellingCorrect >= 8,
    },
    {
      id: 'deep-reader',
      title: 'Comprehension Reader',
      description: 'Complete 2 reading practice passages.',
      unlocked: progress.readingCompletedIds.length >= 2,
    },
    {
      id: 'quiz-ace',
      title: 'Quiz Finisher',
      description: 'Complete at least 1 full quiz with >= 70% score.',
      unlocked: progress.quizzesCompleted >= 1 && progress.quizBestPercent >= 70,
    },
    {
      id: 'streak-3',
      title: '3-Day Learning Streak',
      description: 'Complete Daily Learning Challenges on 3 consecutive days.',
      unlocked: progress.dailyStreak >= 3,
    },
    {
      id: 'focus-hour',
      title: 'Focused Hour',
      description: 'Log 60+ real study minutes in Study Planner.',
      unlocked: progress.studyMinutesTotal >= 60,
    },
  ];
}
