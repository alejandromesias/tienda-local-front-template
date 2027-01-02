// A made-up store's pages and settings (test/fixtures/content/), read as the build reads a store's own: each file
// parsed with its schema, so the defaults of the fields left out come in. A core test gives this to `astro:content`
// and so needs nothing of the store in place.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'astro/zod';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { pagesSchema } from '../../src/lib/pages/schema';
import { settingsSchema } from '../../src/lib/settings/schema';

export type FixtureCollection = 'pages' | 'settings';

/** The data of one file, as written. */
export function fixtureFile(
  collection: FixtureCollection,
  id: string,
): unknown {
  const path = fileURLToPath(
    new URL(`content/${collection}/${id}.yaml`, import.meta.url),
  );
  return load(readFileSync(path, 'utf8').replace(/\r\n/g, '\n'));
}

/** One document as `getEntry` gives it, or undefined when there is no such file. */
export function fixtureEntry(
  collection: string,
  id: string,
): { id: string; data: unknown } | undefined {
  if (collection !== 'pages' && collection !== 'settings') return undefined;
  const path = new URL(`content/${collection}/${id}.yaml`, import.meta.url);
  if (!existsSync(fileURLToPath(path))) return undefined;
  const schema =
    collection === 'pages'
      ? pagesSchema(() => z.string(), 'es')
      : settingsSchema('es');
  return { id, data: schema.parse(fixtureFile(collection, id)) };
}
