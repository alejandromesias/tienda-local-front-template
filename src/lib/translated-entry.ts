/**
 * Reads a document that the site loads by name, in the language of a page: the translated file when there is
 * one, else the whole main one.
 */
import { type CollectionEntry, getCollection, getEntry } from 'astro:content';
import type { SiteLanguage } from '../store.config.ts';
import { translatedCollection } from './translations';

export interface Document<K extends 'pages' | 'settings' | 'info'> {
  /** Undefined when not even the main file exists. */
  readonly entry: CollectionEntry<K> | undefined;
  /** The path of the file read, without its extension, for messages. */
  readonly path: string;
}

export async function readDocument<K extends 'pages' | 'settings' | 'info'>(
  collection: K,
  id: string,
  lang: SiteLanguage | undefined,
): Promise<Document<K>> {
  const translated = translatedCollection(collection, lang);
  if (translated) {
    // The collection is read whole, because asking it by name for a file that is not translated logs a warning
    // each time. The name is the store's own, so the generated types do not know it.
    const entry = (await getCollection(translated as 'pages')).find(
      (file) => file.id === id,
    ) as CollectionEntry<K> | undefined;
    if (entry)
      return { entry, path: `src/content/${lang}/${collection}/${id}` };
  }
  return {
    entry: (await getEntry(collection as 'pages', id)) as
      | CollectionEntry<K>
      | undefined,
    path: `src/content/${collection}/${id}`,
  };
}
