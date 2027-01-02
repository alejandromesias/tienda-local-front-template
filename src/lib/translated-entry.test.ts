import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SiteLanguage } from '../store.config.ts';
import { readDocument } from './translated-entry';

const { getEntry, getCollection } = vi.hoisted(() => ({
  getEntry: vi.fn(),
  getCollection: vi.fn(),
}));
vi.mock('astro:content', () => ({ getEntry, getCollection }));
vi.mock('./translations', () => ({
  translatedCollection: (kind: string, lang: string | undefined) =>
    lang === 'xx' ? `${kind}Xx` : undefined,
}));

const xx = 'xx' as SiteLanguage;

beforeEach(() => {
  getEntry.mockReset();
  getEntry.mockImplementation(async (collection: string, id: string) =>
    ['about', 'search'].includes(id) ? { id, from: collection } : undefined,
  );
  getCollection.mockReset();
  getCollection.mockImplementation(async (collection: string) => [
    { id: 'about', from: collection },
  ]);
});

describe('readDocument', () => {
  it('reads the translated file when there is one', async () => {
    expect(await readDocument('pages', 'about', xx)).toEqual({
      entry: { id: 'about', from: 'pagesXx' },
      path: 'src/content/xx/pages/about',
    });
  });

  it('reads the whole main file when there is no translation', async () => {
    expect(await readDocument('pages', 'search', xx)).toEqual({
      entry: { id: 'search', from: 'pages' },
      path: 'src/content/pages/search',
    });
  });

  it('reads only the main file for a language that translates nothing', async () => {
    await readDocument('pages', 'about', undefined);

    expect(getEntry.mock.calls).toEqual([['pages', 'about']]);
    expect(getCollection).not.toHaveBeenCalled();
  });

  it('names the main file when it does not exist', async () => {
    expect(await readDocument('settings', 'site', undefined)).toEqual({
      entry: undefined,
      path: 'src/content/settings/site',
    });
  });
});
