# Production deployment

The live site is [bock.triclavian.workers.dev](https://bock.triclavian.workers.dev). The Worker serves the dashboard, images and API from the same bundle. Its D1 binding is `DB`. Player records stay out of Git, logs from the deployment scripts, and build artifacts.

## Release process

1. Run `npm ci` and `npm run verify` with Node 24. The tests use local fixtures. Review any change to the workflows, package lock, migrations and deployment scripts before merging it.
2. Pull requests run checks without Cloudflare secrets. Only the original repository on `main` can run the production workflow. The build runs without deployment credentials and uploads only the tested Worker.
3. The production job uses the GitHub Actions secrets `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in the release step. It validates the account subdomain, checks existing SQL checksums, applies pending migrations and requires the initial transfer to be verified.
4. The release uploads the module, binds D1, enables workers.dev and registers the schedule. It checks the homepage, a synthetic read-only tracking query and the absence of the old owner endpoint.

The schedule covers 02:00 through 04:59 UTC. The handler filters to 21:00 through 22:59 in America/Chicago so winter and summer start at the same local time. It claims at most one due account each minute. This gives 120 attempts a night. Check Worker metrics for CPU failures and the count of enabled accounts still due as enrollment grows.

## Recovery

For a code regression, revert the offending change on main and deploy again. Keep applied database migrations unchanged. Use a new forward migration for schema fixes. Before a destructive operation, verify a D1 backup and a recovery plan. Do not repeat the initial import into a live database.

The legacy site has a separate database. Changes and deletions after the initial copy apply only to the site where they are made.
