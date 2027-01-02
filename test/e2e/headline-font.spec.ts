// The headline font is preloaded on the product page only. Its title is set in that face at once, so the
// preload lets it arrive early; the home page does not preload it, since a preload there delayed its LCP.
// A theme with one face for both preloads that one file once. The files are the theme's.
import type { Page } from '@playwright/test';
import { routes } from '../../src/lib/routes';
import { themeFontFile } from '../../src/lib/theme-fonts';
import { buyableProduct } from './support/content';
import { expect, test } from './support/fixtures';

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
  await page.goto(routes.product(buyableProduct().handle));
  expect(await preloads(page)).toEqual([
    ...new Set([themeFontFile('body'), themeFontFile('heading')]),
  ]);
});

test('the home page preloads the body font only', async ({ page }) => {
  await page.goto('/');
  expect(await preloads(page)).toEqual([themeFontFile('body')]);
});
