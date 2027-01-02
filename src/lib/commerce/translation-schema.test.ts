import { describe, expect, it } from 'vitest';
import { translationSchemas } from './translation-schema';

const { product, category } = translationSchemas();

describe('the schema of a translated product', () => {
  it('takes the texts alone', () => {
    const texts = {
      title: 'Cup',
      variants: [{ id: 'red', title: 'Red' }],
      benefits: ['Sturdy'],
      includes: ['A saucer'],
      promo: 'New',
      imageAlts: ['A red cup'],
    };

    expect(product.parse(texts)).toEqual(texts);
  });

  it('needs no variant names', () => {
    expect(product.parse({ title: 'Cup' })).toEqual({
      title: 'Cup',
      variants: [],
    });
  });

  it.each(['price', 'sku', 'images', 'draft', 'categories'])(
    'refuses %s, which only the main product has',
    (field) => {
      expect(product.safeParse({ title: 'Cup', [field]: 1 }).success).toBe(
        false,
      );
    },
  );

  it.each([
    ['price', 5],
    ['available', true],
    ['sku', 'A-1'],
  ])('refuses the %s of a variant', (field, value) => {
    const variants = [{ id: 'red', title: 'Red', [field]: value }];

    expect(product.safeParse({ title: 'Cup', variants }).success).toBe(false);
  });

  it.each([
    [{}],
    [{ title: '' }],
    [{ title: 'Cup', variants: [{ title: 'Red' }] }],
    [{ title: 'Cup', variants: [{ id: 'red' }] }],
  ])('refuses %j, which misses a needed text', (data) => {
    expect(product.safeParse(data).success).toBe(false);
  });
});

describe('the schema of a translated category', () => {
  it('takes a title and a description', () => {
    const texts = { title: 'Cups', description: 'All cups.' };

    expect(category.parse(texts)).toEqual(texts);
  });

  it.each([
    [{ title: 'Cups' }],
    [{ description: 'All cups.' }],
    [{ title: 'Cups', description: 'All cups.', order: 1 }],
  ])('refuses %j', (data) => {
    expect(category.safeParse(data).success).toBe(false);
  });
});
