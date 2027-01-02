// The settings the core's unit tests run with, whatever the store's own say: one language, one market and one set
// of page address words. The expected texts of those tests are written for these values. The store's names
// (project, placeholder address, saved-data keys) stay its own: a test takes them from the config by name.
// The store's tests (*.store.test.ts) do not load this file.
import { vi } from 'vitest';

vi.mock('../src/store.config.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/store.config.ts')>()),
  ROOT_LANGUAGE: 'es',
  SITE_LANGUAGES: ['es'],
  REGION: 'EC',
  CURRENCY: 'USD',
  CURRENCY_SIGN: '$',
  MONEY_LOCALE: 'en-US',
  PHONE_CODE: '593',
  PHONE_LOCAL_DIGITS: 9,
  PHONE_TRUNK: '0',
  ADDRESS_WORDS: {
    es: {
      shop: 'tienda',
      product: 'producto',
      combos: 'combos',
      search: 'buscar',
      about: 'nosotros',
      contact: 'contacto',
      info: 'info',
    },
  },
  MAP_ANCHOR: 'mapa',
  FAQ_ANCHOR: 'preguntas',
  SEARCH_PARAM: 'q',
  VARIANT_PARAM: 'sabor',
  DEFAULT_CATALOG: 'content',
  DEFAULT_CHECKOUT: 'whatsapp',
}));

vi.mock('../src/store.translations.ts', () => ({ TRANSLATIONS: {} }));
