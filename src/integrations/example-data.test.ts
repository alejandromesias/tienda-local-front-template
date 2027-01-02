import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { contentLeftovers, exampleDataIntegration } from './example-data';

let root: string;

const write = (file: string, text: string) => {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), text);
};

const writeRecord = (setup: string) =>
  write(
    'template.json',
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
      exampleTexts: ['Casa Muestra', 'de ejemplo'],
    }),
  );

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'example-data-'));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

const leftovers = () =>
  contentLeftovers(root, { exampleTexts: ['Casa Muestra', 'de ejemplo'] });

describe('contentLeftovers', () => {
  it('names each place with its file and line', () => {
    write(
      'src/content/settings/store.yaml',
      'city: "Loja"\nphone: "593990000000"\nweb: "https://casa.example/a"\n',
    );
    write(
      'src/content/pages/home.yaml',
      'a: "Tienda de *ejemplo*"\nb: "CASA\n  muestra"\nc: "099 000 0000"\nd: "hola@casa.example."\n',
    );
    expect(leftovers()).toEqual([
      'src/content/pages/home.yaml:4: the fake phone number',
      'src/content/pages/home.yaml:5: the placeholder address casa.example',
      'src/content/pages/home.yaml:2: the example text "Casa Muestra"',
      'src/content/pages/home.yaml:1: the example text "de ejemplo"',
      'src/content/settings/store.yaml:2: the fake phone number',
      'src/content/settings/store.yaml:3: the placeholder address casa.example',
    ]);
  });

  it('passes texts that only look alike, and files that are not text', () => {
    write(
      'src/content/a.md',
      'desde ejemplos\nhojas de ejemplos\nhttps://example.com\ncasa.examples\n59322000000\n',
    );
    write('src/content/b.png', 'de ejemplo');
    expect(leftovers()).toEqual([]);
  });

  it('finds nothing with no content folder', () => {
    expect(leftovers()).toEqual([]);
  });
});

describe('exampleDataIntegration', () => {
  const build = ({
    site = 'https://casa.ec',
    branch = undefined as string | undefined,
  } = {}) => {
    const warn = vi.fn();
    const { hooks } = exampleDataIntegration(
      branch === undefined ? {} : { WORKERS_CI_BRANCH: branch },
    );
    const done = hooks['astro:config:done'] as (options: unknown) => void;
    const start = hooks['astro:build:start'] as (options: unknown) => void;
    return {
      warn,
      run: () => {
        done({ config: { root: pathToFileURL(`${root}/`), site } });
        start({ logger: { warn } });
      },
    };
  };
  const leftOver = () =>
    write('src/content/settings/site.yaml', 'name: "Casa Muestra"\n');
  const LINE =
    '- src/content/settings/site.yaml:1: the example text "Casa Muestra"';

  const HELD = 'This store still holds example data:';
  const HOW =
    "\nReplace each one. An example text that is the store's own words comes out of exampleTexts in template.json.";

  it('stops a production build of a store and names each leftover', () => {
    writeRecord('store');
    leftOver();
    expect(build({ branch: 'main', site: 'https://casa.example' }).run).toThrow(
      new Error(
        `${HELD}\n- https://casa.example: a placeholder .example address (SITE_URL, or SITE_PLACEHOLDER_URL in src/store.config.ts)\n${LINE}${HOW}`,
      ),
    );
  });

  it.each([
    ['store', undefined],
    ['store', ''],
    ['store', 'staging'],
    ['demo', undefined],
    ['demo', 'main'],
  ])('only warns for a %s on branch %o', (setup, branch) => {
    writeRecord(setup);
    leftOver();
    const { run, warn } = build({ branch });
    run();
    expect(warn.mock.calls).toEqual([[`${HELD}\n${LINE}${HOW}`]]);
  });

  it.each([
    ['the template', 'none', true],
    ['a finished store', 'store', false],
  ])('says nothing for %s', (_, setup, withLeftover) => {
    writeRecord(setup);
    if (withLeftover) leftOver();
    const { run, warn } = build();
    run();
    expect(warn).not.toHaveBeenCalled();
  });

  // The dev server, sync and the tools that only read the config run no build.
  it('looks only when a build starts', () => {
    expect(Object.keys(exampleDataIntegration().hooks)).toEqual([
      'astro:config:done',
      'astro:build:start',
    ]);
  });

  const UNREADABLE =
    'template.json cannot be read: restore it from git (docs/store-and-core.md).';

  it('stops a production build on a record it cannot read', () => {
    write('template.json', '{');
    expect(build({ branch: 'main' }).run).toThrow(new Error(UNREADABLE));
  });

  it.each([undefined, 'staging'])(
    'only warns of such a record on branch %o',
    (branch) => {
      write('template.json', '{');
      const { run, warn } = build({ branch });
      run();
      expect(warn.mock.calls).toEqual([[UNREADABLE]]);
    },
  );

  it('passes a copy with no record', () => {
    leftOver();
    const { run, warn } = build({ branch: 'main' });
    run();
    expect(warn).not.toHaveBeenCalled();
  });
});
