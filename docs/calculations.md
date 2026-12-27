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

## Prestige payouts

[Prestige estimates](../src/domain/prestige.js) model a maxed Universe farm with the player's epic research, collectibles, gear, permit and 2× video. [EggSharp game data](https://github.com/EggIncTools/EggSharp/tree/6fb932e2230a682f0b46bb51015ab955e3e4f886/EggSharp.GameData/Data) gives Universe a base value of 100 trillion and Prestige Bonus 10% per level. Active preloads start at 95% capacity, lunar preloads at 100%.

Two-boost presets work on either permit. Pro adds five-boost choices. For example, a preload with three 50× feeds, one 500× Soul Beacon and one 50× Boost Beacon has 37.5% of the weighted earnings of two feeds, one Soul Beacon and two Boost Beacons. Feed increases by 50% but the beacon multiplier halves on both feed and soul collection. At high earnings that gives about 81% of the SE. Active estimates apply the running bonus for 90% of the time before habs fill by default. Players can adjust that percentage. The rest of the time earns at 1×. The preset changes the estimate and which boosts the optimizer values.

Multiple starts fresh on a prepared Universe farm. The first setup is free. Switching out of a Dilithium set costs an estimated five seconds once. Divide the remaining timer equally after subtracting one zero-earnings rebuild per transition. The comparison shows up to 30 splits with at least one second per leg. Its one-leg row uses the same fresh farm and boosts as the other rows. Single uses the preload instead.

Automatic rebuild time is a pacing estimate based on starting base EB (%), held constant across splits. Assume three intermediate research stops below 1Q%, two from 1Q% to below 10s%, and one thereafter. Budget 60 seconds for navigation and the final build, 30 seconds per extra stop and 7.5 seconds per order of magnitude below 1N% for slower research. Round to five seconds and cap at five minutes. These are approximate timing assumptions. Enter a timed rebuild to override them or clear the field to restore Auto. Each completed prestige still increases the next leg’s earnings bonus.

Integrate delivered eggs as population grows, cap shipping, and drop the running bonus at full habs. Away runs use Calm and away earnings. The timer uses the best Dilithium set under the selected socket policy unless the player chooses 10 minutes.

Apply earnings, Feather and Soul Beacon multipliers before the [Soul Egg curve](https://egg-inc.fandom.com/wiki/Earnings_Bonus/Soul_Eggs#Obtaining). Apply Prestige Bonus, the event and optional calibration to each payout. Bank those SE for the next leg's EB and reset prestige earnings. [Offline checks](../test/test-calculations.mjs) cover the curve, timers, growth, shipping, full habs and compounding.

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

### PoV shift plans

The [three paths](../src/guides/content/pov-paths.js) start each ascension at zero shifts for that run. Each change of egg adds one to the cumulative shift count. Each egg has its own lifetime counter. For a target of N TE, finish each egg at threshold N/5. Claim the pending TE after the final stop. The optional Humility start to reset gear after prestige costs zero shifts.

| Guide     | Runs | Shifts |  Days | Starting 1s SE left |
| --------- | ---: | -----: | ----: | ------------------: |
| General   |   10 |    137 | 1,823 |               53.8% |
| Fast      |   13 |    196 | 1,405 |                7.4% |
| Low-shift |    8 |     96 | 2,137 |               85.9% |

**General** sends 20, 21, 14 and 14 ExHens. It combines the first two groups of missions and keeps early silos. **Fast** sends 55 and 14, then buys longer trains while funding research. It assumes active autoclicker play, high ship stars, high crafting and immediate relaunches. The first two Fast stages use player-reported times of one and eight days. **Low-shift** keeps the first prestige at 20 TE. Reducing the 0 → 50 research target alone still leaves the last vehicles, silos and launches out of reach. With 20 TE and a T3 Totem, the first two runs fit in 42 days. The next run allows 55 days. Going straight to Chicken Universes at 180 TE saves three shifts.

The [offline checks](../test/test-pov-paths.mjs) replay each stop using the previous run’s gear and claimed TE. They charge every research band, hab, fleet, silo and launch before crediting the upgrade. Research buys unlocked levels up to a base price of 10 raised to the listed ceiling in gems, in quarter-power increments. The guide shows completed tiers and the last upgrade reached. Check fleet slots and car limits at purchase time. During the opening, credit sales on completed eggs and allow Humility deliveries while ships fly.

The model uses a Pro Permit, max epic research and colleggtibles, doubled earnings at capacity and sales of 70% on research, 80% on habs and 75% on vehicles. Compare away income with a mix of away time and active drones, using three silo windows for General and Low-shift and eight for Fast. Model three active hours on General and one on Low-shift at half catches, and 20 hours on Fast at full catches, with one gift per active hour. These are funding assumptions for the early farm. The model uses away earnings whenever they pay better.

Tank targets cover one Humility visit, rounded up where useful. Humility eggs come directly from the farm. Use short missions through Voyegger. The 27 Defihents and 30 Voyeggers need 504T even before Galeggtica fuel. At 50 TE, bank 305T C, 5T I and 165T K for 24 Galeggticas, 27 Defihents and 27 Voyeggers. At 80 TE the final three Voyeggers share a 465T fill with six Extended Henerprises. Subsequent fills support seven each. Tests check the launch order, required fuel, capacity and flight time against Bock’s mission data.

From 50 TE, test each stage with four Chicken Universes, its delivery set and every same-tier Quantum/Tachyon split. Allow a fresh population curve on each egg, the lifetime delivery difference, and 4.8 days per seven Extended Henerprises in three waves. General budgets 97% delivery uptime and at least 15 setup days, Fast 100% and seven days, Low-shift 92% and 25 days. These estimates assume the listed gear. Drop luck, crafting rolls, individual sale dates and time to fill tanks can change the result.

#### Fast checkpoint search

Run `node scripts/plan-pov.mjs` to reproduce the initial five-group comparison. Its control keeps the first 51 days through 80 TE fixed. Search every subsequent multiple of five TE through 490 with equal lifetime targets. Charge each of the five ship batches in order (69 ExHens total), then allow as many delivery runs as needed. The next gear set becomes available after its batch. For each possible start, search research ceilings in quarter powers of ten and every delivery stone split. The fastest arrival at a given TE and gear stage determines the remaining route.

At the last Curiosity stop, price each research increment using income before buying it. Budget at least the full research cost divided by final income on the existing fleet. Add launch costs at the finished fleet’s income. Fast allows the longer of seven days or that funding time plus two days per rebuild. Rapid allows the longer of one day or funding time. Flight and delivery times are added separately.

| Scenario                                 | Runs | Shifts | Days to 490 TE | Starting 1s SE left |
| ---------------------------------------- | ---: | -----: | -------------: | ------------------: |
| Original checkpoints, retuned builds     |   12 |    152 |          1,560 |              39.12% |
| Retimed checkpoints, same run count      |   12 |    158 |          1,489 |              33.42% |
| Fast                                     |   15 |    194 |          1,457 |               8.17% |
| Rapid rebuilds                           |   20 |    250 |          1,422 |               0.09% |
| Rapid with both T4L sets after 69 ExHens |   20 |    250 |          1,166 |               0.09% |
| Rapid with both T4L sets at 80 TE        |   16 |    178 |          1,085 |              17.04% |

The initial comparison kept one group per ascension. The final guide uses the flexible grouping below. The final two scenarios assume full legendary earnings and delivery sets with max stones. The first keeps all 69 ExHens and finishes the batches at 105 TE. The second grants both sets at 80 TE and skips further ship farming. Neither models the odds of obtaining those sets. The search holds the opening, gear progression and egg balance fixed, so it does not establish an absolute speed record.

#### How much do extra ascensions and shifts buy?

Run `node scripts/explore-pov.mjs` to compare run counts independently of the published checkpoints. Keep the observed 1-day and 8-day opening and search every five TE from 50 onward. Keep a seven-day minimum for the first rebuild at 50 TE to allow for Planet Portals and Chicken Universes. Allow consecutive ship groups to share one ascension, or take a delivery run between groups. Each additional tank costs four shifts. Earnings use the set owned at the start of the run. Delivery uses gear from completed flights.

On delivery runs, also test an extra Curiosity → Kindness → Curiosity trip at each fleet unlock. Bring the available trains forward from the final purchase. Research through the detour uses the old fleet’s income. Subsequent purchases use the larger fleet. Count both shifts. As in the guide, the setup allowance covers vehicle purchases and travel. The comparison assumes instant gear changes and no wait for the next sale.

| Rebuild minimum after the first rebuild | Early trains | Runs | Shifts |  Days | Starting 1s SE left |
| --------------------------------------- | ------------ | ---: | -----: | ----: | ------------------: |
| 7 days                                  | No           |   13 |    180 | 1,427 |              15.71% |
| 7 days                                  | Yes          |   13 |    196 | 1,404 |               7.35% |
| 1 day                                   | No           |   18 |    236 | 1,400 |               ~0.4% |
| 1 day                                   | Yes          |   12 |    187 | 1,386 |              11.55% |
| 1 day                                   | Yes          |   13 |    196 | 1,380 |               7.35% |
| 1 day                                   | Yes          |   15 |    220 | 1,378 |               1.54% |
| 1 day                                   | Yes          |   18 |    262 | 1,376 |               0.02% |
| 1 day                                   | Yes          |   20 |    290 | 1,377 |             0.0002% |

The 13-run weekly plan reaches **20 → 50 → 80 → 85 → 110 → 135 → 165 → 200 → 240 → 275 → 315 → 345 → 490 TE**. At 80 TE it budgets eight tank visits for the three remaining Voyeggers and 55 ExHens, then sends the final 14 ExHens at 85 TE. The 80 → 85 stage alone takes 41 shifts. Eight earlier Kindness visits save 23 days in the search. The guide skips three redundant fleet visits when trains already match the final target. Those shifts cover an additional build pass at 50 TE. The search checks the published milestones, stone splits, research ceilings, tank visits and total shifts. The stop-by-stop test checks the individual day budgets.

With rapid rebuilds, the fastest result reaches **20 → 50 → 80 → 85 → 105 → 115 → 135 → 165 → 200 → 220 → 240 → 270 → 285 → 305 → 325 → 340 → 365 → 490 TE**. Going from 13 to 18 runs saves 3.8 days at a cost of 66 shifts. The last run alone takes 355 days, almost all spent delivering eggs. These exploratory routes depend on getting the planned drops early and keeping the ships moving through repeated refills.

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
