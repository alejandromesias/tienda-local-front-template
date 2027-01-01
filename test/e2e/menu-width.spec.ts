// The main links of the header and the menu button switch at the width the menu fits (linkWidthOf): the nav
// breakpoint, 821 px, for a short menu, and a wider one for a longer menu. From that width the links show, and
// below it the menu button opens the drawer in their place. Both sides of the edge are checked.
import { menuLinksWidth } from './support/content';
import { expect, test } from './support/fixtures';

test('the main links show from the width the menu fits, and the menu button takes their place below it', async ({
  page,
}) => {
  const width = menuLinksWidth();
  await page.goto('/');
  const links = page.locator('#site-header nav');
  const menuButton = page.locator('#nav-button');

  await page.setViewportSize({ width, height: 900 });
  await expect(links).toBeVisible();
  await expect(menuButton).toBeHidden();

  await page.setViewportSize({ width: width - 1, height: 900 });
  await expect(links).toBeHidden();
  await expect(menuButton).toBeVisible();
});
