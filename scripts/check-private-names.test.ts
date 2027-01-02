import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  findPrivate,
  holdsRealMobile,
  linesOfFile,
  linesOfMessage,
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
    `tel%3A0${joined}`,
    `+593 9 8${REAL[1]} ${REAL[2]}`,
    `(+593) ${REAL.join(' ')}`,
    `+593 (${REAL[0]}) ${REAL[1]} ${REAL[2]}`,
    `00593${joined}`,
    `Cel.0${joined}`,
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

describe('parseList, on a list in another encoding', () => {
  it.each(['utf8', 'latin1'] as const)(
    'refuses UTF-16 read as %s',
    (encoding) => {
      const saved = Buffer.from('\uFEFFacme\n', 'utf16le');
      expect(() => parseList(saved.toString(encoding))).toThrow('UTF-8');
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

describe('linesOfMessage', () => {
  const texts = (message: string): string[] =>
    linesOfMessage(message).map(({ text }) => text);

  it('leaves out the notes git writes for the editor', () => {
    expect(
      texts('Title\n\nBody\n# Please enter\n#\n# On branch acme\n'),
    ).toEqual(['Title', '', 'Body']);
  });

  it('leaves out the diff under the scissors line', () => {
    const scissors = `# ${'-'.repeat(24)} >8 ${'-'.repeat(24)}`;
    expect(texts(`Title\n#\n${scissors}\n# Do not\n-acme\n`)).toEqual([
      'Title',
    ]);
  });

  it('keeps the lines with a # that belong to the message', () => {
    expect(texts('Title\n\n#1 acme\n# acme\n')).toEqual([
      'Title',
      '',
      '#1 acme',
      '# acme',
    ]);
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

  it('lets a commit delete or rename a file with a private name, and finds a new one', () => {
    write('acme.ts', 'x\n');
    write('acme.txt', 'acme\n');
    commit('Names');
    git('tag', 'names');
    git('mv', 'acme.ts', 'shop.ts');
    git('rm', '--quiet', 'acme.txt');
    expect(problems('--staged')).toEqual([]);
    commit('Clean');
    expect(problems('--range', 'names..HEAD')).toEqual([]);
    git('mv', 'shop.ts', 'acme.ts');
    expect(problems('--staged')).toHaveLength(1);
  });

  it('reads the messages also when git is set to shorten the commit ids', () => {
    git('config', 'log.abbrevCommit', 'true');
    write('a.txt', 'more\n');
    commit('From acme');
    expect(problems('--range', 'base..HEAD')).toHaveLength(1);
  });

  it('reads a very long patch', () => {
    write('long.txt', 'x\n'.repeat(250_000));
    expect(problems('--staged')).toEqual([]);
  });

  describe('started as a script', () => {
    const script = path.resolve(import.meta.dirname, 'check-private-names.ts');
    const run = (list: string | undefined, folder = '') =>
      spawnSync(process.execPath, [script], {
        cwd: path.join(repo, folder),
        encoding: 'utf8',
        env: { ...process.env, PRIVATE_NAMES: list },
      });

    it('fails on a finding, also from a subfolder, and does not print the text', () => {
      write('b.txt', 'an ACME shop\n');
      mkdirSync(path.join(repo, 'sub'));
      const result = run('acme', 'sub');
      expect(result.status).toBe(1);
      expect(result.stderr).toBe('b.txt:1: line 1 of the private list\n');
    });

    it('passes on a clean repository', () => {
      expect(run('acme').status).toBe(0);
    });

    it('fails without a list, then reads the one in the git folder', () => {
      expect(run(undefined).status).toBe(2);
      mkdirSync(path.join(repo, '.git', 'info'), { recursive: true });
      writeFileSync(path.join(repo, '.git', 'info', 'private-names'), 'start');
      expect(run(undefined).status).toBe(1);
    });
  });

  describe('in a checkout with a template record', () => {
    const script = path.resolve(import.meta.dirname, 'check-private-names.ts');
    const run = (list: string | undefined, repository?: string) =>
      spawnSync(process.execPath, [script], {
        cwd: repo,
        encoding: 'utf8',
        env: {
          ...process.env,
          PRIVATE_NAMES: list,
          GITHUB_REPOSITORY: repository,
        },
      });
    // Put together so that no real-looking number is written here.
    const mobile = ['09', '8765', '4321'].join('');
    const record = (setup: string): string =>
      JSON.stringify({
        repository: 'someone/template',
        version: '1.0.0',
        commit: '',
        setup,
        savedDataKeys: {
          CART_KEY: 'a-cart',
          ORDERS_KEY: 'a-orders',
          LEGACY_ORDER_KEY: 'a-last-order',
          THEME_KEY: 'a-theme',
        },
        exampleTexts: [],
      });

    it.each([
      ['no set-up', record('none')],
      ['a broken', '{'],
      ['an unknown set-up', record('other')],
    ])(
      'stays strict with %s record',
      (_, text) => {
        write('template.json', text);
        expect(run(undefined).status).toBe(2);
        write('b.txt', `${mobile}\n`);
        const result = run('acme');
        expect(result.status).toBe(1);
        expect(result.stderr).toBe('b.txt:1: a real mobile number\n');
      },
      60_000,
    );

    it.each(['store', 'demo'])(
      'is quiet in a %s with no list, and reads a list of its own with no rule about mobiles',
      (setup) => {
        write('template.json', record(setup));
        write('b.txt', `${mobile}\n`);
        const quiet = run(undefined);
        expect([quiet.status, quiet.stdout, quiet.stderr]).toEqual([
          0,
          'private names: not checked, this store was set up and has no private list of its own.\n',
          '',
        ]);
        expect(run('nothing-here').status).toBe(0);
        expect(run('0987').stderr).toBe(
          'b.txt:1: line 1 of the private list\n',
        );
        expect(run('# only a comment').status).toBe(2);
      },
      60_000,
    );

    it.each([
      ['origin', 'https://github.com/Someone/Template.git', undefined],
      ['GITHUB_REPOSITORY', undefined, 'someone/template'],
    ])(
      'stays strict in a store whose %s is still the template',
      (_, origin, repository) => {
        write('template.json', record('store'));
        write('b.txt', `${mobile}\n`);
        if (origin) git('remote', 'add', 'origin', origin);
        expect(run(undefined, repository).status).toBe(2);
        const result = run('acme', repository);
        expect(result.status).toBe(1);
        expect(result.stderr).toContain('b.txt:1: a real mobile number\n');
        expect(result.stderr).toContain("still the template's");
      },
      60_000,
    );

    it('is quiet in a store with a repository of its own', () => {
      write('template.json', record('store'));
      write('b.txt', `${mobile}\n`);
      git('remote', 'add', 'origin', 'git@github.com:someone/casa.git');
      expect(run(undefined, 'someone/casa').status).toBe(0);
    }, 60_000);
  });

  it('refuses arguments it does not know', () => {
    expect(() => problems('--range')).toThrow('Usage');
  });
});
