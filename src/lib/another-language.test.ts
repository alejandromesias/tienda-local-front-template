// @vitest-environment happy-dom
// A store with a second, made-up language, `xx`: what registering it changes, with no change to the core. The
// modules are imported at the top, so no test spends its own time limit on loading them.
import type { APIContext } from 'astro';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET as cartPricesFile } from '../pages/cart-prices.json';
import { GET as searchIndexFile } from '../pages/search-index.json';
import { GET } from '../pages/sitemap.xml';
import { ROOT_LANGUAGE, type SiteLanguage } from '../store.config.ts';
import { addLine, cartLines, clearCart } from './cart';
import { createCartRefresh } from './cart-refresh';
import { commerce, commerceFor } from './commerce';
import { TEXT_DEFAULTS } from './content-defaults';
import { PAGE_DOCUMENTS } from './fixed-set-loader';
import { getInfoPage } from './info';
import { catalogPageOf } from './pages/catalog-links';
import { currentNavHref, langOf, routes, routesFor } from './routes';
import { readDocument } from './translated-entry';
import type { TextDefaults, Translations } from './translation-types';
import { textDefaults, withTextDefaults } from './translations';
import { initSearchBox } from './ui/search-box';
import { initSearchResults } from './ui/search-results';

const XX = 'xx' as SiteLanguage;

/** The content of each collection, by id, and the stand-in for `astro:content` that reads it. */
const { put, astroContent } = vi.hoisted(() => {
  const store = new Map<string, Map<string, Record<string, unknown>>>();
  return {
    put: (collection: string, id: string, entry: object) => {
      const entries = store.get(collection) ?? new Map();
      store.set(collection, entries.set(id, { id, ...entry }));
    },
    astroContent: {
      getEntry: async (collection: string, id: string) =>
        store.get(collection)?.get(id),
      getCollection: async (collection: string) => [
        ...(store.get(collection)?.values() ?? []),
      ],
    },
  };
});

vi.mock('astro:content', () => astroContent);

vi.mock('astro:assets', () => ({
  getImage: async () => ({ src: '/thumb.webp' }),
}));

vi.mock('../store.config.ts', async (importOriginal) => {
  const config = await importOriginal<typeof import('../store.config.ts')>();
  const { CORE_VALUES } = await import('../../test/core-values');
  const words = {
    shop: 'xshop',
    product: 'xitem',
    combos: 'combos',
    search: 'xsearch',
    about: 'xabout',
    contact: 'xcontact',
    info: 'xinfo',
  };
  return {
    ...config,
    ...CORE_VALUES,
    SITE_LANGUAGES: ['es', 'xx'],
    ADDRESS_WORDS: { ...CORE_VALUES.ADDRESS_WORDS, xx: words },
  };
});

vi.mock('../store.translations', async () => {
  const { BUY_TEXT_DEFAULTS, CART_TEXT_DEFAULTS, TEXT_DEFAULTS } = await import(
    './content-defaults'
  );
  /** Default texts of the made-up language: those of the first one, marked. */
  const marked = <T>(value: T): T =>
    typeof value === 'string'
      ? (`xx ${value}` as T)
      : (Object.fromEntries(
          Object.entries(value as object).map(([key, item]) => [
            key,
            marked(item),
          ]),
        ) as T);
  const { analytics: _analytics, ...settings } = TEXT_DEFAULTS.settings;
  const {
    mobileBar: _bar,
    imageZoom: _zoom,
    ...product
  } = TEXT_DEFAULTS.pages.product;
  const textDefaults: TextDefaults = marked({
    cart: CART_TEXT_DEFAULTS,
    buy: BUY_TEXT_DEFAULTS,
    settings,
    pages: { ...TEXT_DEFAULTS.pages, product },
  });
  const TRANSLATIONS = {
    xx: {
      collections: {
        products: 'productsXx',
        categories: 'categoriesXx',
        pages: 'pagesXx',
        info: 'infoXx',
      },
      textDefaults,
    },
  } as Translations;
  return { TRANSLATIONS };
});

const usd = (amount: number) => ({ amount, currency: 'USD' });
const image = { src: { src: '/cup.webp' }, alt: 'cup' };

put('products', 'cup', {
  data: {
    title: 'Taza',
    sku: 'TDA-CUP-001',
    images: [image],
    price: usd(10),
    variants: [
      {
        id: 'red',
        sku: 'TDA-CUP-001-R',
        title: 'Roja',
        price: usd(10),
        available: false,
      },
      {
        id: 'blue',
        sku: 'TDA-CUP-001-B',
        title: 'Azul',
        price: usd(12),
        available: true,
      },
    ],
    tags: [],
    categories: ['cups'],
    benefits: ['Resiste'],
  },
  body: 'Una taza.',
});
put('products', 'plate', {
  data: {
    title: 'Plato',
    sku: 'TDA-PLA-001',
    images: [image],
    price: usd(5),
    variants: [],
    tags: [],
    categories: ['cups'],
  },
  body: 'Un plato.',
});
put('productsXx', 'cup', {
  data: { title: 'Xcup', variants: [{ id: 'red', title: 'Xred' }] },
  body: 'A xcup.',
});
put('categories', 'cups', {
  data: { title: 'Tazas', description: 'Las tazas.' },
});
put('categoriesXx', 'cups', {
  data: { title: 'Xcups', description: 'All the xcups.' },
});
put('settings', 'site', { data: { kind: 'site', name: 'Tienda' } });
put('settings', 'store', { data: { kind: 'store', city: 'Ciudad' } });
for (const template of PAGE_DOCUMENTS) {
  put('pages', template, { data: { template, from: 'main', sections: [] } });
}
put('pagesXx', 'about', {
  data: { template: 'about', from: 'xx', sections: [] },
});
put('settings', 'header', { data: { kind: 'header', nav: [] } });
put('settings', 'footer', { data: { kind: 'footer', help: [] } });
put('info', 'shipping', {
  data: {
    title: 'Envíos',
    summary: 'Como',
    draft: false,
    order: 2,
    meta: {},
  },
  body: 'x',
  rendered: { html: '<p>es</p>' },
});

describe('the addresses of the other language', () => {
  it('reads the language from the whole first segment of a path', async () => {
    expect(
      [
        '/xx/',
        '/xx',
        '/xx/xshop/?q=a',
        '/xx#top',
        '/tienda/xx/',
        '/xxl/',
        '/producto/xx/',
        '/especiales/',
        '/',
      ].map(langOf),
    ).toEqual(['xx', 'xx', 'xx', 'xx', 'es', 'es', 'es', 'es', 'es']);
  });

  it('builds them from its prefix and words, and leaves the first language as it was', async () => {
    const xx = routesFor(XX);

    expect([
      xx.home(),
      xx.shop(),
      xx.category('cups'),
      xx.combos(),
      xx.product('cup', 'red'),
      xx.search(),
      xx.about(),
      xx.contact(),
      xx.info('shipping'),
    ]).toEqual([
      '/xx/',
      '/xx/xshop/',
      '/xx/xshop/cups/',
      '/xx/xshop/combos/',
      '/xx/xitem/cup/?sabor=red',
      '/xx/xsearch/',
      '/xx/xabout/',
      '/xx/xcontact/',
      '/xx/xinfo/shipping/',
    ]);
    expect([routes.shop(), routes.product('cup')]).toEqual([
      '/tienda/',
      '/producto/cup/',
    ]);
  });

  it('marks the current menu link among the addresses of the language', async () => {
    const menu = ['/xx/', '/xx/xshop/', '/xx/xabout/'];

    expect([
      currentNavHref('/xx/xshop/cups/', menu),
      currentNavHref('/xx/xitem/cup/', menu),
      currentNavHref('/xx/xcontact/', menu),
    ]).toEqual(['/xx/xshop/', '/xx/xshop/', undefined]);
  });

  it('reads a catalog address of the language in a link of the page copy', async () => {
    expect(
      ['/xx/xitem/cup', '/xx/xshop/cups', '/xx/tienda/cups/'].map(
        catalogPageOf,
      ),
    ).toEqual(['/xx/xitem/cup/', '/xx/xshop/cups/', undefined]);
  });
});

describe('the readers in the other language', () => {
  it('reads the translated document, and the main one when there is none', async () => {
    const translated = await readDocument('pages', 'about', XX);
    const missing = await readDocument('pages', 'contacts', XX);
    const first = await readDocument('pages', 'about', undefined);

    expect([translated.entry?.data, translated.path]).toEqual([
      { template: 'about', from: 'xx', sections: [] },
      'src/content/xx/pages/about',
    ]);
    expect([missing.entry?.data, missing.path]).toEqual([
      { template: 'contacts', from: 'main', sections: [] },
      'src/content/pages/contacts',
    ]);
    expect(first.entry?.data).toEqual({
      template: 'about',
      from: 'main',
      sections: [],
    });
  });

  it('takes the texts of a translated product and keeps its price, SKUs and stock', async () => {
    const main = await commerce.getProduct('cup');
    const other = await commerceFor(XX).getProduct('cup');

    expect(other).toEqual({
      ...main,
      title: 'Xcup',
      images: [{ ...main?.images[0], alt: 'Xcup' }],
      description: 'A xcup.',
      descriptionHtml: undefined,
      benefits: undefined,
      variants: [
        { ...main?.variants[0], title: 'Xred' },
        { ...main?.variants[1] },
      ],
    });
    expect([
      other?.sku,
      other?.price,
      other?.variants.map((v) => [v.sku, v.price.amount, v.available]),
    ]).toEqual([
      'TDA-CUP-001',
      usd(10),
      [
        ['TDA-CUP-001-R', 10, false],
        ['TDA-CUP-001-B', 12, true],
      ],
    ]);
  });

  it('shows no text of the main product that its translation leaves out', async () => {
    put('products', 'kit', {
      data: {
        title: 'Juego',
        sku: 'TDA-KIT-001',
        images: [image],
        price: usd(20),
        variants: [],
        tags: [],
        categories: ['cups'],
        benefits: ['Ahorra'],
        includes: ['2 tazas'],
        promo: 'Lleva 2',
      },
      body: 'Un juego.',
      rendered: { html: '<p>Un juego.</p>' },
    });
    put('productsXx', 'kit', { data: { title: 'Xkit', variants: [] } });

    expect(await commerceFor(XX).getProduct('kit')).toMatchObject({
      title: 'Xkit',
      description: '',
      descriptionHtml: undefined,
      benefits: undefined,
      includes: undefined,
      promo: undefined,
      price: usd(20),
    });
  });

  it('describes each photo by its own text of the translation, else by the translated title', async () => {
    put('products', 'mug', {
      data: {
        title: 'Jarro',
        sku: 'TDA-MUG-001',
        images: ['frente', 'lado', 'base', 'asa'].map((alt) => ({
          ...image,
          alt,
        })),
        price: usd(8),
        variants: [],
        tags: [],
        categories: ['cups'],
      },
      body: 'Un jarro.',
    });
    put('productsXx', 'mug', {
      data: { title: 'Xmug', variants: [], imageAlts: ['xfront', '', '  '] },
    });
    const alts = async (lang?: SiteLanguage) =>
      (await commerceFor(lang).getProduct('mug'))?.images.map((i) => i.alt);

    expect(await alts(XX)).toEqual(['xfront', 'Xmug', 'Xmug', 'Xmug']);
    expect(await alts()).toEqual(['frente', 'lado', 'base', 'asa']);
  });

  it('gives the whole main product when it is not translated', async () => {
    expect(await commerceFor(XX).getProduct('plate')).toEqual(
      await commerce.getProduct('plate'),
    );
  });

  it('takes the title and description of a translated category', async () => {
    const [category] = await commerceFor(XX).listCollections();

    expect([category?.handle, category?.title, category?.description]).toEqual([
      'cups',
      'Xcups',
      'All the xcups.',
    ]);
  });

  it('keeps the hidden switch and the order of the main information page', async () => {
    put('infoXx', 'shipping', {
      data: {
        title: 'Xshipping',
        summary: 'Xhow',
        draft: true,
        order: 9,
        meta: {},
      },
      body: 'y',
      rendered: { html: '<p>xx</p>' },
    });
    const page = await getInfoPage('shipping', XX);

    expect([page?.title, page?.html, page?.draft, page?.order]).toEqual([
      'Xshipping',
      '<p>xx</p>',
      false,
      2,
    ]);
  });

  it('gives the default texts of the language', async () => {
    expect(textDefaults(XX).pages.product.photoButtonLabel).toBe(
      `xx ${TEXT_DEFAULTS.pages.product.photoButtonLabel}`,
    );
    expect(textDefaults(ROOT_LANGUAGE).pages.product.photoButtonLabel).toBe(
      TEXT_DEFAULTS.pages.product.photoButtonLabel,
    );
    expect(withTextDefaults('pages', { template: 'info' }, XX)).toEqual({
      template: 'info',
      breadcrumbLabel: `xx ${TEXT_DEFAULTS.pages.info.breadcrumbLabel}`,
    });
  });
});

/** What a data file of the site holds, asked for at its address. */
async function dataFile(file: typeof cartPricesFile, path: string) {
  const url = new URL(path, 'https://tienda.example');
  return (await file({ url } as APIContext)).json();
}

describe('the data files of the other language', () => {
  it('names and links the products of the search index in the language of its address', async () => {
    const entries = async (path: string) =>
      (await dataFile(searchIndexFile, path)).entries
        .filter((e: { handle: string }) => ['cup', 'plate'].includes(e.handle))
        .map(
          (e: { title: string; categories: string[]; url: string }) =>
            `${e.title} | ${e.categories.join()} | ${e.url}`,
        );

    expect(await entries('/xx/search-index.json')).toEqual([
      'Xcup | Xcups | /xx/xitem/cup/',
      'Plato | Xcups | /xx/xitem/plate/',
    ]);
    expect(await entries('/search-index.json')).toEqual([
      'Taza | Tazas | /producto/cup/',
      'Plato | Tazas | /producto/plate/',
    ]);
  });

  it('names the variants of the price list in the language of its address', async () => {
    const names = async (path: string) => {
      const { variants } = await dataFile(cartPricesFile, path);
      return ['red', 'blue'].map((id) => [
        variants[id].title,
        variants[id].variantTitle,
        variants[id].price.amount,
        variants[id].available,
      ]);
    };

    expect(await names('/xx/cart-prices.json')).toEqual([
      ['Xcup', 'Xred', 10, false],
      ['Xcup', 'Azul', 12, true],
    ]);
    expect(await names('/cart-prices.json')).toEqual([
      ['Taza', 'Roja', 10, false],
      ['Taza', 'Azul', 12, true],
    ]);
  });
});

describe('what the browser asks for', () => {
  const line = {
    variantId: 'blue',
    productHandle: 'cup',
    title: 'Taza',
    variantTitle: 'Azul',
    sku: 'TDA-CUP-001-B',
    price: usd(12),
    quantity: 3,
  };

  afterEach(() => {
    vi.unstubAllGlobals();
    clearCart();
    document.body.innerHTML = '';
  });

  it('renames a cart filled in the first language, and keeps its quantity and price', async () => {
    vi.stubGlobal('location', { pathname: '/xx/xshop/' });
    addLine({ ...line, title: 'Vieja', variantTitle: 'Vieja' });
    const fetcher = vi.fn(async (path: string) =>
      Response.json(await dataFile(cartPricesFile, path)),
    );

    expect(await createCartRefresh(fetcher)()).toEqual([]);
    expect(cartLines.get()).toMatchObject([
      { ...line, title: 'Xcup', variantTitle: 'Azul' },
    ]);
  });

  it.each([
    ['/xx/xshop/', '/xx/'],
    ['/tienda/', '/'],
  ])('asks on %s for the files under %s', async (pathname, root) => {
    vi.stubGlobal('location', { pathname });
    const fetcher = vi.fn(async () => Response.json({}));
    vi.stubGlobal('fetch', fetcher);
    const boxFetch = vi.fn(async () => Response.json({}));
    document.body.innerHTML = `<div id="box">${[
      'input',
      'clear',
      'live',
      'idle',
      'hint',
      'results',
      'empty',
      'list',
      'count',
      'view-all',
      'view-top',
      'option',
      'popover',
    ]
      .map((hook) => `<input data-search-${hook}>`)
      .join('')}</div>`;
    const page = document.createElement('div');
    page.dataset.copy = JSON.stringify({
      resultCount: { one: 'a', many: 'b' },
      allLabel: 'c',
      shownLabel: 'd',
      emptyText: 'e',
      emptyLinkLabel: 'f',
      minCharsHint: 'g',
      loadErrorText: 'h',
      relevanceLabel: 'i',
    });
    addLine(line);

    await createCartRefresh(fetcher)();
    await initSearchResults({ page, search: '?q=taza' });
    initSearchBox({
      root: document.getElementById('box') as HTMLElement,
      idPrefix: 'search',
      copy: {} as Parameters<typeof initSearchBox>[0]['copy'],
      fetchFn: boxFetch,
    }).preload();

    expect(fetcher.mock.calls).toEqual([
      [`${root}cart-prices.json`, { cache: 'no-cache' }],
      [`${root}search-index.json`],
    ]);
    expect(boxFetch.mock.calls).toEqual([[`${root}search-index.json`]]);
  });
});

describe('the sitemap', () => {
  it('lists the pages of each language', async () => {
    const response = await GET({
      site: new URL('https://tienda.example'),
    } as unknown as APIContext);
    const addresses = [
      ...(await response.text()).matchAll(/<loc>(.*?)<\/loc>/g),
    ].map(([, address]) => address?.replace('https://tienda.example', ''));

    expect(addresses.filter((a) => a?.startsWith('/xx/'))).toEqual(
      addresses
        .filter((a) => !a?.startsWith('/xx/'))
        .map((a) =>
          a
            ?.replace('/tienda/', '/xshop/')
            .replace('/producto/', '/xitem/')
            .replace('/nosotros/', '/xabout/')
            .replace('/contacto/', '/xcontact/')
            .replace('/info/', '/xinfo/')
            .replace(/^/, '/xx'),
        ),
    );
    expect(addresses).toContain('/xx/xitem/cup/');
    expect(addresses).toContain('/xx/xinfo/shipping/');
    expect(addresses).toContain('/producto/cup/');
  });
});
