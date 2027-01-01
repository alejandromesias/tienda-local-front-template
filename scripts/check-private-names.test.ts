import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  findPrivate,
  holdsRealMobile,
  linesOfFile,
  linesOfPatch,
  linesToScan,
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
    `?phone=%2B593${joined}`,
    `Tel:\\n0${joined}`,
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

describe('parseList, on a broken pattern', () => {
  it('names the line and does not repeat the pattern', () => {
    expect(() => parseList('fine\nacme(')).toThrow(
      /^line 2 of the private list is not a valid regular expression\.$/,
    );
  });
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

  it('reports another file with a zero byte, which could hide a name', () => {
    const lines = linesOfFile('notes.txt', Buffer.from('acme', 'utf16le'));
    expect(findPrivate(lines, parseList('acme'))).toEqual([
      'notes.txt (path): not plain text, so it cannot be checked',
    ]);
  });

  it('gives the path alone for a picture', () => {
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
      text: 'Rename acme',
    });
    expect(places).toContainEqual({
      place: '0123456789ab a/acme.ts b/acme.ts',
      text: 'added',
    });
    expect(places.at(-1)).toEqual({
      place: 'fedcba987654 message',
      text: 'Undo',
    });
  });
});

describe('linesToScan, on a real repository', () => {
  const rules = parseList('acme');
  let repo = '';

  const git = (...args: string[]): string =>
    execFileSync(
      'git',
      ['-c', 'user.name=T', '-c', 'user.email=t@example.com', ...args],
      { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    );
  const write = (file: string, content: string | Buffer): void => {
    writeFileSync(path.join(repo, file), content);
    git('add', file);
  };
  const commit = (message: string): void => {
    git('commit', '--quiet', '-m', message);
  };
  const problems = (...argv: string[]): string[] =>
    findPrivate(linesToScan(argv, repo), rules);

  beforeEach(() => {
    // A git hook sets these for the tests it starts, and they would point git at the project's own repository.
    for (const name of Object.keys(process.env)) {
      if (name.startsWith('GIT_')) vi.stubEnv(name, undefined);
    }
    repo = mkdtempSync(path.join(tmpdir(), 'private-names-'));
    git('init', '--quiet', '-b', 'main');
    write('a.txt', 'start\n');
    commit('Start');
    git('tag', 'base');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(repo, { recursive: true, force: true, maxRetries: 5 });
  });

  it('finds a line that one commit adds and the next removes', () => {
    write('a.txt', 'start\nacme\n');
    commit('Add');
    write('a.txt', 'start\n');
    commit('Undo');
    expect(problems()).toEqual([]);
    expect(problems('--range', 'base..HEAD')).toHaveLength(1);
  });

  it('finds a line that only a merge commit adds', () => {
    git('switch', '--quiet', '-c', 'side');
    write('b.txt', 'side\n');
    commit('Side');
    git('switch', '--quiet', 'main');
    write('c.txt', 'main\n');
    commit('Main');
    git('merge', '--quiet', '--no-ff', '--no-commit', 'side');
    write('d.txt', 'acme\n');
    commit('Merge');
    git('rm', '--quiet', 'd.txt');
    commit('Undo');
    expect(problems()).toEqual([]);
    expect(problems('--range', 'base..HEAD')).toEqual([
      expect.stringMatching(/ a\/d\.txt b\/d\.txt: line 1 /),
    ]);
  });

  it('reads the path of a picture and not its bytes', () => {
    write('photo.webp', Buffer.from('RIFF\0acme\nacme'));
    expect(problems()).toEqual([]);
    expect(problems('--staged')).toEqual([]);
    commit('Photo');
    expect(problems('--range', 'base..HEAD')).toEqual([]);
    write('acme.webp', Buffer.from('RIFF\0'));
    expect(problems('--staged')).toHaveLength(1);
  });

  it('reads a text file whose attributes hide its diff', () => {
    write('.gitattributes', '*.txt -diff\n');
    write('a.txt', 'acme\n');
    expect(problems('--staged')).toHaveLength(1);
  });

  it('reads a commit message', () => {
    writeFileSync(path.join(repo, 'message'), 'Rename\n\nfrom acme\n');
    expect(problems('--message', 'message')).toEqual([
      'commit message: line 1 of the private list',
    ]);
  });

  it('refuses arguments it does not know', () => {
    expect(() => problems('--range')).toThrow('Usage');
  });
});
