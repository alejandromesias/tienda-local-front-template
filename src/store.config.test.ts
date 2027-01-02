import type { APIContext } from 'astro';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_KEY } from './lib/theme-key';
import * as config from './store.config';

const { listCollections, listProducts } = vi.hoisted(() => ({
  listCollections: vi.fn(),
  listProducts: vi.fn(),
}));
vi.mock('./lib/commerce', () => ({
  commerce: { listCollections, listProducts },
}));

const { getSettings, getPage, listInfoPages } = vi.hoisted(() => ({
  getSettings: vi.fn(),
  getPage: vi.fn(),
  listInfoPages: vi.fn(),
}));
vi.mock('./lib/settings', () => ({ getSettings }));
vi.mock('./lib/pages', () => ({ getPage }));
vi.mock('./lib/info', () => ({ listInfoPages }));
// Which file a document was read from, without loading the content collections.
vi.mock('./lib/translated-entry', () => ({
  readDocument: async (collection: string, id: string) => ({
    path: `src/content/${collection}/${id}`,
  }),
}));

describe('the theme key', () => {
  it('is the one the script of each page reads', () => {
    expect(config.THEME_KEY).toBe(THEME_KEY);
  });
});

// A store that names its shop and product pages otherwise, and changes nothing else. It has one language here,
// whatever the store's own list is: another one adds its pages (src/lib/another-language.test.ts).
describe('with other address words', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.doMock('./store.config.ts', () => ({
      ...config,
      SITE_LANGUAGES: [config.ROOT_LANGUAGE],
      ADDRESS_WORDS: {
        es: {
          ...config.ADDRESS_WORDS.es,
          shop: 'catalogo',
          product: 'articulo',
        },
      },
    }));
  });

  afterEach(() => {
    vi.doUnmock('./store.config.ts');
    vi.resetModules();
  });

  it('builds the addresses from them', async () => {
    const { routes } = await import('./lib/routes');

    expect([
      routes.shop(),
      routes.category('cafe'),
      routes.combos(),
      routes.product('taza', 'azul'),
    ]).toEqual([
      '/catalogo/',
      '/catalogo/cafe/',
      '/catalogo/combos/',
      '/articulo/taza/?sabor=azul',
    ]);
  });

  it('injects the pages at them', async () => {
    const { storePagesIntegration } = await import(
      './integrations/store-pages'
    );
    const injectRoute = vi.fn();
    const setup = storePagesIntegration().hooks['astro:config:setup'];

    await setup?.({
      config: {
        srcDir: new URL('./', import.meta.url),
        publicDir: new URL('../public/', import.meta.url),
      },
      injectRoute,
      addWatchFile: vi.fn(),
    } as unknown as Parameters<NonNullable<typeof setup>>[0]);

    expect(injectRoute.mock.calls.map(([route]) => route.pattern)).toEqual([
      '/',
      '/catalogo/',
      '/catalogo/[categoria]/',
      '/articulo/[handle]/',
      '/buscar/',
      '/nosotros/',
      '/contacto/',
      '/info/[id]/',
    ]);
  });

  it('keeps a product page and a category under the shop link of the menu', async () => {
    const { currentNavHref, routes } = await import('./lib/routes');
    const menu = [routes.home(), routes.shop(), routes.combos()];

    expect(currentNavHref('/articulo/taza/', menu)).toBe('/catalogo/');
    expect(currentNavHref('/catalogo/cafe/', menu)).toBe('/catalogo/');
    expect(currentNavHref('/producto/taza/', menu)).toBeUndefined();
  });

  it('stops the build, naming every link of the content that still has the old words', async () => {
    listCollections.mockResolvedValue([{ handle: 'cafe' }]);
    listProducts.mockResolvedValue([
      { handle: 'taza', collectionHandles: ['cafe'] },
    ]);
    getSettings.mockImplementation(async (kind: string) =>
      kind === 'header'
        ? { nav: [{ label: 'Tienda', href: '/tienda/' }] }
        : { help: [{ label: 'Café', href: '/tienda/cafe/' }] },
    );
    getPage.mockImplementation(async (name: string) =>
      name === 'about'
        ? { button: { href: '/producto/taza/' } }
        : { sections: [] },
    );
    listInfoPages.mockResolvedValue([
      {
        id: 'envios',
        title: 'Envíos',
        draft: false,
        html: '<a href="/tienda/">la tienda</a>',
      },
    ]);
    const { GET } = await import('./pages/sitemap.xml');

    const failure = await Promise.resolve(
      GET({
        site: new URL('https://tienda.example'),
      } as unknown as APIContext),
    ).then(
      () => 'the build went through',
      (error: Error) => error.message,
    );

    // The Spanish lines, then the English ones: one per link.
    expect(failure.split('\n').slice(0, 4)).toEqual([
      'El enlace "Tienda" (menú principal, ajustes del encabezado) lleva a "/tienda/", que no es una página del sitio. Corrige la dirección o quita el enlace.',
      'El enlace "Café" (columna de ayuda, ajustes del pie de página) lleva a "/tienda/cafe/", que no es una página del sitio. Corrige la dirección o quita el enlace.',
      'The link "Tienda" (main menu, header settings) goes to "/tienda/", which is not a page of the site. Fix the address or remove the link.',
      'The link "Café" (help column, footer settings) goes to "/tienda/cafe/", which is not a page of the site. Fix the address or remove the link.',
    ]);
    expect(failure.split('\n').slice(4)).toEqual([
      'pages/about: el enlace /producto/taza/ no lleva a ninguna página del sitio. Corrige la dirección o quita el enlace.',
      'info/envios: el enlace /tienda/ no lleva a ninguna página del sitio. Corrige la dirección o quita el enlace.',
      'pages/about: the link /producto/taza/ goes to no page of the site. Fix the address or remove the link.',
      'info/envios: the link /tienda/ goes to no page of the site. Fix the address or remove the link.',
    ]);
  });
});
