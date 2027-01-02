// The store's home page, as the build reads it: what the rest of the site needs of it.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'astro/zod';
// js-yaml (a dev dependency) ships no type declarations; its load() returns the parsed value.
// @ts-expect-error -- untyped module
import { load } from 'js-yaml';
import { describe, expect, it } from 'vitest';
import { FAQ_ANCHOR } from '../../../store.config';
import { homeSchema } from './home';

const file = fileURLToPath(
  new URL('../../../content/pages/home.yaml', import.meta.url),
);

describe('src/content/pages/home.yaml', () => {
  const shownSections = () =>
    homeSchema(() => z.string())
      .parse(load(readFileSync(file, 'utf8')))
      .sections.filter((section) => !section.hidden);

  it('gives a questions section, if it has one, the anchor the footer links to', () => {
    const anchors = shownSections()
      .filter((section) => section.type === 'faq')
      .map((section) => section.anchor);

    if (anchors.length > 0) expect(anchors).toContain(FAQ_ANCHOR);
  });
});
