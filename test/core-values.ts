// The language, market, page address words and defaults the core's unit tests run with, in place of the store's
// (test/core-settings.ts). A test that mocks the store config itself starts from these too.
export const CORE_VALUES = {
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
} as const;
