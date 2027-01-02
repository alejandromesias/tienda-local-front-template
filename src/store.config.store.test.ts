// The store's own names and page addresses are usable, whatever they are.
import { describe, expect, it } from 'vitest';
import { addressWordProblems, rootNames } from './integrations/store-pages';
import { SAVED_DATA_KEYS } from './lib/store-names';
import {
  ADDRESS_WORDS,
  FAQ_ANCHOR,
  MAP_ANCHOR,
  PROJECT_NAME,
  ROOT_LANGUAGE,
  SEARCH_PARAM,
  SITE_LANGUAGES,
  SITE_PLACEHOLDER_URL,
  VARIANT_PARAM,
} from './store.config';

describe('the store config', () => {
  it('names the project with a word a folder can take', () => {
    expect(PROJECT_NAME).toMatch(/^[a-z0-9][a-z0-9-]*$/);
  });

  it('gives a placeholder address that is a bare https origin', () => {
    expect(SITE_PLACEHOLDER_URL).toBe(new URL(SITE_PLACEHOLDER_URL).origin);
    expect(SITE_PLACEHOLDER_URL.startsWith('https://')).toBe(true);
  });

  it('keeps each kind of saved data under a key of its own', () => {
    for (const key of SAVED_DATA_KEYS) expect(key.trim()).toBe(key);
    expect(SAVED_DATA_KEYS).not.toContain('');
    expect(new Set(SAVED_DATA_KEYS).size).toBe(SAVED_DATA_KEYS.length);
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
