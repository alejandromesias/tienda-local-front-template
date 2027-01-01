import { describe, expect, it } from 'vitest';
import { distinctBrands } from './brands';

describe('distinctBrands', () => {
  it('returns no brands for an empty catalog', () => {
    expect(distinctBrands([])).toEqual([]);
  });

  it.each([
    ['undefined', [undefined]],
    ['the empty string', ['']],
    ['spaces only', ['   ']],
  ])('drops a product without a brand (%s)', (_label, brands) => {
    expect(distinctBrands(brands)).toEqual([]);
  });

  it('lists each brand once', () => {
    expect(
      distinctBrands([
        'Miraflor',
        'Solandes',
        'Miraflor',
        undefined,
        'Miraflor',
      ]),
    ).toEqual(['Miraflor', 'Solandes']);
  });

  it('trims the names before comparing them', () => {
    expect(distinctBrands([' Miraflor', 'Miraflor ', 'Miraflor'])).toEqual([
      'Miraflor',
    ]);
  });

  it('treats names that differ only in case as one brand, keeping the spelling that sorts first', () => {
    expect(distinctBrands(['solandes', 'Solandes'])).toEqual(['Solandes']);
    expect(distinctBrands(['solandes', 'Solandes', 'SOLANDES'])).toEqual([
      'SOLANDES',
    ]);
  });

  it('keeps the same spelling whatever the order of the products', () => {
    expect(distinctBrands(['solandes', 'Solandes'])).toEqual(
      distinctBrands(['Solandes', 'solandes']),
    );
    expect(distinctBrands(['solandes', 'Solandes', 'SOLANDES'])).toEqual(
      distinctBrands(['SOLANDES', 'Solandes', 'solandes']),
    );
  });

  it('keeps names that differ in more than case', () => {
    expect(distinctBrands(['Miraflor', 'Miraflo'])).toEqual([
      'Miraflo',
      'Miraflor',
    ]);
  });

  it('sorts the brands in Spanish order, where ñ comes after n', () => {
    expect(distinctBrands(['Solandes', 'Ñandú', 'Nutrex', 'Natura'])).toEqual([
      'Natura',
      'Nutrex',
      'Ñandú',
      'Solandes',
    ]);
  });

  it('folds the case of non-ASCII letters: Ñandú and ñANDÚ are one brand', () => {
    expect(distinctBrands(['Ñandú', 'ñANDÚ'])).toEqual(['Ñandú']);
    expect(distinctBrands(['ñANDÚ', 'Ñandú'])).toEqual(['Ñandú']);
  });

  it('keeps Solandés and Solandes as two brands, because the accent differs', () => {
    expect(distinctBrands(['Solandes', 'Solandés'])).toEqual([
      'Solandes',
      'Solandés',
    ]);
  });

  it('counts an NFD spelling and its NFC spelling of é as one brand, in NFC', () => {
    expect(distinctBrands(['Café', 'Café'])).toEqual(['Café']);
    expect(distinctBrands(['Café', 'Café'])).toEqual(['Café']);
  });

  it('gives the same brands whatever the order of the products', () => {
    const products = [
      'Solandes',
      'solandes',
      'Miraflor',
      'Ñandú',
      'ñANDÚ',
      'Café',
      'Café',
      ' Miraflor ',
      undefined,
    ];
    const expected = ['Café', 'Miraflor', 'Ñandú', 'Solandes'];
    expect(distinctBrands(products)).toEqual(expected);
    expect(distinctBrands([...products].reverse())).toEqual(expected);
  });

  it('keeps the names as they are, with their punctuation', () => {
    expect(distinctBrands(["Luna's & Sol", "Luna's Huerto"])).toEqual([
      "Luna's & Sol",
      "Luna's Huerto",
    ]);
  });
});
