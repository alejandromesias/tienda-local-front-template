# Publishing

How to edit a store with AnangkeCMS and publish it on Cloudflare.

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
| `SITE_URL` | `SITE_PLACEHOLDER_URL` of `src/store.config.ts` | The public address, for the sitemap, `robots.txt` and share tags. Set it |
| `TEST_WHATSAPP_PHONE` | the fake `593990000000` | The number that gets the orders sent from a preview. Digits only, country code first |
| `ANALYTICS` | off | `on` turns measuring on, for a build of `main` ([features.md](features.md)) |
| `CHECKOUT_PROVIDER` | `whatsapp`; `shopify` with the Shopify catalog | `whatsapp`, `none` (no checkout) or, with the Shopify catalog, `shopify` |
| `COMMERCE_PROVIDER` | `content` | `shopify` reads the catalog from Shopify ([catalog-sources.md](catalog-sources.md)) |

Cloudflare sets `WORKERS_CI_BRANCH` on its builds, and the site reads it:

- **A build of `main` is the live site.** It stops if the store's phone, or the one in `whatsapp.yaml`, is the example number or the test number. So the template as it is does not publish live: set the store's own number first.
- **A build of any other branch is a preview.** Its WhatsApp links go to the test number, search engines are kept away and analytics is off. The call link still shows the store's phone.
- **A build on your machine has no branch.** It is neither, and no phone is checked: do not deploy a hand-made build.

A store that was set up also stops a build of `main` while [example data](store-and-core.md#example-data) is left; every other build of it warns.

`.env.example` lists the variables. `SITE_URL` and `TEST_WHATSAPP_PHONE` are read only from the environment of the build, not from a `.env` file.
