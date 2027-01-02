// The anchors of the sections: the menu, the footer and help links point at them. Each is on its page once,
// whether the core's component or the theme's draws the section (src/theme/sections.ts).
import { routes } from '../../src/lib/routes';
import { sectionAnchors } from './support/content';
import { expect, test } from './support/fixtures';

for (const [name, path] of [
  ['home', routes.home()],
  ['about', routes.about()],
  ['contacts', routes.contact()],
] as const) {
  test(`${path} draws the anchor of every section it shows`, async ({
    page,
  }) => {
    const anchors = sectionAnchors(name);
    test.skip(anchors.length === 0, 'no section of the page has an anchor');
    await page.goto(path);
    for (const anchor of anchors) {
      await expect(page.locator(`[id="${anchor}"]`), anchor).toHaveCount(1);
    }
  });
}
