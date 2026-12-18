# The Bock Stops Here

Egg, Inc. artifact optimizer and farm dashboard. Plain JavaScript modules, HTML and CSS, bundled with esbuild into a self-contained Cloudflare Worker.

[Live dashboard](https://bock.triclavian.workers.dev) · [Privacy and collection](docs/tracking.md)

## Player data

Tracking is optional. The Worker uses the Egg ID you enter to request your game save. Opting in stores progress and contract snapshots in a private D1 database. Anyone who knows your ID can read and delete your history. Treat it like a password and keep IDs, saves and private screenshots out of issues and pull requests.

## Quickstart

Use Node.js 22.13 or newer and npm. Python is no longer required.

```sh
npm ci
npm run verify
```

`npm run verify` checks formatting, builds once, runs the offline suite, packages the tested Worker and validates the result. Use `npm run build` for a standalone build or `npm test` for the regression suite without packaging.

The deployable worker is `dist/server/index.js`. `npm test` builds fresh bundles, lints the modules, checks syntax and runs the offline tests through Node's built-in test runner. `npm run format:check` checks formatting; `npm run format` applies it.

Edit `src/`, `db/` and `scripts/`. Generated `build/` and `dist/` files are ignored. Individual tests that exercise browser or worker bundles require `node scripts/build.mjs` first.

- [Architecture and source map](docs/architecture.md)
- [Tracking and daily collection](docs/tracking.md)
- [Database and migrations](docs/database.md)
- [Game API and data sources](docs/game-api.md)
- [Maintenance guide](docs/maintenance.md)
- [Cloudflare deployment](docs/deployment.md)

Normal and Path of Virtue inventories stay separate. PoV drone recommendations show relative artifact scores and compare against the saved PoV equipment; absolute PoV rewards are unknown. Home and contract farms retain their Golden Egg estimates.

Artifact facts and protocol references come from [wasmegg-carpet/egg](https://github.com/wasmegg-carpet/egg). Game artwork is © Auxbrain, supplied through [Egg, Inc. assets](https://eggincassets.pages.dev/).
