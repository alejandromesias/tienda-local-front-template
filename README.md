# Tienda local: template

A white-label online store for Ecuadorian businesses. Astro and Tailwind, static, in Spanish, prices in USD. Visitors browse, fill a cart and send the order by WhatsApp: there is no backend and no payment on the site. The content is edited in files or in AnangkeCMS.

It ships with an example store, an invented general store with a fake phone number. To make a real store from it, copy it and run `npm run setup` ([docs/store-and-core.md](docs/store-and-core.md#set-up-a-store)). A second example with a look of its own, an invented coffee shop, is kept whole in [examples/madrugal/](examples/madrugal/README.md).

## Requirements

- Node 26 (`.node-version`) and git.
- To commit: Gitleaks (`winget install Gitleaks.Gitleaks`).
- For the CMS: a copy of AnangkeCMS, and Chrome, Edge or Brave.

## Install and run

Clone the repository, then in its folder:

```sh
npm install
npm run dev
```

The site is at `http://localhost:4321/`, or the next free port that the terminal names. In PowerShell, use `npm.cmd` if `npm` is blocked. A coding agent must read "Environment notes" in [docs/development.md](docs/development.md) first.

To commit, also run `git config core.hooksPath .githooks`. The hooks need Gitleaks and a private list of names ([docs/development.md](docs/development.md), "Private names").

## Build and check

| Command | What it does |
| --- | --- |
| `npm run setup` | Writes a store's names into a copy of the template, and later changes them |
| `npm run build` | Static build into `dist/` |
| `npm run preview` | Serves `dist/` after a build |
| `npm run check` | The fast quality gates |
| `npm run check:example` | Core and store tests and build with the example store, on a copy |
| `npx vitest run <file>` | Tests of one file |
| `npm run sku:next -- <CODE>` | The next free SKU of a category code |
| `npm run content-model` | Rewrites the field tables of `docs/content-model.md` |
| `npm run lighthouse -- --site <address>` | Lighthouse scores of a published site |

## Change the content

| Folder or file | Holds |
| --- | --- |
| `src/content/products/` | One file per product. The file name is its address, `/producto/<name>/`; the text under the frontmatter is the description |
| `src/content/categories/` | One file per category, at `/tienda/<name>/` |
| `src/content/info/` | Information pages, at `/info/<name>/` |
| `src/content/pages/` | The texts of each page; `home.yaml` lists the home sections |
| `src/content/settings/` | Store data (`store`, `site`, `whatsapp`) and the texts of the header, footer, cart and search |
| `src/assets/` | Pictures |
| `src/data/settings/sku.json` | SKU prefix and digits |

Every field, with its Spanish CMS label, is in [docs/content-model.md](docs/content-model.md). The build checks the content and names the file and field of a mistake.

**Add a product.** Put its photo in `src/assets/products/`, copy a file of `src/content/products/` and change it, then run `npm run build`. Each variant has its own price. A SKU is optional; if you write one, it is `<PREFIX>-<CATEGORY CODE>-<NUMBER>`, unique, and `npm run sku:next -- <CODE>` gives the next one.

**The store's phone.** `phone` in `src/content/settings/store.yaml`: digits only, country code first, as `593990000000`. Orders go there, unless `phone` in `whatsapp.yaml` names another number.

**The look.** Colors, fonts, logo and icons: [docs/theming.md](docs/theming.md).

## Connect AnangkeCMS

AnangkeCMS is a separate repository; use its version 0.1.2 or later. This site carries its CMS settings in `anangke.json`; the CMS needs two more files on your machine. Its guide, `docs/own-site.md` there, is the full reference.

The CMS publishes by pushing a commit straight to the `main` branch of your repository, with no pull request, so that branch must accept the push from your account.

1. In the CMS folder, with `<path>` the folder of this site:

   ```sh
   npm ci
   npm run site:deps -- "<path>"
   ```

2. Create `preview-render-server/sites/tienda.config.ts` there:

   ```ts
   import type { SiteConfig } from '../src/types.ts';

   export default {
     root: '../../sample-site',
     regions: {},
     port: 4401,
   } satisfies SiteConfig;
   ```

3. Create `cms.config.ts` at its root, with your repository in `remote`:

   ```ts
   export default {
     site: 'tienda',
     remote: 'git@github.com:OWNER/REPO.git',
     previewSiteConfig: 'preview-render-server/sites/tienda.config.ts',
     origins: {
       cms: 'http://cms.localhost:4400',
       preview: 'http://preview.localhost:4401',
     },
     publish: { buildCheck: 'auto' },
   };
   ```

4. Run `npm run doctor`, then `npm start`, and open `http://cms.localhost:4400/`.

The CMS clones the remote, so push your commits first. Ports 4400 and 4401 must be free. Run `site:deps` again after every `npm ci` there. The form labels are in Spanish; set `CMS_LANGUAGE=en` in the CMS's environment for English help texts.

## Publish on Cloudflare

The store runs as a Cloudflare Worker that serves the static site. `wrangler.jsonc` holds its settings; its `name` must match the Worker's name in the dashboard. Connect the repository in the Worker's build settings, with `main` as the production branch:

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Non-production branch deploy command | `npx wrangler versions upload` |

Keep the deploy commands without flags: a flag overrides `wrangler.jsonc`. Add your domain to the Worker in the dashboard.

Set build variables in the Worker's build settings, not in `wrangler.jsonc`:

| Variable | Default | What it does |
| --- | --- | --- |
| `SITE_URL` | `https://tienda.example` | The public address, for the sitemap, `robots.txt` and share tags. Set it |
| `TEST_WHATSAPP_PHONE` | the fake `593990000000` | The number that gets the orders sent from a preview. Digits only, country code first |
| `ANALYTICS` | off | `on` turns measuring on, for a build of `main` ([docs/features.md](docs/features.md)) |
| `CHECKOUT_PROVIDER` | `whatsapp`; `shopify` with the Shopify catalog | `whatsapp`, `none` (no checkout) or, with the Shopify catalog, `shopify` |
| `COMMERCE_PROVIDER` | `content` | `shopify` reads the catalog from Shopify ([docs/catalog-sources.md](docs/catalog-sources.md)) |

Cloudflare sets `WORKERS_CI_BRANCH` on its builds, and the site reads it:

- **A build of `main` is the live site.** It stops if the store's phone, or the one in `whatsapp.yaml`, is the example number or the test number. So the template as it is does not publish live: set the store's own number first.
- **A build of any other branch is a preview.** Its WhatsApp links go to the test number, search engines are kept away and analytics is off. The call link still shows the store's phone.
- **A build on your machine has no branch.** It is neither, and no phone is checked: do not deploy a hand-made build.

A store that was set up also stops a production build, a hand-made one included, while [example data](docs/store-and-core.md#example-data) is left.

`.env.example` lists the variables. `SITE_URL` and `TEST_WHATSAPP_PHONE` are read only from the environment of the build, not from a `.env` file.

## Docs

- [docs/README.md](docs/README.md): the index
- [docs/content-model.md](docs/content-model.md): every editable field
- [docs/features.md](docs/features.md): how the features work
- [docs/theming.md](docs/theming.md): the look
- [docs/store-and-core.md](docs/store-and-core.md): what belongs to a store
- [docs/development.md](docs/development.md): rules, checks, worktrees
- [AGENTS.md](AGENTS.md): for coding agents

## License

All rights reserved. See [LICENSE](LICENSE).
