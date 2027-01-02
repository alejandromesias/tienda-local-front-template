import { describe, expect, it, vi } from 'vitest';
import type * as config from '../store.config.ts';
import { translationCollections } from './translation-collections';

const registered = vi.hoisted(() => ({
  TRANSLATIONS: {} as Record<string, { collections: Record<string, string> }>,
}));
vi.mock('../store.translations', () => registered);
vi.mock('../store.config.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof config>()),
  ...(await import('../../test/core-values')).CORE_VALUES,
  SITE_LANGUAGES: ['es', 'xx'],
}));
vi.mock('astro:content', () => ({
  defineCollection: (collection: object) => collection,
  reference: () => undefined,
}));
vi.mock('astro/loaders', () => ({ glob: (options: object) => ({ options }) }));

interface Declared {
  loader: { options: object };
  schema: unknown;
}

const declared = () =>
  translationCollections('es') as unknown as Record<string, Declared>;

describe('translationCollections', () => {
  it('declares none while nothing is registered', () => {
    registered.TRANSLATIONS = {};

    expect(declared()).toEqual({});
  });

  it('declares each registered collection over the folder of its language and kind', () => {
    registered.TRANSLATIONS = {
      xx: {
        collections: {
          products: 'productsXx',
          categories: 'categoriesXx',
          pages: 'pagesXx',
          settings: 'settingsXx',
          info: 'infoXx',
        },
      },
    };

    expect(
      Object.entries(declared()).map(([name, { loader }]) => [
        name,
        loader.options,
      ]),
    ).toEqual([
      ['productsXx', { pattern: '**/*.md', base: './src/content/xx/products' }],
      [
        'categoriesXx',
        {
          pattern: '**/*.{yaml,yml,json}',
          base: './src/content/xx/categories',
        },
      ],
      [
        'pagesXx',
        { pattern: '*.{yaml,yml,json}', base: './src/content/xx/pages' },
      ],
      [
        'settingsXx',
        { pattern: '*.{yaml,yml}', base: './src/content/xx/settings' },
      ],
      ['infoXx', { pattern: '*.md', base: './src/content/xx/info' }],
    ]);
  });
});
