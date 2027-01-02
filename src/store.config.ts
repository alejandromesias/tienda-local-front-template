/**
 * The store's own values, in one file: what is neither look nor text an editor writes. A new store changes the
 * values here (docs/store-and-core.md lists the few files that cannot import it). Code constants, not CMS fields:
 * editors should not change them.
 *
 * Plain data with no imports, so browser code, the build and the scripts can all read it. Each value is an export
 * of its own, so a script of the page carries only the values it uses.
 */

/** The project's name (tooling/project.config.ts). Its worktree folder is named from it. */
export const PROJECT_NAME = 'tienda-local-template';

/** The address used when SITE_URL is not set: the sitemap, robots.txt and the share tags are built from it (astro.config.mjs). */
export const SITE_PLACEHOLDER_URL = 'https://tienda.example';

// The keys of the data the site keeps in the visitor's browser. An existing store never changes one: the visitor's
// cart and orders sit under it, and a new key would open empty. template.json records the four keys.
//
// Each key starts with the store's own prefix. The keys are written out in full, not built from a prefix
// constant: the bundled browser code would then hold the bare prefix as a string of its own.

/** The cart lines (src/lib/cart.ts). */
export const CART_KEY = 'tienda-cart';

/** The recent orders sent to WhatsApp (src/lib/cart.ts). */
export const ORDERS_KEY = 'tienda-orders';

/** The single order kept before the list existed: read once, then cleared (src/lib/cart.ts). */
export const LEGACY_ORDER_KEY = 'tienda-last-order';

/** The light or dark choice. The script in the head of each page reads it before the first paint. */
export const THEME_KEY = 'tienda-theme';

// The languages of the site.

/**
 * The language at the root of the site, as a BCP 47 language tag. It is the value of the `lang` attribute of the
 * page and the locale of case mapping and sorting of names, so accents sort as Spanish does.
 */
export const ROOT_LANGUAGE = 'es';

/** Every language of the site, the root one first. Another one has its pages under its own code: /en/. */
export const SITE_LANGUAGES = [ROOT_LANGUAGE] as const;

export type SiteLanguage = (typeof SITE_LANGUAGES)[number];

// The market the store sells in: the country, the currency, how prices and the local phone number are written.

/** The site's region, as an ISO 3166 country code (Ecuador). */
export const REGION = 'EC';

/** The currency of every price, as an ISO 4217 code. */
export const CURRENCY = 'USD';

/** The sign written before an amount in copy and on the cards: "$" for dollars. */
export const CURRENCY_SIGN = '$';

/**
 * The locale prices are written in. It is deliberately not the site's own: `en-US` gives "$1,234.50",
 * where `es-EC` would give "$1.234,50", and the store's prices read the first way.
 */
export const MONEY_LOCALE = 'en-US';

/** The country calling code that starts a phone number written for WhatsApp (Ecuador: 593). */
export const PHONE_CODE = '593';

/** How many digits follow the country code in a local number (Ecuador: 9). */
export const PHONE_LOCAL_DIGITS = 9;

/** What a local number starts with in place of the country code (Ecuador: 0). */
export const PHONE_TRUNK = '0';

// The words of the page addresses. A word is one plain part of an address: lowercase letters, digits and hyphens.
// The build refuses any other, and two pages at one address (src/integrations/store-pages.ts). The links written in
// src/content/ and the addresses of anangke.json do not follow by themselves: the build and a test name them.

/** The word of each page's address, in one language. */
export interface AddressWords {
  /** /tienda/, and each category below it. */
  readonly shop: string;
  /** /producto/<handle>/. */
  readonly product: string;
  /** The combos page, below the shop: /tienda/combos/. */
  readonly combos: string;
  /** /buscar/. */
  readonly search: string;
  /** /nosotros/. */
  readonly about: string;
  /** /contacto/. */
  readonly contact: string;
  /** /info/<file name>/: the information pages, under their own word so that none takes another page's address. */
  readonly info: string;
}

export const ADDRESS_WORDS: Readonly<Record<SiteLanguage, AddressWords>> = {
  es: {
    shop: 'tienda',
    product: 'producto',
    combos: 'combos',
    search: 'buscar',
    about: 'nosotros',
    contact: 'contacto',
    info: 'info',
  },
};

/** The id of the map section on the contact page: /contacto/#mapa. */
export const MAP_ANCHOR = 'mapa';

/** The anchor of the questions section of the home page: /#preguntas. The section in the content has the same name. */
export const FAQ_ANCHOR = 'preguntas';

/** The query parameter of the search page address that carries the search text: /buscar/?q=proteina. */
export const SEARCH_PARAM = 'q';

/** The query parameter of a product page address that names the variant it opens with: /producto/x/?sabor=id. */
export const VARIANT_PARAM = 'sabor';

// What the build uses when no environment variable says otherwise (src/lib/commerce/env.ts).

/** The catalog: `content`, the files of this repository, or the name of a source in src/lib/commerce/sources.ts. */
export const DEFAULT_CATALOG: string = 'content';

/** The checkout, for a catalog that has none of its own: `whatsapp` or `none`. */
export const DEFAULT_CHECKOUT: 'whatsapp' | 'none' = 'whatsapp';
