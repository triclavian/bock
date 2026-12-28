# Architecture

The app has zero runtime dependencies. The public Cloudflare Worker (`dist/server/index.js`) serves HTML and the JSON API. Cloudflare serves matching files from `dist/static/` directly.

## Directory layout and boundaries

ESLint enforces strict module boundaries:

| Directory      | Responsibility                                                   | Restrictions                           |
| -------------- | ---------------------------------------------------------------- | -------------------------------------- |
| `src/domain/`  | Pure game math: optimizer, farm stats, PoV, Enlightenment, craft | No DOM, no browser/UI, no server/DB    |
| `src/server/`  | Worker entrypoint, routes, protobufs, upstream API, D1 tracking  | No DOM, no browser/UI                  |
| `src/browser/` | Entry point (`main.js`), controller (`app.js`), session, state   | Owns browser state, fetch, persistence |
| `src/ui/`      | View markup builders and modal/panel controllers                 | Takes state/inputs; escapes user text  |
| `src/guides/`  | Concise Egg, Inc. guides site served at `/guides` & `/guides/*`  | Separate IIFE bundle with own CSP      |
| `src/tools/`   | Reports and views at `/tools` and `/tools/*`                     | Separate IIFE bundle with own CSP      |
| `src/styles/`  | Feature stylesheets concatenated in `scripts/build.mjs` order    | Register new files in `stylesheets`    |
| `src/data/`    | Static JSON tables (catalog, contracts, crafting, assets)        | Read-only bundled data                 |

## Build, CSP, and caching

- `buildPage` in `scripts/build.mjs` bundles each entry point (dashboard, guides, tools) as an IIFE. It inlines the script and ordered styles in the page template, then computes the script’s CSP hash and the page’s ETag.
- Inline event handlers and framing (`frame-ancestors 'none'`) are disallowed. Build-time assertions reject unsafe inline script sequences (`</script`, `<!--`, U+2028/U+2029).
- `src/server/worker.js` is bundled separately as ESM (`build/worker.js`, copied to `dist/server/index.js` on `--package`).
- Each HTML page uses a content-derived ETag with `private, no-cache`. Images and `favicon.svg` keep their content-derived `?v=<hash>` URLs. Static cache rules match paths, so images use a one-day browser cache with or without a query string. PDFs use one hour. API routes return `Cache-Control: no-store`.
- `/api/*` routes enforce same-origin checks, size-capped streaming reads, per-isolate rate limits (30/min per Egg ID, 120/min per IP, optional `PROFILE_RATE_LIMITER`), and bounded 30-second upstream micro-caches (`PROFILE_CACHE_TTL_SECONDS=0` disables caching in tests).

## Key invariants

- **Optimizer (`src/domain/engine.js`, `enlightenment.js`, `plan-effort.js`):**
  - One artifact per family, permit slot limits, separate normal and Path of Virtue (PoV) inventories, required co-op Deflector when enabled, and enough Gusset capacity for current population (except Multistige fresh-leg mode).
  - Empty slots are valid when no artifact helps.
  - Enlightenment clarity is additive (may exceed 100%); Light of Eggendil is always active; Puzzle Cube discount scales by `(1 + delta) / clarity`.
  - Resocket plans simplify setup work via `plan-effort.js` without reducing the optimal score.
- **State and caches (`src/browser/state.js`, `analysis.js`):**
  - Treat a loaded profile as an immutable snapshot. Replace it via `setProfile` so the `WeakMap` analysis cache invalidates cleanly.
  - `src/data/catalog.json` holds refreshable game values; `src/data/effect-map.json` holds family-to-dimension modeling. `src/domain/catalog.js` merges them at import time.
- **Numbers and unknown data:**
  - Earnings bonus is stored as a percentage; artifact factors are multipliers; times are seconds unless named otherwise.
  - Preserve unknown values as `null` rather than `0`. PoV drone rewards show relative scores only while reward rules in `POV_DRONE_RULES` remain `null`.
- **Rendering:**
  - Prefer `textContent` for plain text and escape dynamic strings when building HTML markup. Never weaken CSP to work around rendering issues.

## Testing

See the [farm calculation test log](calculations.md) for Wasmegg comparisons, independent checks and reproduction steps.

`npm test` builds fresh bundles, checks syntax and runs the offline suites in up to four isolated processes. Mock upstream requests in each test. The runner fails on unmocked Node fetches even if the application catches the error. ESLint and the `npm run verify` formatting check run alongside the build and tests. Packaging waits for all checks to pass.

The collector test uses 6,000 accounts and drains 60 due saves by default. Run `BOCK_COLLECTION_STRESS=1 npm test` to exercise all 3,000 due saves when changing the collector or its indexes.

- **Domain & optimizer:** `test/test.mjs`, `test/test-optimizer-golden.mjs` (1,050 seeded golden plans), `test/test-enlightenment.mjs`, `test/test-pov.mjs`, `test/test-plan-effort.mjs`, etc.
- **API, protocol & DB:** `test/test-database.mjs` (runs all real Drizzle migrations against in-memory SQLite), `test/test-tracking.mjs`, `test/test-release-readiness.mjs`, `test/test-request-safety.mjs`.
- **Browser & UI:** Happy DOM tests against production modules and the shipped browser bundle (`test/test-dom.mjs`, `test/test-session.mjs`, `test/test-ui.mjs`, `test/test-progress-*.mjs`).
