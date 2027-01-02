// docs/content-model.md shows the SKU format of the store's settings, so it is checked against them.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { SkuSettings } from '../commerce/sku';
import { renderContentModel, spliceTables, type UiHints } from './tables';

const json = <T>(file: string): T =>
  JSON.parse(readFileSync(file, 'utf8')) as T;

describe('the generated tables of docs/content-model.md', () => {
  it('keeps the tables of docs/content-model.md up to date', () => {
    const doc = readFileSync('docs/content-model.md', 'utf8');
    const { uiHints } = json<{ uiHints: UiHints }>('anangke.json');
    const sku = json<SkuSettings>('src/data/settings/sku.json');
    expect(
      spliceTables(doc, renderContentModel(uiHints, sku)),
      'docs/content-model.md is out of date: run npm run content-model',
    ).toBe(doc);
  });
});
