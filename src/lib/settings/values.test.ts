import { describe, expect, it } from 'vitest';
import { literalValues } from '../../../test/literal-values';
import { fillStore, type StoreValues, storeValues } from './values';

const makeValues = (): StoreValues => ({
  store: 'MiTienda',
  city: 'Quito, Ecuador',
  threshold: '$30',
  surcharge: '6',
});

describe('storeValues', () => {
  it('formats a whole-dollar threshold without cents and the surcharge as a bare number', () => {
    expect(
      storeValues(
        { name: 'MiTienda' },
        {
          city: 'Quito, Ecuador',
          freeShippingThreshold: 30,
          cardSurchargePct: 6,
        },
      ),
    ).toEqual({
      store: 'MiTienda',
      city: 'Quito, Ecuador',
      threshold: '$30',
      surcharge: '6',
    });
  });

  it('keeps the cents of a threshold that has them, and a decimal surcharge', () => {
    expect(
      storeValues(
        { name: 'Otra tienda' },
        { city: 'Cuenca', freeShippingThreshold: 29.9, cardSurchargePct: 4.5 },
      ),
    ).toEqual({
      store: 'Otra tienda',
      city: 'Cuenca',
      threshold: '$29.90',
      surcharge: '4.5',
    });
  });
});

describe('storeValues with a value unset or 0', () => {
  const site = { name: 'Tienda' };

  it.each([
    ['neither', {}, {}],
    ['no surcharge', { freeShippingThreshold: 30 }, { threshold: '$30' }],
    ['no free shipping', { cardSurchargePct: 6 }, { surcharge: '6' }],
    [
      'both 0',
      { freeShippingThreshold: 0, cardSurchargePct: 0 },
      { threshold: '$0', surcharge: '0' },
    ],
  ])('with %s', (_, amounts, expected) => {
    expect(storeValues(site, { city: 'Quito', ...amounts })).toStrictEqual({
      store: 'Tienda',
      city: 'Quito',
      ...expected,
    });
  });
});

describe('fillStore', () => {
  it('fills the four business placeholders, every time they occur', () => {
    expect(
      fillStore(
        'Envío gratis desde {threshold}. {store}: {surcharge}% con tarjeta. Desde {threshold}. En {city}, {city}.',
        makeValues(),
      ),
    ).toBe(
      'Envío gratis desde $30. MiTienda: 6% con tarjeta. Desde $30. En Quito, Ecuador, Quito, Ecuador.',
    );
  });

  it('leaves other placeholders for a later fill', () => {
    expect(fillStore('Quitar {title} de {store}', makeValues())).toBe(
      'Quitar {title} de MiTienda',
    );
  });

  it('fills extra placeholders too', () => {
    expect(
      fillStore('© {year} {store} EC.', makeValues(), { year: 2026 }),
    ).toBe('© 2026 MiTienda EC.');
  });

  it('keeps the business values when an extra has the same name', () => {
    expect(
      fillStore('{store} {city} {threshold} {surcharge}', makeValues(), {
        store: 'X',
        city: 'W',
        threshold: 'Y',
        surcharge: 'Z',
      }),
    ).toBe('MiTienda Quito, Ecuador $30 6');
  });

  it('returns text without placeholders as it is', () => {
    expect(fillStore('Marcas variadas', makeValues())).toBe('Marcas variadas');
  });
});

describe('literalValues', () => {
  it.each([
    'desde $30',
    'desde $30.',
    'desde $30.00',
    '(6% adicional)',
    '6 % adicional',
    'Envío $30, gratis',
  ])('finds the values in "%s"', (copy) => {
    expect(literalValues(30, 6).test(copy)).toBe(true);
  });

  it.each([
    'desde {threshold}',
    '({surcharge}% adicional)',
    'desde $300',
    'desde $30.50',
    'desde $3',
    '16% más',
    '1.6% más',
    '6 sabores',
  ])('lets "%s" pass', (copy) => {
    expect(literalValues(30, 6).test(copy)).toBe(false);
  });

  it('looks only for the amounts the store has', () => {
    const copy = ['desde $30', '6% adicional', ''];
    const found = (pattern: RegExp) =>
      copy.filter((line) => pattern.test(line));
    expect(found(literalValues(30, undefined))).toEqual(['desde $30']);
    expect(found(literalValues(undefined, 6))).toEqual(['6% adicional']);
    expect(found(literalValues(undefined, undefined))).toEqual([]);
  });
});
