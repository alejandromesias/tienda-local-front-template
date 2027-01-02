// The tokens the core's code and styles read by name: a theme without one leaves an animation or the page width empty.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const CSS = readFileSync(
  new URL('../theme/theme.css', import.meta.url),
  'utf8',
);

describe('the theme', () => {
  it.each(['--grow-scale', '--grow-opacity', '--container-page'])(
    'declares %s',
    (token) => {
      expect(CSS).toMatch(new RegExp(`^\\s*${token}:\\s*[^;]+;`, 'm'));
    },
  );
});
