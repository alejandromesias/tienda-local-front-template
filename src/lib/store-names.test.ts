import { describe, expect, it } from 'vitest';
import {
  CART_KEY,
  LEGACY_ORDER_KEY,
  ORDERS_KEY,
  PROJECT_NAME,
  SAVED_DATA_KEYS,
  SITE_PLACEHOLDER_URL,
  THEME_KEY,
} from './store-names';

describe('saved-data keys', () => {
  it('keeps the four keys at the values visitors already have', () => {
    expect(CART_KEY).toBe('tienda-cart');
    expect(ORDERS_KEY).toBe('tienda-orders');
    expect(LEGACY_ORDER_KEY).toBe('tienda-last-order');
    expect(THEME_KEY).toBe('tienda-theme');
  });

  it('lists exactly the four keys', () => {
    expect(SAVED_DATA_KEYS).toEqual([
      'tienda-cart',
      'tienda-orders',
      'tienda-last-order',
      'tienda-theme',
    ]);
  });
});

describe('site addresses and project name', () => {
  it('keeps the address and the name the site is built with', () => {
    expect(SITE_PLACEHOLDER_URL).toBe('https://tienda.example');
    expect(PROJECT_NAME).toBe('tienda-local-template');
  });
});
