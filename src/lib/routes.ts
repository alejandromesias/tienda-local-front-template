/**
 * The addresses of the site's pages, in one module. Paths end with a slash. A handle is
 * encoded as a single path segment, so a handle cannot point at another page. The words of the
 * addresses are in src/store.config.ts.
 *
 * Each language of the site has its own addresses (`routesFor`), the first one's at the root and another's
 * under its code (/xx/). The language of a page is read from its address alone (`langOf`).
 */
import {
  ADDRESS_WORDS,
  FAQ_ANCHOR,
  MAP_ANCHOR,
  ROOT_LANGUAGE,
  SEARCH_PARAM,
  SITE_LANGUAGES,
  type SiteLanguage,
  VARIANT_PARAM,
} from '../store.config.ts';

/**
 * The path segment of the combos page: /tienda/combos/. The same in every language: the list of the pages to
 * build is made once, without knowing the language it is made for.
 */
export const COMBOS_SEGMENT = ADDRESS_WORDS[ROOT_LANGUAGE].combos;

/**
 * The id of the map section on the contact page. The section, the footer's address link and the
 * contact card's address link all take it from here, so the link and its target cannot drift apart.
 */
export const CONTACT_MAP_ANCHOR = MAP_ANCHOR;

export { SEARCH_PARAM, VARIANT_PARAM };

const segment = (handle: string) => encodeURIComponent(handle);

/**
 * The category handles that would take the combos address. A category is a page at /tienda/<handle>/,
 * so a handle equal to the combos segment would build the same page twice. The comparison ignores
 * case, because some static hosts serve /Combos/ and /combos/ alike. Empty when no handle collides.
 */
export function comboSegmentCollisions(handles: readonly string[]): string[] {
  return handles.filter((handle) => handle.toLowerCase() === COMBOS_SEGMENT);
}

/**
 * The language of the page at `path`: the one whose code is the whole first part of the path, else the first of
 * the site (/tienda/xx/ and /xxl/ are in the first). It reads the address only, which the build, a preview of
 * unsaved changes and the browser all have.
 */
export function langOf(path: string): SiteLanguage {
  const first = path.split(/[/?#]/)[1];
  return (
    SITE_LANGUAGES.slice(1).find((lang) => lang === first) ?? ROOT_LANGUAGE
  );
}

/** The address every page of a language starts with. */
export function rootOf(lang: SiteLanguage): string {
  return lang === ROOT_LANGUAGE ? '/' : `/${lang}/`;
}

/** The addresses of the pages in one language. */
export function routesFor(lang: SiteLanguage = ROOT_LANGUAGE) {
  const words = ADDRESS_WORDS[lang];
  const home = rootOf(lang);
  const shop = `${home}${words.shop}/`;
  const contact = `${home}${words.contact}/`;
  const search = `${home}${words.search}/`;
  return {
    home: () => home,
    shop: () => shop,
    category: (handle: string) => `${shop}${segment(handle)}/`,
    combos: () => `${shop}${COMBOS_SEGMENT}/`,
    /** A product's page. With a variant id, the page opens with that variant chosen. */
    product: (handle: string, variantId?: string) => {
      const path = `${home}${words.product}/${segment(handle)}/`;
      return variantId === undefined || variantId === ''
        ? path
        : `${path}?${VARIANT_PARAM}=${encodeURIComponent(variantId)}`;
    },
    /**
     * The search results page. With a text, the text is encoded, so it cannot add parameters or end the
     * address; with none (or an empty one), the page alone.
     */
    search: (query?: string) =>
      query === undefined || query === ''
        ? search
        : `${search}?${SEARCH_PARAM}=${encodeURIComponent(query)}`,
    /** An information page, under its own prefix so it can never take the address of another page. */
    info: (id: string) => `${home}${words.info}/${segment(id)}/`,
    about: () => `${home}${words.about}/`,
    contact: () => contact,
    /** The map section on the contact page. */
    contactMap: () => `${contact}#${CONTACT_MAP_ANCHOR}`,
    /** The questions section on the home page. */
    faq: () => `${home}#${FAQ_ANCHOR}`,
    /** The JSON file of the product search. It is a file, so unlike the pages it has no trailing slash. */
    searchIndex: () => `${home}search-index.json`,
    /** The JSON file of today's prices and stock, which the cart checks its lines against. */
    cartPrices: () => `${home}cart-prices.json`,
  };
}

/** The addresses in the first language. */
export const routes = routesFor();

/** The part of an address before its query and fragment: `/tienda/?q=1` is `/tienda/`, `/contacto#mapa` is `/contacto`. */
export function pathOfAddress(href: string): string {
  return href.split(/[?#]/, 1)[0] ?? '';
}

/**
 * Whether a path is a file rather than a page: its last part has a dot, as `/search-index.json` or an image
 * the build copies to `/_astro/`. A file is never given a final slash.
 */
export function isFilePath(path: string): boolean {
  return path.slice(path.lastIndexOf('/') + 1).includes('.');
}

/**
 * The address with the final slash that the build writes a page with: `/contacto` is `/contacto/`, and a query
 * or a fragment stays after it (`/tienda/proteinas?orden=precio` is `/tienda/proteinas/?orden=precio`). A file
 * (`isFilePath`) is kept as written, and so is anything that is not a path of the site, such as a full https://
 * address.
 */
export function withFinalSlash(href: string): string {
  const path = pathOfAddress(href);
  if (
    !path.startsWith('/') ||
    path.startsWith('//') ||
    path.endsWith('/') ||
    isFilePath(path)
  ) {
    return href;
  }
  return `${path}/${href.slice(path.length)}`;
}

/** The address of the page an address names: its path with the final slash, without its query or fragment. */
export function pageOfAddress(href: string): string {
  return withFinalSlash(pathOfAddress(href));
}

/**
 * The nav link that the page at `path` is under, among the link addresses `hrefs`. A link covers its
 * own address, the pages below it and its section. With two matches the longer address wins, so the
 * combos page is under Combos, not Tienda. Undefined when no link covers the page.
 */
export function currentNavHref(
  path: string,
  hrefs: readonly string[],
): string | undefined {
  const lang = langOf(path);
  const own = routesFor(lang);
  // A product page is part of the shop, though its address is not below the shop's.
  const products = `${own.home()}${ADDRESS_WORDS[lang].product}/`;
  let current: string | undefined;
  for (const href of hrefs) {
    const prefixes = href === own.shop() ? [href, products] : [href];
    // The home page is not a section: its address starts every other one of its language.
    const covers = prefixes.some(
      (prefix) =>
        path === prefix ||
        (prefix !== '/' && prefix !== own.home() && path.startsWith(prefix)),
    );
    if (covers && (current === undefined || href.length > current.length)) {
      current = href;
    }
  }
  return current;
}
