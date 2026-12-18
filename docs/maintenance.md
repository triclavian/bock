# Maintaining The Bock Stops Here

Start with the [architecture map](architecture.md). Keep game calculations independent of the browser and database; use the same exported functions in the app and tests. Add behavior to its existing module before introducing another abstraction. Small render helpers take values and return markup; controllers own DOM events, cancellation and state.

## Before publishing

```sh
npm ci
npm run verify
git diff --check
```

`npm run verify` checks formatting, runs the same checks as `npm test`, packages the tested Worker and validates its entry point. `npm test` includes lint and builds the exact browser and Worker bundles used by integration tests. Tests use synthetic game responses and isolated SQLite databases, not production accounts. Node 22 and 24 are the supported CI matrix; the workflow runs automatically only when this repository is hosted on GitHub.

Use a browser to check changed interactions and responsive layouts when a preview is available. Happy DOM tests cover DOM behavior, not pixel alignment or browser rendering. A missing preview daemon is an environment limitation, not a reason to change working deployment configuration.

## Rules worth preserving

- **Optimizer:** one artifact per family, permit slot limits, separate home/virtue inventories, required Deflectors and enough Gusset capacity for the actual population. Empty slots are correct when nothing helps. Never regenerate the 1,050-plan golden fixture just to make a refactor pass.
- **Numbers:** earnings bonus is stored as a percentage; artifact factors are multipliers; times are seconds unless a name explicitly says otherwise. Preserve unknown values as null instead of treating missing data as zero. Ratio changes need a positive, known baseline.
- **Profiles:** treat normalized inventories as snapshots. Replace the profile through the controller; do not mutate it behind the WeakMap analysis cache. New artifact effects belong in the effect model, not parallel UI and optimizer formulas.
- **Tracking:** require explicit opt-in for unregistered IDs and validate them before activating collection. Opt-out deletes the ID and both histories. Remembered browser settings and in-flight fetches cannot recreate deleted registrations. Never use history to recreate accounts.
- **Persistence:** player save time and collection time differ. Keep hourly/milestone and co-op sampling conditions inside atomic SQL. Retain raw snapshots when changing chart projections and bump `CHART_VERSION`. Append migrations; never edit applied SQL or rebuild a parent table casually.
- **Rendering:** put ordinary text in `textContent`. Escape variable text when composing markup. Keep the exact served-script CSP hash, inline-script boundary tests and no inline event handlers. Do not weaken CSP to work around a rendering issue.
- **Requests:** retain streaming byte limits, exact backup-ID checks, same-origin browser checks, bounded caches, caller-specific co-op decoding and safe error messages. Per-isolate throttles help with bursts but are not a global quota.

## Where new tests belong

Use the domain suite for calculation changes, `test-session.mjs` for account preferences and stale-response behavior, and `test-release-readiness.mjs` for API boundaries and tracking races. `test-progress-rendering.mjs` covers pure chart/table helpers; `test-dom.mjs` runs the shipped bundle against a DOM. Database tests apply the real migration sequence, including populated upgrades and transaction rollback.

Use a specific failing example, independently calculated expected value or preserved behavioral fixture. Avoid assertions that only repeat how a function is implemented. Keep network fixtures local and include player IDs in synthetic backups when testing the profile endpoint.

## Operational boundaries

The access model is still lookup by Egg ID: anyone with an ID can view its progress and change tracking. The confirmation dialog prevents accidental deletion; it is not proof of ownership. Opt-out deletes the ID and all snapshots; its local checkbox preference stays in that browser only. Adding ownership authentication would be a product change, not a refactor.

The Worker scheduled handler collects one due account per minute during its Chicago evening window. Inspect failures and pending counts in Cloudflare before changing the schedule. Keep game API versions, contract metadata and completion targets explicit and update them with the source-recording scripts described in the architecture guide.

The preload model remains an estimate based on a reference run. PoV drone rewards remain relative until verified rules are supplied. Raw history has no retention cutoff yet, game assets are still embedded, and the interactive Progress controller is still the largest view. Revisit these when measurements or a concrete feature justify a change; they do not require a framework rewrite to maintain the current app.
