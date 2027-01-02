# Theming

The look of a store is one folder, `src/theme/`, which can be swapped whole:

| File | What it holds |
| --- | --- |
| `theme.css` | The fonts' `@font-face` rules and the tokens: colors, font names, sizes, corners and shadows |
| `custom.css` | The store's own CSS, loaded last. It starts empty |
| `sections.ts` | The page sections this theme draws itself ([Replace a section](#replace-a-section)). It starts empty |
| Components | The replacements that `sections.ts` names |

The font files stay in `public/fonts/` and the icons in `public/`. A store edits this folder, not the core's components. Page code (`src/components`, `src/layouts`, `src/pages`, `src/views`, and the theme's components) uses the tokens through Tailwind utilities such as `bg-primary` or `text-ink`.

Two tests keep it that way:

- `src/lib/ui/color-literals.test.ts` fails on a color literal in page code or in `src/theme/`, `theme.css` aside. `custom.css` is checked too: a color written there would have no dark value.
- `src/lib/ui/text-size-literals.test.ts` fails on a literal text size anywhere in `src/`.

`src/styles/global.css` imports the style files in cascade order: `theme.css`, then the core's `base.css` (element rules, focus, the container, print), `buy-bar.css` (the compact buy bar) and `motion.css` (motion), then `custom.css`. A rule of `custom.css` sits in no cascade layer, so it also wins over a Tailwind utility. A component's own `<style>` still wins over a plain class there, because Astro makes its selector more specific.

## Where each value lives

| Value | Where | How page code uses it |
| --- | --- | --- |
| Colors, light | `@theme` block of `theme.css`, `--color-*` | `bg-primary`, `text-ink`, `border-line` |
| Colors, dark | `.dark` block of the same file, same names | The same utilities |
| Corners | `--radius-*` in `@theme` | `rounded-card`, `rounded-pill`, `rounded-sheet` |
| Shadows | `--shadow-*` and `--drop-shadow-*` in `@theme`, shadows remapped in `.dark` | `shadow-card`, `drop-shadow-packshot` |
| Shade behind panels | `--color-scrim`, both blocks, opacity included | `bg-scrim` |
| Heading style | `--font-weight-title` in `@theme`; `--heading-style` and `--heading-emphasis-style` in `:root` | `font-title heading-style`, `heading-emphasis` |
| Header switch width | `--breakpoint-nav` in `@theme` | `nav:` and `below-nav:` |
| Page width | `--container-page` in `@theme` | `page-container` |
| Curves | `--ease-*` in `@theme` | `ease-soft`, `motion.css` |
| Motion amounts and times | `--press-*`, `--grow-*`, `--duration-*` in `:root` | `motion.css`. The buy bar's timings are in `src/lib/ui/buy-bar.ts`, the listing's in `listing.ts`, the reveal's waits in `grow.ts` |
| Type sizes | `--text-*` in `@theme` | See [Type sizes](#type-sizes) |
| Fonts | `--font-heading`, `--font-body` in `@theme`; files in `public/fonts/`, declared by `@font-face` in `theme.css` | `font-heading`, `font-body`, `font-display` |
| Preloaded font files | `--preload-font-body` (every page) and `--preload-font-heading` (product page) in `:root` | `src/lib/theme-fonts.ts` |
| Product photos | `--photo-style` and `--photo-shape` in `:root` | See [Product photos](#product-photos) |
| Logo | `src/assets/site/logo.png`, optional `logo-dark.png` beside it | Header and menu drawer, shown at 68 by 52 |
| Icons | `public/favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | Drawn by hand, no script makes them |
| Browser and install colors | `--color-surface` (both blocks) and `--color-icon-tile` (`:root`) | Read by `src/lib/seo/brand.ts` |
| Share image | `src/assets/site/share-image.jpg`, 1200 by 630 | Its alt text is `shareImageAlt` in `site.yaml` |
| Category accents | `--color-cat-accent-1` to `-3` and their `-soft`, both blocks | The category field `accent`: `default`, `accent-1`, `accent-2`, `accent-3` |
| Category icons | `ICON_NAMES` in `src/lib/commerce/icons.ts`; drawings in `src/components/icons/icon-paths.ts` | The category field `icon`; `leaf` is the default |

Two colors are for one state: `--color-on-highlight` is the ink on the `--color-highlight` fill (dark in both themes), and `--color-primary-tint-strong` is the hover fill of category chips and tiles. Keep text on them at 4.5:1 or more in light and dark.

## Dark theme

`.dark` gives the same token names new values, so every light token needs a dark one. A visitor picks the theme; the operating system's setting is not read. A script in the head of each page restores the choice before the first paint; it lives with the toggle in `src/lib/ui/theme.ts`.

In dark mode `base.css` dims images slightly and gives the logo a light halo (`.dark img[data-logo]`). A logo that needs another picture in dark mode goes in `src/assets/site/logo-dark.png`: it replaces the logo there, with no filter. The example store has one.

## Layout rules

- **Container.** `page-container` in `base.css` is the one content width: centred, at most `--container-page`, with a 16 px gutter below `sm` and 24 px from it. `page-bleed` lets an element inside it reach the screen edges.
- **Focus.** One base rule gives every control the `--shadow-focus` ring on keyboard focus. Components add no focus class unless the element's own shadow would hide the ring or the focus also changes a border. Under forced colors an outline replaces it.
- **Prefetch.** A link is prefetched only when it carries `data-astro-prefetch`. Do not add it to WhatsApp or other external links. Do not add `ClientRouter` or view transitions: they run the cart, menu and search scripts again on every page.
- **Motion.** See [motion.md](motion.md) and [animation-guidelines.md](animation-guidelines.md).

## Type sizes

Every text size is a token named by its role. Page code uses `text-<name>` and sets the line height with a `leading-*` class. The heading and price tokens carry their own line height.

| Token | Size | Used for |
| --- | --- | --- |
| `--text-caption` | 12 px | Badges, counters, small print in the cart |
| `--text-note` | 13 px | Fine print and helper lines |
| `--text-label` | 14 px | Form labels, chips, small button, breadcrumb |
| `--text-body` | 15 px | Benefit rows, medium button |
| `--text-lead` | 17 px | Lead paragraphs, large button |
| `--text-field` | 16 px | Text inputs. Keep 16 px or more, so iOS does not zoom |
| `--text-display` | 64 px | Reserved; no component uses it |
| `--text-h1`, `--text-h2`, `--text-h3` | 48, 38, 26 px | Headings on desktop |
| `--text-h1-phone`, `--text-h2-phone` | 34, 30 px | Headings on phones |
| `--text-h1-small`, `--text-h2-small` | 26, 28 px | Category header, closing blocks |
| `--text-product-title`, `--text-product-title-lg` | 32 to 48 px, 40 px | Product page title |
| `--text-eyebrow` | 12 px, tracked | Small capital labels |
| `--text-price`, `--text-price-lg` | 20, 36 px | Prices on desktop |
| `--text-price-phone`, `--text-price-lg-phone` | 18, 30 px | Prices on phones |
| `--text-price-sm`, `--text-price-detail`, `--text-price-total` | 16, 28.5, 20 px | Compare-at price, product detail price, cart total |
| `--text-combo-title`, `--text-brand`, `--text-numeral`, `--text-cart-empty` | 22, 32, 44, 20 px | Combo name, footer brand, step numbers, empty cart |

## Shared pieces

A repeated control is written once; restyle it in its file, all under `src/components/ui/`: `Chip.astro`, `ArrowLink.astro`, `Button.astro`, `Price.astro`, `ProductPhoto.astro`.

## Product photos

`src/components/ui/ProductPhoto.astro` draws the product photo on the cards, the product page and the hero card. Two tokens in `:root` set how, for all of them:

- `--photo-style: cutout`: a packshot with a transparent background, contained on a plinth.
- `--photo-style: fill`: a photo with its own background, cropped to cover its frame.
- `--photo-shape`: the frame of a card's photo, such as `1 / 1` or `4 / 5`. In `fill` the product page's frame takes it too.

The build reads both (`src/lib/photo-theme.ts`) and stops on a missing or misspelled value. A product with no photo shows a neutral drawing. The large pictures of the home hero do not follow these tokens.

## Replace a section

The home, about and contact pages are lists of sections. A theme may draw a type of section with its own component; header, cart, product page and checkout stay the core's.

1. Write the component in `src/theme/`.
2. Name it in `src/theme/sections.ts` under its section type.

```ts
import type { SectionReplacements } from '../lib/pages/sections';
import Hero from './Hero.astro';

export const SECTIONS: SectionReplacements = { hero: Hero };
```

Delete the line and the core's section is back.

### An example: the hero

`src/theme/Hero.astro`:

```astro
---
// The home page's top banner, drawn by the theme: the copy, then the photo under it.
import { Image } from 'astro:assets';
import { cmsMark } from '../lib/cms-mark';
import { buildImage } from '../lib/home/catalog';
import { usd } from '../lib/money';
import type { SectionComponentProps } from '../lib/pages/sections';
import { routesFor } from '../lib/routes';
import Button from '../components/ui/Button.astro';
import SectionHeading from '../components/ui/SectionHeading.astro';

type Props = SectionComponentProps<'hero'>;

const { copy, product, lang, first } = Astro.props;
const photo = copy.image && buildImage(copy.image.src);
---

<section id={copy.anchor} class:list={['page-container scroll-mt-24', first && 'pt-6 md:pt-8']}>
  <div data-grow="1" class="flex flex-col items-start gap-6">
    <SectionHeading level="h1" eyebrow={copy.eyebrow} title={copy.headline} lead={copy.lead} />
    <Button href={copy.primaryButton.href}>{copy.primaryButton.label}</Button>
    {
      product && (
        <a href={routesFor(lang).product(product.handle)} class="text-body font-bold text-ink">
          {product.title} · <span {...cmsMark(`products/${product.handle}#variants`)}>{usd(product.price.amount)}</span>
        </a>
      )
    }
  </div>
  {
    photo && copy.image && (
      <div data-grow class="mt-8 overflow-hidden rounded-card">
        <Image src={photo} alt={copy.image.alt} widths={[768, 1280, 1920]} sizes="(min-width: 1216px) 1216px, 100vw" loading="eager" fetchpriority="high" class="aspect-[16/9] w-full object-cover" />
      </div>
    )
  }
</section>
```

It draws one layout for both `variant`s and no packshots.

### What a replacement keeps

It gets the core component's props: `type`, `copy`, the section's catalog data (`CatalogData` in `src/lib/pages/sections.ts`), `lang` and `first`. The copy arrives with `{store}`, `{city}`, `{threshold}` and `{surcharge}` already filled in, in the language of the page. It also has to keep what the rest of the site relies on:

- **The anchor.** `id={copy.anchor}`, which menu, footer and help links point at; with `scroll-mt-24` the header does not cover it. The map has no anchor of its own: its id is always `CONTACT_MAP_ANCHOR` from `src/lib/routes.ts` (`mapa`). A replaced `faq` also keeps each question's id (`<details id={item.anchor}>`) and calls `initFaqLinks()` from `src/lib/ui/faq-links.ts`.
- **`data-cms` marks** where the core's section has them (`cmsMark()`), so the CMS preview still opens the right field on a click.
- **`data-grow`** on the blocks that should arrive with the page's motion, `data-grow="1"` on the first one ([motion.md](motion.md)).
- **`lang`** is the language of the page. Build every address with `routesFor(lang)`, so a page in a second language links to its own pages.
- **`first`** is true for the first section on the page. Core sections add the space above only then.

`test/e2e/section-anchors.spec.ts` fails when a page lacks an anchor of one of its sections, whoever draws it. Nothing checks the marks, the motion, `lang` or `first`.

A replacement may have its own `<script>`. The core component's script is not sent for a section that is replaced, so start again what you need from `src/lib/ui/`.

### Core parts a theme may use

Each one reads the settings itself, so the theme hands it what its own props hold. The paths are under `src/components/`.

| Part | What it draws |
| --- | --- |
| `ProductCard.astro` | The card of one product, with its add button: `lang`, `product`, optional `headingLevel`. The grid around it is the theme's |
| `WhatsAppButton.astro` | A button that opens WhatsApp to the store: `lang`, and either `text` or `storeMessage` (`greeting` or `offers`). It takes the `Button` props, and is off while the store has no number |
| `contact/ContactCards.astro` | The contact cards: `lang`, `copy={copy.cards}`, `addressLink` |
| `contact/ContactForm.astro` | The form that writes the message in WhatsApp: `lang`, `copy={copy.form}` |

```astro
<ProductCard lang={lang} product={product} />
<WhatsAppButton lang={lang} storeMessage="offers" external>{copy.buttonLabel}</WhatsAppButton>
```

A part is added by naming it in `THEME_PARTS` of `tooling/dependency-cruiser/dependency-cruiser.cjs` and in this table.

### What a replacement may import

Types, the parts above, `src/components/ui/`, `src/components/icons/`, `src/theme/`, packages such as `astro:assets`, and the helpers that read no content or setting: `src/lib/{catalog,contact,home,ui}/` and `cms-mark`, `locale`, `money`, `routes`, `text`. Not content files, settings readers, `store.config.ts` or other core components (`theme-*` rules in `tooling/dependency-cruiser/dependency-cruiser.cjs`, and `src/lib/theme-boundaries.test.ts` for what that check does not read). In `src/theme/`, write the path of an `import()`, an `import.meta.glob` or a `<script src>` as plain text: one built as the code runs cannot be checked, so the test refuses it.

### What the type check covers

`astro check` fails on a section type that does not exist and on a component whose `Props` do not fit its section: another section's props, a prop the section does not give, or a field of another type. It accepts a component that declares no `Props`, and one that asks, as optional, for a field that does not exist (a misspelled name) while it shares others. Plain `tsc` checks the type names only.

## Change the look for a new store

1. **Colors.** In `src/theme/theme.css`, change the values of `--color-*` in `@theme` and in `.dark`. Keep the names. `--shadow-focus` follows `--color-primary`; set `--color-focus-gap` in each block to the color the ring sits on.
2. **Fonts.** Put the files in `public/fonts/` with their licence in `public/fonts/OFL.txt`. Update the `@font-face` rules, `--font-heading`, `--font-body` and the two `--preload-font-*` tokens. Do not preload a headline face on the home page: it delays the main content. Size a stand-in instead, with `size-adjust`, `ascent-override`, `descent-override` and `line-gap-override`, one face for each style of the headline face (a store test checks it). Do not load fonts from another host.
3. **Type sizes.** Change the `--text-*` values and keep the names. Check 320 px and 390 px screens for wrapping, above all the header and the cart.
4. **Logo, icons, share image.** Replace the files of the table above. Delete `logo-dark.png` if one logo serves both themes. The logo is shown at 68 by 52, so give a file at least three times that size, or change `width` and `height` in `src/components/site/Header.astro` and `NavDrawer.astro`.
5. **Accents and photos.** Set the `--color-cat-*` values and the two photo tokens.
6. **Check.** Run `npx vitest run --project store`, then `npx vitest run src/lib/ui/color-literals.test.ts src/lib/ui/text-size-literals.test.ts`, then `npm run build`. The store tests check the theme's tokens, contrast, fonts, stand-ins and icons. Look at the home page and a product page at 390 and 1440 px, light and dark.

The store's name and titles are content: see [store-and-core.md](store-and-core.md).

## What the tests do not cover

- The color test reads `src/components`, `src/layouts`, `src/pages`, `src/views` and `src/theme` only. It does not read `src/styles`, `theme.css`, `src/content` or `public/`.
- It catches hex colors, color functions such as `rgb(` or `oklch(`, and `[#…]` values. It does not catch named colors (`white`) or Tailwind's default palette (`bg-red-500`). Use the theme tokens.
- It reads plain text, so a literal in a comment, or a text such as `#1234`, fails too.
- The size test does not catch a size built at run time, the `font` shorthand, or a token name that does not exist (`text-foo` gives no CSS).
