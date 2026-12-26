# Farm calculation test log

**December 26, 2026** · Bock [485dcf6](https://github.com/triclavian/bock/commit/485dcf66f298c3e307a991dca808700c2abe9677) with the habitat fix below · [Wasmegg Carpet 52e9b404](https://github.com/wasmegg-carpet/egg/tree/52e9b404c3b07e249d9025407f5bc659ee062792)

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

**93.6% tied** (1,772 identical scores plus 100 within 1e-10 relative tolerance). Same gear ignores stone placement. In the **6.4%** where Bock scored higher, median modeled Soul Egg gain was **0.87%** above Smart Assistant.

In 121 of those 128 cases, Smart Assistant chose growth bonuses its preload score ignores. In seven Standard cases, Bock chose Book of Basan plus Vial of Martian Dust. The [reference search](https://github.com/wasmegg-carpet/egg/blob/52e9b404c3b07e249d9025407f5bc659ee062792/lib/artifacts/recommendation.ts) skips that pair when it fills both slots. [Earlier sample, PR #115](https://github.com/triclavian/bock/pull/115) reported 1,914 ties, 86 higher and zero lower. Its inventories were separate.

## Farm and planner checks

All counts below passed. Rates allow 1e-10 relative error. Capacities and prices require exact agreement with the stated reference.

| Calculation                                                                                    | Reference                                                                              | Passed                                                                           |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Laying, shipping, delivery, active and away hatchery, silo time                                | Wasmegg Farm                                                                           | 500 per metric                                                                   |
| Earnings bonus, running bonus with current and max common research                             | Wasmegg                                                                                | 500 per bonus, 52 farmer roles                                                   |
| Equal habitats                                                                                 | Wasmegg                                                                                | 500 population projections, 499 finite fill times                                |
| Housing and mission capacity                                                                   | Exact fractions                                                                        | 500 farms, 1,991 ship configurations                                             |
| Colleggtibles and Clarity                                                                      | Wasmegg                                                                                | 120 tier checks, 2,088 effects                                                   |
| Gear and stone setting                                                                         | Wasmegg catalog and fee formula                                                        | 201 effects, 171 socket counts, 2,610 fees                                       |
| Crafting and consumption                                                                       | Wasmegg                                                                                | 594 prices, 30 XP levels, 220 consumption records                                |
| Path of Virtue                                                                                 | Wasmegg                                                                                | 196 threshold checks, 500 shift costs, 100 Pro delivery scores                   |
| Missions                                                                                       | Wasmegg                                                                                | 33 durations, 66 fuel lists, 108 star checks                                     |
| Seven loadout goals                                                                            | [Exhaustive search](../test/test-calculations.mjs)                                     | 112 optimal plans including both permits and socket modes                        |
| Enlightenment and swaps                                                                        | [Search](../test/test-enlightenment.mjs) and [inventory](../test/test-plan-effort.mjs) | 200 optimal plans, 144 swaps preserved score and stock                           |
| Production and co-ops                                                                          | [Hand calculations](../test/test-calculations.mjs)                                     | 16 upgrade scenarios, 28 delivery curves and inverses, 24 backlog limits         |
| Boosts, income and odds                                                                        | [Hand calculations](../test/test-calculations.mjs)                                     | 12 boost expiries, 12 Virtue wallets, 4 preload events, 16 drop probabilities    |
| [Fuel tank](../test/test-fuel-planner.mjs) and [epic research](../test/test-epic-research.mjs) | Capacity bounds and fixed totals                                                       | 1,584 finite plans maximized launches, 22 upgrades included in both price totals |

**Rounding.** Before the fix, 225/500 farms gained up to four extra spaces when floating-point noise pushed whole habitat capacities above an integer. All 500 now match exact arithmetic. Wasmegg differed on 220 farms and four ship configurations. For example, 45 slots with a 40% bonus give 63, while flooring the floating-point product gives 62.

**Regression coverage.** All [1,050 saved plans](../test/test-optimizer-golden.mjs) retained their scores and gear. The [offline suites](../test) also passed 20 boost planner tests, 30 Enlightenment planner and guide tests, 8 Virtue route and shift budget tests, 32 loot and legendary luck tests and 10 trophy tests. These counts include interface checks.

**Scope.** Smart Assistant has no combined away multistige strategy. Modeled gains, drone and gift rates, future co-op activity and random drops need gameplay observations for validation. See the [302-farm loot report](../src/data/legendary-luck.pdf).

## Reproduce

Run `npm ci` and `npm run verify` with Node 22.13+ for the offline suite. Run `node --test test/test-calculations.mjs` for the hand calculations and small searches alone.

For the [reference comparison](../scripts/compare-wasmegg.mjs), use a sibling checkout of [wasmegg-carpet/egg](https://github.com/wasmegg-carpet/egg) at the revision above. Install its library dependencies and generate the protobuf module once. The comparison uses seed `0xb0c2026` and needs no player data or network.

```sh
(cd ../egg/lib && pnpm install && make proto/index.js)
node scripts/compare-wasmegg.mjs ../egg
```
