# Motion

What moves on the site. The rules behind any animation are in [animation-guidelines.md](animation-guidelines.md). All of it respects `prefers-reduced-motion`.

## Grow in

Every page has one reveal: a block starts at 90% size and 35% opacity and grows to full in 700 ms. The look is in `src/styles/motion.css`, its amounts and curves in `src/styles/theme.css`, the scroll part in `src/lib/ui/grow.ts`.

- **A block** is a section's heading, then its whole grid or list as one piece. Mark the group with `data-grow`, never each card in it. The header, footer, breadcrumb, a phone's buy bar, and on the shop pages the search bar, title banner and category chips stay still.
- **First screen.** CSS alone grows the blocks from the first paint. The block marked `data-grow="1"` moves at once and the others 100 ms later.
- **On scroll.** The script holds the blocks below the screen. One grows once its top is 15% of the screen above the bottom edge (`LINE`), or 350 ms after it entered on a slow scroll (`LINGER_MS`).
- **Jumps.** A block a jump has passed is shown at full size, and so is the FAQ when a link opens a question.
- With reduced motion and in print everything is at full size. Without scripts nothing below the first screen is held back.

## What else moves

- **Hover.** Buttons, cards, tiles and chips use CSS transitions of 150 to 300 ms.
- **Press.** A held button or chip shrinks and eases back in 200 ms; a link takes part with `data-press="chip"`, `"card"` or `"row"`, and a text link with no shape uses `data-press="dim"`. Sizes are the `--press-*` tokens.
- **Panels.** The cart and menu slide in, the cart count pops, the search panel fades, the FAQ answer unfolds, the product photo zooms.
- **Listing.** "Ver más productos" and a sort grow in the cards (`src/lib/ui/listing.ts`). The first load and a search play nothing, and going back to a shop page shows it as it was left.

## The compact buy bar

The product page's phone bar, below `md`, with scripts only (`src/lib/ui/buy-bar.ts`, `src/styles/buy-bar.css`). It is the quantity picker and both order buttons in its place in the page, and one row of two buttons while stuck to the bottom of the screen.

- It has two states (`data-bar-state`: `stuck` or `settled`) and one animation between them, at the bottom edge.
- It changes early by the scroll speed, and the faster the scroll the shorter the change.
- Only `transform` and `opacity` animate, so nothing around it moves and a busy page does not stall it.
- What a state does not show is `inert` and hidden from screen readers; both buttons always work.
- Without scripts the bar stays in its labeled form. With reduced motion it switches at once.

## Tests

`src/lib/ui/grow.test.ts`, `listing.test.ts` and `buy-bar.test.ts`.
