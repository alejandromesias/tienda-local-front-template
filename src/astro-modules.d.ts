// `tsc` does not read `.astro` files. This declares them as components, so a test can import one
// and render it through the container API.
declare module '*.astro' {
  import type { AstroComponentFactory } from 'astro/runtime/server/index.js';

  const component: AstroComponentFactory;
  export default component;
}

// The theme button's script imports the store config with this query, for a copy of the module of its own
// (src/lib/ui/theme.ts).
declare module '*?theme-script' {
  export const THEME_KEY: string;
}
