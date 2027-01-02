/**
 * Schemas of the translated catalog: a translated product or category holds its texts alone, in a document of
 * the same file name as the main one. Prices, SKUs, stock and photos have no field here, so a translation cannot
 * change them; the description of a product is the body of the file.
 */
import { z } from 'astro/zod';
import { requiredError } from '../content-messages';
import {
  DEFAULT_LANGUAGE,
  type FieldText,
  type Language,
} from '../content-text';
import { sharedFields } from '../pages/shared';

export function translationSchemas(language: Language = DEFAULT_LANGUAGE) {
  const { t, named, string } = sharedFields(language);

  const needed = (field: FieldText) =>
    t(string().min(1, { ...requiredError(language), abort: true }), field);

  const list = (field: FieldText) => t(z.array(string()).optional(), field);

  const variant = named(
    z.strictObject({
      id: needed({
        es: [
          'Identificador',
          'El identificador de la variante en el producto principal.',
        ],
        en: 'The id of the variant in the main product.',
      }),
      title: needed({
        es: ['Nombre', 'Nombre de la variante en este idioma.'],
        en: 'Name of the variant in this language.',
      }),
    }),
    { es: 'Variante', en: 'Variant' },
  );

  const product = z.strictObject({
    title: needed({
      es: ['Nombre', 'Nombre del producto en este idioma.'],
      en: 'Name of the product in this language.',
    }),
    variants: t(z.array(variant).default([]), {
      es: [
        'Variantes',
        'Nombres de las variantes. Una que no esté aquí conserva el del producto principal.',
      ],
      en: 'Names of the variants. One not listed keeps the name of the main product.',
    }),
    benefits: list({
      es: [
        'Beneficios',
        'Beneficios en este idioma. Si no pones ninguno, no se muestran.',
      ],
      en: 'Benefits in this language. With none, the page shows none.',
    }),
    includes: list({
      es: [
        'Incluye',
        'Lo que trae el combo, en este idioma. Si no pones nada, no se muestra.',
      ],
      en: 'What the combo holds, in this language. With none, the page shows none.',
    }),
    promo: t(string().optional(), {
      es: [
        'Promoción',
        'Texto de la promoción en este idioma. Si lo dejas vacío, no se muestra.',
      ],
      en: 'Text of the offer in this language. Left empty, it is not shown.',
    }),
    imageAlts: list({
      es: [
        'Descripción de las fotos',
        'En el orden de las fotos del producto principal. Una foto sin texto usa el nombre en este idioma.',
      ],
      en: 'In the order of the photos of the main product. A photo with no text uses the name in this language.',
    }),
  });

  const category = z.strictObject({
    title: needed({
      es: ['Nombre', 'Nombre de la categoría en este idioma.'],
      en: 'Name of the category in this language.',
    }),
    description: needed({
      es: ['Descripción', 'Descripción de la categoría en este idioma.'],
      en: 'Description of the category in this language.',
    }),
  });

  return { product, category };
}
