// The font files of the store's theme: every file it names is there, and a preload names a face it declares.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { themeFontFile } from './theme-fonts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

const css = () =>
  readFileSync(join(ROOT, 'src/theme/theme.css'), 'utf8').replace(
    /\/\*[\s\S]*?\*\//g,
    '',
  );

/** The files the `@font-face` rules load, as their addresses. */
const declared = (): string[] =>
  (css().match(/@font-face\s*\{[^}]*\}/g) ?? []).flatMap((rule) =>
    [...rule.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map(
      ([, url]) => url ?? '',
    ),
  );

describe('the font files of the theme', () => {
  it('are all in public/', () => {
    const missing = declared().filter(
      (url) => !existsSync(join(ROOT, 'public', url)),
    );

    expect(missing).toEqual([]);
  });

  // A preload of a file that no @font-face declares would download a font the page never uses.
  it.each(['body', 'heading'] as const)(
    'are the ones the %s preload names',
    (face) => {
      expect(declared()).toContain(themeFontFile(face));
    },
  );
});
