# Game API and data sources

Game protocol definitions, artifact values, and community reference data come from [wasmegg-carpet/egg](https://github.com/wasmegg-carpet/egg).

## Read-only endpoints

| Data                          | Endpoint                        | Routing                                                 |
| ----------------------------- | ------------------------------- | ------------------------------------------------------- |
| Cloud backup & inventories    | `/ei/bot_first_contact`         | Direct to Auxbrain                                      |
| Live co-op status & buffs     | `/ei/coop_status_bot`           | Direct Auxbrain, or `egg-forwarder.carpet.workers.dev`  |
| Public periodicals & events   | `/ei/get_periodicals`           | Direct to Auxbrain                                      |
| Opt-in past contracts archive | `/ei_ctx/get_contracts_archive` | `egg-auth-worker.carpet.workers.dev` (community opt-in) |
| Contract defs & grade rules   | `/ei_ctx/get_contracts_info`    | `egg-auth-worker.carpet.workers.dev` (community opt-in) |

- All requests are read-only; the app never mutates game state or holds game credentials.
- `AuthenticatedMessage` envelopes are decoded and zlib-inflated when `compressed` is set.
- **Community routing:** Opt-in per Egg ID under **Contract connection**. Turning it on routes co-op/contract lookups through wasmegg's community endpoints; turning it off uses direct Auxbrain requests. Backup loading always goes directly to Auxbrain.

## Co-op and teammate modeling

- **Received Deflector bonus:** `1 + sum(other members' latest Deflector bonus - 1)`. Buff histories are ordered oldest-to-newest, so the final entry is always used. When a public co-op response anonymizes member IDs, the player's own equipped Deflector is subtracted once from the team total.
- **Shipped backlog:** `src/domain/contract-shipping.js` estimates unreported eggs from reported delivery rate × elapsed time since the member's last save, capped by silo uptime, 30 hours, and the contract deadline.
- **Calculated Truth Eggs:** `src/ui/member-eb.js` optionally infers TE from a teammate's reported SE, PE, EB, research, and recognized artifacts only when the inverted result matches a whole integer within `0.005` TE. Otherwise it is omitted.

## Key game models

- **Path of Virtue (`src/domain/pov.js`, `src/data/pov-facts.json`):**
  - Eggs 50–54 (Curiosity, Integrity, Humility, Resilience, Kindness) use separate `v:` inventory/stone namespaces.
  - Shift cost for shift count `s` and Soul Eggs `SE`: `basis = SE * (0.02 * (s / 120)^3 + 0.0001)`, `cost = 1e11 + 0.6 * basis + (0.4 * basis)^0.9`.
  - Delivery projections integrate `min(population * layingPerHen, shippingCapacity)` analytically across habitat fills and shipping saturation.
- **Enlightenment (`src/domain/enlightenment*.js`, `src/data/enlightenment-prices.json`):**
  - Uses standard bock prices for research, habitats, and vehicles with saved Epic Research, colleggtibles, sale toggles, and usable Puzzle Cube/Lunar Totem setups.
- **Fuel tanks (`src/domain/fuel-tank.js`, `fuel-planner.js`):**
  - Both normal (slot 0 = Edible) and Virtue (slots 20–24 = eggs 50–54) share `backup.artifacts.tankLevel` (levels 0–7 → 2 B through 500 T). Exact floating-point amounts are preserved without rounding away shortfalls.
- **Crafting & ship drops (`src/domain/crafting.js`, `guide-loot.js`, `ship-drops.js`):**
  - Rarity odds follow [Auxbrain's published formula](https://medium.com/@kevin_67107/how-artifact-rarity-is-determined-6e9c1c772a08).
  - Ship drop rates for all 21 artifacts, 3 crafting materials, and 10 Eggfinity stone/fragment families use a parametric quality-curve equation fitted to wasmegg drop logs in `src/data/guide-loot.json`, converted to mission chance via `1 - (1 - p)^n`.

## Refreshing bundled reference data

Game build/version constants live in `src/data/game-config.json`. Refresh archive-derived JSON tables from a local `wasmegg-carpet/egg` checkout:

```sh
node scripts/update-contract-facts.mjs /path/to/egg YYYY-MM-DD
node scripts/update-prophecy-target.mjs /path/to/egg YYYY-MM-DD
node scripts/import-guide-loot.mjs /path/to/wasmegg-json-dir
npm test
```

- `node scripts/update-soul-comparison.mjs` refreshes `src/data/soul-comparison.json` using read-only `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` credentials and read-only Auxbrain co-op lookups, saving only the aggregated 5-PE spline summary (no Egg IDs, names, or raw player records).

### Legendary luck

The calculator opens on **All copies** below 50 expected legendary copies from lifetime crafts and missions, and **Distinct tiers** from 50 onward. The cutoff uses the unfiltered expectation so demoting duplicates cannot change the default. Both views remain available.

The **Distinct tiers** score compares the number of legendary tiers held with the expected number found at least once. For tier mean λ, the model uses the Poisson probability `1 − exp(−λ)` and combines these independent yes/no outcomes with a Poisson-binomial distribution. T3 and T4 Ankhs are separate. A player can discard duplicates without changing this score as long as one remains. **All copies** keeps the Poisson count comparison and its reversible demotion exclusions. Both scores count half of ties. The first time All copies displays automatic exclusions, a dialog lists the affected tiers and lets the player restore them. A shortfall can suggest demotions but cannot confirm them.

PNG exports list unowned, included tiers with at least 10 crafts by default. Players can raise the minimum to 25, 50, 75 or 100 crafts, include every attempted tier or hide the list. The estimated chance of crafting at least one legendary is `1 − ∏(1 − pᵢ)` using each attempt’s repeat bonus and the XP-weighted lifetime crafting multiplier. Ships do not contribute to that percentage.

The Ship Loot Explorer fits the selected family and untargeted flights. For other families on targeted flights, the luck calculator first removes the extra slots taken by the target. It then corrects the remaining legendary rates using observed versus predicted counts by ship, duration and tier. A star adjustment applies where at least 1,000 drops are predicted. Sparse tiers borrow the voyage average. The correction uses no player inventories or percentiles.

To regenerate, download [loot.json](https://raw.githubusercontent.com/wasmegg-carpet/egg/f12cd5c61cba54a91a8892f70574d48a7eb3c7bf/wasmegg/artifact-explorer/data/loot.json) and [latest-mission_reward_count.json](https://raw.githubusercontent.com/wasmegg-carpet/egg/a7e888880cdfac66f6e12703f0a95baed40c30a7/wasmegg/_common/loot/latest-mission_reward_count.json). The second snapshot supplies extended Henerprise rates for launches before June 2023 with no recorded target field. Undated flights retain the modern model.

```sh
node scripts/calibrate-legendary-loot.mjs loot.json latest-mission_reward_count.json
node scripts/calibrate-legendary-loot.mjs loot.json latest-mission_reward_count.json --check
```

Both inputs are checksum-pinned. When refreshing the loot model, update the source links, checksums and offline reference buckets together. The check regenerates the coefficients in memory and replays targeted missions through the calculator. This verifies agreement with the source used for fitting. Use subsequent snapshots to test new drops separately.

## Hidden tools

`/tools/contracts` (also `/tools`) and `/tools/rockets` use read-only projections of `POST /api/profile` with `tool` set to `contracts` or `rockets`. Neither updates tracking. The tools use the dashboard's remembered farm by default and keep a manually loaded farm in session storage for navigation.

Contract progress counts Prophecy Eggs at the rewarded goal for the accepted release, grade or legacy league. Replays count once. Only accounts with the dashboard's community connection enabled request the supplemental archive. Backup-only results may omit older runs. Refresh the bundled rewards with the existing contract facts script.

Rocket history counts completed flights across Home and Virtue, with launch points including active missions. Collection progress counts distinct Home artifact tiers, combining discovery records with currently held copies.

Open a contract row to see its released rules, goals and rewards by grade or league. When multiple runs are saved, the summary opens the result used for totals. Other attempts, including active replays, are selectable. The evaluation and teamwork sections depend on fields in the selected save.

Open an active mission directly, select a ship, or use **View all missions** to browse individual records by ship, farm, voyage and status. The list includes fueling, analyzing and aborted records when present. These do not count as completed missions. The game may omit archived launch dates, fuel or logs.

Both detail views include **API fields** for precise values from the selected projection. Player IDs, reported UUIDs, keys and raw mission identifiers are excluded. Detailed projections have separate cache keys and do not require additional requests when opening or switching records.
