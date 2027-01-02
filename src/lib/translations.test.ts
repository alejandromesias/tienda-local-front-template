import { describe, expect, it, vi } from 'vitest';
import { ROOT_LANGUAGE } from '../store.config';
import {
  BUY_TEXT_DEFAULTS,
  CART_TEXT_DEFAULTS,
  TEXT_DEFAULTS,
} from './content-defaults';
import {
  textDefaults,
  translatedCollection,
  withTextDefaults,
} from './translations';

vi.mock('../store.translations', () => ({
  TRANSLATIONS: {
    xx: {
      collections: { pages: 'pagesXx' },
      textDefaults: {
        cart: { added: 'X added' },
        buy: { buyNowButton: 'X buy' },
        settings: { header: { menuLabel: 'X menu' } },
        pages: {
          product: { relatedTitle: 'X related' },
          info: { breadcrumbLabel: 'X trail' },
        },
      },
    },
  },
}));

const xx = 'xx' as Parameters<typeof withTextDefaults>[2];

describe('translatedCollection', () => {
  it('names the collection the language registers for a kind', () => {
    expect(translatedCollection('pages', xx)).toBe('pagesXx');
  });

  it.each([
    ['a kind the language does not translate', 'info', xx],
    ['the first language, which registers nothing', 'pages', ROOT_LANGUAGE],
    ['no language', 'pages', undefined],
  ] as const)('names none for %s', (_case, kind, lang) => {
    expect(translatedCollection(kind, lang)).toBeUndefined();
  });
});

describe('textDefaults', () => {
  it('gives those of the language', () => {
    expect(textDefaults(xx).cart).toEqual({ added: 'X added' });
  });

  it.each([ROOT_LANGUAGE, undefined] as const)(
    'gives those of content-defaults for %s',
    (lang) => {
      expect(textDefaults(lang)).toEqual({
        cart: CART_TEXT_DEFAULTS,
        buy: BUY_TEXT_DEFAULTS,
        settings: TEXT_DEFAULTS.settings,
        pages: TEXT_DEFAULTS.pages,
      });
    },
  );
});

describe('withTextDefaults', () => {
  it('fills the texts a settings file leaves out, group by group', () => {
    expect(withTextDefaults('settings', { kind: 'header' }, xx)).toEqual({
      kind: 'header',
      menuLabel: 'X menu',
    });
  });

  it('keeps what the file writes, an empty text too', () => {
    expect(
      withTextDefaults('settings', { kind: 'header', menuLabel: '' }, xx),
    ).toEqual({ kind: 'header', menuLabel: '' });
  });

  it('adds the later texts of the cart and of the product page', () => {
    expect([
      withTextDefaults('settings', { kind: 'cart' }, xx),
      withTextDefaults('pages', { template: 'product' }, xx),
    ]).toEqual([
      { kind: 'cart', added: 'X added' },
      {
        template: 'product',
        buyNowButton: 'X buy',
        relatedTitle: 'X related',
      },
    ]);
  });

  it.each([
    ['a file of a group with no default text', { kind: 'store' }],
    ['a name that is a property of every object', { kind: 'constructor' }],
    ['a file with no kind', {}],
  ])('leaves %s as it is', (_case, data) => {
    expect(withTextDefaults('settings', data, xx)).toEqual(data);
  });

  it.each([[undefined], ['text'], [['a']]])(
    'gives %j back, for the schema to refuse',
    (data) => {
      expect(withTextDefaults('pages', data, xx)).toBe(data);
    },
  );
});
