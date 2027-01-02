// The core's tests run with fixed settings in place of the store's (test/core-settings.ts). A setting of the store
// config that is missing there would reach them with the store's own value.
import { expect, it, vi } from 'vitest';
import { CORE_VALUES } from '../test/core-values';

it('fixes every setting of the store config but the names a store gives itself', async () => {
  const config =
    await vi.importActual<typeof import('./store.config')>('./store.config');

  expect(Object.keys(config).sort()).toEqual(
    [
      ...Object.keys(CORE_VALUES),
      'PROJECT_NAME',
      'SITE_PLACEHOLDER_URL',
      'CART_KEY',
      'ORDERS_KEY',
      'LEGACY_ORDER_KEY',
      'THEME_KEY',
    ].sort(),
  );
});
