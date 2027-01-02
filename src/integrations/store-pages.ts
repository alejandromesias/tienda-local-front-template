/**
 * Puts each page of the site at the address the store config names: every view of src/views/ is injected once per
 * language. It also refuses address words that would break the build or hide a page (`addressWordProblems`).
 * The files that are not pages, and the 404 page, stay in src/pages/; the data files the browser reads are
 * injected again under the code of each language after the first.
 */
import { readdirSync } from 'node:fs';
import type { AstroIntegration } from 'astro';
import {
  ADDRESS_WORDS,
  type AddressWords,
  MAP_ANCHOR,
  FAQ_ANCHOR,
  SEARCH_PARAM,
  SITE_LANGUAGES,
  VARIANT_PARAM,
} from '../store.config.ts';

/** One injected page: the address pattern and the view's file name in src/views/. */
export interface StorePage {
  readonly pattern: string;
  readonly view: string;
}

/** The address every page of a language starts with: `/` for the first language, `/<code>/` for another one. */
const rootOf = (language: string, languages: readonly string[]): string =>
  language === languages[0] ? '/' : `/${language}/`;

/**
 * The pages of one language, from its root and its words. The combos page has no entry: the category view
 * builds it, as a category of that name.
 */
function pagesOf(root: string, words: AddressWords): StorePage[] {
  return [
    { pattern: root, view: 'Home.astro' },
    { pattern: `${root}${words.shop}/`, view: 'Shop.astro' },
    { pattern: `${root}${words.shop}/[categoria]/`, view: 'Category.astro' },
    { pattern: `${root}${words.product}/[handle]/`, view: 'Product.astro' },
    { pattern: `${root}${words.search}/`, view: 'Search.astro' },
    { pattern: `${root}${words.about}/`, view: 'About.astro' },
    { pattern: `${root}${words.contact}/`, view: 'Contact.astro' },
    { pattern: `${root}${words.info}/[id]/`, view: 'Info.astro' },
  ];
}

/** Every page of every language, the first language's at the root. */
export function storePages<Language extends string>(
  languages: readonly Language[],
  words: Readonly<Record<Language, AddressWords>>,
): StorePage[] {
  return languages.flatMap((language) =>
    pagesOf(rootOf(language, languages), words[language]),
  );
}

/** The files of src/pages/ that hold the texts of one language, which the browser asks for. */
const DATA_FILES = ['search-index.json', 'cart-prices.json'];

/** The data files of each language after the first, under its code; the first one's are the files themselves. */
export function storeDataFiles(languages: readonly string[]) {
  return languages.slice(1).flatMap((language) =>
    DATA_FILES.map((file) => ({
      pattern: `${rootOf(language, languages)}${file}`,
      file: `${file}.ts`,
    })),
  );
}

/** One plain part of an address: no slash, space, capital or accent, and not empty. */
const PLAIN_WORD = /^[a-z0-9-]+$/;

const notPlain = (what: string, word: string): string =>
  `${what} is "${word}": use lowercase letters (a to z), digits and hyphens only, with no slash, space or accent.`;

/**
 * Why the words cannot be used, one line each; none when they can. `reserved` lists the names that src/pages/ and
 * public/ already serve at the root. A page's word may not be one of them, or a language code, unless the page sits
 * below the shop (combos). No word may be `index`, and the pages of a language need an address each. The combos
 * word must be the first language's in every other one. `fixed` lists the words that are the same in every
 * language (anchors and query words), which only need to be plain.
 */
export function addressWordProblems<Language extends string>(
  languages: readonly Language[],
  words: Readonly<Record<Language, AddressWords>>,
  reserved: readonly string[],
  fixed: Readonly<Record<string, string>> = {},
): string[] {
  const taken = new Set(reserved.map((name) => name.toLowerCase()));
  const codes = new Set<string>(languages);
  const problems = Object.entries(fixed)
    .filter(([, word]) => !PLAIN_WORD.test(word))
    .map(([name, word]) => notPlain(name, word));
  const first = words[languages[0] as Language].combos;
  for (const language of languages) {
    if (words[language].combos !== first) {
      problems.push(
        `The ${language} address word of "combos" is "${words[language].combos}": it must be "${first}", the same in every language.`,
      );
    }
    const pageAt = new Map<string, string>();
    for (const [page, word] of Object.entries(words[language]) as [
      string,
      string,
    ][]) {
      const what = `The ${language} address word of "${page}"`;
      const atRoot = page !== 'combos';
      if (!PLAIN_WORD.test(word)) problems.push(notPlain(what, word));
      else if (word === 'index')
        problems.push(
          `${what} is "index", which a web server reads as the page of the folder above.`,
        );
      else if (atRoot && codes.has(word))
        problems.push(`${what} is "${word}", which is a language code.`);
      else if (atRoot && taken.has(word))
        problems.push(
          `${what} is "${word}", which src/pages/ or public/ already serves at the root.`,
        );
      // The combos page sits below the shop, so its word cannot take the address of a page at the root.
      const path = atRoot ? word : `${words[language].shop}/${word}`;
      const other = pageAt.get(path);
      if (other === undefined) pageAt.set(path, page);
      else
        problems.push(
          `The ${language} pages "${other}" and "${page}" have the same address word, "${word}".`,
        );
    }
  }
  return problems;
}

/**
 * The names a folder serves at the root: its files and its folders that hold something, and a page or endpoint
 * also without its extension.
 */
export function rootNames(folder: URL): string[] {
  return readdirSync(folder, { withFileTypes: true })
    .filter(
      (entry) =>
        !entry.isDirectory() ||
        readdirSync(new URL(`${entry.name}/`, folder)).length > 0,
    )
    .flatMap(({ name }) => [name, name.replace(/\.(astro|ts)$/, '')]);
}

/** The integration astro.config.mjs adds. */
export function storePagesIntegration(): AstroIntegration {
  return {
    name: 'store-pages',
    hooks: {
      'astro:config:setup': ({ config, injectRoute, addWatchFile }) => {
        // The dev server reads the words once, so a change in them restarts it.
        addWatchFile(new URL('store.config.ts', config.srcDir));
        const problems = addressWordProblems(
          SITE_LANGUAGES,
          ADDRESS_WORDS,
          [
            ...rootNames(new URL('pages/', config.srcDir)),
            ...rootNames(config.publicDir),
          ],
          { MAP_ANCHOR, FAQ_ANCHOR, SEARCH_PARAM, VARIANT_PARAM },
        );
        if (problems.length > 0) {
          throw new Error(
            `src/store.config.ts has address words the site cannot use:\n${problems.join('\n')}`,
          );
        }
        for (const { pattern, view } of storePages(
          SITE_LANGUAGES,
          ADDRESS_WORDS,
        )) {
          injectRoute({
            pattern,
            entrypoint: new URL(`views/${view}`, config.srcDir),
          });
        }
        for (const { pattern, file } of storeDataFiles(SITE_LANGUAGES)) {
          injectRoute({
            pattern,
            entrypoint: new URL(`pages/${file}`, config.srcDir),
          });
        }
      },
    },
  };
}
