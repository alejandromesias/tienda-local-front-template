// Today's price, stock and names of every variant, from the same catalog as the pages. The cart reads it
// when it opens, to bring its saved lines up to date. The language is the one of the file's own address.
import type { APIRoute } from 'astro';
import { buildPriceList } from '../lib/cart-refresh';
import { commerceFor } from '../lib/commerce';
import { langOf } from '../lib/routes';

export const GET: APIRoute = async ({ url }) => {
  const products = await commerceFor(langOf(url.pathname)).listProducts();
  return new Response(JSON.stringify(buildPriceList(products)), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
