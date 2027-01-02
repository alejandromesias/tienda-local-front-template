/**
 * The defaults of texts and switches that a store's files may leave out: the schema of each field reads its
 * default from here when the file has no value. The texts are those the store registers for its first language
 * (src/store.translations.ts), else the core's Spanish ones. The switches are the core's in every language.
 *
 * A value the file writes always wins. Most of these fields are hidden in the CMS (`uiHints` in anangke.json),
 * so an editor does not see them; a developer who wants another value writes it in the file.
 */
import { ROOT_LANGUAGE } from '../store.config.ts';
import { TRANSLATIONS } from '../store.translations';
import {
  SPANISH_BUY_TEXTS,
  SPANISH_CART_TEXTS,
  SPANISH_TEXTS,
} from './spanish-texts';

const own = TRANSLATIONS[ROOT_LANGUAGE]?.textDefaults;
const { analytics } = SPANISH_TEXTS.settings;
const { mobileBar, imageZoom } = SPANISH_TEXTS.pages.product;

/** Cart texts added after the first launch. The cart schema and the cart layout both fall back to these. */
export const CART_TEXT_DEFAULTS = own?.cart ?? SPANISH_CART_TEXTS;

/** Texts of the short buy bar and of the question asked before ordering one product with a filled cart. */
export const BUY_TEXT_DEFAULTS = own?.buy ?? SPANISH_BUY_TEXTS;

const settings = own?.settings ?? SPANISH_TEXTS.settings;
const pages = own?.pages ?? SPANISH_TEXTS.pages;

/** The grouped defaults: settings files by their name, pages by their template. */
export const TEXT_DEFAULTS = {
  settings: { ...settings, analytics },
  pages: { ...pages, product: { ...pages.product, mobileBar, imageZoom } },
};

/** The name of a small photo's button, for a file without it and for content parsed before the field existed. */
export const PHOTO_BUTTON_LABEL = TEXT_DEFAULTS.pages.product.photoButtonLabel;
