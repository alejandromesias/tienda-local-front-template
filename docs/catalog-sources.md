# Catalog sources and checkouts

The catalog is the files in `src/content/`, or a **source** kept elsewhere and fetched at build time. An order goes to WhatsApp, or to a **hosted checkout** on a provider's own site. Each is registered in one place:

| What | Registered in | Contract |
| --- | --- | --- |
| Catalog source (build) | `src/lib/commerce/sources.ts` | `RemoteSource` in `src/lib/commerce/source.ts` |
| Hosted checkout (browser) | `src/lib/ui/hosted-checkouts.ts` | `CheckoutUrl`: takes the cart's lines, gives the address to pay at |

Shopify is one of each, all in `src/lib/shopify/`, with its tests and fixtures. The dependency rule `shopify-is-removable` refuses an import of that folder from anywhere but the two registration files.

## Use Shopify

Set these build variables. With `COMMERCE_PROVIDER=shopify` the product and category files are not used.

| Variable | Value |
| --- | --- |
| `COMMERCE_PROVIDER` | `shopify` (default `content`) |
| `PUBLIC_SHOPIFY_DOMAIN` | `your-store.myshopify.com` |
| `PUBLIC_SHOPIFY_STOREFRONT_TOKEN` | The Storefront API token, a public one |
| `CHECKOUT_PROVIDER` | `shopify` (the default with this catalog), `whatsapp` or `none` |

`npm run test:shopify` builds the site against a local fixture server, with no network.

## Remove Shopify

1. Delete the folder `src/lib/shopify/`.
2. In `src/lib/commerce/sources.ts`, delete the `shopifySource` import and empty the list: `export const REMOTE_SOURCES: readonly RemoteSource[] = [];`
3. In `src/lib/ui/hosted-checkouts.ts`, empty the map: `new Map<string, () => Promise<CheckoutUrl>>([]);`
4. In `package.json`, delete the script `test:shopify`.
5. Remove the `PUBLIC_SHOPIFY_*` and `SHOPIFY_STOREFRONT_ENDPOINT` variables where the store is built, and their lines in `.env.example`. A `COMMERCE_PROVIDER=shopify` left behind now means the repository's files; `CHECKOUT_PROVIDER=shopify` fails the build.
6. Take Shopify out of [publishing.md](publishing.md).

Then `npm run build` and `npm run check -- --fast` pass.

## Add another source

1. Make a folder `src/lib/<name>/`.
2. In it, export a `RemoteSource`:
   - `name`: the value of `COMMERCE_PROVIDER` that picks it.
   - `loader(kind)`: an [Astro content loader](https://docs.astro.build/en/reference/content-loader-reference/) for `products` and `categories`. The entry id is the handle, which becomes the page address; the data follows `src/lib/commerce/schema.ts`. Every SKU is required and unique.
   - `schema()`: the picture type, the category links, whether the price (`priceSource: 'stored'`) and an HTML description (`htmlDescription: true`) come from the source.
   - `skuRules`: `{ format: false }` keeps the source's own SKUs.
   - `checkout`: only if it has its own.
3. Add it to `REMOTE_SOURCES`.
4. For a hosted checkout, export a `CheckoutUrl` from a browser-safe module of the folder and add it to `HOSTED_CHECKOUTS` under the name in `checkout.name`.
5. Read environment variables inside the folder (`src/lib/commerce/process-env.ts` helps in plain Node). Only names that start with `PUBLIC_` reach the browser, so put nothing secret there.
6. Copy the dependency rule `shopify-is-removable` in `tooling/dependency-cruiser/dependency-cruiser.cjs` for the folder, and add its build-only modules to `browser-safe`.

The site's texts link to categories and products by handle, so with another catalog those links must name its handles. The build names each one that leads nowhere.
