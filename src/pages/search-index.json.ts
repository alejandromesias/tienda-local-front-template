// The product search index: one entry per product with a small thumbnail, from the same catalog as the pages, in
// the language of the file's own address.
import type { APIRoute } from 'astro';
import { getImage } from 'astro:assets';
import {
  buildSearchIndex,
  SEARCH_THUMBNAIL_WIDTH,
} from '../lib/catalog/search';
import { commerceFor, type Product } from '../lib/commerce';
import { langOf } from '../lib/routes';

/** The thumbnail address of a product: a local photo resized at build time, a remote one as it is, null without a photo. */
async function thumbnailUrl(product: Product): Promise<string | null> {
  const image = product.images[0];
  if (!image) return null;
  if (!image.source) return image.src;
  const thumbnail = await getImage({
    src: image.source,
    width: SEARCH_THUMBNAIL_WIDTH,
    format: 'webp',
  });
  return thumbnail.src;
}

export const GET: APIRoute = async ({ url }) => {
  const lang = langOf(url.pathname);
  const commerce = commerceFor(lang);
  const [products, collections] = await Promise.all([
    commerce.listProducts(),
    commerce.listCollections(),
  ]);
  const thumbnails = new Map(
    await Promise.all(
      products.map(
        async (product) =>
          [product.handle, await thumbnailUrl(product)] as const,
      ),
    ),
  );
  const entries = buildSearchIndex(
    products,
    collections,
    (product) => thumbnails.get(product.handle) ?? null,
    lang,
  );
  return new Response(JSON.stringify({ entries }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
