// The CMS settings write the page addresses out, since a JSON file cannot import the store config. A store that
// changes an address word changes them there too: this test names what no longer agrees.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { routes } from './routes';

interface CmsSettings {
  readonly collections: Record<string, { permalink?: string }>;
  readonly pages: Record<string, string>;
  readonly reload: string[];
}

const cms = (): CmsSettings =>
  JSON.parse(
    readFileSync(new URL('../../anangke.json', import.meta.url), 'utf8'),
  ) as CmsSettings;

/** The address with the CMS's placeholder for the file name, which an address would encode. */
const permalink = (address: (handle: string) => string): string =>
  address('FILE').replace('FILE', '{id}');

describe('anangke.json', () => {
  it('names the document of each page at the address of the page', () => {
    expect(cms().pages).toEqual({
      [routes.home()]: 'pages/home',
      [routes.shop()]: 'pages/collection',
      [routes.combos()]: 'pages/collection',
      [routes.search()]: 'pages/search',
      [routes.about()]: 'pages/about',
      [routes.contact()]: 'pages/contacts',
    });
  });

  it('gives each collection with pages the address of one', () => {
    const permalinks = Object.fromEntries(
      Object.entries(cms().collections).flatMap(([name, collection]) =>
        collection.permalink === undefined
          ? []
          : [[name, collection.permalink]],
      ),
    );

    expect(permalinks).toEqual({
      products: permalink(routes.product),
      categories: permalink(routes.category),
      info: permalink(routes.info),
    });
  });

  it('reloads the search page', () => {
    expect(cms().reload).toEqual([routes.search()]);
  });
});
