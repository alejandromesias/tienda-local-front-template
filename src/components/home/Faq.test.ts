import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it, vi } from 'vitest';
import Faq from './Faq.astro';

const PHONE = '593990000000';

vi.mock('../../lib/settings', () => ({
  getWhatsApp: async () => ({ phone: '593990000000' }),
}));

const COPY = {
  anchor: 'faq',
  eyebrow: 'Dudas',
  title: 'Preguntas',
  lead: 'Escríbenos.',
  askLabel: 'Preguntar',
  askMessage: '¡Hola Otra Tienda! Tengo una pregunta.',
  items: [
    {
      anchor: 'faq-envios',
      question: '¿Envían?',
      answer: 'Otra Tienda envía desde $30.',
    },
  ],
};

async function render(copy: object = COPY): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(Faq, { props: { copy } });
}

describe('Faq', () => {
  it('opens WhatsApp with the question message of the section', async () => {
    const html = await render();
    const expected = `https://wa.me/${PHONE}?text=${encodeURIComponent('¡Hola Otra Tienda! Tengo una pregunta.')}`;
    expect(html).toContain(`href="${expected}"`);
  });

  it('gives each question its anchor as the id of its details, so a link can open it', async () => {
    const html = await render();
    expect(html).toContain(
      '<details id="faq-envios" class="faq-details group scroll-mt-24"',
    );
  });

  it('draws a question without an anchor without an id', async () => {
    const html = await render({
      ...COPY,
      items: [{ question: '¿Envían?', answer: 'Sí.' }],
    });
    expect(html.match(/<details[^>]*>/)?.[0]).toBe(
      '<details class="faq-details group scroll-mt-24" open>',
    );
  });
});
