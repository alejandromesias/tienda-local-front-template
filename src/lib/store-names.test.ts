import { describe, expect, it } from 'vitest';
import * as config from '../store.config';
import * as names from './store-names';

describe('the fixed names of the store', () => {
  it('are the ones of the store config', () => {
    expect({ ...names, SAVED_DATA_KEYS: undefined }).toEqual({
      PROJECT_NAME: config.PROJECT_NAME,
      SITE_PLACEHOLDER_URL: config.SITE_PLACEHOLDER_URL,
      CART_KEY: config.CART_KEY,
      ORDERS_KEY: config.ORDERS_KEY,
      LEGACY_ORDER_KEY: config.LEGACY_ORDER_KEY,
      THEME_KEY: config.THEME_KEY,
    });
  });

  it('lists exactly the four saved-data keys', () => {
    expect(names.SAVED_DATA_KEYS).toEqual([
      config.CART_KEY,
      config.ORDERS_KEY,
      config.LEGACY_ORDER_KEY,
      config.THEME_KEY,
    ]);
  });
});
