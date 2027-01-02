// The settings the core's unit tests run with, whatever the store's own say: one language, one market and one set
// of page address words. The expected texts of those tests are written for these values. The store's names
// (project, placeholder address, saved-data keys) stay its own: a test takes them from the config by name.
// The store's tests (*.store.test.ts) do not load this file.
import { vi } from 'vitest';

vi.mock('../src/store.config.ts', async (importOriginal) => {
  const { CORE_VALUES } = await import('./core-values');
  return {
    ...(await importOriginal<typeof import('../src/store.config.ts')>()),
    ...CORE_VALUES,
  };
});

vi.mock('../src/store.translations.ts', () => ({ TRANSLATIONS: {} }));
