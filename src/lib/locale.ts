/**
 * The market the store sells in: the language, the country, the currency, how prices and the local phone
 * number are written. The values are in src/store.config.ts; a store in another market changes them there.
 * Pure and browser-safe, so client scripts and server code read the same values.
 */
import { REGION, ROOT_LANGUAGE } from '../store.config.ts';

export {
  CURRENCY,
  CURRENCY_SIGN,
  MONEY_LOCALE,
  PHONE_CODE,
  PHONE_LOCAL_DIGITS,
  PHONE_TRUNK,
  REGION,
} from '../store.config.ts';

/** The site's language (the root one), as a BCP 47 language tag. */
export const LANGUAGE = ROOT_LANGUAGE;

/** The Open Graph locale, language and region joined with an underscore: "es_EC". */
export const OG_LOCALE = `${LANGUAGE}_${REGION}`;

/** The locale of times and dates the visitor reads, language and region joined with a hyphen: "es-EC". */
export const TIME_LOCALE = `${LANGUAGE}-${REGION}`;
