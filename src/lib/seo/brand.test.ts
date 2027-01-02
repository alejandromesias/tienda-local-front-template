import { describe, expect, it } from 'vitest';
import { BRAND_COLOR, THEME_COLOR, tokenIn } from './brand';
import { webManifest } from './manifest';

describe('tokenIn', () => {
  const CSS = `@theme {
  --color-surface: #f7f8f2;
  --color-surface-tint: #eaf0e1;
}
.dark {
  --color-surface: #131a12;
}
:root {
  /* --color-icon-tile: #000000; */
  --color-icon-tile: #477029;
}
`;

  it('reads a token from the block it is named for, ignoring comments', () => {
    expect(tokenIn(CSS, 'light', '--color-surface')).toBe('#f7f8f2');
    expect(tokenIn(CSS, 'dark', '--color-surface')).toBe('#131a12');
    expect(tokenIn(CSS, 'root', '--color-icon-tile')).toBe('#477029');
  });

  it('does not take a longer token name for the one asked for', () => {
    expect(() =>
      tokenIn(
        '@theme {\n  --color-surface-tint: #eaf0e1;\n}\n',
        'light',
        '--color-surface',
      ),
    ).toThrow('theme.css: --color-surface is missing from the light block');
  });

  it('stops the build when a token is not in the block', () => {
    expect(() => tokenIn(CSS, 'dark', '--color-surface-tint')).toThrow(
      'theme.css: --color-surface-tint is missing from the dark block',
    );
  });
});

describe('web manifest and icons', () => {
  const manifest = webManifest(
    { name: 'MiTienda' },
    { city: 'Quito, Ecuador', countryCode: 'EC' },
  );

  it('names the store in Spanish and takes the brand colours', () => {
    expect(manifest.name).toBe('MiTienda EC');
    expect(manifest.short_name).toBe('MiTienda');
    expect(manifest.lang).toBe('es');
    expect(manifest.start_url).toBe('/');
    expect(manifest.theme_color).toBe(BRAND_COLOR);
    expect(manifest.background_color).toBe(THEME_COLOR.light);
  });
});
