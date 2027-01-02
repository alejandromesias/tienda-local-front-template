// Back to the Tienda: after "Ver más productos" and a product page, the same products are at the same place and
// nothing grows in again, both when the browser loads the page again (desktop project, no back/forward cache) and
// when it shows the page it kept (mobile project). On a phone the active category chip is in view from the start.
import { routes } from '../../src/lib/routes';
import type { Page } from '@playwright/test';
import { PRODUCT_PAGE } from './support/pages';
import {
  categories,
  collectionCopy,
  LISTING_PAGE_SIZE,
  products,
} from './support/content';
import { expect, test } from './support/back-cache';

/** How many cards the listing shows after "Ver más productos": two pages, or every product when they are fewer. */
const onTwoPages = (size: number): number =>
  Math.min(size * 2, products().length);

function needsSecondPage(): void {
  test.skip(
    products().length <= LISTING_PAGE_SIZE,
    `${products().length} products fit one page of ${LISTING_PAGE_SIZE}`,
  );
}

/** Shows a second page of products, scrolls to one of them and opens it. Returns where the page was. */
async function openProductFromSecondPage(
  page: Page,
  beforeLeaving: () => Promise<void> = async () => {},
): Promise<number> {
  const cards = page
    .locator('[data-listing]')
    .getByRole('heading', { level: 2 });
  const size = Number(
    await page.locator('[data-listing]').getAttribute('data-page-size'),
  );
  await page
    .getByRole('button', { name: collectionCopy().loadMoreLabel })
    .click();
  await expect(cards).toHaveCount(onTwoPages(size));
  // A card of the second page: its third, or its last when it has fewer.
  const link = cards
    .nth(Math.min(size + 2, onTwoPages(size) - 1))
    .getByRole('link');
  await link.evaluate((el) =>
    el.scrollIntoView({ block: 'center', behavior: 'instant' }),
  );
  // Read as the page is left: the click may still scroll the link into a better place first.
  await page.evaluate(() => {
    window.addEventListener('pagehide', () => {
      sessionStorage.setItem('left-at', String(window.scrollY));
    });
  });
  await beforeLeaving();
  await link.click();
  await expect(page).toHaveURL(PRODUCT_PAGE);
  const scrolled = Number(
    await page.evaluate(() => sessionStorage.getItem('left-at')),
  );
  expect(scrolled).toBeGreaterThan(0);
  return scrolled;
}

async function expectSamePlace(page: Page, scrolled: number): Promise<void> {
  const listing = page.locator('[data-listing]');
  const size = Number(await listing.getAttribute('data-page-size'));
  await expect(listing.getByRole('heading', { level: 2 })).toHaveCount(
    onTwoPages(size),
  );
  await expect
    .poll(async () =>
      Math.abs((await page.evaluate(() => window.scrollY)) - scrolled),
    )
    .toBeLessThanOrEqual(2);
}

test('Back shows the same products at the same place, with nothing growing in', async ({
  page,
}) => {
  needsSecondPage();
  const listing = page.locator('[data-listing]');
  const grid = page.locator('[data-listing-grid]');
  const size = () => listing.getAttribute('data-page-size').then(Number);
  await page.goto(routes.shop());
  expect(await size()).toBe(LISTING_PAGE_SIZE);
  await expect(grid).toHaveCSS('animation-name', 'grow');

  const scrolled = await openProductFromSecondPage(page);
  await page.goBack();

  // At once: a smooth scroll to the old place would be the page moving.
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
  await expectSamePlace(page, scrolled);
  await expect(grid).toHaveCSS('animation-name', 'none');

  // A normal visit, from another page, starts from the top with the first page and its reveal.
  await page.goto(routes.contact());
  await page.goto(routes.shop());
  await expect(listing.getByRole('heading', { level: 2 })).toHaveCount(
    await size(),
  );
  await expect(grid).toHaveCSS('animation-name', 'grow');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test.describe('on a phone @mobile', () => {
  test('a page the browser kept comes back as it was left', async ({
    page,
    back,
  }) => {
    needsSecondPage();
    await back.withRetry(async () => {
      await page.goto(routes.shop());
      await page.evaluate(() => {
        window.addEventListener('pageshow', (event) => {
          document.body.dataset.restored = String(event.persisted);
        });
      });
      const scrolled = await openProductFromSecondPage(page, () =>
        back.quiet(),
      );
      // page.goBack() expects a new load and hangs on a restored page.
      await page.evaluate(() => history.back());
      await expect(page).toHaveURL(routes.shop());
      await expect(page.locator('body')).toHaveAttribute(
        'data-restored',
        'true',
      );
      await expectSamePlace(page, scrolled);
    });
  });

  test('the active category chip is in view, and the page has not moved', async ({
    page,
  }) => {
    const category = categories().at(-1);
    if (!category) throw new Error('The catalog has no category');
    await page.goto(routes.category(category.handle));
    const chip = page
      .getByRole('navigation', { name: collectionCopy().categoriesLabel })
      .getByRole('link', { name: category.title });
    await expect(chip).toHaveAttribute('aria-current', 'page');
    await expect(chip).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
});
