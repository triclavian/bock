# Architecture

## Editing the dashboard

- Styles live in `src/styles/`. The `stylesheets` list in `scripts/build.mjs` sets the cascade order for the inline stylesheet. Keep base and dashboard rules before theme overrides and feature styles. Register new files in this list.
- `src/ui/progress.js` owns the selected range, main chart and shared hover state. `progress-secondary-charts.js` draws rarity, Truth Eggs and Golden Eggs on full redraws and resize. The first two share the sampled step series. Golden Egg weekly totals use the full history.

## Boundaries

The browser and worker use explicit ES module imports. Domain modules do not access the DOM. The browser calculates loadouts from a server-fetched cloud backup; there is no JSON-file import feature. Legacy backup field spellings remain accepted by normalization and domain helpers for compatibility with the existing fixtures and exported data.

| Source                                                                 | Responsibility                                                                     |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `src/browser/main.js`                                                  | Browser entry point                                                                |
| `src/browser/state.js`                                                 | Dashboard state and explicit patch updates                                         |
| `src/browser/selectors.js`                                             | Farm selection and inventory/stone domain isolation                                |
| `src/browser/analysis.js`                                              | WeakMap advice caches keyed by profile and scalar options                          |
| `src/browser/progress-client.js`                                       | Per-ID session history cache and incremental fetches                               |
| `src/app.js`                                                           | Dashboard orchestration and loadout calculation                                    |
| `src/ui/`                                                              | Farm, overview, loadout, drone, stones, preload, inventory, PoV and Progress views |
| `src/profile.js`, `src/farm.js`                                        | Backup normalization and farm calculations                                         |
| `src/engine.js`, `src/enlightenment.js`, `src/drones.js`, `src/pov.js` | Loadout optimization, drone model and PoV projections                              |
| `src/catalog.json`, `src/effect-map.json`, `src/effects.js`            | Artifact effect mappings and shared factor application                             |
| `src/crafting.js`, `src/completion.js`                                 | Crafting budgets/odds and completion progress                                      |
| `src/worker/index.js`                                                  | Worker entry point                                                                 |
| `src/server.js`                                                        | Route table, API handlers, page and asset serving                                  |
| `src/protocol.js`                                                      | Protobuf decoding and request encoding                                             |
| `src/upstream.js`                                                      | Game lookups, contract metadata index and enrichment                               |
| `src/http.js`                                                          | Bounded streams, JSON request reading and response headers                         |
| `src/profile-access.js`                                                | Bounded request limits and backup cache                                            |
| `src/history.js`, `src/tracking.js`                                    | Snapshot persistence, preferences and daily collector                              |
| `src/coop-metadata.js`                                                 | Request-local teammate identities and freshness markers                            |

`src/catalog.json` holds refreshable game values. `src/effect-map.json` owns the small family-to-dimension mapping and special guaranteed-reward variants. `catalog.js` combines them at import time; no refresh script must preserve hand-added modeling fields in the raw catalog. Optimizer relevance lists and stone-family selection derive from modeled dimensions, with explicit dimension order preserving tie-breaking.

`browser/session.js` owns account loading, request cancellation, tracking/deletion controls and community preferences. It receives UI callbacks and does not import the dashboard controller. `browser/requirements.js` owns Deflector selection. Loadout and drone markup are pure functions of supplied inputs; farm/overview/stone/preload modules still update their own DOM panels. The state is deliberately small and explicit, not a reactive framework: `setState` reports changed keys and invalidates analysis on profile replacement. Inventory filters already update only inventory; reward/event controls update only the relevant estimate, without rerunning the optimizer.

Analysis caches use a WeakMap keyed by the source profile, retaining at most eight small keys per profile. Keys contain farm index, team multiplier, required support, permit slots, virtue mode or the PoV time bucket. Treat a loaded profile and its inventory as a snapshot: replace it through `setProfile` after a new backup. Tests that deliberately mutate a snapshot must clear `analysisCache`. Team overrides invalidate explicitly. No full-profile serialization occurs on a cache lookup.

Co-op buff histories are ordered oldest to current; use the final entry. Live `server_timestamp` values can be elapsed ages, so choosing the greatest timestamp can select a previous Deflector. Both wire decoding and raw backup normalization preserve history order. The outgoing own bonus is still excluded exactly once. `test-coop-buffs.mjs` locks this behavior and the 8.966 q/hour contract comparison.

The per-contract Deflector requirement applies to delivery, hatchery growth and boost duration, including both sets in the growth planner. The optimizer keeps the strongest owned outgoing Deflector; ties may prefer its useful existing stones. Current-set tie-breakers cannot bypass that requirement. Contract enrichment checks for the accepted grade's rules even when a save already contains goals and a name. Bundled definitions can fill missing grade specs from the same release without replacing saved goals; labeled rules from another grade are never substituted.

The optimizer preserves one artifact per family, useful-slot selection, permit limits, received Deflector bonuses and habitat safety. All goals, including PoV drones, reserve a sufficient owned Gusset for the current population. Enlightenment clarity is additive and may exceed 100%. `enlightenment.js` handles non-drone goals with Pareto host configurations and a branch-and-bound search across artifact families and owned stone quantities. Dimension bounds and diminishing-return earnings bounds prune only combinations that cannot improve the best legal set. Current-socket mode preserves placement; resocketing enumerates useful clarity/effect combinations, while a required Gusset retains its existing stones. `artifactClarity` is shared by farm stats, drones and the optimizer: host and stone effects scale together, except the Light of Eggendil, which is always active. Puzzle Cube discounts above 100% clarity use `(1 + delta) / clarity`. Boost duration and prestige goals are unavailable on Enlightenment.

For ordinary resocketed sets with known equipment, `plan-effort.js` preserves the optimized score and reduces setup work. A count-based assignment chooses physical inventory copies and stone placements, retaining existing stones where possible. A subsequent improvement pass revisits alternative hosts, dominated tiers and surplus stones; it ranks changes first and GE fees second. Both the goal selector and production advice supply the farm’s equipped set. Displayed changes and setting fees refer to the selected inventory copy rather than assuming an equipped artifact of the same tier and rarity. The version 82 fixture continues to cover optimization without an equipment baseline; `test-plan-effort.mjs` covers the new simplification, score preservation, inventory budgets and required support/capacity.

PoV drone candidates and equipped comparisons use virtue inventory and the saved virtue active set. `POV_DRONE_RULES` keeps unknown reward rules as null. With unknown rules, the PoV view shows a relative score and assumption note, hides absolute estimates, and does not apply Enlightenment clarity. Filling all validated PoV fields (unit, hourly regular/elite arrivals, respective drops, reward probability, research multiplier and event multiplier) enables absolute estimates and uses that probability in optimization. No unverified values have been filled in. The home arrival and reward assumptions are named in `HOME_DRONE_RULES`.

`ui/coop-members.js` renders a compact member table inside Farm details, with reported delivery, production/shipping limits, EB, shipped eggs, check-in ages and shared equipment. Compact rows show artifact icons; clicking a row or pressing Enter/Space reveals its stones and read-only cards. The limiting production/shipping rate is highlighted, or both when matched; unknown production snapshots are left blank. A single contract chart above Team production replaces the separate finish section: shipped eggs, unreported eggs and additional projected delivery have distinct shades; the finish time sits below it. The deadline projection uses the reported rate and uncapped banked eggs, while the bar clips to the goal. Non-contract Farm details show active and away chicken growth, including an hourly away total; they do not show team buffs or contract rules. Growth displays include current boosts, while historical baseline IHR fields remain unchanged. Gear expands into read-only artifact cards; names are escaped and unknown/private fields stay blank. The view retains its DOM and expanded rows while the same co-op snapshot remains selected. Display names, EB and equipment are returned for this view, while raw peer account IDs remain request-local and contract history retains only its explicit forecasting-field whitelist. Relative farm-save ages use the cached response's observation time when decoded.

The tank’s Plan fuel button opens `ui/fuel-planner.js`. `fuel-planner.js` plans complete launches from verified per-ship and per-duration fuel requirements in `mission-fuel-facts.json`, separately for home and PoV. An egg supplied directly by the farm uses no tank space. The target is always the mathematical maximum launch count. Integer arithmetic rounds caps to 1% slider steps and adds buffer wherever capacity allows. Missing buffers produce a rounding warning rather than a reduced mission target. If slider steps cannot represent the split within capacity, the dialog supplies explicit manual fill targets whose sum fits the tank. The dialog shows limits, percentages, included buffers and unused space. It uses the saved tank capacity, allows another upgrade size, and applies saved FTL research to voyage labels. Planning preferences are local to the current profile and do not alter saved game data.

The population tile and chicken-growth values open `ui/growth-planner.js`. The main view is a compact three-column table with at most six rows: Tachyon config, beacon config and resulting chickens. Shared Away, best hatchery and pre-activation Dilithium checkboxes recalculate the choices. The planner enumerates legal boost counts up to the permit’s two/five slots, including pure five-prism stacks and balanced prism/beacon splits. It hides fresh plans whose uncapped potential population exceeds capacity by more than 30%, combines equivalent outcomes within 0.01%, and picks a small spread including useful five-boost options. The current run remains as a reference. Artifact sets, stone changes and the no-boost window are under More options; stone changes default off. The model keeps boost duration from the activation set after switching to hatchery gear, reserves habitat capacity from a worn Gusset, and integrates actual boost expiry, individual habitat fills and researched sharing. Research stays at saved levels; PoV/Enlightenment offer unboosted growth only. `growth-boost-facts.json` records the primary duration source and blob.

The Progress view delegates number/date formatting, chart geometry and history table markup to `ui/progress-format.js`, `ui/progress-geometry.js` and `ui/progress-table.js`. These helpers do not mount DOM elements or own account state. The table handles unknown baselines and zero-to-positive changes without inventing relative percentages. Its PoV shifts column shows saved total shifts and changes, without adding a chart tile. Daily selects the last save per local calendar day and compares against the previous day’s final save; unchanged days remain visible. Other filters retain their existing behavior. The controller retains chart interactions, navigation and fetching.

## Build and tests

`scripts/build.mjs` bundles the browser as an IIFE, embeds it in `page.html` and hashes exactly the script text served to the browser. esbuild's inline-script escaping, explicit HTML-comment escaping and a build-time assertion guard script-data boundaries. CSP retains a script hash and disallows inline event handlers. The worker is bundled separately as ESM. Build output stays in ignored directories.

Backend and detailed UI tests import production modules directly. UI and inventory assertions run against Happy DOM; session tests and the shipped-page smoke test execute the actual production browser bundle in isolated DOMs. There is no alternate test compilation, source injection, global-binding registry or VM string evaluation. Some tests still call event handlers directly; this is not full real-browser visual coverage.

The exhaustive optimizer oracle remains intact. A committed seeded fixture locks 1,050 plans from deployed version 82 (`c98eb389c0d4ad3176716c421fff7e46cf8bc0a3`): scores within a 1e-12 relative tolerance, exact artifact choices and stone placement across seven goals, permits, resocketing, virtue mode and drone Enlightenment. A separate independent oracle covers clarity-aware non-drone goals, stone budgets, the Light/Cube exceptions and habitat safety. Regenerate this fixture only for an intentional, reviewed behavior change. ESLint rejects unused variables and imports from browser/UI modules into domain/server root modules.

CI checks formatting, tests, build and worker artifact validation on Node 22 and 24. Dependencies are pinned in `package-lock.json`. No test needs a live game account. The optional `LIVE_API_TEST=1` smoke check is disabled by default.

## Reference data

Game version/build values live in `src/game-config.json`. Contract metadata is indexed by identifier and release time once per fact array. Existing fact files are retained from the reviewed source; their exact archive revision was not recorded. A new refresh records it:

```sh
node scripts/update-contract-facts.mjs /path/to/wasmegg-egg YYYY-MM-DD
node scripts/update-prophecy-target.mjs /path/to/wasmegg-egg YYYY-MM-DD
npm test
```

The contract refresh reads a local public archive checkout and writes source revision metadata. It does not fetch player data. Crafting rarity probabilities follow [Auxbrain's published formula](https://medium.com/@kevin_67107/how-artifact-rarity-is-determined-6e9c1c772a08).

## Progress export

The History header's Export CSV button downloads all loaded observations in the selected date range, including folded duplicates and rows beyond pagination. The All/Daily/Prestiges/Milestones row filter only changes the on-screen table. `browser/progress-export.js` generates the file locally without API requests, database reads or extra Worker CPU. It exports UTC save timestamps, raw numeric values, table metrics including PoV shift counts, per-virtue claimed TEs, unique T4 legendaries and lifetime GE totals. Missing values stay blank; demo exports are named accordingly. Browser Blob URLs are revoked after download.

## Crafting prices

`crafting-costs.json` records per-tier base, minimum, domain and curve parameters with source provenance. `singleCraftCost` applies the lifetime per-item discount and floors the result to whole GE. Crafting level changes rarity odds, not price. Tooltips show the next item craft and, when needed, the combined price including recursive ingredient crafts. Each plan shares a protected-material budget and advances ingredient craft counts. Home and virtue materials stay separate; lifetime craft counts are shared. Stone inventory reuses the same cost planner and Craft badge; its free-stone budget excludes slotted stones, and normalized lifetime stone craft counts supply the discounts for both home and PoV. The optional 30% crafting sale applies to each individual craft after the lifetime discount. The estimate rounds down to whole GE with a minimum of one GE. Stone setting fees stay unchanged. Rarity and socket filters show owned gear only, without crafting previews or badges; unfiltered and family views retain crafting information.

## Progress motion and embedding

Progress motion uses short CSS animations for card entrances, sparklines, TE traces, rarity areas, GE bars and history rows. It adds no frame loop, polling or server work; reduced-motion preferences disable it. Exact ChatGPT origins and the site itself are permitted by `frame-ancestors`, while other embedding remains blocked. Updates should link to the live site without automatically marking a browser tab for the ChatGPT side panel.

Metric selection preserves the Progress rail's card and sparkline elements, updating only selected state and changed text. Date-range changes replace sparkline SVGs while retaining card shells. Rarity selection redraws only the Artifacts sparkline. Main-chart animation state is independent of the rail's lifecycle; selecting an already selected metric does nothing. `test-progress-stability.mjs` verifies DOM identity, focus, unchanged secondary panels and targeted redraws.

## Stone setting fees

`stone-setting-facts.json` preserves original per-item crafting prices for every rarity from the game configuration, with provenance. `stone-setting.js` applies the sandbox formula `floor(hostPrice * 0.05 + stonePrice * 0.1)` without crafting-count or sale discounts. Loadout totals count new insertions as a multiset difference on each host; retained stones and order changes cost nothing. Moving a stone pays the destination host's fee. The plan uses the same equipped equivalent as the loadout comparison, otherwise the selected inventory copy, and never mutates saved sockets. Unknown prices remain unknown instead of zero.

When Optimize stones is enabled, the existing loadout footer shows the total. Empty sockets use instant custom hover/focus tooltips with three representative fees for that host. Their numeric column stays unbroken while stone names can wrap. Filled sockets do not show setting fees. Counts and optimizer scores are unchanged, and fees are not a new optimizer objective. All fee calculations run in the browser.

## Browser caching

The page uses a content-derived ETag and `private, no-cache`: browsers revalidate each visit and receive an empty 304 response when the page is unchanged. Its CSP and cache headers are preserved on conditional responses. API responses retain `no-store`.

The build hashes each bundled image independently and versions its rendered URL with `?v=<content hash>`. Matching versioned images (including the favicon) use a one-year immutable browser cache. Unversioned or mismatched legacy URLs retain a one-day cache with ETag revalidation. Updating artwork changes its URL automatically; unrelated site edits preserve cached artwork. Images still use the existing Worker asset handler on browser cache misses.

## Crafting versus ship drops

`ship-drops.js` adds extended Henliner estimates to normal-inventory Craft tooltips. It uses the same star-progress helper as completion, the player's Zero-G capacity research, and separate untargeted and same-family-targeted community buckets. Without actual Henliner progress or known capacity research the ship section is omitted; PoV crafting does not reuse normal mission observations. Each estimate combines all rarities for exactly the displayed tier. At least 20 matching observations and 20 mission-capacities of total data are required; unavailable or sparse rows are omitted. The tooltip shows only percentages under a compact star/ship heading.

The compact `ship-drop-facts.json` retains counts and total collected items for each bucket, derived from [Wasmegg's loot data](https://github.com/wasmegg-carpet/egg/blob/main/wasmegg/artifact-explorer/data/loot.json). Its source hash and retrieval date are embedded. Refresh it with `node scripts/import-ship-drops.mjs /path/to/loot.json`. Capacity follows [the mission model](https://github.com/wasmegg-carpet/egg/blob/main/lib/missions.ts): floor((86 + 10 × stars) × (1 + .05 × Zero-G level)). For per-item rate p and capacity n, the estimated chance of one or more matches is 1 − (1 − p)^n. This differs from expected items per ship (n × p). Calculations use bundled data in the browser and make no new API or database requests.

The PoV Next shift tile opens `ui/shift-budget.js` on demand for both active farms and saved-progress views. `shiftBudget` reprices each shift using the remaining SE and incremented lifetime count, stops before the first unaffordable shift, and leaves the residual balance unspent. The modal shows the maximum lifetime shift count, cost as a fraction of the pre-payment balance and depletion milestones. The chart, range control and milestones use total shifts; axis ticks choose clean intervals such as 25 or 50. The heading states that no SE are added. Its 100%+ chart ceiling keeps the affordable curve readable; the inspector reports the blocked shift's full percentage. Pointer/touch inspection and a keyboard-accessible range input update only the cursor and values. This is browser-only, without save writes, new requests or changes to the main dashboard layout.

## Inventory presentation

Inventory counts omit the repeated total when everything is shown and show an arrangement count only when grouping reduced the number of cards. Clear filters resets the family, search, rarity and socket filters together while retaining layout/sort choices and the current loadout; the Gusset advice shortcut uses the same reset before searching. An empty inventory is distinct from filters with no matches. Show all tiers defaults on and persists in the browser. The catalog adds missing tiers to the display only. Recipe links show ingredients and the next item price even when the recipe is locked or supplies are missing. Only craftable recipes show a quantity. Turning the option off restores the owned and craftable view for artifacts, stones and materials.

## Multistige

Prestige can target a fresh leg by excluding the Gusset family before optimizing and simplifying the plan. This mode uses the same Soul Egg score and boost settings as Prestige. It hides the single-preload estimate and current-farm delivery projection. Other goals still enforce current habitat capacity.
