import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { APIContext } from 'astro';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../../pages/search-index.json';
import type { Collection, Product } from '../commerce/types';
import { usd as shown } from '../money';
import { routes } from '../routes';

const { listCollections, listProducts, getImage } = vi.hoisted(() => ({
  listCollections: vi.fn(),
  listProducts: vi.fn(),
  getImage: vi.fn(),
}));
// The index of the store's own products, read from their files.
vi.mock('../commerce', () => ({
  commerceFor: () => ({ listCollections, listProducts }),
}));
vi.mock('astro:assets', () => ({ getImage }));

const usd = (amount: number) => ({ amount, currency: 'USD' });

/** A local photo, as the content provider gives it: the build data of the file under `source`. */
const localImage = (name: string) => ({
  src: `/@fs/src/assets/products/${name}.webp`,
  alt: name,
  source: {
    src: `/@fs/src/assets/products/${name}.webp`,
    width: 800,
    height: 800,
    format: 'webp' as const,
  },
});

const makeProduct = (handle: string, over: Partial<Product> = {}): Product => {
  const price = over.price ?? usd(10);
  return {
    id: handle,
    handle,
    title: handle,
    sku: `SKU-${handle}`,
    description: 'never indexed',
    images: [],
    price,
    variants: [
      { id: handle, sku: handle, title: 'Default', price, available: true },
    ],
    tags: [],
    collectionHandles: [],
    ...over,
  };
};

const context = {
  url: new URL('/search-index.json', 'https://store.example'),
} as unknown as APIContext;

beforeEach(() => {
  listCollections.mockReset();
  listProducts.mockReset();
  getImage.mockReset();
});

/** The front matter of a product file and the title of a category file, read from the real content. */
function readRealCatalog(): { products: Product[]; collections: Collection[] } {
  const folder = (name: string) =>
    fileURLToPath(new URL(`../../content/${name}/`, import.meta.url));
  const collections = readdirSync(folder('categories'))
    .filter((file) => file.endsWith('.yaml'))
    .map((file) => {
      const data = load(
        readFileSync(`${folder('categories')}${file}`, 'utf8'),
      ) as { title: string };
      return {
        id: file,
        handle: file.replace('.yaml', ''),
        title: data.title,
        description: '',
      };
    });
  const products = readdirSync(folder('products'))
    .filter((file) => file.endsWith('.md'))
    .map((file) => {
      const text = readFileSync(`${folder('products')}${file}`, 'utf8');
      const data = load(text.split('---')[1] ?? '') as {
        title: string;
        brand?: string;
        tags?: string[];
        categories: string[];
        images: { src: string; alt: string }[];
        variants: {
          id: string;
          sku: string;
          title: string;
          price: { amount: number };
        }[];
      };
      const handle = file.replace('.md', '');
      const amounts = data.variants.map((variant) => variant.price.amount);
      return makeProduct(handle, {
        title: data.title,
        brand: data.brand,
        tags: data.tags ?? [],
        collectionHandles: data.categories,
        price: usd(Math.min(...amounts)),
        variants: data.variants.map((variant) => ({
          id: variant.id,
          sku: variant.sku,
          title: variant.title,
          price: usd(variant.price.amount),
          available: true,
        })),
        images: data.images.length > 0 ? [localImage(handle)] : [],
      });
    });
  return { products, collections };
}

describe('search-index.json for the real catalog', () => {
  it('lists every product once, within the size budget, with the shape pinned', async () => {
    const { products, collections } = readRealCatalog();
    listCollections.mockResolvedValue(collections);
    listProducts.mockResolvedValue(products);
    // The names Astro gives resized files: the name, a content hash, then the extension.
    getImage.mockImplementation(async ({ src }: { src: { src: string } }) => ({
      src: `/_astro/${src.src.split('/').pop()?.replace('.webp', '')}.Dk3x9Qa1_Z1b2c3.webp`,
    }));
    const text = await (await GET(context)).text();
    const body = JSON.parse(text) as { entries: Record<string, unknown>[] };

    expect(products.length).toBeGreaterThan(0);
    expect(body.entries).toHaveLength(products.length);
    // The budget is per product: a catalog of a hundred stays near 45 KB.
    expect(Buffer.byteLength(text)).toBeLessThan(420 * products.length);
    for (const entry of body.entries) {
      expect(Object.keys(entry)).toEqual([
        'handle',
        'title',
        'brand',
        'categories',
        'tags',
        'price',
        'priceIsFrom',
        'url',
        'image',
      ]);
    }
    const titles = new Map(
      collections.map((collection) => [collection.handle, collection.title]),
    );
    expect(body.entries).toEqual(
      products.map((product) => {
        const amounts = product.variants.map((variant) => variant.price.amount);
        return {
          handle: product.handle,
          title: product.title,
          brand: product.brand || null,
          categories: product.collectionHandles.map((handle) =>
            titles.get(handle),
          ),
          tags: product.tags,
          price: shown(Math.min(...amounts)),
          priceIsFrom: new Set(amounts).size > 1,
          url: routes.product(product.handle),
          image:
            product.images.length > 0
              ? `/_astro/${product.handle}.Dk3x9Qa1_Z1b2c3.webp`
              : null,
        };
      }),
    );
  });
});
