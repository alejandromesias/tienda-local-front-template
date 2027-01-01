/**
 * The fixed names of this store, in one place: the keys of the data the site keeps in the visitor's browser, the
 * placeholder address and the project's name. A new store changes the values here and the short list in
 * docs/store-and-core.md. An existing store never changes a saved-data key: the visitor's cart and orders sit under
 * it, and a new key would open empty.
 *
 * Browser-safe: it imports only the theme key, so browser code, the build and the scripts can all read it.
 */

import { THEME_KEY } from './theme-key.ts';

// Each key starts with the store's prefix, tienda-. The keys are written out in full, not built from a prefix
// constant: the bundled browser code would then hold the bare prefix as a string of its own.

/** The cart lines (src/lib/cart.ts). */
export const CART_KEY = 'tienda-cart';

/** The recent orders sent to WhatsApp (src/lib/cart.ts). */
export const ORDERS_KEY = 'tienda-orders';

/** The single order kept before the list existed: read once, then cleared (src/lib/cart.ts). */
export const LEGACY_ORDER_KEY = 'tienda-last-order';

/** The light or dark choice, defined in theme-key.ts. The script in the head of each page reads it before the first paint. */
export { THEME_KEY };

/** Every saved-data key above. */
export const SAVED_DATA_KEYS: readonly string[] = [
  CART_KEY,
  ORDERS_KEY,
  LEGACY_ORDER_KEY,
  THEME_KEY,
];

/** The address used when SITE_URL is not set: the sitemap, robots.txt and the share tags are built from it (astro.config.mjs). */
export const SITE_PLACEHOLDER_URL = 'https://tienda.example';

/** The project's name (tooling/project.config.ts). Its worktree folder is named from it. */
export const PROJECT_NAME = 'tienda-local-template';
