# Theming

The look of the store is tokens in `src/styles/theme.css`: colors, font names, sizes, corners and shadows. A store edits that file, not the components. Page code (`src/components`, `src/layouts`, `src/pages`, `src/views`) uses the tokens through Tailwind utilities such as `bg-primary` or `text-ink`.

Two tests keep it that way:

- `src/lib/ui/color-literals.test.ts` fails on a color literal in page code.
- `src/lib/ui/text-size-literals.test.ts` fails on a literal text size anywhere in `src/`.

`src/styles/global.css` imports the four style files in cascade order: `theme.css` (fonts and tokens), `base.css` (element rules, focus, the container, print), `buy-bar.css` (the compact buy bar) and `motion.css` (motion).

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

## Change the look for a new store

1. **Colors.** Change the values of `--color-*` in `@theme` and in `.dark`. Keep the names. `--shadow-focus` follows `--color-primary`; set `--color-focus-gap` in each block to the color the ring sits on.
2. **Fonts.** Put the files in `public/fonts/` with their licence in `public/fonts/OFL.txt`. Update the `@font-face` rules, `--font-heading`, `--font-body` and the two `--preload-font-*` tokens. Do not preload a headline face on the home page: it delays the main content. Size a stand-in instead, with `size-adjust`, `ascent-override` and `descent-override`. Do not load fonts from another host.
3. **Type sizes.** Change the `--text-*` values and keep the names. Check 320 px and 390 px screens for wrapping, above all the header and the cart.
4. **Logo, icons, share image.** Replace the files of the table above. Delete `logo-dark.png` if one logo serves both themes. The logo is shown at 68 by 52, so give a file at least three times that size, or change `width` and `height` in `src/components/site/Header.astro` and `NavDrawer.astro`.
5. **Accents and photos.** Set the `--color-cat-*` values and the two photo tokens.
6. **Check.** Run `npx vitest run src/lib/ui/color-literals.test.ts src/lib/ui/text-size-literals.test.ts src/lib/seo`, then `npm run build`. Look at the home page and a product page at 390 and 1440 px, light and dark.

The store's name and titles are content: see [store-and-core.md](store-and-core.md).

## What the tests do not cover

- The color test reads `src/components`, `src/layouts`, `src/pages` and `src/views` only. It does not read `src/styles`, `src/content` or `public/`.
- It catches hex colors, color functions such as `rgb(` or `oklch(`, and `[#…]` values. It does not catch named colors (`white`) or Tailwind's default palette (`bg-red-500`). Use the theme tokens.
- It reads plain text, so a literal in a comment, or a text such as `#1234`, fails too.
- The size test does not catch a size built at run time, the `font` shorthand, or a token name that does not exist (`text-foo` gives no CSS).
