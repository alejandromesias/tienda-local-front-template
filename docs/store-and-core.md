# Store and core

A **store** made from this template changes the files below. Everything else is the **core**, shared by every store. The example store in the repository is invented.

## Store files

[`layers.json`](../layers.json) is the list of which layer each tracked path belongs to; this page explains it. A store's files are in three layers: **theme**, **content** and **config** (its names and settings).

| Path | Layer | What it holds |
| --- | --- | --- |
| `src/content/` | content | The texts, in Spanish: pages, settings, categories, products, information pages (`src/content/info/`, any number). Every file of `pages/` and `settings/` must exist, or the build fails; only `settings/analytics.yaml` is optional |
| `src/assets/` | content | Pictures: products, site photos, the logo `src/assets/site/logo.png`, the optional `logo-dark.png`, Instagram tiles and TikTok screenshots |
| `src/data/settings/sku.json` | config | The SKU prefix and the minimum number of digits |
| `src/theme/` | theme | The theme: tokens, the fonts' rules, the store's own CSS and the page sections it replaces ([theming.md](theming.md)) |
| `public/` icons and `public/fonts/` | theme | `favicon.ico`, `favicon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, and the font files |
| `src/store.config.ts` | config | Project name, placeholder address, saved-data keys, market, languages, page address words, default catalog and checkout |
| `wrangler.jsonc` | config | The store's Worker |
| `src/store.translations.ts` | config | The collections and default texts of each [other language](#another-language), and the default texts of a first language that is not Spanish. Empty here |

The unit tests are core too, both kinds: [core tests and store tests](development/testing.md#core-tests-and-store-tests). A store changes neither.

The core is the rest: components, layouts, views, pages, integrations, `src/lib/`, the other styles, `public/_headers`, `scripts/`, `tooling/`, `.github/`, `.githooks/`, `docs/`, `anangke.json`, `astro.config.mjs` and `package.json`. A change to the core belongs in the template, so that every store can take it. Shopify is a part of the core that comes off ([catalog-sources.md](catalog-sources.md)).

`examples/` is a layer of its own, **example**: another invented store's files, under the same paths, which the site does not read ([examples/madrugal/README.md](../examples/madrugal/README.md)). `npm run check:example` builds and unit-tests a copy of the repository with them in place, and CI does the same (the check `second store`), so that the core does not tie itself to the store in place.

### The layer check

`npm run check:layers`, a fast gate, holds `layers.json` to the tree. It fails when:

- a tracked file has no layer, or is listed twice: a new file or folder goes in one layer;
- an entry matches no tracked file;
- a core file holds a store's name: the `name` of `src/content/settings/site.yaml`, or that of a store in `examples/`, as whole words in any case, also joined by hyphens. Write "the example store", or the folder path (`examples/<folder>/`), which is allowed.

An entry that ends in `/` is a folder and any other is one file, with no wildcard, so each is also a git pathspec. Two lists go with the layers:

- `storeWrites`: core files where a store writes its names. They may hold the name of the store in place, never that of an example.
- `nameAllowed`: a core file that may hold a name for another reason, with that reason. It is empty.

### Without the example store

A store made from the template can delete `examples/`. Then also empty the `example` list of `layers.json`, delete `.github/workflows/second-store.yml`, `scripts/check-example.ts` and `scripts/check-example.test.ts`, take `check:example` out of `package.json`, and take `second store` out of the required checks of the branch.

## Change a store's names

There is no setup command yet, so do this by hand. Do it before the store is published.

1. **`src/store.config.ts`:** `PROJECT_NAME`, `SITE_PLACEHOLDER_URL`, the four saved-data keys (the prefix `tienda-`) and, if the store wants others, the [page address words](#page-addresses). They are written here only, and no test of the core writes them out.
2. **Files that cannot import that module:**
   - `package.json`: `name`, `description`, `repository`. Then run `npm install` to update the lockfile.
   - `wrangler.jsonc`: `name`, the same as the Worker in Cloudflare.
   - `tooling/security/gitleaks.toml`: `title`.
   - `.github/workflows/ci.yml`, `mutation-branch.yml`, `mutation-full.yml`: the commit author.
   - `.devtemplate.json`: name, title, description and repository.
   - `anangke.json`: the [page addresses](#page-addresses).
   - `README.md`, `docs/`, `LICENSE`. In `docs/` write the project name, not the store's name, which the [layer check](#the-layer-check) refuses there.
3. **Content** (the CMS can edit most of it):
   - `src/content/settings/site.yaml`: `name`, titles, description, `shareImageAlt`. Texts that write `{store}` follow `name`.
   - `src/content/settings/store.yaml`: phone, address, hours, accounts, map, free shipping, card surcharge, `orderPrefix`, notices.
   - Search `src/content/` for the example name and for `de ejemplo`: some prose and picture texts write them out.
   - `src/data/settings/sku.json` and the categories' `skuCode`, then the products and their SKUs. If the prefix or the number of digits changes, run `npm run content-model`: [content-model.md](content-model.md) shows the format.
4. **Look:** [theming.md](theming.md).
5. **Take out the private-names check** (below).
6. **Check:** `npm test` and `npm run check:layers`. The store tests read these files and say what is not sound in them; the layer check names a core file that holds the store's name.

### The private-names check

The template refuses private data of its own (see [development.md](development.md), "Private names"). It also refuses **every Ecuadorian mobile number** but the fake `0990000000`, so a store cannot commit its own phone, and its commits fail without the private list. In the store's repository:

1. Delete `.github/workflows/private-names.yml`, `.githooks/commit-msg`, `scripts/check-private-names.ts` and `scripts/check-private-names.test.ts`.
2. In `.githooks/pre-commit`, delete the line that runs the script.
3. Delete the "Private names" section of `docs/development.md` and the mentions of the check in `README.md` ("Install and run"), `AGENTS.md`, `docs/development/ci-pipeline.md` and `docs/development/quality-tooling.md`.
4. If the branch rules require the check `private names`, remove it from them.

A store that has data to protect can keep the check instead, with its own list and without the mobile-number rule.

## Page addresses

`ADDRESS_WORDS` in `src/store.config.ts` names the word of each page's address (`tienda`, `producto`, `combos`, `buscar`, `nosotros`, `contacto`, `info`). The anchors (`MAP_ANCHOR`, `FAQ_ANCHOR`) and query words (`SEARCH_PARAM`, `VARIANT_PARAM`) are beside them. The routes, the pages, the menu and the sitemap follow. A word is lowercase letters, digits and hyphens; the build stops on any other, on two pages at one address, and on a language code or a name that `src/pages/` or `public/` serves. The word of `combos` must be the same in every language.

Change these by hand with the word:

- `anangke.json`: `pages`, `permalink` and `reload`. A store test (`src/lib/cms-addresses.store.test.ts`) names what differs.
- The links written in `src/content/`: the build stops and lists them.
- The section of `src/content/pages/home.yaml` whose `anchor` is the FAQ anchor, if that changes. A store test (`src/lib/pages/schemas/home.store.test.ts`) names it.

The tests need no change: the core's unit tests run with words of their own, and the browser suite and `scripts/lighthouse.ts` take the words from the config.

## Another market

`src/store.config.ts` holds the language, country, currency, price format and phone format (Ecuador, USD). The core's unit tests run with fixed values of these (`test/core-settings.ts`), so changing them breaks none.

The defaults of the texts a content file may leave out are Spanish and part of the core (`src/lib/spanish-texts.ts`). A store whose first language is another one gives its own in `src/store.translations.ts`: under the language's code, `collections: {}` and `textDefaults` with every text (the type names them). Then run `npm run content-model`, since [content-model.md](content-model.md) shows the defaults. Build once with `npm run build -- --force`: Astro keeps the content it read before, with the old defaults in it.

## Another language

The site is in the first language of `SITE_LANGUAGES`, at the root. A store adds one under `/<code>/` without editing the core:

1. **`src/store.config.ts`:** add the code to `SITE_LANGUAGES`, and its words to `ADDRESS_WORDS` (same `combos` word).
2. **`src/store.translations.ts`:** under the code, `textDefaults` (every text of `src/lib/spanish-texts.ts`; the type names them) and `collections`, a name of your own for each kind to translate: `products`, `categories`, `pages`, `settings`, `info`. `src/content.config.ts` declares them.
3. **Files:** in `src/content/<code>/<kind>/`, with the file names of the main ones. A page, settings or information file is written whole, like the main one; texts it may leave out come from `textDefaults`. `settings/store.yaml` holds the phone, the amounts and the address beside the opening hours. Left untranslated, its texts show in the first language; translated, every value is written twice and must be changed in both. A product holds only `title`, `variants` (`id` and `title`), `benefits`, `includes`, `promo`, `imageAlts` (the descriptions of the photos, in the order of the main product's; a photo with none takes the translated title) and the description as the body. A category holds `title` and `description`.
4. **CMS:** in `anangke.json`, add the collections with the `permalink` of their pages, the addresses of the new pages under `pages`, and the search page under `reload`. `src/lib/cms-addresses.store.test.ts` names what is missing.

A file with no translation shows the **whole main one**; nothing is mixed field by field. A text that a product's translation leaves out (benefits, contents, offer, description) is not shown in that language; only a variant left out keeps its main name. A translated file or variant id that matches no main one is ignored without a message. Prices, SKUs, stock and photos always come from the main product, and whether an information page is hidden, and its order, from the main file.

A page reads its language from its address (`langOf` in `src/lib/routes.ts`) and passes it to the components and readers; `routesFor(lang)` builds the addresses. The sitemap and the link checks go through every language. Each language has its own search index and cart prices (`search-index.json`, `cart-prices.json`, under `/<code>/` for another language), so search and the cart show its names; a saved order stays as it was sent. Not per language yet: the 404 page, the web manifest and the structured data of the business.

## What must not change once a store is live

- **The four saved-data keys.** They hold the cart, the past orders and the chosen theme in each visitor's browser; a new key opens empty. If a key must change, read the old one first and remove it after, as `LEGACY_ORDER_KEY` is handled.
- **The SKU prefix** and written SKUs and variant ids: orders name them.
- **Handles** (product, category and information file names): they are page addresses.
