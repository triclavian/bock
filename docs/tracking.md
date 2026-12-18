# Tracking and collection

The Cloudflare dashboard and the original ChatGPT site use independent databases after migration. To remove your records from both, turn off tracking on each site.

Tracking defaults off for unregistered Egg IDs and requires an explicit checkbox opt-in. Existing enrolled accounts remain enabled. Knowing an ID permits viewing and deleting its history; this remains the intended access model. The browser stores its last ID, selected farm, view options and per-ID choices locally. Fragment bookmarks such as `/#eid=EI1234567890123456` take precedence over query IDs and the remembered ID.

Unchecking tracking atomically deletes the Egg ID account record and both kinds of snapshot. No disabled ID, hash, or other opt-out marker remains in the database. The browser remembers its unchecked choice locally. Ordinary loads and remembered on choices cannot enroll an unregistered ID; only an explicit checkbox action can do so. Snapshot SQL requires a live enabled account, and ordinary refreshes update existing accounts without inserting them, so an in-flight lookup cannot recreate a deleted account or history.

An explicit opt-in creates a temporary, inactive validation reservation with a unique token and a five-minute expiry. A successful game response with the matching player ID activates that exact reservation using an update, never a replacement insert. An opt-out during validation deletes the reservation, so its response cannot reactivate tracking. Failed validation deletes its reservation; interrupted reservations are purged on the next enrollment or daily collection after expiry. Established accounts keep their registration during upstream outages.

An explicit tracking write failure returns an error before fetching the farm. If an ordinary load cannot read tracking or save a snapshot, the farm can still load; its response reports tracking unavailable and the browser shows that status. A successful game fetch does not imply a successful database write.

## Daily collection

A successful manual load counts toward that Chicago calendar day. Cloudflare checks for work every minute from 9 PM to 11 PM Chicago time, allowing for daylight saving changes. Each eligible run claims one opted-in account with an atomic five-minute lease. Failures are deferred for an hour. An opt-out deletes the account and both kinds of history. No public endpoint starts the collector.

The volunteer reader ID in `src/upstream.js` is used for community contract lookups. Deployment credentials and player records are kept outside Git.

## Request controls

Profile loads and direct opt-ins share limits of 30 per Egg ID and 120 per IP per minute within each worker isolate. The maps are bounded and return HTTP 429 with `Retry-After`. An optional `PROFILE_RATE_LIMITER` binding can enforce an edge-wide limit; it is not configured by this source package. In-memory limits reset when an isolate is replaced and are not a global quota.

All browser-facing API routes reject foreign Origin headers and cross-site Fetch Metadata before reading bodies or touching storage. Origin-less clients remain supported; this is not ownership authentication. Opt-out is not blocked by the game lookup limiter.

Decoded backups are cached for 30 seconds, bounded to 32 entries and 8 MiB of serialized content. Concurrent loads of one ID are coalesced. Each caller receives its own copy and contract enrichment runs with that caller's community setting. Failures are not cached. Responses to clients still use `Cache-Control: no-store`. `PROFILE_CACHE_TTL_SECONDS=0` disables the micro-cache for deterministic protocol fixtures.

Upstream base64 responses and decompressed messages are capped while streaming. Assets are decoded once per isolate and use a one-day cache rather than an immutable year under an unchanged name.

Co-op wire responses also have a 30-second cache, bounded to 64 entries and 2 MiB. Keys include direct/community routing, contract and co-op. Each caller decodes independently, so own-player exclusion and private teammate WeakMap metadata remain isolated. Cached responses retain the original upstream observation time; repeated refreshes do not manufacture new observations. Mismatched responses and failures are not cached. The cache-disable setting disables both backup and co-op caches. Contract-detail enrichment remains uncached; it only runs when embedded and bundled metadata are insufficient.
