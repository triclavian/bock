# Farm calculation test log

**December 26, 2026** · Bock [485dcf6](https://github.com/triclavian/bock/commit/485dcf66f298c3e307a991dca808700c2abe9677) with the habitat fix below · [Wasmegg Carpet 52e9b404](https://github.com/wasmegg-carpet/egg/tree/52e9b404c3b07e249d9025407f5bc659ee062792)

**389 tests passed, 0 failed.** The responsive layout test skipped because Chrome was unavailable. Build and package validation passed.

**500/500 synthetic farms** matched Wasmegg on laying, shipping, delivery and hatchery rates. The audit found and fixed a habitat rounding error.

## Prestige recommendations

Both tools could move stones freely on the same 500 synthetic inventories per strategy, without population constraints. [Smart Assistant](https://github.com/wasmegg-carpet/egg/blob/52e9b404c3b07e249d9025407f5bc659ee062792/wasmegg/smart-assistant/src/lib/artifact_set.ts) scored both sets. Bock's own relative Soul Egg calculation agreed on **2,000/2,000** selected sets after adjusting the lunar baseline.

| Strategy         | Tied scores | Bock higher | Bock lower | Same gear |
| ---------------- | ----------: | ----------: | ---------: | --------: |
| Standard preload |         481 |          19 |          0 |       469 |
| Pro preload      |         456 |          44 |          0 |       423 |
| Pro multistige   |         500 |           0 |          0 |       464 |
| Pro lunar        |         435 |          65 |          0 |       401 |
| **Total**        |   **1,872** |     **128** |      **0** | **1,757** |

**93.6% tied** (1,772 identical scores plus 100 within 1e-10 relative tolerance). Same gear counts identical artifacts and stones regardless of placement. In the **6.4%** where Bock scored higher, median modeled Soul Egg gain was **0.87%** above Smart Assistant.

In 121 of those 128 cases, Smart Assistant chose growth bonuses its preload score ignores. In seven Standard cases, Bock chose Book of Basan plus Vial of Martian Dust. The [reference search](https://github.com/wasmegg-carpet/egg/blob/52e9b404c3b07e249d9025407f5bc659ee062792/lib/artifacts/recommendation.ts) skips that pair when it fills both slots. [Earlier sample, PR #115](https://github.com/triclavian/bock/pull/115) reported 1,914 ties, 86 higher and zero lower. Its inventories were separate.

## Farm and planner checks

All rows passed. Rates allow 1e-10 relative error. Capacities and prices require exact agreement with the stated reference. Counts can overlap.

| Calculation                                                                                    | Reference                                                                                                | Passed                                                                  |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Laying, shipping, delivery, active and away hatchery, silo time                                | Wasmegg Farm                                                                                             | 500 per metric                                                          |
| Earnings bonus, running bonus at current and max common research                               | Wasmegg                                                                                                  | 500 per bonus, 52 farmer roles                                          |
| Population and time to fill equal habitats                                                     | Wasmegg                                                                                                  | 500 projections, 499 finite times                                       |
| Housing and mission capacity                                                                   | Exact fractions                                                                                          | 500 farms, 1,991 ship configurations                                    |
| Colleggtibles, gear and setting stones                                                         | Wasmegg catalog and fee formula                                                                          | 120 tiers, 201 effects, 171 socket counts, 2,610 fees                   |
| Crafting and consumption                                                                       | Wasmegg                                                                                                  | 594 prices, 30 XP levels, 220 consumption records                       |
| Craftable quantities with demotion                                                             | [Saved Wasmegg comparison](../test/test-crafting-comparison.mjs)                                         | 61 artifact and ingredient counts, 30 stone counts                      |
| Missions and fuel                                                                              | Wasmegg                                                                                                  | 33 durations, 66 fuel lists, 108 star checks                            |
| [Fuel tank](../test/test-fuel-planner.mjs) and [epic research](../test/test-epic-research.mjs) | Capacity bounds and fixed totals                                                                         | 1,584 finite plans maximized launches, 22 upgrades in both price totals |
| Production advice, delivery and co-ops                                                         | [Hand calculations](../test/test-calculations.mjs)                                                       | 16 upgrades, 28 curves and inverses, 24 backlog limits                  |
| Co-op Truth Egg inference                                                                      | Known earnings bonuses                                                                                   | 491 whole counts recovered, 491 fractional counts rejected              |
| Boosts, preload estimates and loot                                                             | [Hand calculations](../test/test-calculations.mjs) and [probability bounds](../test/test-guide-loot.mjs) | 12 expiries, 4 events, 16 drop probabilities, 180 mission settings      |

**Rounding.** Before the fix, 225/500 farms gained up to four extra spaces when floating-point noise pushed whole habitat capacities above an integer. All 500 now match exact arithmetic. Wasmegg differed from exact arithmetic on 220 farms and four ship configurations. For example, 45 slots with a 40% bonus give 63, while flooring the floating-point product gives 62.

## Path of Virtue and Enlightenment

| Calculation                                            | Reference                                                                            | Passed                                                                                                      |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Research and housing price schedules                   | [Wasmegg data](../scripts/compare-planners.mjs)                                      | 2,330 research prices and 19 habitat schedules per mode                                                     |
| Path of Virtue (PoV) thresholds and shifts             | Wasmegg                                                                              | 196 threshold checks, 500 shift costs                                                                       |
| All five Virtue eggs                                   | Virtue Companion                                                                     | 100 each for idle, running and away income, purchase wait, farm value, drone payout and both hatchery rates |
| PoV shop, including sales                              | Wasmegg prices and unit arithmetic                                                   | 300 research, 720 housing, 480 vehicle, 220 launch and 100 silo quotes                                      |
| PoV wallet and Curiosity research order                | [Independent wait and payback](../test/test-calculations.mjs)                        | 12 wallets, 180 purchases in 36 five-step plans                                                             |
| Enlightenment gear, growth, earnings and purchase wait | Wasmegg Clarity effects and [independent forecasts](../scripts/compare-planners.mjs) | 2,088 gear effects, 32 forecasts, 160 trophy times, 30 max-research runs                                    |
| Diamond housing and minimum Wormhole Dampening         | [Direct capacity formula](../test/test-calculations.mjs)                             | 260 scenarios, 2 maximum capacity targets                                                                   |

### PoV route gear

The [guide](../src/guides/content/pov.js) defines both sets for each stage. **Delivery** is for the current run. Use the first Humility stop except on routes ending in KCIR, where the last Humility stop precedes all five long deliveries. **Next run** is the earnings set to equip for the following Curiosity start. If a Gusset is locked, claim TE, ascend directly to Humility, change gear and prestige again for zero shifts. The last run ends at 490 TE.

The [route tests](../test/test-pov-paths.mjs) use four Chicken Universes, Pro Permit, max epic research and max colleggtibles. Each row fixes seven production research levels and train length. We checked all 20 earnings sets and 18 delivery sets against the Ascension Planner at the Wasmegg revision above using its artifact modifiers, habitat capacity, laying and shipping functions. Full-hab rates agreed to two decimals in q/hour. At 125 TE Wasmegg rounded up four extra habitat spaces.

| Starting TE  | 50   | 80   | 100  | 125  | 160  | 200  | 250  | 330   | 400   |
| ------------ | ---- | ---- | ---- | ---- | ---- | ---- | ---- | ----- | ----- |
| General gear | 0.58 | 1.05 | 1.33 | 1.90 | 2.85 | 4.16 | 7.17 | 9.45  | 9.45  |
| Fast gear    | 0.58 | 1.12 | 1.35 | 2.02 | 2.95 | 4.72 | 7.81 | 12.00 | 12.00 |

Both rows use the same research and fleet to isolate gear. Rates use 15 trains at 50 TE and 17 afterward. Stone counts maximize the lower of laying and shipping across all same-tier splits for those builds. A different fleet or research mix can change the split.

General estimates from 50 TE include early stops before the fleet is complete, five setup days and 97% uptime. Fast times before 330 TE remain pace targets. For example, 80 → 100 TE in 24 days needs 2.00q/hour on average, above the 1.12q/hour with Fast gear at the reference research levels. Neither calculation forecasts drops or crafting luck.

## Loadout recommendations

| Calculation                                                         | Reference                                                                                                   | Passed                                                       |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Earnings, research, prestige, growth, duration, delivery and drones | [Exhaustive scoring](../test/test-calculations.mjs), both permits, fixed and movable stones                 | 112 regular farm and 80 PoV optimal scores                   |
| PoV delivery and away research                                      | Wasmegg, both permits                                                                                       | 200 delivery scores, 200 research scores on shared item pool |
| Enlightenment and gear swaps                                        | [Exhaustive search](../test/test-enlightenment.mjs) and [inventory](../test/test-plan-effort.mjs)           | 200 optimal plans, 144 swaps preserved score and stock       |
| Other gear and stone searches                                       | [Brute force](../test/test.mjs) with [Bock scoring](../test/test-stones.mjs)                                | 420 gear and 288 stone comparisons                           |
| Saved plans and custom comparisons                                  | [Regression fixtures](../test/test-optimizer-golden.mjs) and [hand checks](../test/test-custom-loadout.mjs) | 1,050 unchanged plans, custom vs equipped and bare           |

Wasmegg's Virtue research score ignores laying, so the comparison excludes Metronomes and Tachyon Stones. Adding Book and Vial as stone holders to both inventories gave 198 ties and two higher Bock scores (+9.09%, +12.67%). Wasmegg skips those holders. These stress tests assume the gear is available.

## Other regression checks

These [offline suites](../test) include interface tests. Counts refer to passing tests.

| Area                                                      | Reference                                                                                            | Passed                                               |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Boosts, Enlightenment, PoV                                | Planner and guide examples                                                                           | 20 boost, 30 Enlightenment, 8 route and shift budget |
| Contracts and team bonuses                                | Deflector constraints, grade rules, goals, shipping and buffs                                        | 10                                                   |
| Loot, luck and trophies                                   | Odds, benchmark drops and award rules                                                                | 32 loot and luck, 10 trophy                          |
| Account, seasons, inventory, rockets and real-world stats | [Tool fixtures](../test/test-tools.mjs) and [unit conversions](../test/test-tools-improvements.mjs)  | 38                                                   |
| Completion and progress                                   | [Endpoints and weights](../test/test-completion.mjs), [history](../test/test-progress-rendering.mjs) | 1 completion suite, 8 history tests                  |

**Scope.** Smart Assistant has no combined away multistige strategy. The checks test modeled results, including Bock's assumed drone frequency. Actual gains, gift and drone frequency, future co-op activity and random drops need gameplay observations. Route and upgrade checks cover specific scenarios without proving global optimality. See the [302-farm loot report](../src/data/legendary-luck.pdf).

## Reproduce

Run `npm ci` and `npm run verify` with Node 22.13+ for the offline suite. Run `node --test test/test-calculations.mjs` for the hand calculations and small searches alone.

For the [reference comparison](../scripts/compare-wasmegg.mjs), use a sibling checkout of [wasmegg-carpet/egg](https://github.com/wasmegg-carpet/egg) at the revision above. Install its library dependencies and generate the protobuf module once. The comparison takes supplied Prophecy Egg counts and a unit base value for Virtue eggs. It uses seed `0xb0c2026` and needs no player data or network.

```sh
(cd ../egg/lib && pnpm install && make proto/index.js)
node scripts/compare-wasmegg.mjs ../egg
```
