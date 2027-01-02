# Features: how they work

How each feature works and where its code and copy live. The editable fields are in [content-model.md](content-model.md); the reasons behind the design are in [decisions.md](decisions.md).

The site is static (Astro, Tailwind, no React), in Spanish, priced in USD. Orders go to WhatsApp: there is no backend and no payment on the site.

Each page is a view in `src/views/`. `src/integrations/store-pages.ts` puts it at the address `src/store.config.ts` names ([store-and-core.md](store-and-core.md#page-addresses)). The 404 page and the files that are not pages (the sitemap, `robots.txt`, the manifest, the JSON files) are in `src/pages/`.

## Ordering by WhatsApp

### The cart

- The cart lives in the visitor's browser (`src/lib/cart.ts`, key in `src/store.config.ts`). The drawer is `src/components/site/CartDrawer.astro`; its script and markup are `src/lib/ui/cart-drawer.ts` and `cart-view.ts`.
- Its copy and switches are `src/content/settings/cart.yaml`. They reach the script through `data-*` attributes. `showSubtotal` and `showPaymentNote` are switches.
- When the drawer opens, saved lines are checked against `/cart-prices.json` (`/<code>/cart-prices.json` on the pages of [another language](store-and-core.md#another-language), which also renames the lines in it), which the build writes (`src/lib/cart-refresh.ts`). A new price replaces the saved one and a sold-out or removed variant leaves the cart, each with a note. A list that cannot be read changes nothing, so ordering is never blocked. WhatsApp checkout only.
- Free shipping threshold and card surcharge are in `store.yaml`. Both are optional. Without a threshold there is no bar, badge or shipping line, and a text that still names `{threshold}` or `{surcharge}` without a value stops the build.
- An empty cart shows a button to the shop and the first four categories. "Pedidos anteriores" stays under it.

### The order message

- `src/lib/checkout/whatsapp.ts` builds it from the templates in `src/content/settings/whatsapp.yaml`. Every WhatsApp link goes through `whatsappTextUrl`; do not write a `wa.me` URL by hand.
- Lines: header, reference, one line per item, shipping, total, footer. No blank lines.
- The reference is `PREFIX-MMDD-XXXX`: `orderPrefix` of `store.yaml` (left out when empty), month and day, then four characters without 0, O, 1 and I (`src/lib/checkout/order.ts`).
- The status message asks about a sent order and says it is not a new one, so it cannot place a second order.
- A product page can order one product alone. It has the same message and its own reference. Without scripts the link has no reference and no shipping line.

### What happens on send

1. The link is built first. With no phone, nothing is saved or cleared and an error shows.
2. The order is saved, the cart is emptied, WhatsApp opens in a new tab and the drawer shows the sent screen, with buttons to open the chat again or recover the cart.
3. The site cannot know whether the visitor pressed send. The store confirms stock, shipping and payment in the chat.

### Past orders

The browser keeps at most 4 orders, each for 24 hours. "Pedidos anteriores" lists up to 3 with a "Consultar pedido" link. A fifth order drops the oldest.

## Product page

- On a phone the order bar is sticky. `mobileBar` in `src/content/pages/product.yaml` picks `compact` (the default, see [motion.md](motion.md)) or `labeled`.
- With other products or another variant in the cart, the WhatsApp button first asks: add it to the cart, order it alone, or cancel (`src/lib/ui/product-order.ts`).
- A product with nothing left to buy shows the sold-out badge beside its price and its cart button is off. The WhatsApp button stays, so a customer can ask for it.
- Two or more photos make a row that snaps, with dots on a phone and small photos from `md` (`src/lib/ui/photo-row.ts`).
- A photo zoom is on unless `imageZoom` is off (`src/lib/ui/photo-zoom.ts`).
- The CMS preview patches the page without loading scripts; `src/components/site/PreviewScripts.astro` starts them again there. A normal build loads nothing for it.

## Search

- `src/lib/catalog/search.ts` ranks matches: title first, then brand, category names and tags. Descriptions are not searched.
- A query needs 2 characters. The header panel shows up to 6 results. The results page is `/buscar/`, not indexed and not in the sitemap.
- The index is `/search-index.json` (`/<code>/search-index.json` for another language), built with the site. The CMS preview does not refresh it until the next build.

## Search engines and sharing

- Every page has a title, description, canonical address, Open Graph and Twitter tags. Titles are "<page> — <name>" (`src/lib/seo/title.ts`); the home page uses `defaultTitle`.
- The sitemap and `robots.txt` use `SITE_URL`. Product pages and the business carry structured data. The web manifest and browser colors come from the theme (`src/lib/seo/`).
- A preview build is `noindex` and its `robots.txt` blocks every page.
- The build also checks the links of the menu, the footer and the page texts, and stops on one that leads nowhere.

## Home page

The home page is a list of sections in `sections` of `src/content/pages/home.yaml`, shown in list order. Each has a `type` and can have `hidden` and `anchor`. The types are `hero`, `categories`, `featured`, `howToOrder`, `goals`, `combos`, `faq`, `offers` and `social`. The footer links to the anchor `preguntas`, so keep it on the FAQ section, and a link to `/#<anchor>` of a question opens it.

- **Social.** One card for Instagram and one for TikTok, each only when the account is set in `store.yaml`. The TikTok embed loads when its card nears the screen; until then a screenshot from `src/assets/site/tiktok/` links to the profile.
- **Forms.** No form asks for a phone number: WhatsApp already shows it to the store. The contact form takes an optional name and a message.
- **Missing details.** With no address, hours, map or account, its card or link is left out.

To add a section type:

1. Add its schema, starting with `section('<type>')`, to `src/lib/pages/schemas/sections.ts` (any page) or to one page's schema in `src/lib/pages/schemas/`, and add it to that page's union.
2. Add its catalog data to `CatalogData` in `src/lib/pages/sections.ts` (`NoData` if it takes none) and a case to `withCatalog()`.
3. Write the component and add it to `COMPONENTS` in `src/components/sections/SectionList.astro`. The type check fails until you do.
4. Add the section to the page's file in `src/content/pages/`.
5. Add tests, and its table in `docs/content-model.md`.

## Analytics (GA4, Meta Pixel, TikTok Pixel)

- **Off until set, twice.** It needs a service ID in `src/content/settings/analytics.yaml` and a build with `ANALYTICS=on`. The example content has no such file; create it with `kind: "analytics"` and `ga4Id`, `metaPixelId` or `tiktokPixelId`. A build whose `WORKERS_CI_BRANCH` is not `main` is off even with the variable. Off means no script and no request to those services.
- Page code calls only `track()` from `src/lib/analytics`. Each adapter maps the events to its service's names:

| Event | When | GA4 | Meta | TikTok |
| --- | --- | --- | --- | --- |
| `page_view` | A page loads (path only) | `page_view` | `PageView` | `page` |
| `view_item` | A product page opens | `view_item` | `ViewContent` | `ViewContent` |
| `add_to_cart` | An add button | `add_to_cart` | `AddToCart` | `AddToCart` |
| `search` | A search of 2 or more letters settles | `search` | `Search` | `Search` |
| `order_sent` | A new order opens in WhatsApp | `generate_lead` | `Lead` | `Contact` |

- **No personal data.** No event holds a phone, name, address or form text. A search text with an `@` or 7 or more digits is not sent.
- `order_sent` counts orders opened in WhatsApp, not messages sent.
- **Consent.** With `consentRequired: true` nothing loads until `grantConsent()` is called. There is no banner yet.
