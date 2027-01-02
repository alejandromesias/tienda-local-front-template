// The headline font is preloaded on the product page only. Its title is set in that face at once, so the
// preload lets it arrive early; the home page does not preload it, since a preload there delayed its LCP.
// This theme uses one face for both, so the product page preloads that one file, once.
import type { Page } from '@playwright/test';
import { buyableProduct } from './support/content';
import { expect, test } from './support/fixtures';

const MANROPE = '/fonts/Manrope-Latin-Variable.woff2';
const HEADLINE = MANROPE;

/** The preloaded font files of the page, in document order. */
async function preloads(page: Page): Promise<string[]> {
  return page
    .locator('head link[rel="preload"][as="font"]')
    .evaluateAll((links) =>
      links.map((link) => link.getAttribute('href') ?? ''),
    );
}

test('the product page preloads the headline font for its title', async ({
  page,
}) => {
  await page.goto(`/producto/${buyableProduct().handle}/`);
  expect(await preloads(page)).toEqual([...new Set([MANROPE, HEADLINE])]);
});

test('the home page preloads the body font only', async ({ page }) => {
  await page.goto('/');
  expect(await preloads(page)).toEqual([MANROPE]);
});
