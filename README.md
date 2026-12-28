# The Bock Stops Here

Egg, Inc. artifact optimizer and farm dashboard, built with plain JavaScript, HTML, and CSS as a single Cloudflare Worker.

[Live site](https://bock.triclavian.workers.dev) · [Privacy](docs/tracking.md)

## Quickstart

Requires Node.js 22.13+.

```sh
npm ci
npm run verify
```

- `npm test` — build, lint, and run all offline tests
- `npm run build` — build `dist/server/index.js` and `dist/static/`
- `npm run verify` — format check, tests, build, and artifact validation
- `npm run format` / `npm run lint` — format or lint the codebase

## Repo layout

- `src/domain/` — game math, optimizer, and planners
- `src/server/` — Cloudflare Worker, API routes, protobufs, and D1 tracking
- `src/browser/` & `src/ui/` — frontend controller, state, and views
- `src/guides/` — Egg, Inc. guides site served at `/guides`
- `src/styles/` & `src/data/` — CSS and bundled game data
- `db/` & `drizzle/` — D1 schema and migrations
- `scripts/`, `test/`, `ops/` — build/data scripts, tests, and deploy scripts

## Docs

[Farm calculation test log](docs/calculations.md) · [Architecture](docs/architecture.md) · [Privacy](docs/tracking.md) · [Database](docs/database.md) · [Game API](docs/game-api.md) · [Deployment](docs/deployment.md)

Game facts come from [wasmegg-carpet/egg](https://github.com/wasmegg-carpet/egg); artwork is © Auxbrain via [Egg, Inc. assets](https://eggincassets.pages.dev/). Most game icons use the 256 px WebP files from [EggIncAssets](https://github.com/fanaticscripter/EggIncAssets/tree/075805d987ae55d74579abff3f75f9b28e84d5fc/256/). The remaining 19 come from the 256 px set on the Egg, Inc. assets host.
