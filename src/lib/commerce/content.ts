/**
 * Content provider — reads the catalog from the `products` and `categories`
 * content collections (src/content.config.ts). Whatever fills them (local
 * Markdown/YAML files, or a remote source's loader at build time), pages get the same
 * provider-agnostic `Product` / `Collection` shapes.
 */

import { type CollectionEntry, getCollection, getEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';
import type { SiteLanguage } from '../../store.config.ts';
import { withoutTags } from '../text';
import { translatedCollection } from '../translations';
import { type FilledVariant, fillCodes } from './codes';
import type {
  Collection,
  Money,
  Product,
  ProductImage,
  ProductVariant,
} from './types';

type ProductEntry = CollectionEntry<'products'>;
type CategoryEntry = CollectionEntry<'categories'>;
type ImageData = ProductEntry['data']['images'][number];

/** True when a local image carries Astro's build data, not just its path. The schema types it loosely. */
function isBuildImage(src: { src: string }): src is ImageMetadata {
  return (
    'width' in src &&
    typeof src.width === 'number' &&
    'height' in src &&
    typeof src.height === 'number' &&
    'format' in src &&
    typeof src.format === 'string'
  );
}

function imageOf(image: ImageData): ProductImage {
  if (typeof image.src === 'string') return { src: image.src, alt: image.alt };
  if (isBuildImage(image.src)) {
    return { src: image.src.src, alt: image.alt, source: image.src };
  }
  return { src: image.src.src, alt: image.alt };
}

/** Markdown → plain text, good enough for meta descriptions and the search index. */
function plainText(markdown: string): string {
  const withoutLinks = markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
  return withoutTags(withoutLinks)
    .replace(/[*_`#>~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Products: the lowest `order` first. A product with no number goes before the numbered ones, and products that tie (or have none) by file name. */
function byProductOrder(a: ProductEntry, b: ProductEntry): number {
  const ao = a.data.order;
  const bo = b.data.order;
  if (ao === bo) return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  if (ao === undefined) return -1;
  if (bo === undefined) return 1;
  return ao - bo;
}

/** Categories: the lowest `order` first. A category with no number goes last, and categories that tie (or have none) by file name. */
function byCategoryOrder(a: CategoryEntry, b: CategoryEntry): number {
  const ao = a.data.order ?? Number.POSITIVE_INFINITY;
  const bo = b.data.order ?? Number.POSITIVE_INFINITY;
  return ao === bo ? a.id.localeCompare(b.id) : ao - bo;
}

/**
 * The price of a product that stores none: the lowest variant price. Available variants come first, so
 * the price shown is one a customer can pay; all variants count only when none is available.
 */
export function lowestVariantPrice(
  variants: Pick<ProductVariant, 'price' | 'available'>[],
): Money {
  const available = variants.filter((v) => v.available);
  const pool = available.length > 0 ? available : variants;
  let cheapest: Money | undefined;
  for (const v of pool) {
    if (!cheapest || v.price.amount < cheapest.amount) cheapest = v.price;
  }
  if (!cheapest)
    throw new Error('A product needs at least one variant to have a price');
  return { amount: cheapest.amount, currency: cheapest.currency };
}

/**
 * The items of a text list without the blank ones. A form that adds a list item and leaves it empty
 * saves "" (or spaces); the site would draw an empty bullet or chip for it.
 */
function filled(items: readonly string[]): string[] {
  return items.filter((item) => item.trim() !== '');
}

export function toProduct(entry: ProductEntry): Product {
  const d = entry.data;
  const body = entry.body ?? '';
  const codes = fillCodes(entry.id, d);
  return {
    id: d.id || entry.id,
    handle: entry.id,
    title: d.title,
    sku: codes.sku,
    // Internal fields (reviewNote, catalogPage) are left out on purpose: they never reach the site.
    // `||`, not `??`: a form that clears an optional field may save it as an empty string.
    description: d.description || plainText(body),
    descriptionHtml: d.descriptionHtml || entry.rendered?.html || undefined,
    images: d.images.map(imageOf),
    // Local files store no price (the schema refuses one), so it is the lowest variant price. A remote source may send its own.
    price: d.price ?? lowestVariantPrice(d.variants),
    compareAtPrice: d.compareAtPrice,
    variants: d.variants.map(({ price, available }, index) => {
      // The filled codes are in the stored order, so each variant has its own at the same place.
      const { id, sku, title, idFilled } = codes.variants[
        index
      ] as FilledVariant;
      return {
        id,
        sku,
        title,
        price,
        available,
        ...(idFilled && { idFilled }),
      };
    }),
    tags: filled(d.tags),
    collectionHandles: filled(
      d.categories.map((c) => (typeof c === 'string' ? c : c.id)),
    ),
    // Empty text from a form that cleared the field means unset, as for the description.
    brand: d.brand || undefined,
    size: d.size || undefined,
    servings: d.servings,
    benefits: d.benefits && filled(d.benefits),
    includes: d.includes && filled(d.includes),
    isCombo: d.isCombo,
    promo: d.promo || undefined,
    variantKind: d.variantKind,
    ...(d.draft && { draft: true }),
  };
}

export function toCollection(entry: CategoryEntry): Collection {
  const d = entry.data;
  return {
    id: d.id || entry.id,
    handle: entry.id,
    title: d.title,
    description: d.description,
    image: d.image ? imageOf(d.image) : undefined,
    accent: d.accent,
    icon: d.icon,
    order: d.order,
    ...(d.draft && { draft: true }),
  };
}

/**
 * The translations of a kind of catalog entry, by the file name they share with the main one; none when the
 * language registers no collection. The collection is read whole, because asking it by name for an entry that
 * is not translated logs a warning each time.
 */
async function translationsOf<K extends 'products' | 'categories'>(
  kind: K,
  lang: SiteLanguage | undefined,
): Promise<ReadonlyMap<string, CollectionEntry<K>>> {
  const name = translatedCollection(kind, lang);
  if (!name) return new Map();
  // The name is the store's own, so the generated types do not know it.
  const entries = (await getCollection(
    name as 'products',
  )) as CollectionEntry<K>[];
  return new Map(entries.map((entry) => [entry.id, entry]));
}

/** What a translated product holds: its texts alone, keyed by the variant ids of the main document. */
interface ProductTexts {
  title: string;
  variants: { id: string; title: string }[];
  benefits?: string[];
  includes?: string[];
  promo?: string;
  imageAlts?: string[];
}

/**
 * The product with the texts of its translation. Prices, SKUs, stock and photos stay those of the main one. A text
 * the translation leaves out is not shown, so a page never mixes two languages; only a variant keeps its main
 * name, since a customer must be able to choose it, and a photo without a description takes the translated title.
 */
function productIn(
  entry: ProductEntry,
  translation: ProductEntry | undefined,
): Product {
  const product = toProduct(entry);
  if (!translation) return product;
  const texts = translation.data as unknown as ProductTexts;
  const names = new Map(texts.variants.map((v) => [v.id, v.title]));
  return {
    ...product,
    title: texts.title,
    description: plainText(translation.body ?? ''),
    images: product.images.map((image, index) => ({
      ...image,
      alt: texts.imageAlts?.[index]?.trim() || texts.title,
    })),
    descriptionHtml: translation.rendered?.html || undefined,
    variants: product.variants.map((variant) => ({
      ...variant,
      title: names.get(variant.id) ?? variant.title,
    })),
    benefits: texts.benefits && filled(texts.benefits),
    includes: texts.includes && filled(texts.includes),
    promo: texts.promo || undefined,
  };
}

/** The category with the title and description of its translation; the rest is the main document's. */
function categoryIn(
  entry: CategoryEntry,
  translation: CategoryEntry | undefined,
): Collection {
  const collection = toCollection(entry);
  if (!translation) return collection;
  const { title, description } = translation.data;
  return { ...collection, title, description };
}

/**
 * The catalog in listing order. A hidden product (`draft`) is in no list unless `drafts` asks for it:
 * only the code that must still know about one does.
 */
export async function listProducts(
  opts: {
    collection?: string;
    limit?: number;
    drafts?: boolean;
    lang?: SiteLanguage;
  } = {},
): Promise<Product[]> {
  const translations = await translationsOf('products', opts.lang);
  let out = (await getCollection('products'))
    .filter((entry) => opts.drafts || !entry.data.draft)
    .sort(byProductOrder)
    .map((entry) => productIn(entry, translations.get(entry.id)));
  const { collection } = opts;
  if (collection)
    out = out.filter((p) => p.collectionHandles.includes(collection));
  return opts.limit ? out.slice(0, opts.limit) : out;
}

/** One product by handle; null for a handle that names none, and for a hidden product unless `drafts` asks for it. */
export async function getProduct(
  handle: string,
  opts: { drafts?: boolean; lang?: SiteLanguage } = {},
): Promise<Product | null> {
  const entry = await getEntry('products', handle);
  if (!entry || (entry.data.draft && !opts.drafts)) return null;
  const translations = await translationsOf('products', opts.lang);
  return productIn(entry, translations.get(entry.id));
}

/** The categories in listing order. A hidden one (`draft`) is left out unless `drafts` asks for it. */
export async function listCollections(
  opts: { drafts?: boolean; lang?: SiteLanguage } = {},
): Promise<Collection[]> {
  const translations = await translationsOf('categories', opts.lang);
  return (await getCollection('categories'))
    .filter((entry) => opts.drafts || !entry.data.draft)
    .sort(byCategoryOrder)
    .map((entry) => categoryIn(entry, translations.get(entry.id)));
}

/** One category by handle; null for a handle that names none, and for a hidden one unless `drafts` asks for it. */
export async function getCollectionByHandle(
  handle: string,
  opts: { drafts?: boolean; lang?: SiteLanguage } = {},
): Promise<Collection | null> {
  const entry = await getEntry('categories', handle);
  if (!entry || (entry.data.draft && !opts.drafts)) return null;
  const translations = await translationsOf('categories', opts.lang);
  return categoryIn(entry, translations.get(entry.id));
}
