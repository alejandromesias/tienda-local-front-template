# Decisions

The decisions that shape Tienda local: template, each with its reason. A code comment may cite one as `D<n>` (`npm run check:comments` allows a label only when its number is an entry of this list). Add an entry when a choice would surprise a new reader; never renumber.

1. **Built from DevTemplate.** The development environment (quality gates, CI, hooks, agent roles, docs layout) comes from DevTemplate, recorded in `.devtemplate.json`. Template-owned files are updated from the template, not edited here; a fix to one goes back to the template first.

2. **Catalog fields are optional additions.** Product fields such as `brand`, `size`, `benefits`, `includes`, `isCombo`, `promo`, `featured`, `freeShipping` and `variantKind`, and the category fields `accent` and `icon`, are optional or have a default. Why: a required field would fail every product that does not carry it, including all those of a remote source, which never sets them.

3. **Settings reach the browser only as `data-*`.** Client scripts never import a settings file. The layout writes the browser's part of the parsed settings into a `data-*` attribute, and the script reads it. Why: the page shows the values the build parsed, and no script keeps a copy that can drift.

4. **Settings and shell copy are a content collection, read on each render.** One YAML file per group in `src/content/settings/`, validated by a schema that is a union on `kind`, and read through `src/lib/settings`. `src/data/settings/sku.json` stays a build-time data file. Why: a CMS gives a collection a form with validation and shows drafts in its preview; a plain data file gets a guessed form, and a value read once when a module loads never changes in a preview. Cost: each read is async.

5. **The business phone is a store setting; the WhatsApp number is an optional override.** `phone` in `store.yaml` is shown on the site and receives the orders. `phone` in `whatsapp.yaml` is empty unless orders go to another number. Why: one edit changes the number, and no second copy can fall behind.

6. **The number for test orders comes from a build variable, never from the code.** A preview build puts `TEST_WHATSAPP_PHONE`, or the fake number, behind every WhatsApp button; a build of `main` that would carry either of them fails. It is decided at build time. Why: whole orders can be tried without writing to the store, and no release can carry a test number. A check in the visitor's browser was rejected: it would ship to the live site and could block real orders.
