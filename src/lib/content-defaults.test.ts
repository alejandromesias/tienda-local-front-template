import { afterEach, describe, expect, it, vi } from 'vitest';
import { ROOT_LANGUAGE } from '../store.config';
import { TEXT_DEFAULTS } from './content-defaults';
import { headerSchema } from './settings/schemas/header';
import {
  SPANISH_BUY_TEXTS,
  SPANISH_CART_TEXTS,
  SPANISH_TEXTS,
} from './spanish-texts';

describe('content defaults', () => {
  afterEach(() => {
    vi.doUnmock('../store.translations');
    vi.resetModules();
  });

  it("are the core's Spanish texts for a store that registers none", () => {
    expect(TEXT_DEFAULTS).toEqual(SPANISH_TEXTS);
  });

  it('are the texts a store registers for its first language, with the switches of the core', async () => {
    const { settings, pages } = SPANISH_TEXTS;
    const textDefaults = {
      cart: { ...SPANISH_CART_TEXTS, undoLabel: 'Undo' },
      buy: { ...SPANISH_BUY_TEXTS, askCancel: 'Cancel' },
      settings: {
        ...settings,
        header: { ...settings.header, skipLabel: 'Skip to content' },
      },
      pages: {
        ...pages,
        product: { ...pages.product, photoButtonLabel: 'Photo {n}' },
      },
    };
    vi.resetModules();
    vi.doMock('../store.translations', () => ({
      TRANSLATIONS: { [ROOT_LANGUAGE]: { collections: {}, textDefaults } },
    }));
    const defaults = await import('./content-defaults');
    const schemas = await import('./settings/schemas/header');

    expect(defaults.CART_TEXT_DEFAULTS.undoLabel).toBe('Undo');
    expect(defaults.BUY_TEXT_DEFAULTS.askCancel).toBe('Cancel');
    expect(defaults.PHOTO_BUTTON_LABEL).toBe('Photo {n}');
    expect(defaults.TEXT_DEFAULTS.pages.product.mobileBar).toBe(
      pages.product.mobileBar,
    );
    expect(defaults.TEXT_DEFAULTS.settings.analytics).toEqual(
      settings.analytics,
    );
    expect(
      schemas.headerSchema().parse({
        kind: 'header',
        nav: [{ label: 'Home', href: '/' }],
        whatsappLabel: 'WhatsApp',
      }).skipLabel,
    ).toBe('Skip to content');
  });

  it('keeps the text a file writes, and gives the defaults for the ones it leaves out', () => {
    expect(
      headerSchema().parse({
        kind: 'header',
        nav: [{ label: 'Inicio', href: '/' }],
        whatsappLabel: 'WhatsApp',
        skipLabel: 'Ir al contenido',
      }),
    ).toEqual({
      kind: 'header',
      nav: [{ label: 'Inicio', href: '/' }],
      whatsappLabel: 'WhatsApp',
      skipLabel: 'Ir al contenido',
      aria: TEXT_DEFAULTS.settings.header.aria,
      theme: TEXT_DEFAULTS.settings.header.theme,
    });
  });
});
