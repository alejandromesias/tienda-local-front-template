import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Product as CatalogProduct } from '../lib/commerce';
import Product from './Product.astro';

// The theme's font files, made up: the page preloads what the theme names.
const fonts = vi.hoisted(() => ({ body: '', heading: '' }));
vi.mock('../lib/theme-fonts', () => ({
  themeFontFile: (face: 'body' | 'heading') => fonts[face],
}));

vi.mock('../lib/commerce', () => {
  const money = { amount: 10, currency: 'USD' };
  const product: CatalogProduct = {
    id: 'taza',
    handle: 'taza',
    title: 'Taza',
    sku: 'TDA-TAZA',
    description: '',
    images: [],
    price: money,
    variants: [
      {
        id: 'unica',
        sku: 'TDA-TAZA',
        title: 'Única',
        price: money,
        available: true,
      },
    ],
    tags: [],
    collectionHandles: [],
  };
  const catalog = {
    getProduct: async () => product,
    getCollection: async () => null,
    listProducts: async () => [product],
    listCollections: async () => [],
  };
  return {
    commerce: catalog,
    commerceFor: () => catalog,
    checkoutProvider: 'whatsapp',
  };
});

// The page copy and the settings of the made-up store of test/fixtures/.
vi.mock('astro:content', async () => {
  const { fixtureEntry } = await import('../../test/fixtures/content-store');
  return {
    getEntry: async (collection: string, id: string) =>
      fixtureEntry(collection, id),
    getCollection: async () => [],
  };
});

/** The preloaded font files of a product page, in document order. */
async function preloads(): Promise<string[]> {
  const container = await AstroContainer.create({
    astroConfig: { site: 'https://store.example' },
  });
  // A view with static paths is typed as taking no props; the container renders it all the same.
  type View = Parameters<typeof container.renderToString>[0];
  const html = await container.renderToString(Product as unknown as View, {
    params: { handle: 'taza' },
    request: new Request('https://store.example/producto/taza/'),
  });
  return [
    ...html.matchAll(/<link rel="preload" href="([^"]*)" as="font"/g),
  ].map(([, href]) => href ?? '');
}

describe('the font preloads of a product page', () => {
  beforeEach(() => {
    fonts.body = '/fonts/body.woff2';
  });

  it('are the one file of a theme with one face for headings and body', async () => {
    fonts.heading = '/fonts/body.woff2';

    expect(await preloads()).toEqual(['/fonts/body.woff2']);
  });

  it('are both files of a theme with a heading face of its own', async () => {
    fonts.heading = '/fonts/heading.woff2';

    expect(await preloads()).toEqual([
      '/fonts/body.woff2',
      '/fonts/heading.woff2',
    ]);
  });
});
