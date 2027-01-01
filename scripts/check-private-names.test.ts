import { describe, expect, it } from 'vitest';
import {
  findPrivate,
  holdsRealMobile,
  linesOfFile,
  linesOfPatch,
  parseList,
} from './check-private-names.ts';

// Built from parts, so that this file does not itself hold a number the check refuses.
const REAL = ['98', '111', '2222'];
const joined = REAL.join('');

describe('holdsRealMobile', () => {
  it.each([
    `0${joined}`,
    `593${joined}`,
    `+593${joined}`,
    `+593 ${REAL.join(' ')}`,
    `0${REAL.join('-')}`,
    `0${REAL.join('.')}`,
    `0${REAL.join('  ')}`,
    `(0${REAL[0]}) ${REAL[1]}-${REAL[2]}`,
    `+593 (0)${REAL.join(' ')}`,
    `wa.me/593${joined}?text=x`,
    `phone:"593${joined}"`,
  ])('finds %s', (text) => {
    expect(holdsRealMobile(text)).toBe(true);
  });

  it.each([',', ' ', ' / '])(
    'finds a real number after the fake one and "%s"',
    (gap) => {
      expect(holdsRealMobile(`0990000000${gap}0${joined}`)).toBe(true);
    },
  );

  it.each([
    '0990000000',
    '593990000000',
    '+593 99 000 0000',
    '099 000 0000',
    `1593${joined}4`,
    `sha a0${joined}b`,
    `0.0${joined}`,
  ])('accepts %s', (text) => {
    expect(holdsRealMobile(text)).toBe(false);
  });
});

describe('parseList', () => {
  it('numbers the patterns as the lines of the list, past comments and blanks', () => {
    const rules = parseList('# names\r\n\r\nacme\r\n  \\bxyz[-_]?\\d  \n');
    expect(rules.map(({ name }) => name)).toEqual([
      'line 3 of the private list',
      'line 4 of the private list',
    ]);
  });

  it.each(['', '\n\n', '# only a comment'])(
    'refuses an empty list (%j)',
    (list) => {
      expect(() => parseList(list)).toThrow('empty');
    },
  );
});

describe('findPrivate', () => {
  const rules = parseList('acme');

  it('names the place and the rule, and never the text', () => {
    const problems = findPrivate(
      [
        { place: 'a.ts:1', text: 'const x = "ACME shop";' },
        { place: 'a.ts:2', text: 'nothing' },
        { place: 'a.ts:3', text: `tel 0${joined}` },
      ],
      rules,
    );
    expect(problems).toEqual([
      'a.ts:1: line 1 of the private list',
      'a.ts:3: a real mobile number',
    ]);
  });
});

describe('linesOfFile', () => {
  it('gives the path and the numbered lines of a text file', () => {
    expect(linesOfFile('logo.svg', Buffer.from('<svg>\n<title>'))).toEqual([
      { place: 'logo.svg (path)', text: 'logo.svg' },
      { place: 'logo.svg:1', text: '<svg>' },
      { place: 'logo.svg:2', text: '<title>' },
    ]);
  });

  it('gives the path alone for a binary file', () => {
    expect(linesOfFile('acme.png', Buffer.from([137, 0, 1]))).toEqual([
      { place: 'acme.png (path)', text: 'acme.png' },
    ]);
  });
});

describe('linesOfPatch', () => {
  const diff = [
    'diff --git a/acme.ts b/acme.ts',
    'index 111..222 100644',
    '--- a/acme.ts',
    '+++ b/acme.ts',
    '@@ -1 +1 @@',
    '-removed',
    '+added',
    '+++ counter',
  ];

  it('reads the added lines and the paths of a diff', () => {
    expect(linesOfPatch(diff.join('\n'))).toEqual([
      { place: 'a/acme.ts b/acme.ts (path)', text: 'a/acme.ts b/acme.ts' },
      { place: 'a/acme.ts b/acme.ts', text: 'added' },
      { place: 'a/acme.ts b/acme.ts', text: '++ counter' },
    ]);
  });

  it('reads the message of each commit and names the commit', () => {
    const log = [
      'commit 0123456789abcdef',
      'Author: A <a@b.c>',
      '',
      '    Rename acme',
      '',
      ...diff,
      'commit fedcba9876543210',
      '',
      '    Undo',
    ];
    const places = linesOfPatch(log.join('\n'));
    expect(places).toContainEqual({
      place: '0123456789ab message',
      text: '   Rename acme',
    });
    expect(places).toContainEqual({
      place: '0123456789ab a/acme.ts b/acme.ts',
      text: 'added',
    });
    expect(places.at(-1)).toEqual({
      place: 'fedcba987654 message',
      text: '   Undo',
    });
  });
});
