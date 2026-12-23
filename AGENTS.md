# AGENTS.md

Instructions for coding agents working in **The Bock Stops Here** (`triclavian/bock`), an Egg, Inc. artifact optimizer, dashboard, and guides site built with plain JS, HTML, and CSS as a single zero-dependency Cloudflare Worker.

For deeper details, see [docs/architecture.md](docs/architecture.md), [docs/database.md](docs/database.md), [docs/game-api.md](docs/game-api.md), [docs/deployment.md](docs/deployment.md), and [docs/tracking.md](docs/tracking.md).

## Commands

Requires Node.js 22.13+.

- `npm test` — build bundles, check syntax, run ESLint, and run all offline tests
- `npm run format` — format JS, scripts, tests, ops, and docs with Prettier
- `npm run verify` — format check, full test suite, package build, and artifact validation (matches CI)
- `npm run db:generate` — generate a new Drizzle SQL migration after editing `db/schema.ts`

Run `npm run format` and `npm run verify` before considering changes done.

## Privacy & Security

- **Never query Egg IDs in GitHub Actions** or pass/log Egg IDs in CI workflows—logs in this repository are public.
- **Never commit real Egg IDs, player backups, or secrets.** Keep all tests 100% offline using synthetic fixtures.
- **Keep game API calls strictly read-only.** Never mutate game saves or store game credentials.
- **Preserve strict CSP.** Do not weaken CSP rules in `scripts/build.mjs`, add inline event handlers, or inject unescaped HTML (prefer `textContent` or existing escape helpers).

## Design, UI & Copy

- **Optimize for simplicity.** Choose the simplest design and implementation that works; avoid extra chrome, redundant controls, and speculative abstractions.
- **Minimize UI text and duplication.** Avoid explanatory paragraphs, filler subtitles, and repeating the same point across headings, labels, notes, and tooltips. Let clear layout, labels, and numbers speak for themselves.
- **Use color with semantic purpose.** Keep surfaces neutral, use one primary accent (`--accent`) for active/highlighted elements, and reserve other colors strictly for consistent meaning (e.g., pass/warn/fail, artifact rarity, or specific egg types). Reuse the existing palette across HTML, SVG, and PNG exports. Use existing CSS variables where available and match their values in canvas drawings. Do not introduce new colors, including near-duplicate shades, without explicit approval. Use spacing, weight, or outlines for additional emphasis.
- **Keep guides (`src/guides/`) clear and concise.** Write tight, scannable reference material—short bullets, compact tables, and concrete numbers—never verbose prose or repeated caveats.

## Codebase Rules

- **Module boundaries (partially enforced by ESLint):**
  - `src/domain/` — pure game math only (no DOM, browser, UI, or server imports/globals).
  - `src/server/` — Cloudflare Worker, routes, protobufs, and D1 (no DOM, browser, or UI).
  - `src/browser/` & `src/ui/` — frontend state, controller, and views.
  - `src/guides/` — standalone guides site served at `/guides` with its own bundle and CSP.
- **Stylesheets:** Any new CSS file in `src/styles/` must be added to `stylesheets` in `scripts/build.mjs` in cascade order.
- **Database migrations:** Never modify already-applied SQL files in `drizzle/`. Edit `db/schema.ts`, run `npm run db:generate`, and commit both the new SQL and `drizzle/meta/` updates.
- **Data invariants:** Treat a loaded profile as an immutable snapshot (replace via `setProfile` so `WeakMap` caches invalidate cleanly). Represent unknown values as `null`, never `0`.
- **Tests:** Add or update offline tests for behavior changes. Name new suites `test/test-<feature>.mjs` so CI runs them. Never require a live game account or network access.
