// The CMS settings write the page addresses out, since a JSON file cannot import the store config. A store that
// changes an address word changes them there too: this test names what no longer agrees.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SITE_LANGUAGES, type SiteLanguage } from '../store.config.ts';
import { routesFor } from './routes';
import { translatedCollection } from './translations';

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

/** The collection a language keeps a kind in: the main one for the first language, its own for another, if it has one. */
const collectionOf = (
  kind: 'pages' | 'products' | 'categories' | 'info',
  lang: SiteLanguage,
): string | undefined =>
  lang === SITE_LANGUAGES[0] ? kind : translatedCollection(kind, lang);

/** The entries each language adds, in one object; a kind it does not translate adds none. */
const ofEveryLanguage = (
  entriesOf: (lang: SiteLanguage) => [string | undefined, string][],
): Record<string, string> =>
  Object.fromEntries(
    SITE_LANGUAGES.flatMap(entriesOf).filter(([key]) => key !== undefined),
  );

describe('anangke.json', () => {
  it('names the document of each page at the address of the page', () => {
    const pages = ofEveryLanguage((lang) => {
      const routes = routesFor(lang);
      const collection = collectionOf('pages', lang);
      if (!collection) return [];
      return [
        [routes.home(), `${collection}/home`],
        [routes.shop(), `${collection}/collection`],
        [routes.combos(), `${collection}/collection`],
        [routes.search(), `${collection}/search`],
        [routes.about(), `${collection}/about`],
        [routes.contact(), `${collection}/contacts`],
      ];
    });

    expect(cms().pages).toEqual(pages);
  });

  it('gives each collection with pages the address of one', () => {
    const permalinks = Object.fromEntries(
      Object.entries(cms().collections).flatMap(([name, collection]) =>
        collection.permalink === undefined
          ? []
          : [[name, collection.permalink]],
      ),
    );

    expect(permalinks).toEqual(
      ofEveryLanguage((lang) => {
        const routes = routesFor(lang);
        return [
          [collectionOf('products', lang), permalink(routes.product)],
          [collectionOf('categories', lang), permalink(routes.category)],
          [collectionOf('info', lang), permalink(routes.info)],
        ];
      }),
    );
  });

  it('reloads the search page of each language', () => {
    expect(cms().reload).toEqual(
      SITE_LANGUAGES.map((lang) => routesFor(lang).search()),
    );
  });
});
