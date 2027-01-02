/**
 * The lookup of what the store registers for another language (src/store.translations.ts). Without a language,
 * or for one that registers nothing, the answers are those of the first language (src/lib/content-defaults.ts).
 */
import type { SiteLanguage } from '../store.config.ts';
import { TRANSLATIONS } from '../store.translations';
import {
  BUY_TEXT_DEFAULTS,
  CART_TEXT_DEFAULTS,
  TEXT_DEFAULTS,
} from './content-defaults';
import { isRecord } from './text';
import type { TextDefaults, TranslatedKind } from './translation-types';

/** The name of the collection that holds the language's translations of a kind; undefined when it has none. */
export function translatedCollection(
  kind: TranslatedKind,
  lang: SiteLanguage | undefined,
): string | undefined {
  return lang && TRANSLATIONS[lang]?.collections[kind];
}

/** The default texts of the language. */
export function textDefaults(lang?: SiteLanguage): TextDefaults {
  return (
    (lang && TRANSLATIONS[lang]?.textDefaults) || {
      cart: CART_TEXT_DEFAULTS,
      buy: BUY_TEXT_DEFAULTS,
      settings: TEXT_DEFAULTS.settings,
      pages: TEXT_DEFAULTS.pages,
    }
  );
}

/** `data` with each default it leaves out, group by group. */
function filledWith(defaults: unknown, data: unknown): unknown {
  if (data === undefined) return defaults;
  if (!isRecord(defaults) || !isRecord(data)) return data;
  const added = Object.entries(defaults).map(
    ([key, value]) =>
      [
        key,
        filledWith(value, Object.hasOwn(data, key) ? data[key] : undefined),
      ] as const,
  );
  return { ...data, ...Object.fromEntries(added) };
}

/** The entry of a table under a name read from a file; nothing for any other name. */
function entryOf(table: object, name: unknown): object {
  return typeof name === 'string' && Object.hasOwn(table, name)
    ? (table as Record<string, object>)[name]
    : {};
}

/**
 * The raw data of a translated settings or page file with the language's default texts for what it leaves out.
 * The schemas are those of the main files, whose own defaults are in the first language, so these go in first.
 */
export function withTextDefaults(
  collection: 'settings' | 'pages',
  data: unknown,
  lang: SiteLanguage,
): unknown {
  if (!isRecord(data)) return data;
  const texts = textDefaults(lang);
  const name = collection === 'settings' ? data.kind : data.template;
  // The texts added after the first launch are kept apart, for the file that also takes them.
  const extra =
    collection === 'settings' && name === 'cart'
      ? texts.cart
      : collection === 'pages' && name === 'product'
        ? texts.buy
        : {};
  return filledWith({ ...extra, ...entryOf(texts[collection], name) }, data);
}
