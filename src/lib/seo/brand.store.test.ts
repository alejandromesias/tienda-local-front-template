// The store's theme gives the brand colours, and its public/ holds the icons the manifest and the pages name.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BRAND_COLOR, THEME_COLOR } from './brand';
import { webManifest } from './manifest';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

/** The value of a custom property inside the block that opens with `opener`, in theme.css, read apart from brand.ts. */
function valueIn(opener: RegExp, name: string): string | undefined {
  const css = readFileSync(join(ROOT, 'src/theme/theme.css'), 'utf8');
  const block = css.match(opener)?.[1] ?? '';
  const value = block.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6});`));
  return value?.[1];
}

/** Width and height and colour type of a PNG, from its IHDR chunk. */
function pngHeader(path: string): {
  width: number;
  height: number;
  colorType: number;
} {
  const bytes = readFileSync(path);
  expect(bytes.subarray(1, 4).toString('latin1')).toBe('PNG');
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
    colorType: bytes[25] ?? -1,
  };
}

const PUBLIC = join(ROOT, 'public');

describe('brand colours', () => {
  it('are the theme tokens of theme.css', () => {
    expect(valueIn(/@theme\s*\{([\s\S]*?)\n\}/, '--color-surface')).toBe(
      THEME_COLOR.light,
    );
    expect(valueIn(/\.dark\s*\{([\s\S]*?)\n\}/, '--color-surface')).toBe(
      THEME_COLOR.dark,
    );
    expect(valueIn(/:root\s*\{([\s\S]*?)\n\}/, '--color-icon-tile')).toBe(
      BRAND_COLOR,
    );
  });
});

describe('the icons of the store', () => {
  const manifest = webManifest(
    { name: 'MiTienda' },
    { city: 'Quito, Ecuador', countryCode: 'EC' },
  );

  it('lists icons that exist and have the size they declare, with a maskable one', () => {
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(
      true,
    );
    for (const icon of manifest.icons) {
      const file = join(PUBLIC, icon.src);
      expect(existsSync(file), icon.src).toBe(true);
      const side = Number(icon.sizes.split('x')[0]);
      expect(pngHeader(file)).toMatchObject({ width: side, height: side });
    }
  });

  it('ships a 180 px opaque apple touch icon (no alpha channel)', () => {
    const header = pngHeader(join(PUBLIC, 'apple-touch-icon.png'));
    expect(header).toMatchObject({ width: 180, height: 180 });
    expect([0, 2]).toContain(header.colorType);
  });

  it('ships a favicon.ico with the 16 and 32 px entries', () => {
    const ico = readFileSync(join(PUBLIC, 'favicon.ico'));
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
    // One directory entry of 16 bytes per picture, its width in the first byte.
    const sides = Array.from({ length: ico.readUInt16LE(4) }, (_, index) =>
      ico.readUInt8(6 + 16 * index),
    );
    expect(sides).toEqual(expect.arrayContaining([16, 32]));
  });
});
