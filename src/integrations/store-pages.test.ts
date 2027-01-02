import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ADDRESS_WORDS,
  type AddressWords,
  SITE_LANGUAGES,
} from '../store.config';
import {
  addressWordProblems,
  rootNames,
  storeDataFiles,
  storePages,
  storePagesIntegration,
} from './store-pages';

/** The pages of one language: the home page and one per view. */
const PAGES_PER_LANGUAGE = 8;

const words = (changed: Partial<AddressWords> = {}): AddressWords => ({
  shop: 'tienda',
  product: 'producto',
  combos: 'combos',
  search: 'buscar',
  about: 'nosotros',
  contact: 'contacto',
  info: 'info',
  ...changed,
});

const srcDir = new URL('../', import.meta.url);
// A made-up public/ folder, with one folder the site serves at its root.
let publicDir: URL;
beforeEach(() => {
  const folder = mkdtempSync(join(tmpdir(), 'public-'));
  mkdirSync(join(folder, 'fonts'));
  writeFileSync(join(folder, 'fonts', 'body.woff2'), '');
  publicDir = pathToFileURL(`${folder}/`);
});
afterEach(() => {
  rmSync(publicDir, { recursive: true, force: true });
});

describe('storePages', () => {
  it('names each view once, at the address of the store config', () => {
    const [first] = SITE_LANGUAGES;

    expect(storePages([first], ADDRESS_WORDS)).toEqual([
      { pattern: '/', view: 'Home.astro' },
      { pattern: '/tienda/', view: 'Shop.astro' },
      { pattern: '/tienda/[categoria]/', view: 'Category.astro' },
      { pattern: '/producto/[handle]/', view: 'Product.astro' },
      { pattern: '/buscar/', view: 'Search.astro' },
      { pattern: '/nosotros/', view: 'About.astro' },
      { pattern: '/contacto/', view: 'Contact.astro' },
      { pattern: '/info/[id]/', view: 'Info.astro' },
    ]);
  });

  it('names only views that exist', () => {
    const missing = storePages(SITE_LANGUAGES, ADDRESS_WORDS).filter(
      ({ view }) => !existsSync(new URL(`views/${view}`, srcDir)),
    );
    expect(missing).toEqual([]);
  });

  it('puts the pages of another language under its code, with its words', () => {
    const pages = storePages(['es', 'xx'] as const, {
      es: words(),
      xx: words({ shop: 'store' }),
    });

    expect(pages).toHaveLength(16);
    expect(pages.slice(8, 11).map((page) => page.pattern)).toEqual([
      '/xx/',
      '/xx/store/',
      '/xx/store/[categoria]/',
    ]);
  });
});

describe('addressWordProblems', () => {
  const problems = (changed: Partial<AddressWords>) =>
    addressWordProblems(['es', 'en'], { es: words(changed), en: words() }, [
      '404',
      'fonts',
      'Docs',
    ]);

  it('finds none in the words of the store config', () => {
    expect(
      addressWordProblems(SITE_LANGUAGES, ADDRESS_WORDS, [
        ...rootNames(new URL('pages/', srcDir)),
        ...rootNames(publicDir),
      ]),
    ).toEqual([]);
  });

  it.each([
    [''],
    ['a/b'],
    ['a b'],
    ['Tienda'],
    ['cafés'],
    ['a.b'],
    ['a_b'],
    ['[x]'],
    ['tienda\n'],
  ])('refuses the word %j, which is not one plain part', (word) => {
    expect(problems({ shop: word })).toEqual([
      `The es address word of "shop" is "${word}": use lowercase letters (a to z), digits and hyphens only, with no slash, space or accent.`,
    ]);
  });

  it('accepts letters, digits and hyphens', () => {
    expect(problems({ shop: 'cafe-2' })).toEqual([]);
  });

  it('refuses a language code of the list', () => {
    expect(problems({ about: 'en' })).toEqual([
      'The es address word of "about" is "en", which is a language code.',
    ]);
  });

  it.each([['404'], ['fonts'], ['docs']])(
    'refuses %s, which src/pages/ or public/ serves',
    (word) => {
      expect(problems({ contact: word })).toEqual([
        `The es address word of "contact" is "${word}", which src/pages/ or public/ already serves at the root.`,
      ]);
    },
  );

  it('refuses two pages at one address', () => {
    expect(problems({ info: 'producto' })).toEqual([
      'The es pages "product" and "info" have the same address word, "producto".',
    ]);
  });

  /** The problems of a store with one language, so that a changed combos word differs from no other. */
  const alone = (changed: Partial<AddressWords>) =>
    addressWordProblems(['es'], { es: words(changed) }, ['fonts']);

  it.each([['contacto'], ['en'], ['fonts']])(
    'allows the combos word %s, taken only at the root, since combos sit below the shop',
    (word) => {
      expect(alone({ combos: word })).toEqual([]);
    },
  );

  it('refuses a combos word that differs between languages', () => {
    expect(problems({ combos: 'bundles' })).toEqual([
      'The en address word of "combos" is "combos": it must be "bundles", the same in every language.',
    ]);
  });

  it.each([['shop'], ['combos']] as const)(
    'refuses index as the word of %s',
    (page) => {
      expect(alone({ [page]: 'index' })).toEqual([
        `The es address word of "${page}" is "index", which a web server reads as the page of the folder above.`,
      ]);
    },
  );

  it('refuses an anchor or query word that is not one plain part', () => {
    expect(
      addressWordProblems(['es'], { es: words() }, [], {
        MAP_ANCHOR: "a'b",
        SEARCH_PARAM: 'q',
      }),
    ).toEqual([
      'MAP_ANCHOR is "a\'b": use lowercase letters (a to z), digits and hyphens only, with no slash, space or accent.',
    ]);
  });
});

describe('rootNames', () => {
  let folder = '';

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  it('lists files, pages without their extension and folders that hold something', () => {
    folder = mkdtempSync(join(tmpdir(), 'root-names-'));
    writeFileSync(join(folder, 'ayuda.astro'), '');
    writeFileSync(join(folder, 'robots.txt.ts'), '');
    mkdirSync(join(folder, 'fonts'));
    writeFileSync(join(folder, 'fonts', 'a.woff2'), '');
    mkdirSync(join(folder, 'empty'));

    expect(new Set(rootNames(pathToFileURL(`${folder}/`)))).toEqual(
      new Set(['ayuda.astro', 'ayuda', 'robots.txt.ts', 'robots.txt', 'fonts']),
    );
  });
});

describe('storeDataFiles', () => {
  it('adds none for the first language, whose files are in src/pages/', () => {
    expect(storeDataFiles(['es'])).toEqual([]);
  });

  it('puts the files of another language under its code', () => {
    expect(storeDataFiles(['es', 'xx'])).toEqual([
      { pattern: '/xx/search-index.json', file: 'search-index.json.ts' },
      { pattern: '/xx/cart-prices.json', file: 'cart-prices.json.ts' },
    ]);
  });

  it('names only files that exist', () => {
    const missing = storeDataFiles(['es', 'xx']).filter(
      ({ file }) => !existsSync(new URL(`pages/${file}`, srcDir)),
    );
    expect(missing).toEqual([]);
  });
});

describe('storePagesIntegration', () => {
  const run = async () => {
    const injectRoute = vi.fn();
    const addWatchFile = vi.fn();
    const setup = storePagesIntegration().hooks['astro:config:setup'];
    await setup?.({
      config: { srcDir, publicDir },
      injectRoute,
      addWatchFile,
    } as unknown as Parameters<NonNullable<typeof setup>>[0]);
    return { injectRoute, addWatchFile };
  };

  it('injects each view by its file and watches the store config', async () => {
    const { injectRoute, addWatchFile } = await run();

    expect(injectRoute.mock.calls[1]).toEqual([
      { pattern: '/tienda/', entrypoint: new URL('views/Shop.astro', srcDir) },
    ]);
    expect(injectRoute).toHaveBeenCalledTimes(
      PAGES_PER_LANGUAGE * SITE_LANGUAGES.length +
        storeDataFiles(SITE_LANGUAGES).length,
    );
    expect(addWatchFile).toHaveBeenCalledWith(
      new URL('store.config.ts', srcDir),
    );
  });

  it('stops the build, before any page, on words the site cannot use', async () => {
    vi.resetModules();
    const config = await import('../store.config');
    vi.doMock('../store.config.ts', () => ({
      ...config,
      SITE_LANGUAGES: ['es'],
      ADDRESS_WORDS: { es: words({ shop: 'fonts', about: 'sobre mí' }) },
    }));
    const fresh = await import('./store-pages');
    const injectRoute = vi.fn();
    const setup = fresh.storePagesIntegration().hooks['astro:config:setup'];

    expect(() =>
      setup?.({
        config: { srcDir, publicDir },
        injectRoute,
        addWatchFile: vi.fn(),
      } as unknown as Parameters<NonNullable<typeof setup>>[0]),
    ).toThrow(
      [
        'src/store.config.ts has address words the site cannot use:',
        'The es address word of "shop" is "fonts", which src/pages/ or public/ already serves at the root.',
        'The es address word of "about" is "sobre mí": use lowercase letters (a to z), digits and hyphens only, with no slash, space or accent.',
      ].join('\n'),
    );
    expect(injectRoute).not.toHaveBeenCalled();
    vi.doUnmock('../store.config.ts');
    vi.resetModules();
  });
});
