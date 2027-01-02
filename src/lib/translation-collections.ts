/**
 * The content collections of the translations a store registers (src/store.translations.ts), for
 * src/content.config.ts. Each one has the name the store gives it and reads the files of
 * src/content/<code>/<kind>/, which have the names of the main files they translate.
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { SITE_LANGUAGES, type SiteLanguage } from '../store.config.ts';
import { TRANSLATIONS } from '../store.translations';
import { translationSchemas } from './commerce/translation-schema';
import type { Language } from './content-text';
import {
  OPTIONAL_SETTINGS_DOCUMENTS,
  PAGE_DOCUMENTS,
  REQUIRED_SETTINGS_DOCUMENTS,
  withFixedSet,
} from './fixed-set-loader';
import { infoSchema } from './info/schema';
import { pagesSchema } from './pages/schema';
import type { CatalogRefs } from './pages/schemas/sections';
import { settingsSchema } from './settings/schema';
import type { TranslatedKind } from './translation-types';
import { withTextDefaults } from './translations';

/** How each kind of one language's collections is declared. */
function declarationsOf(
  lang: SiteLanguage,
  language: Language,
  pageLinks: CatalogRefs | undefined,
) {
  const folder = (kind: TranslatedKind) => `src/content/${lang}/${kind}`;
  const files = (kind: TranslatedKind, pattern: string) =>
    glob({ pattern, base: `./${folder(kind)}` });
  /** The files of a fixed set: one outside it fails the build, as among the main files. */
  const fixedSet = (
    kind: 'pages' | 'settings',
    name: string,
    pattern: string,
    allowed: readonly string[],
  ) =>
    withFixedSet(files(kind, pattern), {
      collection: name,
      folder: folder(kind),
      allowed,
    });
  const catalog = translationSchemas(language);

  return {
    products: () =>
      defineCollection({
        loader: files('products', '**/*.md'),
        schema: catalog.product,
      }),
    categories: () =>
      defineCollection({
        loader: files('categories', '**/*.{yaml,yml,json}'),
        schema: catalog.category,
      }),
    pages: (name: string) =>
      defineCollection({
        loader: fixedSet('pages', name, '*.{yaml,yml,json}', PAGE_DOCUMENTS),
        schema: ({ image }) =>
          z.preprocess(
            (data) => withTextDefaults('pages', data, lang),
            pagesSchema(image, language, pageLinks),
          ),
      }),
    settings: (name: string) =>
      defineCollection({
        loader: fixedSet('settings', name, '*.{yaml,yml}', [
          ...REQUIRED_SETTINGS_DOCUMENTS,
          ...OPTIONAL_SETTINGS_DOCUMENTS,
        ]),
        schema: z.preprocess(
          (data) => withTextDefaults('settings', data, lang),
          settingsSchema(language),
        ),
      }),
    info: () =>
      defineCollection({
        loader: files('info', '*.md'),
        schema: infoSchema(language),
      }),
  } satisfies Record<TranslatedKind, (name: string) => unknown>;
}

/**
 * The declarations, by collection name; none while nothing is registered. The type names none of them, so the
 * generated content types are those of the main collections alone.
 */
export function translationCollections(
  language: Language,
  pageLinks?: CatalogRefs,
): Record<never, never> {
  return Object.fromEntries(
    SITE_LANGUAGES.flatMap((lang) => {
      const names = TRANSLATIONS[lang]?.collections ?? {};
      const declare = declarationsOf(lang, language, pageLinks);
      return Object.entries(names).map(
        ([kind, name]) =>
          [name, declare[kind as TranslatedKind](name)] as const,
      );
    }),
  );
}
