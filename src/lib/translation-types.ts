/** What a store registers for a language of its site (src/store.translations.ts). */
import type { SiteLanguage } from '../store.config.ts';
import type {
  SPANISH_BUY_TEXTS,
  SPANISH_CART_TEXTS,
  SPANISH_TEXTS,
} from './spanish-texts';

/** The same groups and keys, each with a text of its own. */
type Texts<T> = {
  readonly [K in keyof T]: T[K] extends string ? string : Texts<T[K]>;
};

type Settings = typeof SPANISH_TEXTS.settings;
type Pages = typeof SPANISH_TEXTS.pages;

/** Every default text of src/lib/spanish-texts.ts. Its switches are not texts and stay the same. */
export interface TextDefaults {
  readonly cart: Texts<typeof SPANISH_CART_TEXTS>;
  readonly buy: Texts<typeof SPANISH_BUY_TEXTS>;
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
  /** The name of the content collection of each translated kind; its files are in src/content/<code>/<kind>/. None for the first language. */
  readonly collections: Readonly<Partial<Record<TranslatedKind, string>>>;
  readonly textDefaults: TextDefaults;
}

export type Translations = Readonly<Partial<Record<SiteLanguage, Translation>>>;
