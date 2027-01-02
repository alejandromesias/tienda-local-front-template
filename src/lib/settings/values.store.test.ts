// The store's own copy writes the values of its settings by placeholder, so that editing a value changes every text.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { literalValues } from '../../../test/literal-values';
import { settingsSchema } from './schema';

const path = (name: string) =>
  fileURLToPath(new URL(`../../content/${name}`, import.meta.url));
const read = (file: string) => readFileSync(path(file), 'utf8');

describe('the page and settings copy', () => {
  const files = ['pages', 'settings'].flatMap((name) =>
    readdirSync(path(name))
      .filter((file) => file.endsWith('.yaml'))
      .map((file) => `${name}/${file}`),
  );

  it.each(files.filter((file) => file !== 'settings/store.yaml'))(
    '%s names the threshold and the surcharge by placeholder, never by value',
    (file) => {
      // Parsed as the build parses it: an amount left empty is no amount.
      const store = settingsSchema().parse(load(read('settings/store.yaml')));
      if (store.kind !== 'store') throw new Error('store.yaml is another file');
      const pattern = literalValues(
        store.freeShippingThreshold,
        store.cardSurchargePct,
      );
      const lines = read(file)
        .split('\n')
        .filter((line) => pattern.test(line));
      expect(lines).toEqual([]);
    },
  );
});

describe('the message copy', () => {
  const messages: Array<[string, string[]]> = [
    [
      'settings/whatsapp.yaml',
      [
        'header',
        'orderStatusTemplate',
        'greetingTemplate',
        'contactTemplate',
        'contactTemplateNoName',
        'offersTemplate',
      ],
    ],
    ['pages/home.yaml', ['askMessage']],
    ['pages/contacts.yaml', ['prefill']],
  ];

  it.each(messages)(
    '%s never types the store name out: {store} is the placeholder for it',
    (file, keys) => {
      const { name } = load(read('settings/site.yaml')) as { name: string };
      const lines = read(file)
        .split('\n')
        .filter((line) =>
          keys.some((key) => line.trimStart().startsWith(`${key}:`)),
        );
      for (const line of lines) expect(line).not.toContain(name);
    },
  );
});
