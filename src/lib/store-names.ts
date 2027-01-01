/**
 * The fixed names of this store: the keys of the data the site keeps in the visitor's browser, the placeholder
 * address and the project's name. The values are in src/store.config.ts. An existing store never changes a
 * saved-data key: the visitor's cart and orders sit under it, and a new key would open empty.
 *
 * Browser-safe: it imports only the theme key and the store config, so browser code, the build and the scripts
 * can all read it.
 */

import { CART_KEY, LEGACY_ORDER_KEY, ORDERS_KEY } from '../store.config.ts';
import { THEME_KEY } from './theme-key.ts';

export {
  PROJECT_NAME,
  SITE_PLACEHOLDER_URL,
} from '../store.config.ts';

/** The light or dark choice, exported by theme-key.ts. The script in the head of each page reads it before the first paint. */
export { CART_KEY, LEGACY_ORDER_KEY, ORDERS_KEY, THEME_KEY };

/** Every saved-data key above. */
export const SAVED_DATA_KEYS: readonly string[] = [
  CART_KEY,
  ORDERS_KEY,
  LEGACY_ORDER_KEY,
  THEME_KEY,
];
