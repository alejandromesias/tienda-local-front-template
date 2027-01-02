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

  it('shows no section type twice', () => {
    const types = shownSections().map((section) => section.type);

    expect(new Set(types).size).toBe(types.length);
  });

  it('keeps the screenshots of the TikTok widget under their fixed file names', () => {
    for (const section of shownSections()) {
      if (section.type !== 'social') continue;
      const { mobile, desktop } = section.tiktok.snapshots;
      if (mobile) expect(mobile.src).toContain('widget-mobile.png');
      if (desktop) expect(desktop.src).toContain('widget-desktop.png');
    }
  });

  it('gives the questions section the anchor the footer links to', () => {
    for (const section of shownSections()) {
      if (section.type === 'faq') expect(section.anchor).toBe(FAQ_ANCHOR);
    }
  });
});
