// Press feedback: a button, a chip, a clickable card or an FAQ question shrinks a little while it is held, and a
// text link dims. Only a browser shows what is pressed, so it is checked here. The pointer leaves before it is let
// go, so nothing is clicked, except in the tests near the left edge, which let go on a control and check what the
// click does.
import { routes } from '../../src/lib/routes';
import type { Locator, Page } from '@playwright/test';
import { cartDrawer, expectCartOpen } from './support/cart';
import {
  buyableProduct,
  homeHeroButton,
  homeSection,
  homeSectionLink,
  menuPageLink,
  needsQuickAddCard,
  ownWhatsAppPhone,
  productPageCopy,
  products,
  productWithFlavours,
  storePhone,
} from './support/content';
import { expect, test } from './support/fixtures';
import { settledBox } from './support/layout';

/** Holds the pointer on the middle of the element while `check` runs, then lets go away from it. */
async function whilePressed(
  page: Page,
  target: Locator,
  check: () => Promise<void>,
): Promise<void> {
  await target.hover();
  await page.mouse.down();
  await check();
  await page.mouse.move(0, 0);
  await page.mouse.up();
}

test('a chip and a card shrink while pressed', async ({ page }) => {
  await page.goto(routes.shop());
  const chip = page.locator('main nav a[data-press="chip"]').first();
  await whilePressed(page, chip, () => expect(chip).toHaveCSS('scale', '0.93'));
  await expect(chip).toHaveCSS('scale', 'none');

  const card = page.locator('article[data-press="card"]:visible').first();
  await card.scrollIntoViewIfNeeded();
  await whilePressed(page, card, () => expect(card).toHaveCSS('scale', '0.96'));
});

test('a button in a card shrinks alone while pressed', async ({ page }) => {
  needsQuickAddCard();
  await page.goto(routes.shop());
  const card = page
    .locator('article[data-press="card"]:visible')
    .filter({ has: page.locator('button[data-quick-add]:enabled') })
    .first();
  await card.scrollIntoViewIfNeeded();

  const add = card.locator('button[data-quick-add]');
  await whilePressed(page, add, async () => {
    await expect(add).not.toHaveCSS('scale', 'none');
    await expect(card).toHaveCSS('scale', 'none');
  });
});

/**
 * The middle of what is drawn of a button of the buy bar: its color, within the part that a press shrinks and
 * clips to what is visible.
 */
async function drawnMiddle(button: Locator): Promise<{ x: number; y: number }> {
  return button.evaluate((element) => {
    const press = (element.querySelector('[data-bar-press]') ??
      element) as Element;
    const box = press.getBoundingClientRect();
    const color = (
      press.querySelector('[data-bar-fill]') ?? press
    ).getBoundingClientRect();
    const left = Math.max(box.left, color.left);
    const right = Math.min(box.right, color.right);
    return { x: (left + right) / 2, y: box.top + box.height / 2 };
  });
}

test('a pressed button of the stuck buy bar does not slide @mobile', async ({
  page,
}) => {
  test.skip(
    productPageCopy().mobileBar !== 'compact',
    'the product page has no compact buy bar',
  );
  await page.goto(routes.product(buyableProduct().handle));
  const bar = page.locator('[data-product-bar]');
  const screen = await page.evaluate(() => window.innerWidth);
  await expect(bar).toHaveAttribute('data-bar-state', 'stuck');
  for (const selector of ['[data-add-to-cart]', '[data-order-whatsapp]']) {
    const button = bar.locator(`${selector} :is(a, button)`);
    // Read once the bar has stopped moving.
    await button.evaluate(() =>
      Promise.all(document.getAnimations().map((a) => a.finished)),
    );
    const before = await drawnMiddle(button);
    // The pointer goes to the middle of what is drawn, kept clear of the screen's edge.
    await page.mouse.move(Math.min(before.x, screen - 30), before.y);
    await page.mouse.down();
    // The button keeps its full size, so its tap area does not move; what is drawn inside it shrinks.
    await expect(button).toHaveCSS('scale', 'none');
    await expect(button.locator('[data-bar-press]')).not.toHaveCSS(
      'scale',
      'none',
    );
    const pressed = await drawnMiddle(button);
    await page.mouse.move(0, 0);
    await page.mouse.up();
    expect(Math.abs(pressed.x - before.x)).toBeLessThan(2);
  }
});

test('a flavour of a product shrinks while pressed', async ({ page }) => {
  await page.goto(routes.product(productWithFlavours().handle));
  const flavour = page.locator('button[data-variant-id]:enabled').first();
  await whilePressed(page, flavour, () =>
    expect(flavour).toHaveCSS('scale', '0.93'),
  );
});

test('a category of the empty cart shrinks while pressed', async ({ page }) => {
  await page.goto('/');
  await page.locator('#cart-button').click();
  const chip = page.locator('#cart-empty a[data-press="chip"]').last();
  await whilePressed(page, chip, () => expect(chip).toHaveCSS('scale', '0.93'));
});

/** How far inside the left edge the pointer is let go: a press there was lost while the control shrank. */
const EDGE_PX = 2;

/**
 * Presses the pointer just inside the left edge of the control, holds it while the control is pressed, and lets
 * go there. The control shrinks under the pointer, so the release has to land on the control itself.
 */
async function pressNearLeftEdge(page: Page, target: Locator): Promise<void> {
  await target.hover();
  const box = await settledBox(target);
  await page.mouse.move(box.x + EDGE_PX, box.y + box.height / 2);
  await page.mouse.down();
  await expect(target).not.toHaveCSS('scale', 'none');
  await page.mouse.up();
}

test('a press near the left edge of the hero button follows its link', async ({
  page,
}) => {
  const hero = homeHeroButton();
  await page.goto('/');
  const target = new URL(hero.href, page.url()).href;
  await pressNearLeftEdge(
    page,
    page
      .getByRole('main')
      .getByRole('link', { name: hero.label, exact: true })
      .first(),
  );
  await expect(page).toHaveURL(target);
});

test("a press near the left edge of a card's add button adds its product", async ({
  page,
}) => {
  needsQuickAddCard();
  await page.goto(routes.shop());
  const card = page
    .locator('article[data-press="card"]')
    .filter({ has: page.locator('button[data-quick-add]:enabled') })
    .first();
  await card.scrollIntoViewIfNeeded();
  const handle = await card.getAttribute('data-handle');
  const product = products().find((item) => item.handle === handle);
  if (!product) throw new Error('the card names no product of the catalog');
  await pressNearLeftEdge(page, card.locator('button[data-quick-add]'));
  await expectCartOpen(page);
  await expect(cartDrawer(page)).toContainText(product.title);
});

test('a press near the left edge of the WhatsApp button opens the chat', async ({
  page,
  traffic,
}) => {
  // The link is followed, and the fixtures record and stop it. The cart is empty: with something else in it the
  // button asks before it opens the chat.
  await page.goto(routes.product(buyableProduct().handle));
  await pressNearLeftEdge(
    page,
    page.getByRole('main').getByRole('link', {
      name: productPageCopy().orderWhatsapp,
      exact: true,
    }),
  );
  await expect.poll(() => traffic.whatsapp).toHaveLength(1);
  const link = new URL(traffic.whatsapp[0] ?? '');
  expect(link.host).toBe('wa.me');
  expect(link.pathname).toBe(`/${ownWhatsAppPhone() || storePhone()}`);
});

test('an FAQ question shrinks a little while pressed', async ({ page }) => {
  homeSection('faq');
  await page.goto('/');
  // A question is a full-width row: it shrinks less than a chip.
  const question = page.locator('main details summary').first();
  await whilePressed(page, question, () =>
    expect(question).toHaveCSS('scale', '0.98'),
  );
});

test('a section link with an arrow takes the chip press', async ({ page }) => {
  const combos = homeSectionLink('combos');
  await page.goto('/');
  const arrow = page
    .getByRole('main')
    .getByRole('link', { name: combos.label, exact: true });
  await whilePressed(page, arrow, () =>
    expect(arrow).toHaveCSS('scale', '0.93'),
  );
});

test('a text link of the header dims while pressed and does not shrink', async ({
  page,
}) => {
  const entry = menuPageLink(routes.shop());
  await page.goto('/');
  const link = page
    .getByRole('banner')
    .getByRole('link', { name: entry.label, exact: true });
  await whilePressed(page, link, async () => {
    await expect(link).toHaveCSS('opacity', '0.6');
    await expect(link).toHaveCSS('scale', 'none');
  });
});

test('a press near the left edge of a very wide button works', async ({
  page,
  traffic,
}) => {
  homeSection('offers');
  // Below two columns the offers button runs the whole width of its panel.
  await page.setViewportSize({ width: 1023, height: 768 });
  await page.goto('/');
  const offers = page.locator('main a.motion-btn.w-full[href*="wa.me"]');
  await offers.scrollIntoViewIfNeeded();
  await pressNearLeftEdge(page, offers);
  await expect.poll(() => traffic.whatsapp).toHaveLength(1);
});
