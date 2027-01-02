// The stand-ins for a heading face of its own: local faces sized to it, so a headline keeps its lines while the
// font loads. The home page does not preload that face (docs/theming.md), so the stand-in is what it shows first.
// A theme with one face for headings and body needs none, and the test's name says so.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const CSS = readFileSync(
  fileURLToPath(new URL('../../theme/theme.css', import.meta.url)),
  'utf8',
).replace(/\/\*[\s\S]*?\*\//g, '');

/** The value of a declaration in one rule, with its whitespace collapsed. */
function declaration(rule: string, name: string): string | undefined {
  return rule
    .match(new RegExp(`${name}:([^;]*);`))?.[1]
    ?.replace(/\s+/g, ' ')
    .trim();
}

const unquoted = (name: string): string =>
  name.trim().replace(/^["']|["']$/g, '');

/** The families a font token lists, in order. */
const stack = (token: string): string[] =>
  (declaration(CSS, token) ?? '').split(',').map(unquoted);

/** The `@font-face` rules that declare one family. */
const facesOf = (family: string): string[] =>
  (CSS.match(/@font-face\s*\{[^}]*\}/g) ?? []).filter(
    (rule) => unquoted(declaration(rule, 'font-family') ?? '') === family,
  );

const styles = (rules: readonly string[]): string[] => [
  ...new Set(rules.map((rule) => declaration(rule, 'font-style') ?? 'normal')),
];

const [heading = ''] = stack('--font-heading');
const [body = ''] = stack('--font-body');

// A face the page has to download, and that the body text does not already bring.
const needsStandIn =
  heading !== body &&
  facesOf(heading).some((rule) => declaration(rule, 'src')?.includes('url('));

describe('the heading font', () => {
  it('is named by both font tokens', () => {
    expect(heading).not.toBe('');
    expect(body).not.toBe('');
  });

  it(
    needsStandIn
      ? `"${heading}" has stand-ins sized to it, with every style it declares`
      : `"${heading}" needs no stand-in: it is the body's face, or no file is downloaded for it`,
    () => {
      const standIns = stack('--font-heading').filter((family) =>
        facesOf(family).some((rule) =>
          declaration(rule, 'src')?.startsWith('local('),
        ),
      );
      if (!needsStandIn) return expect([heading, body]).not.toContain('');

      expect(standIns.length).toBeGreaterThan(0);
      for (const family of standIns) {
        const faces = facesOf(family);
        expect(styles(faces).sort(), family).toEqual(
          styles(facesOf(heading)).sort(),
        );
        for (const rule of faces) {
          for (const name of [
            'size-adjust',
            'ascent-override',
            'descent-override',
            'line-gap-override',
          ]) {
            expect(declaration(rule, name), `${family} ${name}`).toMatch(
              /^\d+(\.\d+)?%$/,
            );
          }
        }
      }
    },
  );
});
