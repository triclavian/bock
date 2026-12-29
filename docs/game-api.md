# Game API and data sources

Game protocol definitions, artifact values, and community reference data come from [wasmegg-carpet/egg](https://github.com/wasmegg-carpet/egg).

## Read-only endpoints

| Data                        | Endpoint                           | Routing                                                                           |
| --------------------------- | ---------------------------------- | --------------------------------------------------------------------------------- |
| Cloud backup & inventories  | `/ei/bot_first_contact`            | Direct to Auxbrain                                                                |
| Live co-op status & buffs   | `/ei/coop_status_bot`              | Direct Auxbrain, or `egg-forwarder.carpet.workers.dev`                            |
| Public periodicals & events | `/ei/get_periodicals`              | Direct to Auxbrain                                                                |
| Completed flight results    | `/ei_afx/complete_mission`         | Auxbrain, only for already completed or archived flights                          |
| Past contracts archive      | `/ei_ctx/get_contracts_archive`    | Auxbrain directly for Contracts and Profile, or the selected community connection |
| Grade and season rewards    | `/ei_ctx/get_contract_player_info` | Auxbrain for tracked farms, or the dashboard’s selected community connection      |
| Contract defs & grade rules | `/ei_ctx/get_contracts_info`       | `egg-auth-worker.carpet.workers.dev` (community opt-in)                           |

- All requests are read-only; the app never mutates game state or holds game credentials.
- `AuthenticatedMessage` envelopes are decoded and zlib-inflated when `compressed` is set.
- **Community routing:** Opt-in per Egg ID under **Contract connection**. Turning it on routes co-op/contract lookups through wasmegg's community endpoints; turning it off uses direct Auxbrain requests. Backup loading always goes directly to Auxbrain.

## Co-op and teammate modeling

- **Received Deflector bonus:** `1 + sum(other members' latest Deflector bonus - 1)`. Buff histories are ordered oldest-to-newest, so the final entry is always used. When a public co-op response anonymizes member IDs, the player's own equipped Deflector is subtracted once from the team total.
- **Shipped backlog:** `src/domain/contract-shipping.js` estimates unreported eggs from reported delivery rate × elapsed time since the member's last save, capped by silo uptime, 30 hours, and the contract deadline.
- **Estimated CXP** uses the [community formula](https://egg-inc.fandom.com/wiki/Contracts/Contract_Score) and [grade multipliers](https://ei.brndt.ca/cxp-v0.2.0.pdf) for active and recently closed seasonal and leggacy coops until an official score arrives. The ETA assumes everyone checks in when the coop has enough eggs. **Settings → Optimizer → Check-in delay** adds two hours by default to the scoring time, capped at the deadline. Each profile can change or disable it. The score chart marks both the production ETA and the default check-in finish, with the slider starting at the default. Waiting after the production ETA affects speed only. An earlier finish shortens production and buff time too. Buff history is weighted through the finish, with saved gear as a fallback. Live data lacks a reliable sent-run count, so the dashboard estimates with maximum runs. Estimates never enter history or season totals.
  - **C, B and A** credit full artifact buffs up to 10% averaged over the contract. Chicken runs add up to 6% after half the current member count times the contract length in days, rounded up and capped at 20 runs. The estimate excludes token credit because transfer timing is unavailable.
  - **AA and AAA** use the [updated teamwork rules](https://medium.com/@kevin_67107/changes-to-cs-4ff41a7ed1e4) and multiply the score including teamwork by 1.05. At T3 common or higher, a Deflector earns up to 7.5% and a Ship in a Bottle up to 1.875%. Chicken runs add up to 5% at the current member count minus one, capped at 20 runs. Tokens add no direct credit.
- **Calculated Truth Eggs:** `src/ui/member-eb.js` optionally infers TE from a teammate's reported SE, PE, EB, research, and recognized artifacts only when the inverted result matches a whole integer within `0.005` TE. Otherwise it is omitted.

### Contract score verification

[One-page report](../src/data/contract-score.pdf) · December 27, 2026 · [Issue #139](https://github.com/triclavian/bock/issues/139)

We matched 31,050 completed, positive CXP evaluations from 350 farms to 205 releases in 2026. We required one release matching the acceptance date and discarded evaluations predating that release. The sample includes 166 scores flagged for time or extra players. Each farm and release contributes once.

To replay a completed evaluation with [scoreFromTotals](../src/domain/contract-score.js), use the grade, original length, completion time, contribution ratio, coop size and `5 × buffTimeValue / completionTime` for artifact credit. Compare the result with awarded CXP using absolute error divided by awarded CXP. With `chickenRunsSent`, 98.3% were within 1%. Assuming maximum runs, 58.3% were within 1% and 94.9% within 5%. These comparisons hold finish time and contribution fixed. They measure scoring accuracy, leaving live ETA accuracy untested.

We also reconstructed 513 artifact histories from timed coop buffs, matching the evaluated duration, roster size, grade and a unique contribution. With actual runs, 387 of 388 AA/AAA scores matched exactly and one differed by 1 CXP. In C–A, every unflagged miss over 1 CXP involved sent tokens.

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

### Soul and Truth Egg comparison

Run `node scripts/update-soul-comparison.mjs` locally with read-only D1 credentials (`CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`). To supply a private list instead, use `node scripts/update-soul-comparison.mjs --stdin < /path/outside/repo/seeds.txt`. Use one Egg ID per line with an optional `eid` header. Keep IDs out of Git, command arguments and GitHub Actions.

The script reads active and archived co-ops from the last six months. Use `--months 12` for the previous one-year window or `--dry-run` for diagnostics only. It keeps the latest valid SE and TE observations separately per normalized display name, each paired with its observed PE. Shared names can combine farms and renames can split a farm. Only the aggregate 5-PE curves, counts and density cells with at least five observations go into `src/data/soul-comparison.json`.

### Legendary luck

The calculator opens on **All copies** below 15 expected legendary copies from lifetime crafts and missions, and **Unique artifacts** from 15 onward. The cutoff uses the unfiltered expectation so demoting duplicates cannot change the default. Both views remain available.

The **Unique artifacts** score compares the number of legendary tiers held with the expected number found at least once. For tier mean λ, the model uses the Poisson probability `1 − exp(−λ)` and combines these independent yes/no outcomes with a Poisson-binomial distribution. T3 and T4 Ankhs are separate. A player can discard duplicates without changing this score as long as one remains. **All copies** keeps the Poisson count comparison and its reversible demotion exclusions. Both scores count half of ties. The first time All copies displays automatic exclusions, a dialog lists the affected tiers and lets the player restore them. A shortfall can suggest demotions but cannot confirm them.

PNG exports list unowned, included tiers with at least 10 crafts by default. Players can raise the minimum to 25, 50, 75 or 100 crafts, include every attempted tier or hide the list. The estimated chance of crafting at least one legendary is `1 − ∏(1 − pᵢ)` using each attempt’s repeat bonus and the XP-weighted lifetime crafting multiplier. Ships do not contribute to that percentage.

The Ship Loot Explorer and live Henliner drop odds in `src/data/guide-loot.json` fit strictly to the post-crossover regime (wasmegg increments from June 1, 2025 onward, excluding the July 1–16, 2026 Egg Day spike and dropping the March 14 – May 31, 2025 upload backlog). For Legendary Luck, `src/data/legendary-loot.json` stores a separate pre-crossover parametric fit (wasmegg increments through March 13, 2025) for legendary-capable ships plus untargeted and off-target legendary calibration factors for both regimes (by ship, duration, and tier, with a star adjustment where at least 500 drops are predicted and sparse tiers shrunk toward the voyage average). Completed flights route by return timestamp (`< Mar 14, 2025 UTC` → pre-crossover; `>= Mar 14, 2025 UTC` or undated → post-crossover). Pre-June 2023 extended Henerprise flights with no target field retain historical rates from `legacyExtended`. Calibration uses no player inventories or percentiles.

To regenerate both tables, download the pinned wasmegg snapshots into a local directory (`loot-latest.json` at `c8b9c2af`, `loot-2025-06-01.json` at `adde3640`, `loot-2026-06-30.json` at `761d7224`, `loot-2026-07-16.json` at `f5b2a4f0`, `loot-2025-03-13.json` at `7f83e33f`, `eiafx-config.json` and `eiafx-data.json` at `c8b9c2af`, and `legacy-henerprise.json` at `a7e88888`) and run:

```sh
node scripts/import-guide-loot.mjs /path/to/wasmegg-json-dir
node scripts/calibrate-legendary-loot.mjs /path/to/wasmegg-json-dir
node scripts/calibrate-legendary-loot.mjs /path/to/wasmegg-json-dir --check
```

All inputs are SHA-256 pinned in `scripts/import-guide-loot.mjs`. The check regenerates `src/data/legendary-loot.json` in memory and replays both pre-crossover and post-crossover wasmegg buckets through `legendaryLuck` to verify `< 1%` agreement.

## Hidden tools

The unlisted, noindex pages at `/tools` share the dashboard’s remembered farm. A manually loaded farm persists for the tab session. The profile, contract, rocket, inventory and egg reports use read-only projections of `POST /api/profile` with separate cache keys. They never enroll a farm in tracking. Consumption works without an account.

- **Profile** (`/tools/profile`) combines account stats, base EB, trophy counts, inventory, activity, fuel, contracts, Virtue progress, boosts and Epic Research. Crafting totals use the shared lifetime counts. Full-price GE sums the current cost curve before sales and excludes socketing. Consumption estimates assume demotion first and exclude slotted stones.
- **Contracts** (`/tools/contracts`) counts each identifier once. Select a contract to see its attempts, grade or legacy league, rewards, rules and evaluation. The saved goal count and, for a matched non-replay, the amount at the last reward can establish PE credit. Missing or contradictory progress is marked unconfirmed. Current releases can also come from the game’s read-only periodicals feed while the bundled history catches up. The farm total can help reconcile sources but cannot identify which contracts paid out.
- **Season tracker** uses starting grade, CXP and the last rewarded milestone. If the game omits player info, Bock sums only explicitly credited evaluations, taking the best score per contract and using the earliest credited grade as an estimate. Score-based PE are labeled. Recorded awards, including zero, take precedence. When the grade is unknown, the selector previews thresholds. Contracts and Profile read the archive directly from the game by default. Only the dashboard’s community opt-in sends a farm ID to a third party. Missing records fall back to the backup.
- **Teammates** load on opening a co-op attempt. Contract, code and known grade must match. A masked roster needs a matching deadline (within 30 seconds) or a closed team with the scored run’s size and precise duration. A cancelled replay can overwrite the local deadline. The game’s original contract length minus seconds remaining and seconds since completion recovers the scored duration. A unique matching contribution or evaluated ratio identifies the player. Ambiguous identities remain unlabeled. Expired or reused codes can still be unavailable.
- **Rockets** (`/tools/rockets`) combines completed flights across Home and Virtue. Points include active launches. Individual flights appear below the totals. Select a ship to filter them. Fueling, analyzing and aborted records are excluded from completion totals. Opening a completed or archived flight retrieves its existing result by the saved mission identifier. No request is issued for uncollected flights. The browser receives only grouped item keys and quantities, never mission or item IDs.
- **Inventory** (`/tools/inventory`) shows the Home or Virtue collection, with craft odds and socket details by tier. Items & stones groups copies by rarity, equipped state and sockets. Save PNG includes the selected farm or filtered items. The dashboard uses the same exporter for filtered artifacts. A name is optional. Hiding sockets combines matching item types. Each part includes up to 500 stacks.
- **Eggs laid** (`/tools/eggs-laid`) separates Home and Virtue production from recorded personal deliveries of contract eggs. Legacy and custom versions of the same contract egg share a row. Missing totals stay unknown. A co-op reward threshold is never counted as a personal delivery.
- **Consumption** (`/tools/consumption`) separates immediate drops and full recursive yields from demotion rewards. Product filters show expected units per consumed item.

Refresh the season and consumption tables with `node scripts/import-tool-facts.mjs /path/to/egg` against a [wasmegg-carpet/egg](https://github.com/wasmegg-carpet/egg) checkout. It reads `periodicals/data/contractseasons.json` and `wasmegg/_common/consumption/consumption-data.json` offline. Contract releases use the existing contract facts import.
