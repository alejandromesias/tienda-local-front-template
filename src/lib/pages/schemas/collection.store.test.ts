// The store's collection page keeps the counts the page script fills in.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { collectionSchema } from './collection';

const file = fileURLToPath(
  new URL('../../../content/pages/collection.yaml', import.meta.url),
);
const { template: _template, ...raw } = load(
  readFileSync(file, 'utf8'),
) as Record<string, unknown>;

describe('src/content/pages/collection.yaml', () => {
  it('counts the products shown of the total', () => {
    const { resultCount } = collectionSchema().parse(raw);

    expect(resultCount.many).toContain('{shown}');
    expect(resultCount.many).toContain('{total}');
  });
});
