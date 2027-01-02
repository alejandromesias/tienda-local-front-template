# AGENTS.md

Guidance for coding agents and human reviewers. Any agent that follows the `AGENTS.md` convention reads it; `CLAUDE.md` imports it for Claude Code. The full rules are in [docs/development.md](docs/development.md).

## Rules

- **Keep changes focused.** The smallest complete change that follows the existing patterns. No unrelated refactoring, no new dependency without a clear benefit.
- **No task ids in comments.** Do not write task numbers, workplan names or internal design names in code comments; say the reason in words.
- **Strict TypeScript.** Explicit types. No `any`, except in tests when needed. Infer or import types instead of writing them again.
- **Edit, do not rewrite.** Change the lines that need it; do not rewrite whole files. In an `.astro` or UI component, change only the script (frontmatter) or only the template when only one needs to change.
- **Run targeted checks.** Run the tests of the code you changed (`npx vitest run <file>`), not the whole suite. When a test fails, read the failing assertion, not the whole stack trace.
- **LF line endings** in every file, never CRLF. If a diff shows a whole file changed, check for CRLF first (`git diff --ignore-cr-at-eol --stat`).
- **Never commit to `main`.** One task, one branch, one worktree, one pull request ([docs/development.md](docs/development.md), "Worktrees"). Never bypass a hook with `--no-verify`.
- **Never run `npx stryker run`.** Mutation testing runs in CI ([testing.md](docs/development/testing.md), "Mutation testing (Stryker)").

Before implementing code, read [docs/development/implementation.md](docs/development/implementation.md). Before writing or changing tests, read [docs/development/testing.md](docs/development/testing.md).

## What to review

Our own code, in rough priority order. Keep this table in step with the code: add a row when a folder starts to matter.

| Path | Why it is worth reviewing |
| --- | --- |
| `src/lib/` | The logic: cart, checkout, WhatsApp messages, catalog, settings, search engine data |
| `src/store.config.ts`, `src/integrations/` | The store's names and page addresses, and what injects the pages at them |
| `src/components/`, `src/layouts/`, `src/views/`, `src/pages/` | The markup. Colors and text sizes come from theme tokens only |
| `src/theme/`, `src/styles/` | The theme (tokens, own CSS, replaced sections) and the shared styles |
| `src/content/`, `src/content.config.ts`, `anangke.json` | The example content, the schemas and the CMS settings. The three must agree |
| `**/test/e2e/`, `**/*.browser.test.ts` | End-to-end and browser tests. Look for flaky or weakened assertions |
| `scripts/`, `.githooks/` | The quality-check runner, the layer and example-store checks, the worktree and mutation scripts, the git hooks |
| `examples/` | Another invented store's files. CI builds the store with them, so they follow the schemas too |

Config that sets the quality bar (review when it changes, since a loosened rule silently weakens every other review): `biome.json`, `knip.json`, `tsconfig*.json`, `tooling/project.config.ts`, `tooling/dependency-cruiser/dependency-cruiser.cjs`, `tooling/stryker/stryker.config.json`, `tooling/mutation-waivers.json`, `tooling/security/*`, `layers.json`, `template.json` (a store's record quiets checks), `astro.config.mjs`, `wrangler.jsonc`, `vitest.config.ts` (coverage floors), `.github/workflows/*`, `package.json`.

Also check in every change:

- **Nothing private.** The template's repository is public: no real store's data, and no mobile number but the fake one ([docs/development.md](docs/development.md), "Private names"). The automatic check reads known patterns only, and no pictures.
- **Saved-data keys** (`src/store.config.ts`) keep their values.
- **The store stays replaceable:** no store's name or text in the core ([docs/store-and-core.md](docs/store-and-core.md)); a new file or folder goes in one layer of `layers.json`.

Docs worth a read when behavior changes: `docs/`. Check that the doc and the code still agree.

## Ignore these

- `node_modules/`, `dist/`, `.astro/`, `reports/`, `.vitest/`, `.stryker-tmp/`: generated.
- The lockfile: review only for unexpected dependency additions, never line by line.
- `**/test/fixtures/`: deliberately odd inputs; lint rules do not apply.
