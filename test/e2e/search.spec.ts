// Search: the header box lists matches as you type and Enter opens the results page; the results page reads
// its text from the address and lists the matching products.
import { routes } from '../../src/lib/routes';
import {
  fill,
  searchCopy,
  searchMatches,
  searchPageCopy,
  searchWord,
} from './support/content';
import { expect, test } from './support/fixtures';
import { settledBox } from './support/layout';

/** The most products the search panel lists for one query (src/lib/catalog/search.ts). */
const PANEL_ROWS = 6;

test('typing in the header box lists matching products, and Enter opens the results page', async ({
  page,
}) => {
  const search = searchCopy();
  const query = searchWord();
  const expected = searchMatches(query);
  await page.goto('/');
  await page.getByRole('button', { name: search.openLabel }).click();
  const box = page.getByRole('combobox', { name: search.inputLabel });
  await expect(box).toBeFocused();

  await box.pressSequentially(query);
  const options = page.getByRole('option');
  await expect(options.first()).toBeVisible();
  // Every option is a product the query matches.
  const shown = await options.allInnerTexts();
  expect(shown.length).toBeGreaterThan(0);
  for (const text of shown)
    expect(expected.some((title) => text.includes(title))).toBe(true);

  await box.press('Enter');
  await expect(page).toHaveURL(routes.search(query));
});

test('the results page lists the matches of the text in its address', async ({
  page,
}) => {
  const query = searchWord();
  const expected = searchMatches(query);
  await page.goto(routes.search(query));

  // The count is for the query, so the ranking arrived and the page is not showing every product.
  const { one, many } = searchPageCopy().resultCount;
  await expect(
    page.getByText(
      fill(expected.length === 1 ? one : many, {
        n: expected.length,
        q: query,
      }),
      { exact: true },
    ),
  ).toBeVisible();
  for (const title of expected)
    await expect(
      page.getByRole('heading', { name: title, exact: true }),
    ).toBeVisible();
});

test('on a phone "Ver todos" sits above the results, beside the count, and opens the full results @mobile', async ({
  page,
}) => {
  const search = searchCopy();
  // More matches than the list holds, so the link is shown.
  const many = searchWord(PANEL_ROWS);
  await page.goto('/');
  await page.getByRole('button', { name: search.openLabel }).click();
  const box = page.getByRole('combobox', { name: search.inputLabel });
  await box.pressSequentially(many);
  const first = page.getByRole('option').first();
  await expect(first).toBeVisible();

  const link = page
    .locator('#search-panel')
    .getByRole('link', { name: search.viewAllTopLabel, exact: true });
  await expect(link).toBeVisible();
  const linkBox = await settledBox(link);
  const firstBox = await settledBox(first);
  // Above the first row, so a keyboard that covers the rows below does not cover it.
  expect(linkBox.y + linkBox.height).toBeLessThanOrEqual(firstBox.y);

  await link.click();
  await expect(page).toHaveURL(routes.search(many));
});
