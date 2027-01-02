// Module-graph rules (`npm run depcruise`, a gate of `npm run check` and of the pre-commit hook). The generic rules
// below hold for every project, the two starter layer rules (lib, components) included. Add the project's own layer rules as the architecture settles (PLAYBOOK stage 2):
// each one names a boundary the design relies on and says why. Patterns from earlier projects:
//   - a browser-shipped folder stays browser-safe: no node: builtins, no server modules;
//   - a contract or shared-types folder is a leaf: it imports no other part of the app;
//   - a risky capability (child_process, fs writes, a framework's server API) is allowed in one folder only;
//   - a package that is imported for types only uses `import type` (dependencyTypesNot: ['type-only']).
const SRC = '^src/';
const TESTS = '(\\.test\\.tsx?$|/test/|/tests/)';
// The core components under src/components/ that a theme may draw with, beside ui/ and icons/. Each reads the
// settings itself, so the theme reads none. docs/theming.md lists the same ones, and a test holds the two equal.
const THEME_PARTS = [
  'ProductCard',
  'WhatsAppButton',
  'contact/ContactCards',
  'contact/ContactForm',
];

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment:
        'Import cycles, type-only imports included (tsPreCompilationDeps).',
      from: {},
      to: { circular: true },
    },
    {
      name: 'no-test-in-production',
      comment: 'Production code must not import tests, helpers or fixtures.',
      severity: 'error',
      from: { path: SRC, pathNot: TESTS },
      to: { path: TESTS },
    },
    {
      name: 'no-orphans',
      comment:
        'Reports only; Knip gates dead code. Entry files loaded by path or by the framework look orphaned.',
      severity: 'warn',
      from: {
        orphan: true,
        pathNot: [
          '(^|/)\\.[^/]+\\.(c|m)?js$',
          '\\.d\\.ts$',
          '(^|/)tsconfig\\.json$',
          'vitest[^/]*\\.config\\.ts$',
          // Astro loads pages, layouts reached only from pages, and the content config by convention.
          '^src/pages/',
          // Put at their addresses by src/integrations/store-pages.ts, by path.
          '^src/views/',
          '^src/content\\.config\\.ts$',
          '^src/middleware\\.ts$',
        ],
      },
      to: {},
    },
    {
      name: 'not-to-unresolvable',
      comment: 'virtual: and astro: specifiers are not packages.',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true, pathNot: ['^virtual:', '^astro:'] },
    },
    {
      name: 'lib-not-to-ui',
      comment:
        'Layers: pages and layouts compose components, and components use lib. lib is the bottom layer and must not import components, layouts, pages or views at runtime. Type-only imports are allowed: they are erased at build. Tests may read component data.',
      severity: 'error',
      from: { path: '^src/lib/', pathNot: TESTS },
      to: {
        path: '^src/(components|layouts|pages|views)/',
        dependencyTypesNot: ['type-only'],
      },
    },
    {
      name: 'components-not-to-pages',
      comment:
        'Layers: pages and views compose components; a component must not import either.',
      severity: 'error',
      from: { path: '^src/components/' },
      to: { path: '^src/(pages|views)/' },
    },
    {
      name: 'browser-safe',
      comment:
        'Modules that ship to the browser must not import astro:*, data files, settings readers or server-only commerce modules. Type-only imports are allowed: they are erased at build and add nothing to the bundle.',
      severity: 'error',
      from: {
        path: '^src/lib/(analytics/|cart\\.ts$|checkout/|catalog/|contact/|home/|locale\\.ts$|money\\.ts$|shopify/(checkout|env)\\.ts$|text\\.ts$|ui/)',
        pathNot: TESTS,
      },
      to: {
        path: '^(astro:|src/data/|src/lib/settings/|src/lib/commerce/(index|content|sku-check-loader|sources)\\.ts$|src/lib/shopify/(api|loader|source)\\.ts$)',
        dependencyTypesNot: ['type-only'],
      },
    },
    {
      name: 'shopify-is-removable',
      comment:
        'The Shopify module can be taken out (docs/catalog-sources.md): outside its folder, only the two registration points import it.',
      severity: 'error',
      from: {
        pathNot:
          '^src/lib/(shopify/|commerce/sources\\.ts$|ui/hosted-checkouts\\.ts$)',
      },
      to: { path: '^src/lib/shopify/' },
    },
    {
      name: 'content-language-server-only',
      comment:
        'The content language (CMS_LANGUAGE) is read once, at build or sync, by the content config, and handed to the schemas. No other module may import the reader, so the setting never reaches a browser bundle.',
      severity: 'error',
      from: {
        pathNot: ['^src/content\\.config\\.ts$', TESTS],
      },
      to: { path: '^src/lib/content-language\\.ts$' },
    },
    {
      name: 'settings-access',
      comment:
        'Only build-time config, commerce modules and scripts read data settings (sku.json); everything else reads the settings collection through src/lib/settings during render.',
      severity: 'error',
      from: {
        pathNot: '^(src/content\\.config\\.ts$|src/lib/commerce/|scripts/)',
      },
      to: { path: '^src/data/settings/' },
    },

    // The theme layer (src/theme/, docs/theming.md). dependency-cruiser reads no .astro or .css file, so
    // src/lib/theme-boundaries.test.ts applies these rules, and the ones above, to the imports of those files, and
    // to the imports no module graph shows (such as import.meta.glob).
    {
      name: 'theme-through-section-list',
      comment:
        'Core code reaches the theme only through its entry files, so a store can swap the folder whole: SectionList is the one for the code. The modules that read theme.css as text while the site is built (src/lib/photo-theme.ts, src/lib/theme-fonts.ts, src/lib/seo/brand.ts) are the named exception: they read the file and import nothing.',
      severity: 'error',
      from: {
        path: SRC,
        pathNot: [
          '^src/theme/',
          '^src/components/sections/SectionList\\.astro$',
          TESTS,
        ],
      },
      to: { path: '^src/theme/', pathNot: '\\.css$' },
    },
    {
      name: 'theme-section-list-takes-the-list',
      comment:
        'SectionList takes sections.ts and no other theme file: what a theme replaces is what its list says.',
      severity: 'error',
      from: { path: '^src/components/sections/SectionList\\.astro$' },
      to: { path: '^src/theme/', pathNot: '^src/theme/sections\\.ts$' },
    },
    {
      name: 'theme-css-through-global-css',
      comment:
        "The theme's CSS is loaded by global.css only, which keeps the cascade order in one place.",
      severity: 'error',
      from: {
        path: SRC,
        pathNot: ['^src/theme/', '^src/styles/global\\.css$', TESTS],
      },
      to: { path: '^src/theme/.*\\.css$' },
    },
    {
      name: 'theme-takes-ui-and-pure-helpers',
      comment:
        "A theme component draws from its props, so it works with any store's content and survives core updates: it may import types, the ui parts, the icons, the core parts listed above and the helpers that read no content or setting, but no content file, reader or other core component.",
      severity: 'error',
      from: { path: '^src/theme/' },
      to: {
        path: '^(src/|astro:content$)',
        pathNot: [
          '^src/theme/',
          '^src/components/(ui|icons)/',
          `^src/components/(${THEME_PARTS.join('|')})\\.astro$`,
          '^src/lib/((cms-mark|locale|money|routes|text)\\.ts$|(catalog|contact|home|ui)/)',
        ],
        dependencyTypesNot: ['type-only'],
      },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    // node_modules is not excluded here: an excluded package drops its edges, so `node_modules/...` matchers never
    // fire. doNotFollow above already stops the walk there.
    exclude: {
      path: ['^reports/', '^dist/', '\\.astro/', 'test/fixtures'],
    },
    parser: 'swc',
    // Count `import type` as an edge, so a cycle made of types alone is reported.
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
    },
    moduleSystems: ['es6', 'cjs'],
  },
};
