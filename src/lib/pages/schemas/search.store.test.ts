// The store's search page keeps the placeholders the page script fills in.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { searchSchema } from './search';

const file = fileURLToPath(
  new URL('../../../content/pages/search.yaml', import.meta.url),
);
const { template: _template, ...raw } = load(
  readFileSync(file, 'utf8'),
) as Record<string, unknown>;

describe('src/content/pages/search.yaml', () => {
  it('keeps the placeholders the page script fills in', () => {
    const copy = searchSchema().parse(raw);

    expect(copy.resultCount.many).toContain('{n}');
    expect(copy.resultCount.many).toContain('{q}');
    expect(copy.shownLabel).toContain('{shown}');
    expect(copy.emptyText.split('{link}')).toHaveLength(2);
    expect(copy.minCharsHint).toContain('{min}');
  });
});
