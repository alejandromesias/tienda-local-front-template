// The store's tests: they read the store's own files (config, content, theme, icons) and check that they are sound,
// whatever the store is. A test of the core's code does not belong here (vitest.app.config.ts).
import { getViteConfig } from 'astro/config';

export default getViteConfig({
  test: {
    name: 'store',
    include: ['src/**/*.store.test.{ts,tsx}'],
  },
});
