/** What a store registers for a language of its site beside the first one (src/store.translations.ts). */
import type { SiteLanguage } from '../store.config.ts';
import type {
  BUY_TEXT_DEFAULTS,
  CART_TEXT_DEFAULTS,
  TEXT_DEFAULTS,
} from './content-defaults';

/** The same groups and keys, each with a text of its own. */
type Texts<T> = {
  readonly [K in keyof T]: T[K] extends string ? string : Texts<T[K]>;
};

type Settings = typeof TEXT_DEFAULTS.settings;
type Pages = typeof TEXT_DEFAULTS.pages;

/** Every default text of src/lib/content-defaults.ts. Its switches are not texts and stay the same. */
export interface TextDefaults {
  readonly cart: Texts<typeof CART_TEXT_DEFAULTS>;
  readonly buy: Texts<typeof BUY_TEXT_DEFAULTS>;
  readonly settings: Texts<Omit<Settings, 'analytics'>>;
  readonly pages: Texts<
    Omit<Pages, 'product'> & {
      product: Omit<Pages['product'], 'mobileBar' | 'imageZoom'>;
    }
  >;
}

/** The collections that can be translated, each named after the main one. */
export type TranslatedKind =
  | 'products'
  | 'categories'
  | 'pages'
  | 'settings'
  | 'info';

interface Translation {
  /** The name of the content collection of each translated kind; its files are in src/content/<code>/<kind>/. */
  readonly collections: Readonly<Partial<Record<TranslatedKind, string>>>;
  readonly textDefaults: TextDefaults;
}

export type Translations = Readonly<Partial<Record<SiteLanguage, Translation>>>;
