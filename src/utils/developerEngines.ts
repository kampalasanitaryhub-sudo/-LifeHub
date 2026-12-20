import { parse as acornParse, tokenizer as acornTokenizer, type Token } from 'acorn';
import type {
  CodeIssue,
  CodeProcessResult,
  ColorFormats,
  ColorPaletteGroup,
  GradientConfig,
  HslaColor,
  HsvaColor,
  JsonProcessResult,
  MetaRecommendation,
  MetaTagInput,
  PasswordAnalysisResult,
  PasswordStrengthLevel,
  RgbaColor,
} from '../types/developer';

function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

function countLines(text: string): number {
  if (!text) return 0;
  return text.split(/\r?\n/).length;
}

function offsetToLineColumn(text: string, pos: number): { line: number; column: number } {
  const safePos = Math.max(0, Math.min(text.length, pos));
  const slice = text.slice(0, safePos);
  const lines = slice.split(/\r?\n/);
  return {
    line: lines.length,
    column: (lines[lines.length - 1]?.length ?? 0) + 1,
  };
}

// ---------------------------------------------------------------------------
// 1. HTML FORMATTER, MINIFIER & VALIDATOR
// ---------------------------------------------------------------------------
const VOID_HTML_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

const RAW_HTML_TAGS = new Set(['script', 'style', 'pre', 'textarea', 'code']);

type HtmlToken =
  | { kind: 'doctype'; raw: string; line: number }
  | { kind: 'comment'; raw: string; line: number }
  | { kind: 'open'; tag: string; raw: string; selfClosing: boolean; line: number }
  | { kind: 'close'; tag: string; raw: string; line: number }
  | { kind: 'raw-block'; tag: string; openRaw: string; inner: string; closeRaw: string; line: number }
  | { kind: 'text'; raw: string; line: number };

function tokenizeHtml(input: string): { tokens: HtmlToken[]; issues: CodeIssue[] } {
  const tokens: HtmlToken[] = [];
  const issues: CodeIssue[] = [];
  const len = input.length;
  let i = 0;

  while (i < len) {
    const ch = input[i];
    if (ch !== '<') {
      const nextLt = input.indexOf('<', i);
      const end = nextLt === -1 ? len : nextLt;
      const raw = input.slice(i, end);
      const { line } = offsetToLineColumn(input, i);
      tokens.push({ kind: 'text', raw, line });
      i = end;
      continue;
    }

    const startLoc = offsetToLineColumn(input, i);

    // HTML comment
    if (input.startsWith('<!--', i)) {
      const endIdx = input.indexOf('-->', i + 4);
      if (endIdx === -1) {
        issues.push({
          severity: 'error',
          line: startLoc.line,
          column: startLoc.column,
          message: 'Unclosed HTML comment (missing "-->").',
        });
        tokens.push({ kind: 'comment', raw: input.slice(i), line: startLoc.line });
        break;
      }
      tokens.push({ kind: 'comment', raw: input.slice(i, endIdx + 3), line: startLoc.line });
      i = endIdx + 3;
      continue;
    }

    // DOCTYPE or processing directive
    if (/^<!doctype/i.test(input.slice(i, i + 10)) || input.startsWith('<?', i)) {
      const closeGt = input.indexOf('>', i + 2);
      if (closeGt === -1) {
        issues.push({
          severity: 'error',
          line: startLoc.line,
          column: startLoc.column,
          message: 'Unclosed <!DOCTYPE> declaration.',
        });
        tokens.push({ kind: 'doctype', raw: input.slice(i), line: startLoc.line });
        break;
      }
      tokens.push({ kind: 'doctype', raw: input.slice(i, closeGt + 1), line: startLoc.line });
      i = closeGt + 1;
      continue;
    }

    // Find closing '>' respecting attribute quotes
    let j = i + 1;
    let quote: '"' | "'" | null = null;
    while (j < len) {
      const c = input[j];
      if (quote) {
        if (c === quote) quote = null;
      } else if (c === '"' || c === "'") {
        quote = c;
      } else if (c === '>') {
        break;
      }
      j += 1;
    }

    if (j >= len) {
      issues.push({
        severity: 'error',
        line: startLoc.line,
        column: startLoc.column,
        message: 'Unclosed HTML tag bracket "<" (missing ">").',
      });
      tokens.push({ kind: 'text', raw: input.slice(i), line: startLoc.line });
      break;
    }

    const rawTag = input.slice(i, j + 1);
    i = j + 1;

    // Closing tag
    const closeMatch = /^<\/\s*([a-zA-Z0-9:-]+)\s*>$/.exec(rawTag);
    if (closeMatch) {
      tokens.push({
        kind: 'close',
        tag: closeMatch[1].toLowerCase(),
        raw: rawTag,
        line: startLoc.line,
      });
      continue;
    }

    // Opening tag
    const openMatch = /^<\s*([a-zA-Z0-9:-]+)/.exec(rawTag);
    if (!openMatch) {
      issues.push({
        severity: 'warning',
        line: startLoc.line,
        column: startLoc.column,
        message: `Malformed tag token "${rawTag.slice(0, 32)}".`,
      });
      tokens.push({ kind: 'text', raw: rawTag, line: startLoc.line });
      continue;
    }

    const tag = openMatch[1].toLowerCase();
    const selfClosing = rawTag.endsWith('/>') || VOID_HTML_TAGS.has(tag);

    if (!selfClosing && RAW_HTML_TAGS.has(tag)) {
      const closeRe = new RegExp(`</\\s*${tag}\\s*>`, 'i');
      const rest = input.slice(i);
      const m = closeRe.exec(rest);
      if (m) {
        const inner = rest.slice(0, m.index);
        const closeRaw = m[0];
        i += m.index + closeRaw.length;
        tokens.push({
          kind: 'raw-block',
          tag,
          openRaw: rawTag,
          inner,
          closeRaw,
          line: startLoc.line,
        });
      } else {
        issues.push({
          severity: 'error',
          line: startLoc.line,
          column: startLoc.column,
          message: `Unclosed <${tag}> block (missing </${tag}>).`,
        });
        tokens.push({
          kind: 'raw-block',
          tag,
          openRaw: rawTag,
          inner: rest,
          closeRaw: `</${tag}>`,
          line: startLoc.line,
        });
        break;
      }
      continue;
    }

    tokens.push({ kind: 'open', tag, raw: rawTag, selfClosing, line: startLoc.line });
  }

  // Validate balanced HTML open/close hierarchy
  const stack: Array<{ tag: string; line: number }> = [];
  for (const tok of tokens) {
    if (tok.kind === 'open' && !tok.selfClosing) {
      stack.push({ tag: tok.tag, line: tok.line });
    } else if (tok.kind === 'close') {
      if (VOID_HTML_TAGS.has(tok.tag)) {
        issues.push({
          severity: 'warning',
          line: tok.line,
          column: 1,
          message: `Void element <${tok.tag}> should not have a closing </${tok.tag}> tag.`,
        });
        continue;
      }
      const top = stack[stack.length - 1];
      if (!top) {
        issues.push({
          severity: 'error',
          line: tok.line,
          column: 1,
          message: `Unexpected closing tag </${tok.tag}> with no matching opening tag.`,
        });
      } else if (top.tag === tok.tag) {
        stack.pop();
      } else {
        const idx = stack.map((s) => s.tag).lastIndexOf(tok.tag);
        if (idx === -1) {
          issues.push({
            severity: 'error',
            line: tok.line,
            column: 1,
            message: `Unexpected closing tag </${tok.tag}> (currently inside <${top.tag}> opened on line ${top.line}).`,
          });
        } else {
          const unclosed = stack.splice(idx + 1);
          for (const u of unclosed) {
            issues.push({
              severity: 'error',
              line: u.line,
              column: 1,
              message: `Unclosed <${u.tag}> tag opened on line ${u.line} before </${tok.tag}> on line ${tok.line}.`,
            });
          }
          stack.pop();
        }
      }
    }
  }

  for (const leftover of stack) {
    issues.push({
      severity: 'error',
      line: leftover.line,
      column: 1,
      message: `Unclosed <${leftover.tag}> tag opened on line ${leftover.line}.`,
    });
  }

  return { tokens, issues };
}

export function processHtml(
  input: string,
  mode: 'format' | 'minify',
  indentSize: 2 | 4 = 2
): CodeProcessResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      output: '',
      valid: false,
      issues: [{ severity: 'error', line: 1, column: 1, message: 'Enter or paste HTML code to format.' }],
      inputBytes: 0,
      outputBytes: 0,
      lineCount: 0,
    };
  }

  const { tokens, issues } = tokenizeHtml(trimmed);
  const indentUnit = ' '.repeat(indentSize);

  if (mode === 'minify') {
    const parts: string[] = [];
    for (const tok of tokens) {
      if (tok.kind === 'comment') continue;
      if (tok.kind === 'text') {
        const collapsed = tok.raw.replace(/\s+/g, ' ');
        if (collapsed === ' ') {
          const prev = parts[parts.length - 1] || '';
          if (!prev.endsWith('>')) parts.push(' ');
        } else {
          parts.push(collapsed);
        }
      } else if (tok.kind === 'raw-block') {
        if (tok.tag === 'style') {
          const minCss = processCss(tok.inner, 'minify', indentSize).output;
          parts.push(`${tok.openRaw}${minCss}${tok.closeRaw}`);
        } else if (tok.tag === 'script') {
          const minJs = processJs(tok.inner, 'minify', indentSize).output;
          parts.push(`${tok.openRaw}${minJs}${tok.closeRaw}`);
        } else {
          parts.push(`${tok.openRaw}${tok.inner}${tok.closeRaw}`);
        }
      } else {
        parts.push(tok.raw.replace(/\s+/g, ' ').replace(/\s+>/g, '>'));
      }
    }
    const minOut = parts.join('').replace(/>\s+</g, '><').trim();
    return {
      output: minOut,
      valid: issues.filter((x) => x.severity === 'error').length === 0,
      issues,
      inputBytes: byteLength(input),
      outputBytes: byteLength(minOut),
      lineCount: countLines(minOut),
    };
  }

  const lines: string[] = [];
  let depth = 0;

  for (let idx = 0; idx < tokens.length; idx++) {
    const tok = tokens[idx];
    const pad = indentUnit.repeat(depth);

    if (tok.kind === 'doctype' || tok.kind === 'comment') {
      lines.push(`${pad}${tok.raw.trim()}`);
      continue;
    }

    if (tok.kind === 'text') {
      const cleaned = tok.raw.replace(/\s+/g, ' ').trim();
      if (cleaned) {
        lines.push(`${pad}${cleaned}`);
      }
      continue;
    }

    if (tok.kind === 'raw-block') {
      const cleanInner = tok.inner.trim();
      if (tok.tag === 'pre' || tok.tag === 'textarea') {
        lines.push(`${pad}${tok.openRaw}${tok.inner}${tok.closeRaw}`);
      } else if (!cleanInner) {
        lines.push(`${pad}${tok.openRaw}${tok.closeRaw}`);
      } else if (tok.tag === 'style') {
        const formattedCss = processCss(cleanInner, 'format', indentSize).output
          .split('\n')
          .map((l) => `${pad}${indentUnit}${l}`)
          .join('\n');
        lines.push(`${pad}${tok.openRaw}\n${formattedCss}\n${pad}${tok.closeRaw}`);
      } else if (tok.tag === 'script') {
        const formattedJs = processJs(cleanInner, 'format', indentSize).output
          .split('\n')
          .map((l) => `${pad}${indentUnit}${l}`)
          .join('\n');
        lines.push(`${pad}${tok.openRaw}\n${formattedJs}\n${pad}${tok.closeRaw}`);
      } else {
        lines.push(`${pad}${tok.openRaw}${cleanInner}${tok.closeRaw}`);
      }
      continue;
    }

    if (tok.kind === 'open') {
      // Collapse <tag>short inline text</tag> on a single line when concise
      const next = tokens[idx + 1];
      const after = tokens[idx + 2];
      if (
        !tok.selfClosing &&
        next?.kind === 'text' &&
        after?.kind === 'close' &&
        after.tag === tok.tag
      ) {
        const inlineText = next.raw.replace(/\s+/g, ' ').trim();
        if (inlineText.length <= 72 && !inlineText.includes('\n')) {
          lines.push(`${pad}${tok.raw.trim()}${inlineText}${after.raw.trim()}`);
          idx += 2;
          continue;
        }
      }

      lines.push(`${pad}${tok.raw.trim()}`);
      if (!tok.selfClosing) {
        depth += 1;
      }
      continue;
    }

    if (tok.kind === 'close') {
      if (!VOID_HTML_TAGS.has(tok.tag)) {
        depth = Math.max(0, depth - 1);
      }
      lines.push(`${indentUnit.repeat(depth)}${tok.raw.trim()}`);
    }
  }

  const out = lines.join('\n');
  return {
    output: out,
    valid: issues.filter((x) => x.severity === 'error').length === 0,
    issues,
    inputBytes: byteLength(input),
    outputBytes: byteLength(out),
    lineCount: countLines(out),
  };
}

// ---------------------------------------------------------------------------
// 2. CSS FORMATTER, MINIFIER & VALIDATOR
// ---------------------------------------------------------------------------
function validateCssSyntax(input: string): CodeIssue[] {
  const issues: CodeIssue[] = [];
  const blockStack: Array<{ line: number; col: number }> = [];
  let parenDepth = 0;
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    // Comment
    if (ch === '/' && input[i + 1] === '*') {
      const start = offsetToLineColumn(input, i);
      const end = input.indexOf('*/', i + 2);
      if (end === -1) {
        issues.push({
          severity: 'error',
          line: start.line,
          column: start.column,
          message: 'Unclosed CSS comment (missing "*/").',
        });
        return issues;
      }
      i = end + 2;
      continue;
    }

    // String literals
    if (ch === '"' || ch === "'") {
      const quote = ch;
      const start = offsetToLineColumn(input, i);
      i += 1;
      let closed = false;
      while (i < input.length) {
        if (input[i] === '\\') {
          i += 2;
          continue;
        }
        if (input[i] === quote) {
          closed = true;
          i += 1;
          break;
        }
        if (input[i] === '\n') break;
        i += 1;
      }
      if (!closed) {
        issues.push({
          severity: 'error',
          line: start.line,
          column: start.column,
          message: `Unclosed CSS string literal (${quote}).`,
        });
      }
      continue;
    }

    if (ch === '(') parenDepth += 1;
    else if (ch === ')') {
      parenDepth -= 1;
      if (parenDepth < 0) {
        const loc = offsetToLineColumn(input, i);
        issues.push({
          severity: 'error',
          line: loc.line,
          column: loc.column,
          message: 'Unexpected closing parenthesis ")".',
        });
        parenDepth = 0;
      }
    } else if (ch === '{') {
      const loc = offsetToLineColumn(input, i);
      blockStack.push({ line: loc.line, col: loc.column });
    } else if (ch === '}') {
      if (blockStack.length === 0) {
        const loc = offsetToLineColumn(input, i);
        issues.push({
          severity: 'error',
          line: loc.line,
          column: loc.column,
          message: 'Unexpected closing brace "}" with no matching "{".',
        });
      } else {
        blockStack.pop();
      }
    }
    i += 1;
  }

  for (const unclosed of blockStack) {
    issues.push({
      severity: 'error',
      line: unclosed.line,
      column: unclosed.col,
      message: `Unclosed CSS block "{" opened on line ${unclosed.line}.`,
    });
  }

  if (parenDepth > 0) {
    issues.push({
      severity: 'error',
      line: countLines(input),
      column: 1,
      message: 'Unclosed parenthesis "(" in CSS rule value.',
    });
  }

  return issues;
}

export function processCss(
  input: string,
  mode: 'format' | 'minify',
  indentSize: 2 | 4 = 2
): CodeProcessResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      output: '',
      valid: false,
      issues: [{ severity: 'error', line: 1, column: 1, message: 'Enter or paste CSS code to format.' }],
      inputBytes: 0,
      outputBytes: 0,
      lineCount: 0,
    };
  }

  const issues = validateCssSyntax(trimmed);
  const indentUnit = ' '.repeat(indentSize);

  if (mode === 'minify') {
    let result = '';
    let i = 0;
    let inString: '"' | "'" | null = null;
    let prevSpace = false;

    while (i < trimmed.length) {
      const ch = trimmed[i];
      if (inString) {
        result += ch;
        if (ch === '\\' && i + 1 < trimmed.length) {
          result += trimmed[i + 1];
          i += 2;
          continue;
        }
        if (ch === inString) inString = null;
        i += 1;
        continue;
      }

      if (ch === '"' || ch === "'") {
        inString = ch;
        result += ch;
        prevSpace = false;
        i += 1;
        continue;
      }

      if (ch === '/' && trimmed[i + 1] === '*') {
        const end = trimmed.indexOf('*/', i + 2);
        if (end === -1) break;
        i = end + 2;
        continue;
      }

      if (/\s/.test(ch)) {
        prevSpace = true;
        i += 1;
        continue;
      }

      const noSpaceBefore = '{};:,>';
      const lastChar = result[result.length - 1] || '';
      if (prevSpace && !noSpaceBefore.includes(ch) && !'{};:,>('.includes(lastChar)) {
        result += ' ';
      }
      prevSpace = false;

      if (ch === '}' && result.endsWith(';')) {
        result = result.slice(0, -1);
      }

      result += ch;
      i += 1;
    }

    const out = result.trim();
    return {
      output: out,
      valid: issues.length === 0,
      issues,
      inputBytes: byteLength(input),
      outputBytes: byteLength(out),
      lineCount: countLines(out),
    };
  }

  // Format CSS cleanly preserving comments, strings, selectors, declarations, and @rules
  const outLines: string[] = [];
  let depth = 0;
  let buffer = '';
  let inString: '"' | "'" | null = null;
  let parenDepth = 0;

  const flushDeclaration = (raw: string, withSemicolon: boolean) => {
    const clean = raw.replace(/\s+/g, ' ').trim();
    if (!clean) return;
    const colonIdx = clean.indexOf(':');
    const pad = indentUnit.repeat(depth);
    if (colonIdx !== -1 && depth > 0 && !clean.startsWith('@')) {
      const prop = clean.slice(0, colonIdx).trim();
      const val = clean.slice(colonIdx + 1).trim();
      outLines.push(`${pad}${prop}: ${val}${withSemicolon ? ';' : ''}`);
    } else {
      outLines.push(`${pad}${clean}${withSemicolon ? ';' : ''}`);
    }
  };

  let i = 0;
  while (i < trimmed.length) {
    const ch = trimmed[i];

    if (inString) {
      buffer += ch;
      if (ch === '\\' && i + 1 < trimmed.length) {
        buffer += trimmed[i + 1];
        i += 2;
        continue;
      }
      if (ch === inString) inString = null;
      i += 1;
      continue;
    }

    if (ch === '"' || ch === "'") {
      inString = ch;
      buffer += ch;
      i += 1;
      continue;
    }

    if (ch === '/' && trimmed[i + 1] === '*') {
      const end = trimmed.indexOf('*/', i + 2);
      const comment = end === -1 ? trimmed.slice(i) : trimmed.slice(i, end + 2);
      const pad = indentUnit.repeat(depth);
      if (buffer.trim()) {
        flushDeclaration(buffer, false);
        buffer = '';
      }
      outLines.push(`${pad}${comment.trim()}`);
      if (end === -1) break;
      i = end + 2;
      continue;
    }

    if (ch === '(') parenDepth += 1;
    else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);

    if (ch === '{' && parenDepth === 0) {
      const header = buffer
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/\s*,\s*/g, ', ');
      buffer = '';
      const pad = indentUnit.repeat(depth);
      outLines.push(`${pad}${header} {`);
      depth += 1;
      i += 1;
      continue;
    }

    if (ch === ';' && parenDepth === 0) {
      flushDeclaration(buffer, true);
      buffer = '';
      i += 1;
      continue;
    }

    if (ch === '}' && parenDepth === 0) {
      if (buffer.trim()) {
        flushDeclaration(buffer, true);
        buffer = '';
      }
      depth = Math.max(0, depth - 1);
      outLines.push(`${indentUnit.repeat(depth)}}`);
      if (depth === 0) outLines.push('');
      i += 1;
      continue;
    }

    buffer += ch;
    i += 1;
  }

  if (buffer.trim()) {
    flushDeclaration(buffer, false);
  }

  const out = outLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return {
    output: out,
    valid: issues.length === 0,
    issues,
    inputBytes: byteLength(input),
    outputBytes: byteLength(out),
    lineCount: countLines(out),
  };
}

// ---------------------------------------------------------------------------
// 3. JAVASCRIPT FORMATTER, MINIFIER & AST SYNTAX CHECKER (Acorn, zero eval)
// ---------------------------------------------------------------------------
export function validateJavaScriptAst(code: string): CodeIssue[] {
  const preferModule = /\b(import|export)\b/.test(code);
  const modes: Array<'module' | 'script'> = preferModule
    ? ['module', 'script']
    : ['script', 'module'];

  let firstErr: { line: number; column: number; message: string } | null = null;
  for (const sourceType of modes) {
    try {
      acornParse(code, { ecmaVersion: 'latest', sourceType, locations: true });
      return [];
    } catch (err) {
      const e = err as Error & { loc?: { line: number; column: number } };
      if (!firstErr) {
        firstErr = {
          line: e.loc?.line ?? 1,
          column: (e.loc?.column ?? 0) + 1,
          message: e.message.replace(/\s*\(\d+:\d+\)\s*$/, ''),
        };
      }
    }
  }

  return firstErr
    ? [{ severity: 'error', line: firstErr.line, column: firstErr.column, message: firstErr.message }]
    : [];
}

function needsSpaceBetweenTokens(prevRaw: string, nextRaw: string): boolean {
  if (!prevRaw || !nextRaw) return false;
  const a = prevRaw[prevRaw.length - 1];
  const b = nextRaw[0];
  const isWord = (c: string) => /[a-zA-Z0-9_$]/.test(c);
  if (isWord(a) && isWord(b)) return true;
  if ((a === '+' && b === '+') || (a === '-' && b === '-') || (a === '/' && b === '/')) {
    return true;
  }
  return false;
}

function minifyJsWithAcornTokens(code: string): string | null {
  try {
    const tokens: Array<{ start: number; end: number; raw: string }> = [];
    for (const tok of acornTokenizer(code, { ecmaVersion: 'latest' }) as Iterable<Token>) {
      if (tok.type.label === 'eof') break;
      tokens.push({
        start: tok.start,
        end: tok.end,
        raw: code.slice(tok.start, tok.end),
      });
    }
    if (tokens.length === 0) return '';
    let out = '';
    for (let i = 0; i < tokens.length; i++) {
      const curr = tokens[i].raw;
      const prev = i > 0 ? tokens[i - 1].raw : '';
      if (i > 0 && needsSpaceBetweenTokens(prev, curr)) {
        out += ' ';
      }
      out += curr;
    }
    return out;
  } catch {
    return null;
  }
}

function scanAndFormatJs(code: string, mode: 'format' | 'minify', indentSize: 2 | 4): string {
  const indentUnit = ' '.repeat(indentSize);

  if (mode === 'minify') {
    const acornMin = minifyJsWithAcornTokens(code);
    if (acornMin !== null) return acornMin;
  }

  // Scanner supporting strings, template literals, comments, regex heuristics & braces
  let i = 0;
  const len = code.length;
  let out = '';
  let depth = 0;
  let inString: '"' | "'" | '`' | null = null;
  let parenDepth = 0;
  let prevSigChar = '';

  const appendIndent = () => {
    out += indentUnit.repeat(depth);
  };

  while (i < len) {
    const ch = code[i];

    // Inside string / template literal
    if (inString) {
      out += ch;
      if (ch === '\\' && i + 1 < len) {
        out += code[i + 1];
        i += 2;
        continue;
      }
      if (ch === inString) {
        inString = null;
        prevSigChar = ch;
      }
      i += 1;
      continue;
    }

    // Line comment
    if (ch === '/' && code[i + 1] === '/') {
      const nl = code.indexOf('\n', i + 2);
      const comment = nl === -1 ? code.slice(i) : code.slice(i, nl);
      if (mode === 'format') {
        if (out.endsWith('\n')) appendIndent();
        else if (out && !/\s$/.test(out)) out += ' ';
        out += `${comment.trim()}\n`;
      }
      if (nl === -1) break;
      i = nl + 1;
      continue;
    }

    // Block comment
    if (ch === '/' && code[i + 1] === '*') {
      const end = code.indexOf('*/', i + 2);
      const comment = end === -1 ? code.slice(i) : code.slice(i, end + 2);
      if (mode === 'format') {
        if (out.endsWith('\n')) appendIndent();
        out += `${comment.trim()}\n`;
      }
      if (end === -1) break;
      i = end + 2;
      continue;
    }

    // String start
    if (ch === '"' || ch === "'" || ch === '`') {
      if (mode === 'format' && out.endsWith('\n')) appendIndent();
      inString = ch;
      out += ch;
      i += 1;
      continue;
    }

    // Simple regex literal guard after operators / keywords
    if (
      ch === '/' &&
      (prevSigChar === '' || '(=,:;![?&|+-*/%^~{}'.includes(prevSigChar))
    ) {
      let j = i + 1;
      let inClass = false;
      let closed = false;
      while (j < len && code[j] !== '\n') {
        if (code[j] === '\\') {
          j += 2;
          continue;
        }
        if (code[j] === '[') inClass = true;
        else if (code[j] === ']') inClass = false;
        else if (code[j] === '/' && !inClass) {
          closed = true;
          j += 1;
          while (j < len && /[a-z]/i.test(code[j])) j += 1;
          break;
        }
        j += 1;
      }
      if (closed) {
        if (mode === 'format' && out.endsWith('\n')) appendIndent();
        out += code.slice(i, j);
        prevSigChar = '/';
        i = j;
        continue;
      }
    }

    if (/\s/.test(ch)) {
      if (mode === 'minify') {
        const prev = out[out.length - 1] || '';
        const next = code[i + 1] || '';
        if (needsSpaceBetweenTokens(prev, next) && !out.endsWith(' ')) {
          out += ' ';
        }
      } else {
        if (!out.endsWith('\n') && !out.endsWith(' ') && out.length > 0) {
          out += ' ';
        }
      }
      i += 1;
      continue;
    }

    if (mode === 'minify') {
      out += ch;
      prevSigChar = ch;
      i += 1;
      continue;
    }

    // Format structural characters
    if (ch === '(') parenDepth += 1;
    else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);

    if (ch === '{') {
      if (out.endsWith('\n')) {
        appendIndent();
      } else if (out && !out.endsWith(' ') && !out.endsWith('(')) {
        out += ' ';
      }
      out += '{\n';
      depth += 1;
      prevSigChar = ch;
      i += 1;
      continue;
    }

    if (ch === '}') {
      depth = Math.max(0, depth - 1);
      if (!out.endsWith('\n')) out += '\n';
      appendIndent();
      out += '}';
      const rest = code.slice(i + 1).trimStart();
      if (/^(else|catch|finally|while|[),;])/.test(rest)) {
        if (rest.startsWith(')') || rest.startsWith(',') || rest.startsWith(';')) {
          // keep attached cleanly
        } else {
          out += ' ';
        }
      } else {
        out += '\n';
      }
      prevSigChar = ch;
      i += 1;
      continue;
    }

    if (ch === ';' && parenDepth === 0) {
      out = out.replace(/ +$/, '') + ';\n';
      prevSigChar = ch;
      i += 1;
      continue;
    }

    if (out.endsWith('\n')) {
      appendIndent();
    }

    if (ch === ',') {
      out = out.replace(/ +$/, '') + ', ';
    } else if (
      ch === ':' &&
      parenDepth === 0 &&
      prevSigChar !== '?' &&
      code[i + 1] !== ':'
    ) {
      out = out.replace(/ +$/, '') + ': ';
    } else {
      out += ch;
    }

    prevSigChar = ch;
    i += 1;
  }

  return out
    .split('\n')
    .map((l) => l.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function processJs(
  input: string,
  mode: 'format' | 'minify',
  indentSize: 2 | 4 = 2
): CodeProcessResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      output: '',
      valid: false,
      issues: [
        { severity: 'error', line: 1, column: 1, message: 'Enter or paste JavaScript code to format.' },
      ],
      inputBytes: 0,
      outputBytes: 0,
      lineCount: 0,
    };
  }

  const issues = validateJavaScriptAst(trimmed);
  const out = scanAndFormatJs(trimmed, mode, indentSize);

  return {
    output: out,
    valid: issues.length === 0,
    issues,
    inputBytes: byteLength(input),
    outputBytes: byteLength(out),
    lineCount: countLines(out),
  };
}

// ---------------------------------------------------------------------------
// 4. JSON FORMATTER, MINIFIER & VALIDATOR WITH LINE/COL LOCATION
// ---------------------------------------------------------------------------
function inspectJsonStats(value: unknown, depth = 0): {
  keys: number;
  arrays: number;
  primitives: number;
  maxDepth: number;
} {
  if (Array.isArray(value)) {
    let keys = 0;
    let arrays = 1;
    let primitives = 0;
    let maxDepth = depth;
    for (const item of value) {
      const sub = inspectJsonStats(item, depth + 1);
      keys += sub.keys;
      arrays += sub.arrays;
      primitives += sub.primitives;
      if (sub.maxDepth > maxDepth) maxDepth = sub.maxDepth;
    }
    return { keys, arrays, primitives, maxDepth };
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.values(value as Record<string, unknown>);
    let keys = entries.length;
    let arrays = 0;
    let primitives = 0;
    let maxDepth = depth;
    for (const v of entries) {
      const sub = inspectJsonStats(v, depth + 1);
      keys += sub.keys;
      arrays += sub.arrays;
      primitives += sub.primitives;
      if (sub.maxDepth > maxDepth) maxDepth = sub.maxDepth;
    }
    return { keys, arrays, primitives, maxDepth };
  }
  return { keys: 0, arrays: 0, primitives: 1, maxDepth: depth };
}

function locateJsonError(input: string, errMessage: string): CodeIssue {
  // Check explicit "at position N" (Node / V8 / Chrome)
  const posMatch = /position\s+(\d+)/i.exec(errMessage);
  if (posMatch) {
    const pos = Number(posMatch[1]);
    const loc = offsetToLineColumn(input, pos);
    return {
      severity: 'error',
      line: loc.line,
      column: loc.column,
      message: `${errMessage} (Line ${loc.line}, Column ${loc.column})`,
    };
  }

  // Check explicit "at line X column Y" (Firefox / Safari)
  const lcMatch = /line\s+(\d+)\s+column\s+(\d+)/i.exec(errMessage);
  if (lcMatch) {
    return {
      severity: 'error',
      line: Number(lcMatch[1]),
      column: Number(lcMatch[2]),
      message: errMessage,
    };
  }

  // Fallback heuristic scan for trailing commas, single quotes, or unclosed brackets
  const singleQuote = input.indexOf("'");
  if (singleQuote !== -1) {
    const loc = offsetToLineColumn(input, singleQuote);
    return {
      severity: 'error',
      line: loc.line,
      column: loc.column,
      message: `${errMessage} — JSON requires double quotes (") instead of single quotes (').`,
    };
  }

  const trailingComma = /,\s*[}\]]/.exec(input);
  if (trailingComma) {
    const loc = offsetToLineColumn(input, trailingComma.index);
    return {
      severity: 'error',
      line: loc.line,
      column: loc.column,
      message: `${errMessage} — Trailing comma detected near Line ${loc.line}.`,
    };
  }

  return {
    severity: 'error',
    line: 1,
    column: 1,
    message: errMessage,
  };
}

export function processJson(
  input: string,
  mode: 'format' | 'minify',
  indentSize: 2 | 4 = 2
): JsonProcessResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      output: '',
      valid: false,
      issues: [{ severity: 'error', line: 1, column: 1, message: 'Enter or paste JSON data to validate or format.' }],
      inputBytes: 0,
      outputBytes: 0,
      lineCount: 0,
    };
  }

  try {
    const parsed: unknown = JSON.parse(trimmed);
    const out = mode === 'minify' ? JSON.stringify(parsed) : JSON.stringify(parsed, null, indentSize);
    const statsBase = inspectJsonStats(parsed, 0);
    const rootType = Array.isArray(parsed)
      ? 'Array'
      : parsed === null
        ? 'null'
        : typeof parsed === 'object'
          ? 'Object'
          : typeof parsed;

    return {
      output: out,
      valid: true,
      issues: [],
      inputBytes: byteLength(input),
      outputBytes: byteLength(out),
      lineCount: countLines(out),
      stats: { ...statsBase, rootType },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON syntax.';
    const issue = locateJsonError(trimmed, msg);
    return {
      output: trimmed,
      valid: false,
      issues: [issue],
      inputBytes: byteLength(input),
      outputBytes: byteLength(trimmed),
      lineCount: countLines(trimmed),
    };
  }
}

// ---------------------------------------------------------------------------
// 5. COLOUR CODE CONVERTER (HEX, RGB, RGBA, HSL, HSLA, HSV + PALETTES)
// ---------------------------------------------------------------------------
function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function clampAlpha(n: number): number {
  return Math.max(0, Math.min(1, Math.round(n * 100) / 100));
}

export function rgbaToHex(rgba: RgbaColor, includeAlpha = false): string {
  const toHex = (n: number) => clampByte(n).toString(16).padStart(2, '0').toUpperCase();
  const base = `#${toHex(rgba.r)}${toHex(rgba.g)}${toHex(rgba.b)}`;
  if (!includeAlpha) return base;
  return `${base}${toHex(rgba.a * 255)}`;
}

export function rgbaToHsla(rgba: RgbaColor): HslaColor {
  const r = clampByte(rgba.r) / 255;
  const g = clampByte(rgba.g) / 255;
  const b = clampByte(rgba.b) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));

  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }

  return {
    h: Math.round(h) % 360,
    s: Math.round(s * 100),
    l: Math.round(l * 100),
    a: clampAlpha(rgba.a),
  };
}

export function hslaToRgba(hsla: HslaColor): RgbaColor {
  const h = ((hsla.h % 360) + 360) % 360;
  const s = Math.max(0, Math.min(100, hsla.s)) / 100;
  const l = Math.max(0, Math.min(100, hsla.l)) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (h < 60) [r1, g1, b1] = [c, x, 0];
  else if (h < 120) [r1, g1, b1] = [x, c, 0];
  else if (h < 180) [r1, g1, b1] = [0, c, x];
  else if (h < 240) [r1, g1, b1] = [0, x, c];
  else if (h < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  return {
    r: clampByte((r1 + m) * 255),
    g: clampByte((g1 + m) * 255),
    b: clampByte((b1 + m) * 255),
    a: clampAlpha(hsla.a),
  };
}

export function rgbaToHsva(rgba: RgbaColor): HsvaColor {
  const r = clampByte(rgba.r) / 255;
  const g = clampByte(rgba.g) / 255;
  const b = clampByte(rgba.b) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  const v = max;
  return {
    h: Math.round(h) % 360,
    s: Math.round(s * 100),
    v: Math.round(v * 100),
    a: clampAlpha(rgba.a),
  };
}

export function hsvaToRgba(hsva: HsvaColor): RgbaColor {
  const h = ((hsva.h % 360) + 360) % 360;
  const s = Math.max(0, Math.min(100, hsva.s)) / 100;
  const v = Math.max(0, Math.min(100, hsva.v)) / 100;
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (h < 60) [r1, g1, b1] = [c, x, 0];
  else if (h < 120) [r1, g1, b1] = [x, c, 0];
  else if (h < 180) [r1, g1, b1] = [0, c, x];
  else if (h < 240) [r1, g1, b1] = [0, x, c];
  else if (h < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  return {
    r: clampByte((r1 + m) * 255),
    g: clampByte((g1 + m) * 255),
    b: clampByte((b1 + m) * 255),
    a: clampAlpha(hsva.a),
  };
}

export function parseColorString(raw: string): RgbaColor | null {
  const s = raw.trim();
  if (!s) return null;

  // HEX: #RGB, #RGBA, #RRGGBB, #RRGGBBAA
  const hexMatch = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(s);
  if (hexMatch) {
    const hex = hexMatch[1];
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
      return { r, g, b, a: clampAlpha(a) };
    }
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, a: clampAlpha(a) };
  }

  // RGB / RGBA
  const rgbMatch =
    /^rgba?\(\s*([0-9]{1,3})\s*[,\s]\s*([0-9]{1,3})\s*[,\s]\s*([0-9]{1,3})(?:\s*[,/]\s*([0-9]*\.?[0-9]+%?))?\s*\)$/i.exec(
      s
    );
  if (rgbMatch) {
    const r = clampByte(Number(rgbMatch[1]));
    const g = clampByte(Number(rgbMatch[2]));
    const b = clampByte(Number(rgbMatch[3]));
    let a = 1;
    if (rgbMatch[4] !== undefined) {
      a = rgbMatch[4].endsWith('%') ? parseFloat(rgbMatch[4]) / 100 : parseFloat(rgbMatch[4]);
    }
    return { r, g, b, a: clampAlpha(a) };
  }

  // HSL / HSLA
  const hslMatch =
    /^hsla?\(\s*(-?[0-9]*\.?[0-9]+)(?:deg)?\s*[,\s]\s*([0-9]*\.?[0-9]+)%\s*[,\s]\s*([0-9]*\.?[0-9]+)%(?:\s*[,/]\s*([0-9]*\.?[0-9]+%?))?\s*\)$/i.exec(
      s
    );
  if (hslMatch) {
    let a = 1;
    if (hslMatch[4] !== undefined) {
      a = hslMatch[4].endsWith('%') ? parseFloat(hslMatch[4]) / 100 : parseFloat(hslMatch[4]);
    }
    return hslaToRgba({
      h: Number(hslMatch[1]),
      s: Number(hslMatch[2]),
      l: Number(hslMatch[3]),
      a: clampAlpha(a),
    });
  }

  // HSV / HSVA / HSB
  const hsvMatch =
    /^hs[vb]a?\(\s*(-?[0-9]*\.?[0-9]+)(?:deg)?\s*[,\s]\s*([0-9]*\.?[0-9]+)%\s*[,\s]\s*([0-9]*\.?[0-9]+)%(?:\s*[,/]\s*([0-9]*\.?[0-9]+%?))?\s*\)$/i.exec(
      s
    );
  if (hsvMatch) {
    let a = 1;
    if (hsvMatch[4] !== undefined) {
      a = hsvMatch[4].endsWith('%') ? parseFloat(hsvMatch[4]) / 100 : parseFloat(hsvMatch[4]);
    }
    return hsvaToRgba({
      h: Number(hsvMatch[1]),
      s: Number(hsvMatch[2]),
      v: Number(hsvMatch[3]),
      a: clampAlpha(a),
    });
  }

  return null;
}

function relativeLuminance(rgb: { r: number; g: number; b: number }): number {
  const chan = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * chan(rgb.r) + 0.7152 * chan(rgb.g) + 0.0722 * chan(rgb.b);
}

export function wcagContrastRatio(a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const bright = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return Math.round(((bright + 0.05) / (dark + 0.05)) * 100) / 100;
}

export function computeColorFormats(rawRgba: RgbaColor): ColorFormats {
  const rgba: RgbaColor = {
    r: clampByte(rawRgba.r),
    g: clampByte(rawRgba.g),
    b: clampByte(rawRgba.b),
    a: clampAlpha(rawRgba.a),
  };
  const hsla = rgbaToHsla(rgba);
  const hsva = rgbaToHsva(rgba);
  const hex = rgbaToHex(rgba, false);
  const hexAlpha = rgbaToHex(rgba, true);

  return {
    rgba,
    hsla,
    hsva,
    hex,
    hexAlpha,
    rgbString: `rgb(${rgba.r}, ${rgba.g}, ${rgba.b})`,
    rgbaString: `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, ${rgba.a})`,
    hslString: `hsl(${hsla.h}, ${hsla.s}%, ${hsla.l}%)`,
    hslaString: `hsla(${hsla.h}, ${hsla.s}%, ${hsla.l}%, ${hsla.a})`,
    hsvString: `hsv(${hsva.h}, ${hsva.s}%, ${hsva.v}%)`,
    contrastOnWhite: wcagContrastRatio(rgba, { r: 255, g: 255, b: 255 }),
    contrastOnNavy: wcagContrastRatio(rgba, { r: 15, g: 23, b: 42 }),
  };
}

export function generateColorPalettes(rgba: RgbaColor): ColorPaletteGroup[] {
  const hsla = rgbaToHsla(rgba);
  const hueHex = (hueShift: number, sat = hsla.s, light = hsla.l) =>
    rgbaToHex(
      hslaToRgba({
        h: (hsla.h + hueShift + 360) % 360,
        s: Math.max(8, Math.min(100, sat)),
        l: Math.max(10, Math.min(92, light)),
        a: 1,
      }),
      false
    );

  return [
    {
      id: 'complementary',
      label: 'Complementary',
      description: 'Opposite hue (180°) with balanced tint & shade accents.',
      colors: [
        hueHex(0),
        hueHex(0, hsla.s, Math.min(86, hsla.l + 18)),
        hueHex(180),
        hueHex(180, hsla.s, Math.max(20, hsla.l - 16)),
      ],
    },
    {
      id: 'analogous',
      label: 'Analogous',
      description: 'Neighboring hues (-30°, -15°, 0°, +15°, +30°) for cohesive UIs.',
      colors: [hueHex(-30), hueHex(-15), hueHex(0), hueHex(15), hueHex(30)],
    },
    {
      id: 'triadic',
      label: 'Triadic',
      description: 'Three evenly spaced hues (120° apart) for crisp accent hierarchy.',
      colors: [hueHex(0), hueHex(120), hueHex(240)],
    },
    {
      id: 'split-complementary',
      label: 'Split Complementary',
      description: 'Base hue paired with the two colors flanking its complement.',
      colors: [hueHex(0), hueHex(150), hueHex(210)],
    },
    {
      id: 'monochromatic',
      label: 'Monochromatic Scale',
      description: 'Five lightness stops of the exact same hue for backgrounds & borders.',
      colors: [
        hueHex(0, hsla.s, 92),
        hueHex(0, hsla.s, 72),
        hueHex(0, hsla.s, hsla.l),
        hueHex(0, hsla.s, 34),
        hueHex(0, hsla.s, 16),
      ],
    },
  ];
}

// ---------------------------------------------------------------------------
// 6. WEBSITE META TAG GENERATOR & HONEST SEO RECOMMENDATIONS
// ---------------------------------------------------------------------------
export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function generateMetaTagsHtml(input: MetaTagInput): string {
  const title = input.title.trim();
  const desc = input.description.trim();
  const url = input.url.trim();
  const author = input.author.trim();
  const keywords = input.keywords.trim();
  const themeColor = input.themeColor.trim();
  const imageUrl = input.imageUrl.trim();
  const siteName = input.siteName.trim() || title;

  const lines: string[] = [
    '<meta charset="UTF-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
  ];

  if (title) {
    lines.push(`<title>${escapeHtmlAttr(title)}</title>`);
    lines.push(`<meta name="title" content="${escapeHtmlAttr(title)}" />`);
  }
  if (desc) lines.push(`<meta name="description" content="${escapeHtmlAttr(desc)}" />`);
  if (keywords) lines.push(`<meta name="keywords" content="${escapeHtmlAttr(keywords)}" />`);
  if (author) lines.push(`<meta name="author" content="${escapeHtmlAttr(author)}" />`);
  if (input.robots) lines.push(`<meta name="robots" content="${escapeHtmlAttr(input.robots)}" />`);
  if (themeColor) lines.push(`<meta name="theme-color" content="${escapeHtmlAttr(themeColor)}" />`);
  if (url) lines.push(`<link rel="canonical" href="${escapeHtmlAttr(url)}" />`);

  // Open Graph
  lines.push('', '<!-- Open Graph / Social Sharing -->');
  lines.push(`<meta property="og:type" content="${escapeHtmlAttr(input.ogType)}" />`);
  if (url) lines.push(`<meta property="og:url" content="${escapeHtmlAttr(url)}" />`);
  if (title) lines.push(`<meta property="og:title" content="${escapeHtmlAttr(title)}" />`);
  if (desc) lines.push(`<meta property="og:description" content="${escapeHtmlAttr(desc)}" />`);
  if (siteName) lines.push(`<meta property="og:site_name" content="${escapeHtmlAttr(siteName)}" />`);
  if (imageUrl) lines.push(`<meta property="og:image" content="${escapeHtmlAttr(imageUrl)}" />`);
  if (input.locale.trim()) {
    lines.push(`<meta property="og:locale" content="${escapeHtmlAttr(input.locale.trim())}" />`);
  }

  // Twitter / X Card
  lines.push('', '<!-- Twitter / X Card -->');
  lines.push(`<meta name="twitter:card" content="${escapeHtmlAttr(input.twitterCard)}" />`);
  if (url) lines.push(`<meta name="twitter:url" content="${escapeHtmlAttr(url)}" />`);
  if (title) lines.push(`<meta name="twitter:title" content="${escapeHtmlAttr(title)}" />`);
  if (desc) lines.push(`<meta name="twitter:description" content="${escapeHtmlAttr(desc)}" />`);
  if (imageUrl) lines.push(`<meta name="twitter:image" content="${escapeHtmlAttr(imageUrl)}" />`);

  return lines.join('\n');
}

export function evaluateMetaRecommendations(input: MetaTagInput): MetaRecommendation[] {
  const recs: MetaRecommendation[] = [];
  const tLen = input.title.trim().length;
  const dLen = input.description.trim().length;
  const url = input.url.trim();
  const img = input.imageUrl.trim();

  if (tLen === 0) {
    recs.push({ status: 'warning', field: 'Title', message: 'Add a unique page title (recommended 50–60 characters).' });
  } else if (tLen < 30 || tLen > 65) {
    recs.push({
      status: 'warning',
      field: 'Title',
      message: `Title is ${tLen} characters. Aim for roughly 50–60 characters to minimize search snippet truncation.`,
    });
  } else {
    recs.push({ status: 'good', field: 'Title', message: `Title length (${tLen} chars) fits typical search result headlines cleanly.` });
  }

  if (dLen === 0) {
    recs.push({ status: 'warning', field: 'Description', message: 'Add a concise meta description (recommended 120–160 characters).' });
  } else if (dLen < 70 || dLen > 165) {
    recs.push({
      status: 'warning',
      field: 'Description',
      message: `Description is ${dLen} characters. Aim for 120–160 characters for balanced snippet summaries.`,
    });
  } else {
    recs.push({ status: 'good', field: 'Description', message: `Description length (${dLen} chars) is within standard snippet range.` });
  }

  if (!url) {
    recs.push({ status: 'warning', field: 'Canonical URL', message: 'Provide a canonical HTTPS URL to help search engines consolidate duplicate URLs.' });
  } else if (!/^https:\/\//i.test(url)) {
    recs.push({ status: 'warning', field: 'Canonical URL', message: 'Use a full https:// URL for canonical and Open Graph links.' });
  } else {
    recs.push({ status: 'good', field: 'Canonical URL', message: 'Valid HTTPS URL configured for canonical & social metadata.' });
  }

  if (!img) {
    recs.push({ status: 'info', field: 'Social Image', message: 'Adding an absolute 1200×630 HTTPS image URL improves rich link previews.' });
  } else if (!/^https?:\/\//i.test(img)) {
    recs.push({ status: 'warning', field: 'Social Image', message: 'Open Graph & Twitter images generally require an absolute https:// URL.' });
  } else {
    recs.push({ status: 'good', field: 'Social Image', message: 'Absolute social image URL included.' });
  }

  if (input.keywords.trim()) {
    recs.push({
      status: 'info',
      field: 'Keywords',
      message: 'Note: Major search engines ignore <meta name="keywords"> for ranking, though some internal site search tools still read it.',
    });
  }

  return recs;
}

// ---------------------------------------------------------------------------
// 7. SANDBOXED HTML PREVIEW DOCUMENT BUILDER
// ---------------------------------------------------------------------------
export function buildSandboxedPreviewDocument(params: {
  html: string;
  css: string;
  js: string;
  previewToken: string;
}): string {
  // Neutralize closing script tags inside JS payload so injected JS cannot break out of <script>
  const safeJs = params.js.replace(/<\/script/gi, '<\\/script');
  const safeCss = params.css.replace(/<\/style/gi, '<\\/style');
  const safeToken = JSON.stringify(params.previewToken);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: https: http: blob:; font-src data: https:; connect-src 'none';" />
  <style>
${safeCss}
  </style>
</head>
<body>
${params.html}
  <script>
    (function () {
      var TOKEN = ${safeToken};
      function emit(level, parts) {
        try {
          var text = Array.prototype.slice.call(parts).map(function (p) {
            if (typeof p === 'string') return p;
            try { return JSON.stringify(p); } catch (e) { return String(p); }
          }).join(' ');
          parent.postMessage({ source: 'lifehub-html-preview', token: TOKEN, level: level, text: text }, '*');
        } catch (err) {}
      }
      var origLog = console.log;
      var origWarn = console.warn;
      var origErr = console.error;
      console.log = function () { emit('log', arguments); origLog.apply(console, arguments); };
      console.warn = function () { emit('warn', arguments); origWarn.apply(console, arguments); };
      console.error = function () { emit('error', arguments); origErr.apply(console, arguments); };
      window.addEventListener('error', function (ev) {
        emit('error', [ev.message + (ev.lineno ? ' (Line ' + ev.lineno + ')' : '')]);
      });
    })();
  </script>
  <script>
${safeJs}
  </script>
</body>
</html>`;
}

export function buildStandaloneHtmlDownload(html: string, css: string, js: string): string {
  const safeJs = js.replace(/<\/script/gi, '<\\/script');
  const safeCss = css.replace(/<\/style/gi, '<\\/style');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>HTML Preview Export</title>
  <style>
${safeCss}
  </style>
</head>
<body>
${html}
  <script>
${safeJs}
  </script>
</body>
</html>
`;
}

// ---------------------------------------------------------------------------
// 8. CSS GRADIENT GENERATOR
// ---------------------------------------------------------------------------
export function stopToCssColor(hex: string, opacityPercent: number): string {
  const parsed = parseColorString(hex) || { r: 37, g: 99, b: 235, a: 1 };
  const alpha = Math.max(0, Math.min(100, opacityPercent)) / 100;
  if (alpha >= 0.999) {
    return rgbaToHex({ ...parsed, a: 1 }, false);
  }
  return `rgba(${parsed.r}, ${parsed.g}, ${parsed.b}, ${Math.round(alpha * 100) / 100})`;
}

export function buildCssGradientValue(config: GradientConfig): string {
  const ordered = [...config.stops].sort((a, b) => a.position - b.position);
  const stopList = ordered
    .map((s) => `${stopToCssColor(s.color, s.opacity)} ${Math.max(0, Math.min(100, s.position))}%`)
    .join(', ');

  if (config.type === 'radial') {
    return `radial-gradient(${config.radialShape} at ${config.positionX}% ${config.positionY}%, ${stopList})`;
  }
  if (config.type === 'conic') {
    return `conic-gradient(from ${config.angle}deg at ${config.positionX}% ${config.positionY}%, ${stopList})`;
  }
  return `linear-gradient(${config.angle}deg, ${stopList})`;
}

export function buildFullGradientCssSnippet(config: GradientConfig): string {
  const fallback = config.stops[0]?.color || '#0F172A';
  const value = buildCssGradientValue(config);
  return `.gradient-surface {\n  background-color: ${fallback};\n  background-image: ${value};\n}`;
}

export const GRADIENT_PRESETS: Array<{ id: string; name: string; config: GradientConfig }> = [
  {
    id: 'midnight-cobalt',
    name: 'Midnight Cobalt',
    config: {
      type: 'linear',
      angle: 135,
      radialShape: 'circle',
      positionX: 50,
      positionY: 50,
      stops: [
        { id: 's1', color: '#0F172A', opacity: 100, position: 0 },
        { id: 's2', color: '#1E3A8A', opacity: 100, position: 52 },
        { id: 's3', color: '#38BDF8', opacity: 100, position: 100 },
      ],
    },
  },
  {
    id: 'ocean-glass',
    name: 'Deep Ocean',
    config: {
      type: 'linear',
      angle: 120,
      radialShape: 'circle',
      positionX: 50,
      positionY: 50,
      stops: [
        { id: 's1', color: '#0284C7', opacity: 100, position: 0 },
        { id: 's2', color: '#2563EB', opacity: 100, position: 50 },
        { id: 's3', color: '#0F172A', opacity: 100, position: 100 },
      ],
    },
  },
  {
    id: 'emerald-teal',
    name: 'Aurora Teal',
    config: {
      type: 'radial',
      angle: 135,
      radialShape: 'circle',
      positionX: 30,
      positionY: 30,
      stops: [
        { id: 's1', color: '#14B8A6', opacity: 100, position: 0 },
        { id: 's2', color: '#0369A1', opacity: 100, position: 55 },
        { id: 's3', color: '#0F172A', opacity: 100, position: 100 },
      ],
    },
  },
  {
    id: 'sunset-amber',
    name: 'Amber Horizon',
    config: {
      type: 'linear',
      angle: 45,
      radialShape: 'circle',
      positionX: 50,
      positionY: 50,
      stops: [
        { id: 's1', color: '#F97316', opacity: 100, position: 0 },
        { id: 's2', color: '#E11D48', opacity: 100, position: 55 },
        { id: 's3', color: '#1E1B4B', opacity: 100, position: 100 },
      ],
    },
  },
  {
    id: 'conic-spectrum',
    name: 'Studio Conic',
    config: {
      type: 'conic',
      angle: 45,
      radialShape: 'circle',
      positionX: 50,
      positionY: 50,
      stops: [
        { id: 's1', color: '#2563EB', opacity: 100, position: 0 },
        { id: 's2', color: '#06B6D4', opacity: 100, position: 35 },
        { id: 's3', color: '#0F172A', opacity: 100, position: 70 },
        { id: 's4', color: '#2563EB', opacity: 100, position: 100 },
      ],
    },
  },
];

// ---------------------------------------------------------------------------
// 9. LOCAL PASSWORD STRENGTH CHECKER & CRYPTO GENERATOR
// ---------------------------------------------------------------------------
const COMMON_WEAK_PASSWORDS = new Set([
  'password',
  'password1',
  'password123',
  '123456',
  '12345678',
  '123456789',
  '1234567890',
  'qwerty',
  'qwerty123',
  'abc123',
  'admin',
  'admin123',
  'letmein',
  'welcome',
  'iloveyou',
  'monkey',
  'dragon',
  'master',
  'sunshine',
  'princess',
  'football',
  'baseball',
  'passw0rd',
  '111111',
  '000000',
  'zaq12wsx',
  'trustno1',
  'lifehub',
]);

const KEYBOARD_RUNS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', '01234567890', 'abcdefghijklmnopqrstuvwxyz'];

function hasSequentialChars(pw: string): boolean {
  const lower = pw.toLowerCase();
  for (const run of KEYBOARD_RUNS) {
    const rev = run.split('').reverse().join('');
    for (let i = 0; i <= run.length - 4; i++) {
      const sub = run.slice(i, i + 4);
      const revSub = rev.slice(i, i + 4);
      if (lower.includes(sub) || lower.includes(revSub)) return true;
    }
  }
  return false;
}

export function analyzePasswordStrength(password: string): PasswordAnalysisResult {
  const length = password.length;
  const hasLowercase = /[a-z]/.test(password);
  const hasUppercase = /[A-Z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  const hasSymbol = /[^a-zA-Z0-9\s]/.test(password);
  const hasWhitespace = /\s/.test(password);

  const lower = password.toLowerCase();
  const normalizedSub = lower.replace(/[^a-z0-9]/g, '');
  const isKnownCommon =
    COMMON_WEAK_PASSWORDS.has(lower) || COMMON_WEAK_PASSWORDS.has(normalizedSub);
  const hasRepeatRun = /(.)\1{2,}/.test(password);
  const hasSequence = hasSequentialChars(password);
  const hasYearPattern = /(?:19\d\d|20[0-3]\d)/.test(password);

  const uniqueChars = new Set(password).size;
  let poolSize = 0;
  if (hasLowercase) poolSize += 26;
  if (hasUppercase) poolSize += 26;
  if (hasDigit) poolSize += 10;
  if (hasSymbol) poolSize += 32;
  if (hasWhitespace) poolSize += 1;

  const rawEntropy = length > 0 && poolSize > 0 ? length * Math.log2(poolSize) : 0;
  // Penalize low unique ratio, repetitions, sequences, and dictionary matches
  const diversityFactor = length > 0 ? Math.min(1, uniqueChars / Math.min(length, 16) + 0.15) : 0;
  let effectiveEntropy = rawEntropy * diversityFactor;
  if (hasRepeatRun) effectiveEntropy *= 0.78;
  if (hasSequence) effectiveEntropy *= 0.72;
  if (hasYearPattern && length < 14) effectiveEntropy *= 0.85;
  if (isKnownCommon) effectiveEntropy = Math.min(effectiveEntropy, 12);

  const entropyBits = Math.max(0, Math.round(effectiveEntropy * 10) / 10);

  let score = 0;
  if (length > 0) {
    score = Math.min(100, Math.round((entropyBits / 85) * 100));
    if (length < 8) score = Math.min(score, 28);
    if (isKnownCommon) score = Math.min(score, 10);
  }

  let level: PasswordStrengthLevel = 'Very Weak';
  if (score >= 82 && length >= 12 && !isKnownCommon) level = 'Very Strong';
  else if (score >= 64 && length >= 10 && !isKnownCommon) level = 'Strong';
  else if (score >= 42 && length >= 8 && !isKnownCommon) level = 'Fair';
  else if (score >= 22 && length >= 6 && !isKnownCommon) level = 'Weak';
  else level = 'Very Weak';

  const warnings: string[] = [];
  if (isKnownCommon) warnings.push('Matches a commonly guessed or leaked password pattern.');
  if (hasRepeatRun) warnings.push('Contains 3 or more repeated consecutive characters (e.g. "aaa", "111").');
  if (hasSequence) warnings.push('Contains a predictable keyboard or sequential run (e.g. "1234", "qwerty", "abcd").');
  if (hasYearPattern && length < 14) warnings.push('Contains a 4-digit year pattern that password crackers check early.');
  if (length > 0 && uniqueChars <= Math.max(2, Math.floor(length / 3))) {
    warnings.push('Low character variety — too few unique characters.');
  }

  const suggestions: string[] = [];
  if (length < 12) suggestions.push('Increase length to at least 12–16 characters (or a multi-word passphrase).');
  if (!hasUppercase) suggestions.push('Mix in uppercase letters.');
  if (!hasLowercase) suggestions.push('Include lowercase letters.');
  if (!hasDigit) suggestions.push('Add numbers outside predictable year or sequence patterns.');
  if (!hasSymbol) suggestions.push('Include special symbols (e.g. ! @ # $ % & *) to widen the search space.');
  if (warnings.length > 0) suggestions.push('Replace common words, keyboard patterns, or repeated characters.');
  if (suggestions.length === 0) {
    suggestions.push('Good length and character mix. Keep each site password unique and store it safely in a password manager.');
  }

  return {
    level,
    score,
    length,
    entropyBits,
    checks: {
      minLength8: length >= 8,
      recommendedLength12: length >= 12,
      hasLowercase,
      hasUppercase,
      hasDigit,
      hasSymbol,
      noCommonPattern: !isKnownCommon,
      noRepeatOrSequence: !hasRepeatRun && !hasSequence,
    },
    warnings,
    suggestions,
  };
}

export function generateStrongPassword(options: {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
}): string {
  const pools: string[] = [];
  if (options.lowercase) pools.push('abcdefghijkmnopqrstuvwxyz');
  if (options.uppercase) pools.push('ABCDEFGHJKLMNPQRSTUVWXYZ');
  if (options.numbers) pools.push('23456789');
  if (options.symbols) pools.push('!@#$%^&*-_=+?');
  if (pools.length === 0) pools.push('abcdefghijkmnopqrstuvwxyz23456789');

  const combined = pools.join('');
  const len = Math.max(8, Math.min(64, Math.round(options.length)));

  const randomIndex = (max: number): number => {
    const arr = new Uint32Array(1);
    if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
      globalThis.crypto.getRandomValues(arr);
      return arr[0] % max;
    }
    return Math.floor(Math.random() * max);
  };

  const chars: string[] = [];
  // Guarantee at least one character from each enabled pool
  for (const pool of pools) {
    if (chars.length < len) {
      chars.push(pool[randomIndex(pool.length)]);
    }
  }
  while (chars.length < len) {
    chars.push(combined[randomIndex(combined.length)]);
  }

  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}
