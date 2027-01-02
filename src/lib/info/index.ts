/**
 * The information pages: the `info` collection (src/content/info/, see ./schema.ts), with the store's values
 * filled into the title, the summary and the search-engine texts. The text of a page is left as written.
 */
import { type CollectionEntry, getCollection, getEntry } from 'astro:content';
import type { SiteLanguage } from '../../store.config.ts';
import { checkStoreValueTexts, fillStore, getStoreValues } from '../settings';
import { readDocument } from '../translated-entry';
import { byPageOrder } from './list';

export interface InfoPage {
  readonly id: string;
  /** May hold *emphasized* words. */
  readonly title: string;
  readonly summary: string;
  /** The search-engine texts the file sets; an empty text when it sets none. */
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly draft: boolean;
  readonly order?: number;
  /** The rendered text of the page, for the link checks. */
  readonly html: string;
  /** The collection entry, for render(). */
  readonly entry: CollectionEntry<'info'>;
}

/**
 * The page of a main file, in a language. The texts come from its translation when there is one; whether it is
 * hidden and its place in the order always come from the main file, so every language has the same pages.
 */
async function pageOf(
  main: CollectionEntry<'info'>,
  lang: SiteLanguage | undefined,
): Promise<InfoPage> {
  // The main file is already read, so it is read again only for a translation.
  const translated = lang
    ? await readDocument('info', main.id, lang)
    : undefined;
  const entry = translated?.entry ?? main;
  const path = translated?.entry
    ? translated.path
    : `src/content/info/${main.id}`;
  await checkStoreValueTexts(`${path}.md`, entry.data, lang);
  const values = await getStoreValues(lang);
  const { title, summary, meta } = entry.data;
  const { draft, order } = main.data;
  return {
    id: main.id,
    title: fillStore(title, values),
    summary: fillStore(summary, values),
    seoTitle: fillStore(meta.title ?? '', values),
    seoDescription: fillStore(meta.description ?? '', values),
    draft,
    order,
    html: entry.rendered?.html ?? '',
    entry,
  };
}

/** Every information page, the hidden ones too, in their order. */
export async function listInfoPages(lang?: SiteLanguage): Promise<InfoPage[]> {
  const pages = await Promise.all(
    (await getCollection('info')).map((entry) => pageOf(entry, lang)),
  );
  return pages.sort(byPageOrder);
}

/** The information page of the file `id`, hidden or not, or undefined when there is none. */
export async function getInfoPage(
  id: string,
  lang?: SiteLanguage,
): Promise<InfoPage | undefined> {
  const entry = await getEntry('info', id);
  return entry ? pageOf(entry, lang) : undefined;
}
