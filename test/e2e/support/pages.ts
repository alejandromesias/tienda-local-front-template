// The page of every kind the site has, one of each: the list that specs which must hold on every page walk through.
import { routes } from '../../../src/lib/routes';
import type { Page } from '@playwright/test';
import { categories, findBuyableProduct, findSearchWord } from './content';
import { expect } from './fixtures';

export interface Target {
  name: string;
  path: string;
  /** What to wait for once the page has loaded, when it fills in after load. */
  ready?: (page: Page) => Promise<void>;
}

/** The address of any product's page: the shop's word for a product is in it. */
export const PRODUCT_PAGE = new RegExp(
  routes.product('any').replace(/any\/$/, ''),
);

/**
 * One page of every kind: Inicio, Tienda, a category, a product, the search results, Contacto, Nosotros and the
 * 404 page. A kind the content has nothing for (no category, no product, no search word) is left out.
 */
export function pagesToCheck(): Target[] {
  const [category] = categories();
  const product = findBuyableProduct();
  const word = findSearchWord();
  return [
    { name: 'Inicio', path: '/' },
    { name: 'Tienda', path: routes.shop() },
    ...(category
      ? [{ name: 'a category', path: routes.category(category.handle) }]
      : []),
    ...(product
      ? [{ name: 'a product', path: routes.product(product.handle) }]
      : []),
    ...(word
      ? [
          {
            name: 'search results',
            path: routes.search(word),
            // The results are hidden until the ranking is ready.
            ready: (page: Page) =>
              expect(page.locator('html')).not.toHaveAttribute(
                'data-search-pending',
              ),
          },
        ]
      : []),
    { name: 'Contacto', path: routes.contact() },
    { name: 'Nosotros', path: routes.about() },
    { name: 'the 404 page', path: '/no-existe-esta-pagina/' },
  ];
}
