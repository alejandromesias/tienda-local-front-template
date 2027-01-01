import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AboutClosing from './AboutClosing.astro';

// The store's WhatsApp number, which the test changes to show the button with none.
const store = vi.hoisted(() => ({ phone: '593990000000' }));

vi.mock('../../lib/settings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/settings')>()),
  getWhatsApp: async () => ({
    phone: store.phone,
    greetingTemplate: '¡Hola Marca! Quiero hacer un pedido.',
  }),
}));

const CLOSING = {
  title: '¿Hacemos tu pedido?',
  shop: { label: 'Ver productos', href: '/tienda/' },
  whatsappLabel: 'Escríbenos por WhatsApp',
};

const GREETING = '¡Hola Marca! Quiero hacer un pedido.';

async function render(): Promise<string> {
  const container = await AstroContainer.create();
  return container.renderToString(AboutClosing, {
    props: { copy: CLOSING },
  });
}

beforeEach(() => {
  store.phone = '593990000000';
});

describe('AboutClosing', () => {
  it('shows the question and both buttons from the copy', async () => {
    const html = await render();
    expect(html).toContain('¿Hacemos tu pedido?');
    expect(html).toContain('Ver productos');
    expect(html).toContain('Escríbenos por WhatsApp');
  });

  it('opens WhatsApp at the store number with the store greeting, as a link that is on', async () => {
    const html = await render();
    const expected = `https://wa.me/593990000000?text=${encodeURIComponent(GREETING)}`;
    expect(html).toContain(`href="${expected}"`);
    // The disabled attribute, not the disabled: variant of a class name.
    expect(html).not.toMatch(/<button[^>]*\sdisabled(?=[\s>=])/);
    expect(html).not.toContain('aria-disabled="true"');
  });

  it('is an off button, with no link to WhatsApp, when the store has no number', async () => {
    store.phone = '';
    const html = await render();
    expect(html).not.toContain('wa.me');
    expect(html).toMatch(/<button[^>]*\sdisabled(?=[\s>=])/);
    expect(html).toContain('Escríbenos por WhatsApp');
  });

  it('sends the shop button to the shop, with its own label', async () => {
    const html = await render();
    expect(html).toMatch(/href="\/tienda\/"[^>]*>\s*Ver productos/);
  });
});
