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
| `template.json` | config | The [record](#set-up-a-store) of the template: its repository, version and commit, the saved-data keys, whether the store was set up, and the example's texts |
| `src/store.translations.ts` | config | The collections and default texts of each [other language](#another-language), and the default texts of a first language that is not Spanish. Empty here |

The unit tests are core too, both kinds: [core tests and store tests](development/testing.md#core-tests-and-store-tests). A store changes neither.

The core is the rest: components, layouts, views, pages, integrations, `src/lib/`, the other styles, `public/_headers`, `scripts/`, `tooling/`, `.github/`, `.githooks/`, `docs/`, `anangke.json`, `astro.config.mjs` and `package.json`. A change to the core belongs in the template, so that every store can take it. Shopify is a part of the core that comes off ([catalog-sources.md](catalog-sources.md)).

In the template, `examples/` is a layer of its own, **example**: another invented store's files, under the same paths, which the site does not read ([examples/madrugal/README.md](../examples/madrugal/README.md)). `npm run check:example` builds and unit-tests a copy of the repository with them in place, and CI does the same (the check `second store`), so that the core does not tie itself to the store in place. The [setup](#set-up-a-store) deletes the folder from a store.

### The layer check

`npm run check:layers`, a fast gate, holds `layers.json` to the tree. It fails when:

- a tracked file has no layer, or is listed twice: a new file or folder goes in one layer;
- an entry matches no tracked file;
- a core file holds a store's name: the `name` of `src/content/settings/site.yaml`, or that of a store in `examples/`, as whole words in any case, also joined by hyphens. Write "the example store", or the folder path (`examples/<folder>/`), which is allowed.

An entry that ends in `/` is a folder and any other is one file, with no wildcard, so each is also a git pathspec. Two lists go with the layers:

- `storeWrites`: core files where a store writes its names. They may hold the name of the store in place, never that of an example.
- `nameAllowed`: a core file that may hold a name for another reason, with that reason. It is empty.

## Set up a store

A store is a copy of the template with a git history of its own. In it, commit everything, install the packages and run the setup once, before the store is published:

```sh
npm install
npm run setup
```

It asks for the store's name, project name, public address, Worker name, GitHub repository, SKU prefix, order prefix, phone and city, and whether it is a demo. It checks each answer, lists every file and value it will change, and asks before it writes. It can read all the answers from a JSON file instead, kept outside the checkout; `--yes` skips the last question:

```sh
npm run setup -- --answers ../answers.json --yes
```

```json
{
  "name": "<the store's name>",
  "project": "<lowercase-letters-and-hyphens>",
  "address": "https://<host>",
  "worker": "<name-of-the-worker>",
  "repository": "<owner>/<name>",
  "skuPrefix": "ABC",
  "orderPrefix": "ABC",
  "phone": "593990000000",
  "city": "Cuenca, Ecuador",
  "demo": false
}
```

A name that already stands in files of the core is warned about before the question: the [layer check](#the-layer-check) refuses those files until each is listed under `nameAllowed`. The repository is the store's own, not the template's.

The first time, an empty line leaves the order prefix out; later it keeps the value, and `-` takes it out.

It refuses a working tree with changes, so `git diff` shows its work and `git restore .` undoes it. It changes these files and no other:

| Files | What it writes |
| --- | --- |
| `src/store.config.ts` | Project name, public address (`SITE_PLACEHOLDER_URL`) and, the first time, the four saved-data keys |
| `template.json` | Store or demo, the keys, and the template's commit when the checkout is a clone of the template and the commit is one of the template's |
| `package.json`, `package-lock.json` | Name; also the description and repository |
| `wrangler.jsonc` | The Worker's name |
| `README.md` | The store's own, written the first time; later only its name and city lines |
| `src/content/settings/site.yaml`, `store.yaml` | Name; city, locality, phone and order prefix |
| `src/data/settings/sku.json`, the products, `docs/content-model.md` | A new SKU prefix |
| `examples/` | Deleted, the first time |

Run it again to change an answer: only what differs is written. The saved-data keys are written once, from the first project name, and the SKU prefix of a store that was set up cannot change.

### Left to do by hand

The setup ends with this list:

- **Content:** `src/content/` and `src/assets/`, the logo `src/assets/site/logo.png` included. Some prose and picture texts write the example out. The categories' `skuCode` and the products' SKUs follow the store's catalog.
- **Look:** the theme and the icons in `public/` ([theming.md](theming.md)).
- **Store data:** address, opening hours, social accounts and map, in `src/content/settings/store.yaml`.
- **Services:** the CMS, and Cloudflare with its build variables `SITE_URL` and `TEST_WHATSAPP_PHONE` ([publishing.md](publishing.md)).
- **Git:** `origin` must point at the store's own repository before the first push. While it is the template's, which is public, the private-names check is as strict as there.
- **GitHub:** the required checks of the branch ([ci-pipeline.md](development/ci-pipeline.md)).
- **`LICENSE`.**

Some files keep the template's project name, which nothing reads in a store: `.devtemplate.json`, the commit author of the workflows and the title of `tooling/security/gitleaks.toml`. The core's docs stay as they are. A page address word changes `anangke.json` too ([below](#page-addresses)).

### Example data

A **production build** of a store that was set up, which is Cloudflare building `main`, **stops** while example data is left, and names each place:

- the fake phone number, in `src/content/`;
- a `.example` address, as the public address or in `src/content/`;
- a text of `exampleTexts` in `template.json` (the example store's name, "de ejemplo", its address and accounts), in `src/content/`. Whole words only. A text that is the store's own words can be taken out of that list.

Every other build warns with the same list and goes on: one made by hand, one in GitHub's CI, a preview of another branch, and the CMS's own, which is not told the branch. So an editor can replace the example data in the CMS. A demo store only warns about this list, on `main` too, but a build of `main` still refuses the example phone number ([publishing.md](publishing.md#publish-on-cloudflare)). Pictures are not checked.

### The template's own checks in a store

Nothing of the core is taken out. These read `template.json` and, in a store that was set up, say so in one line:

- **Private names** ([development.md](development.md), "Private names"): with no list of its own it passes. With a list it checks the list. The rule that refuses real mobile numbers is off, since a store writes its own phone. None of this holds while the repository (`origin`, or the one GitHub runs the check in) is still the template's.
- **`check:example`** and the workflow `second store`: with no `examples/` there is nothing to check.
- **The layer check:** the `example` layer may be empty.

A `template.json` that is missing or broken counts as the template, where these are strictest; a broken one also stops a production build and warns in any other.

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
