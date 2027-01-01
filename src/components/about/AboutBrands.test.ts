import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import AboutBrands from './AboutBrands.astro';

async function render(brands: string[]): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(AboutBrands, {
    props: {
      copy: {
        eyebrow: 'Marcas',
        title: 'Marcas de la tienda',
        moreLabel: 'Ver todas',
      },
      brands,
    },
  });
}

/** The href of each chip, in order, with the HTML escapes of an attribute undone. */
function chipHrefs(html: string): string[] {
  return [...html.matchAll(/<a\s[^>]*href="([^"]*)"/g)].map((match) =>
    (match[1] ?? '').replaceAll('&#39;', "'").replaceAll('&amp;', '&'),
  );
}

describe('AboutBrands', () => {
  it('links each brand chip to the search results of that brand', async () => {
    const html = await render(['Hierbaviva', "Luna's & Sol"]);
    expect(chipHrefs(html)).toEqual([
      '/buscar/?q=Hierbaviva',
      "/buscar/?q=Luna's%20%26%20Sol",
    ]);
  });

  it('shows the brand name as the text of its link', async () => {
    const html = await render(['Hierbaviva']);
    expect(html).toMatch(
      /href="\/buscar\/\?q=Hierbaviva"[^>]*>\s*Hierbaviva\s*<\/a>/,
    );
  });

  it('has a button for the rest only when there are more brands than a phone shows first', async () => {
    const names = (count: number) =>
      Array.from({ length: count }, (_, index) => `Marca ${index}`);
    expect(await render(names(11))).toContain('data-brands-more');
    expect(await render(names(10))).not.toContain('<button');
  });

  it('has one chip, a link, for each brand and none for the shop', async () => {
    const html = await render(['Hierbaviva', 'Sierra Alta', 'Valle Verde']);
    expect(chipHrefs(html)).toHaveLength(3);
    expect(chipHrefs(html)).not.toContain('/tienda/');
  });

  it('sets no space above or below itself, so removing it leaves the page column gap', async () => {
    const tag = (await render(['Hierbaviva'])).match(/<section\b[^>]*>/)?.[0];
    expect(tag).toBeDefined();
    expect(tag).not.toMatch(/\b[pm][tb]-/);
  });
});
