// The store's own names and page addresses are usable, whatever they are.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { addressWordProblems, rootNames } from './integrations/store-pages';
import { isHttpsOrigin, PROJECT_NAME_RULE } from './lib/setup-answers';
import { SAVED_DATA_KEYS } from './lib/store-names';
import { readTemplateRecord } from './lib/template-record';
import {
  ADDRESS_WORDS,
  CART_KEY,
  FAQ_ANCHOR,
  LEGACY_ORDER_KEY,
  MAP_ANCHOR,
  ORDERS_KEY,
  PROJECT_NAME,
  ROOT_LANGUAGE,
  SEARCH_PARAM,
  SITE_LANGUAGES,
  SITE_PLACEHOLDER_URL,
  THEME_KEY,
  VARIANT_PARAM,
} from './store.config';

describe('the store config', () => {
  it('names the project with a word a folder can take', () => {
    expect(PROJECT_NAME).toMatch(PROJECT_NAME_RULE);
  });

  it('gives a placeholder address that is a bare https origin', () => {
    expect(isHttpsOrigin(SITE_PLACEHOLDER_URL)).toBe(true);
  });

  it('keeps each kind of saved data under a key of its own', () => {
    for (const key of SAVED_DATA_KEYS) expect(key.trim()).toBe(key);
    expect(SAVED_DATA_KEYS).not.toContain('');
    expect(new Set(SAVED_DATA_KEYS).size).toBe(SAVED_DATA_KEYS.length);
  });

  it('keeps the saved-data keys template.json records', () => {
    const root = fileURLToPath(new URL('..', import.meta.url));
    expect(readTemplateRecord(root)?.savedDataKeys).toEqual({
      CART_KEY,
      ORDERS_KEY,
      LEGACY_ORDER_KEY,
      THEME_KEY,
    });
  });

  // The checks of the template are quiet in a store, so the record of the template must not say it is one.
  it('says set up in template.json exactly when the repository is not the template', () => {
    const root = fileURLToPath(new URL('..', import.meta.url));
    const record = readTemplateRecord(root);
    const manifest = JSON.parse(
      readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
    ) as { repository?: { url?: string } };
    const own = manifest.repository?.url?.toLowerCase().replace(/\.git$/, '');
    const isTemplate = own?.endsWith(
      `github.com/${record?.repository.toLowerCase()}`,
    );
    expect(record?.setup).toBeDefined();
    expect(record?.setup === 'none').toBe(isTemplate === true);
  });

  it('puts the root language first', () => {
    expect(SITE_LANGUAGES[0]).toBe(ROOT_LANGUAGE);
  });

  it('gives page address words the build accepts', () => {
    expect(
      addressWordProblems(
        SITE_LANGUAGES,
        ADDRESS_WORDS,
        [
          ...rootNames(new URL('./pages/', import.meta.url)),
          ...rootNames(new URL('../public/', import.meta.url)),
        ],
        { MAP_ANCHOR, FAQ_ANCHOR, SEARCH_PARAM, VARIANT_PARAM },
      ),
    ).toEqual([]);
  });
});
