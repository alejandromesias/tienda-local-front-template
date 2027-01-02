// Every page and settings file of the store passes its schema, as the build reads it: the shape, and no
// placeholder in a text where the code fills none.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'astro/zod';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { pagesSchema } from './pages/schema';
import { settingsSchema } from './settings/schema';

const CONTENT = fileURLToPath(new URL('../content/', import.meta.url));

const filesOf = (folder: 'pages' | 'settings'): string[] =>
  readdirSync(join(CONTENT, folder))
    .filter((name) => name.endsWith('.yaml'))
    .map((name) => `${folder}/${name}`);

describe.each([...filesOf('pages'), ...filesOf('settings')])('%s', (file) => {
  it('passes its schema', () => {
    const schema = file.startsWith('pages/')
      ? pagesSchema(() => z.string(), 'en')
      : settingsSchema('en');
    const document = load(
      readFileSync(join(CONTENT, file), 'utf8').replace(/\r\n/g, '\n'),
    );

    expect(schema.safeParse(document).error?.issues).toBeUndefined();
  });
});
