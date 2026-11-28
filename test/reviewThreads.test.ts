import { describe, expect, it } from 'vitest';

import { ThreadParser } from '../src/core/ThreadParser';
const parse = (...lines: string[]) => ThreadParser.parse(lines.join('\n'));

describe('ThreadParser', () => {
  it('reads a thread and takes its status from the last message', () => {
    const [thread] = parse(
      'const a = 1;',
      '  // REVIEW: Move consts to the end',
      '  // FIX: Moved them below runGit.',
      '  //   Kept them module-level.',
      'const b = 2;',
    );
    expect(thread).toEqual({
      startLine: 2,
      endLine: 4,
      status: 'fixed',
      messages: [
        { marker: 'REVIEW', line: 2, text: 'Move consts to the end' },
        { marker: 'FIX', line: 3, text: 'Moved them below runGit.\nKept them module-level.' },
      ],
    });
  });

  it('maps the last marker to whose turn it is', () => {
    expect(parse('# REVIEW: why?')[0]!.status).toBe('open');
    expect(parse(' * REVIEW: in a JSDoc block')[0]!.status).toBe('open');
    expect(parse('# REVIEW: why?', '# ANSWER: because').map((t) => t.status)).toEqual(['answered']);
    expect(parse('# REVIEW: why?', '# ANSWER: because', '# REVIEW: ok, change it').map((t) => t.status)).toEqual(['open']);
  });

  it('does not swallow an ordinary comment right below a thread', () => {
    const [thread] = parse('// REVIEW: Move consts', '// Print non-ASCII paths as-is.', 'const x = 1;');
    expect(thread).toMatchObject({ startLine: 1, endLine: 1 });
  });

  it('splits threads separated by code', () => {
    expect(parse('// REVIEW: one', 'code();', '// REVIEW: two').map((t) => t.startLine)).toEqual([1, 3]);
  });

  it('understands block comments and CRLF', () => {
    const [thread] = ThreadParser.parse('<!-- REVIEW: html -->\r\n<!-- ANSWER: sure -->\r\n');
    expect(thread!.messages.map((m) => m.text)).toEqual(['html', 'sure']);
  });

  it('ignores markers that are not at the start of a comment', () => {
    expect(
      parse(
        "export const MARKER = 'REVIEW:';",
        "  '// REVIEW: inside a string',",
        '// Threads use "REVIEW:" lines.',
        '- A file with `REVIEW:` comments needs fixing.',
        '- REVIEW: lines are yours (a markdown bullet)',
        "  REVIEW: { name: 'You' }, // an object key",
        '  - `// REVIEW: an example in backticks`',
      ),
    ).toEqual([]);
  });

  it('keeps an empty message so a freshly inserted one still counts', () => {
    expect(parse('// REVIEW: ')[0]!.messages[0]!.text).toBe('');
  });
});

describe('formatMessage', () => {
  it('uses the line comment when the language has one', () => {
    expect(ThreadParser.formatMessage({ line: '//', block: ['/*', '*/'] }, 'REVIEW', 'why?')).toBe('// REVIEW: why?');
  });

  it('falls back to a block comment', () => {
    expect(ThreadParser.formatMessage({ block: ['<!--', '-->'] }, 'REVIEW', '')).toBe('<!-- REVIEW:  -->');
  });

  it('uses # when the language has no comments', () => {
    expect(ThreadParser.formatMessage(undefined, 'ANSWER', 'note')).toBe('# ANSWER: note');
  });

  it('round-trips through the parser', () => {
    const [thread] = ThreadParser.parse(ThreadParser.formatMessage({ block: ['<!--', '-->'] }, 'FIX', 'done'));
    expect(thread!.messages).toEqual([{ marker: 'FIX', line: 1, text: 'done' }]);
  });
});
