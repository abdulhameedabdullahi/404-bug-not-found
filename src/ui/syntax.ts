/** Splits a line of fake code into coloured segments for the editor look. */
export type TokenKind = 'plain' | 'keyword' | 'string' | 'number' | 'comment';

export interface Segment {
  readonly start: number;
  readonly text: string;
  readonly kind: TokenKind;
}

const KEYWORDS = new Set([
  'import', 'from', 'const', 'let', 'function', 'async', 'await', 'return',
  'if', 'while', 'export', 'default', 'true', 'false',
]);

const TOKEN = /(\/\/.*$)|("[^"]*")|(\b\d+\b)|([A-Za-z_]\w*)|([^A-Za-z_\d"/]+|\/)/g;

export function tokenizeLine(line: string): Segment[] {
  const segments: Segment[] = [];
  for (const m of line.matchAll(TOKEN)) {
    const [text, comment, str, num, word] = m;
    const kind: TokenKind = comment ? 'comment' : str ? 'string' : num ? 'number'
      : word && KEYWORDS.has(word) ? 'keyword' : 'plain';
    const prev = segments[segments.length - 1];
    if (prev && prev.kind === kind && prev.start + prev.text.length === m.index) {
      segments[segments.length - 1] = { ...prev, text: prev.text + text };
    } else {
      segments.push({ start: m.index ?? 0, text, kind });
    }
  }
  return segments;
}
