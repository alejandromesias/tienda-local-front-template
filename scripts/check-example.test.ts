import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkExample,
  nothingToCheck,
  pickExample,
  STEPS,
} from './check-example.ts';

let base: string;
let root: string;
let temporary: string;

const write = (file: string, text: string): void => {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), text);
};

const read = (folder: string, file: string): string | undefined => {
  const full = path.join(folder, file);
  return existsSync(full) ? readFileSync(full, 'utf8') : undefined;
};

const git = (...args: string[]): string =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8' });

beforeEach(() => {
  base = mkdtempSync(path.join(tmpdir(), 'check-example-'));
  root = path.join(base, 'root');
  temporary = path.join(base, 'temporary');
  mkdirSync(temporary);
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  rmSync(base, { recursive: true, force: true });
});

// A checkout with one example, changes not committed, an ignored file and an installed package.
const makeCheckout = (): void => {
  write('.gitignore', 'node_modules/\n.env\n');
  write('src/content/first.yaml', 'first');
  write('src/theme/theme.css', 'plain');
  write('src/theme/first-only.css', 'first');
  write('src/assets/first.webp', 'first');
  write('src/store.config.ts', 'config');
  write('src/core.ts', 'committed');
  write(
    'layers.json',
    JSON.stringify({
      layers: {
        core: ['src/core.ts'],
        theme: ['src/theme/'],
        content: ['src/assets/', 'src/content/'],
        config: ['src/store.config.ts'],
        example: ['examples/'],
      },
      storeWrites: [],
      nameAllowed: {},
    }),
  );
  write('gone.txt', 'deleted below');
  write('examples/other/README.md', 'how');
  write('examples/other/src/content/second.yaml', 'second');
  write('examples/other/src/theme/theme.css', 'dark');
  write('examples/other/public/icon.svg', 'icon');
  git('init');
  git('add', '-A');
  write('src/core.ts', 'changed');
  write('src/new.ts', 'new');
  write('.env', 'private');
  rmSync(path.join(root, 'gone.txt'));
  write('node_modules/some-package/index.js', 'installed');
};

describe('checkExample', () => {
  it('runs the steps on a copy of the checkout as it is, with the example in place', () => {
    makeCheckout();
    const before = git('status', '--porcelain');
    const seen: Record<string, string | undefined> = {};
    const commands: string[] = [];

    const passed = checkExample(
      root,
      'other',
      (command, copy) => {
        commands.push(command);
        for (const file of [
          'src/core.ts',
          'src/new.ts',
          'gone.txt',
          '.env',
          'src/content/first.yaml',
          'src/content/second.yaml',
          'src/theme/theme.css',
          'src/theme/first-only.css',
          'src/assets/first.webp',
          'src/store.config.ts',
          'public/icon.svg',
          'README.md',
          'node_modules/some-package/index.js',
        ])
          seen[file] = read(copy, file);
        return 0;
      },
      temporary,
    );

    expect(passed).toBe(true);
    expect(commands).toEqual(STEPS);
    expect(seen).toEqual({
      'src/core.ts': 'changed',
      'src/new.ts': 'new',
      'gone.txt': undefined,
      '.env': undefined,
      'src/content/first.yaml': undefined,
      'src/content/second.yaml': 'second',
      'src/theme/theme.css': 'dark',
      'src/theme/first-only.css': undefined,
      'src/assets/first.webp': undefined,
      'src/store.config.ts': 'config',
      'public/icon.svg': 'icon',
      'README.md': undefined,
      'node_modules/some-package/index.js': 'installed',
    });
    expect(readdirSync(temporary)).toEqual([]);
    expect(git('status', '--porcelain')).toBe(before);
    expect(read(root, 'src/content/first.yaml')).toBe('first');
    expect(read(root, 'node_modules/some-package/index.js')).toBe('installed');
    // Git and a copy: more than the default limit on a busy machine.
  }, 60_000);

  it.each([
    ['gives false when a step fails', () => 1, false],
    [
      'stops when a step cannot run',
      () => {
        throw new Error('no shell');
      },
      'no shell',
    ],
  ])(
    '%s, and deletes the copy but no package',
    (_, step, outcome) => {
      makeCheckout();
      const commands: string[] = [];
      const attempt = (): boolean | string => {
        try {
          return checkExample(
            root,
            'other',
            (command) => {
              commands.push(command);
              return step();
            },
            temporary,
          );
        } catch (error) {
          return (error as Error).message;
        }
      };

      expect(attempt()).toBe(outcome);
      expect(commands).toEqual([STEPS[0]]);
      expect(readdirSync(temporary)).toEqual([]);
      expect(read(root, 'node_modules/some-package/index.js')).toBe(
        'installed',
      );
    },
    60_000,
  );

  it('installs the packages when the checkout has none', () => {
    makeCheckout();
    rmSync(path.join(root, 'node_modules'), { recursive: true });
    const commands: string[] = [];

    checkExample(
      root,
      'other',
      (command) => {
        commands.push(command);
        return 0;
      },
      temporary,
    );

    expect(commands).toEqual(['npm ci', ...STEPS]);
  }, 60_000);
});

describe('pickExample', () => {
  it('takes the only example, or the one named', () => {
    write('examples/one/a', '');
    expect(pickExample(root)).toBe('one');
    write('examples/two/a', '');
    expect(pickExample(root, 'two')).toBe('two');
  });

  it.each([undefined, 'three', '..'])(
    'asks for a name among several: %s',
    (asked) => {
      write('examples/one/a', '');
      write('examples/two/a', '');
      expect(() => pickExample(root, asked)).toThrow(
        'npm run check:example -- <one | two>',
      );
    },
  );

  it('says so when there is none', () => {
    write('a', '');
    expect(() => pickExample(root)).toThrow(
      'There is no example in examples/.',
    );
  });
});

describe('nothingToCheck', () => {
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
    ['store', true],
    ['demo', true],
    ['none', false],
    ['other', false],
  ])('with no example and a record set up as %s: %o', (setup, expected) => {
    write('template.json', record(setup));
    expect(nothingToCheck(root)).toBe(expected);
  });

  it('is false with no record, and in a store that still has an example', () => {
    write('a', '');
    expect(nothingToCheck(root)).toBe(false);
    write('template.json', record('store'));
    write('examples/one/a', '');
    expect(nothingToCheck(root)).toBe(false);
  });
});
