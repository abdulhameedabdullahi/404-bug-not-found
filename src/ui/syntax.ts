/** Splits a line of fake code into coloured segments for the editor look. */
export type TokenKind = 'plain' | 'keyword' | 'string' | 'number' | 'comment' | 'function' | 'punctuation';

export interface Segment {
  readonly start: number;
  readonly text: string;
  readonly kind: TokenKind;
}

const KEYWORDS = new Set([
  'import', 'from', 'const', 'let', 'function', 'async', 'await', 'return',
  'if', 'while', 'export', 'default', 'true', 'false',
]);

// comment | string | number | identifier | whitespace | any other single character
const TOKEN = /(\/\/.*$)|("[^"]*")|(\b\d+\b)|([A-Za-z_]\w*)|(\s+)|(.)/g;

function kindOf(m: RegExpMatchArray, line: string): TokenKind | null {
  const [, comment, str, num, word, space] = m;
  if (comment) return 'comment';
  if (str) return 'string';
  if (num) return 'number';
  if (space) return null;
  if (word) {
    if (KEYWORDS.has(word)) return 'keyword';
    // A name followed by "(" is a function name: `play(`, `draftPick (`.
    const rest = line.slice((m.index ?? 0) + word.length);
    return /^\s*\(/.test(rest) ? 'function' : 'plain';
  }
  return 'punctuation';
}

/** Coloured segments, with whitespace left out; adjacent segments of one kind are merged. */
export function tokenizeLine(line: string): Segment[] {
  const segments: Segment[] = [];
  for (const m of line.matchAll(TOKEN)) {
    const kind = kindOf(m, line);
    if (!kind) continue;
    const text = m[0];
    const start = m.index ?? 0;
    const prev = segments[segments.length - 1];
    if (prev && prev.kind === kind && prev.start + prev.text.length === start) {
      segments[segments.length - 1] = { ...prev, text: prev.text + text };
    } else {
      segments.push({ start, text, kind });
    }
  }
  return segments;
}
