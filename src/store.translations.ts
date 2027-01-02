/**
 * What the store registers for the languages of SITE_LANGUAGES (src/store.config.ts). For each one beside the
 * first: the content collections that hold its translations, and its default texts (docs/store-and-core.md,
 * "Another language"). For a first language that is not Spanish: its default texts ("Another market"). Nothing
 * here: this store is in Spanish only.
 */
import type { Translations } from './lib/translation-types';

export const TRANSLATIONS: Translations = {};
