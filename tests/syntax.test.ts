import { describe, expect, it } from 'vitest';
import { tokenizeLine } from '../src/ui/syntax';
import { FAKE_CODE, FAKE_CODE_SHORT } from '../src/core/board';

const kinds = (line: string) => tokenizeLine(line).map((s) => [s.text, s.kind]);

describe('syntax tokenizer', () => {
  it('colours keywords, function names and punctuation', () => {
    expect(kinds('function play(t: Team) {')).toEqual([
      ['function', 'keyword'],
      ['play', 'function'],
      ['(', 'punctuation'],
      ['t', 'plain'],
      [':', 'punctuation'],
      ['Team', 'plain'],
      [')', 'punctuation'],
      ['{', 'punctuation'],
    ]);
  });

  it('colours numbers, strings and comments', () => {
    expect(kinds('let tilt = 0;')).toEqual([
      ['let', 'keyword'],
      ['tilt', 'plain'],
      ['=', 'punctuation'],
      ['0', 'number'],
      [';', 'punctuation'],
    ]);
    expect(kinds('    ? "rematch?"')).toEqual([
      ['?', 'punctuation'],
      ['"rematch?"', 'string'],
    ]);
    expect(kinds('// TODO: fix bug')).toEqual([['// TODO: fix bug', 'comment']]);
  });

  it('merges adjacent punctuation and keeps exact column positions', () => {
    const segs = tokenizeLine('  if (t.lag) tilt++;');
    expect(segs.find((s) => s.text === '++;')).toMatchObject({ kind: 'punctuation', start: 17 });
    expect(segs[0]).toMatchObject({ text: 'if', start: 2 });
  });

  it('covers every non-space character of the fake code exactly once', () => {
    for (const line of [...FAKE_CODE, ...FAKE_CODE_SHORT]) {
      const rebuilt = Array.from(line, () => ' ');
      for (const s of tokenizeLine(line)) {
        for (let i = 0; i < s.text.length; i++) rebuilt[s.start + i] = s.text[i]!;
      }
      expect(rebuilt.join('').replace(/\s/g, '')).toBe(line.replace(/\s/g, ''));
    }
  });
});
