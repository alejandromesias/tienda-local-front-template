/**
 * Page copy from src/content/pages/<name>.yaml: the `pages` collection, whose
 * schema is a discriminated union on `template` (see ./schema.ts).
 */

import type { CollectionEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';
import type { SiteLanguage } from '../../store.config.ts';
import { checkStoreValueTexts } from '../settings';
import { readDocument } from '../translated-entry';

export { fill } from '../text';

type PageData = CollectionEntry<'pages'>['data'];
export type PageName = PageData['template'];
export type Page<N extends PageName> = Extract<PageData, { template: N }>;

/**
 * Loads the copy of one page: the file src/content/pages/<name>.yaml, whose `template` must be <name>. With the
 * language of a page, its translated file is read first.
 */
export async function getPage<N extends PageName>(
  name: N,
  lang?: SiteLanguage,
): Promise<Page<N>> {
  const { entry, path } = await readDocument('pages', name, lang);
  const file = `${path}.yaml`;
  if (!entry) throw new Error(`Missing page copy: ${file}`);
  if (entry.data.template !== name) {
    throw new Error(
      `${file} has template "${entry.data.template}"; it must be "${name}".`,
    );
  }
  await checkStoreValueTexts(file, entry.data, lang);
  return entry.data as Page<N>;
}

/** The URL of an image field: Astro's ImageMetadata, or a plain path/URL. */
export function imageSrc(src: { src: string } | string): string {
  return typeof src === 'string' ? src : src.src;
}

/** True for Astro's image metadata (width and height included), as opposed to a plain path or URL. */
export function isImageMetadata(
  src: { src: string } | string,
): src is ImageMetadata {
  return (
    typeof src === 'object' &&
    src !== null &&
    'width' in src &&
    Number.isFinite(src.width) &&
    'height' in src &&
    Number.isFinite(src.height)
  );
}
