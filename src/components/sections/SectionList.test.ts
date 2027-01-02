import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShownSection } from '../../lib/pages/sections';
import { SITE_LANGUAGES } from '../../store.config.ts';
import AboutBrands from '../about/AboutBrands.astro';
import Offers from '../home/Offers.astro';
import SectionList from './SectionList.astro';
import Replacement from './test/Replacement.astro';

const LANG = SITE_LANGUAGES[0];

/** The theme's list, filled by each test: the store's own list must not decide the result. */
const theme = vi.hoisted(() => ({
  SECTIONS: {} as Record<string, unknown>,
}));

vi.mock('../../theme/sections', () => theme);
vi.mock('../../lib/settings', () => ({
  getWhatsApp: async () => ({
    phone: '593990000000',
    offersTemplate: 'Hola',
  }),
  getSettings: async () => ({ newTabHint: '(abre pestaña)' }),
}));

const OFFERS = {
  type: 'offers',
  copy: {
    type: 'offers',
    hidden: false,
    anchor: 'ofertas',
    eyebrow: 'Ofertas',
    title: 'Novedades del mes',
    lead: 'Packs y rebajas.',
    buttonLabel: 'Quiero ofertas',
    helper: 'El chat se abre con tu texto.',
  },
} satisfies ShownSection;

const BRANDS = {
  type: 'brands',
  copy: {
    type: 'brands',
    hidden: false,
    anchor: 'marcas',
    eyebrow: 'Marcas',
    title: 'Las marcas',
    moreLabel: 'Ver más marcas',
  },
  brands: ['Uno', 'Dos'],
} satisfies ShownSection;

const render = async (
  component: Parameters<AstroContainer['renderToString']>[0],
  props: Record<string, unknown>,
): Promise<string> =>
  (await AstroContainer.create()).renderToString(component, { props });

/** The props the replacement wrote out, one entry for each time it was drawn. */
const givenProps = (html: string): unknown[] =>
  [...html.matchAll(/data-replacement="([^"]*)"/g)].map((found) =>
    JSON.parse((found[1] as string).replaceAll('&quot;', '"')),
  );

describe('SectionList', () => {
  beforeEach(() => {
    for (const type of Object.keys(theme.SECTIONS)) delete theme.SECTIONS[type];
  });

  it('draws the core section of every type when the theme lists none', async () => {
    const html = await render(SectionList, {
      lang: LANG,
      sections: [OFFERS, BRANDS],
    });

    expect(html).toContain(
      await render(Offers, { ...OFFERS, lang: LANG, first: true }),
    );
    expect(html).toContain(
      await render(AboutBrands, { ...BRANDS, lang: LANG, first: false }),
    );
    expect(givenProps(html)).toEqual([]);
  });

  it("draws the theme's component for a listed type, with the core component's props", async () => {
    theme.SECTIONS.brands = Replacement;

    const html = await render(SectionList, {
      lang: LANG,
      sections: [OFFERS, BRANDS],
    });

    expect(givenProps(html)).toEqual([{ ...BRANDS, lang: LANG, first: false }]);
    expect(html).toContain('<section id="marcas"');
    expect(html).toContain(
      await render(Offers, { ...OFFERS, lang: LANG, first: true }),
    );
    expect(html).not.toContain(
      await render(AboutBrands, { ...BRANDS, lang: LANG, first: false }),
    );
  });

  it('tells a replacement that it is the first section on the page', async () => {
    theme.SECTIONS.offers = Replacement;

    const html = await render(SectionList, {
      lang: LANG,
      sections: [OFFERS, BRANDS],
    });

    expect(givenProps(html)).toEqual([{ ...OFFERS, lang: LANG, first: true }]);
  });

  it("puts a replacement's own script on the page", async () => {
    theme.SECTIONS.offers = Replacement;

    const html = await render(SectionList, { lang: LANG, sections: [OFFERS] });

    expect(html).toMatch(/<script[^>]*Replacement\.astro/);
  });
});
