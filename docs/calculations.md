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

The [three paths](../src/guides/content/pov-paths.js) start each ascension at zero shifts for that run. Each change of egg adds one to the cumulative shift count. Each egg has its own lifetime counter; each row lists the per-egg delivery minimum alongside the actual total TE claimed at prestige (including natural overshoot on Curiosity during research funding or Humility during multi-tank ship waves). The optional Humility start to reset gear after prestige costs zero shifts.

| Guide     | Runs | Shifts | Budget days | Coupled median (P25–P75) | Starting 1s SE left | Final delivery |
| --------- | ---: | -----: | ----------: | -----------------------: | ------------------: | -------------: |
| General   |   10 |    133 |       1,519 |   1,435d (1,407d–1,465d) |               57.7% |       10.74q/h |
| Fast      |   12 |    166 |       1,169 |   1,162d (1,146d–1,192d) |               26.3% |       12.00q/h |
| Low-shift |    7 |     88 |       1,748 |   1,675d (1,631d–1,717d) |               89.7% |       10.74q/h |

The examples assume high-star ships unlocked through Henerprise at home. Ship stars, crafting level and prior crafts carry over. The PoV inventory starts empty. Artifact milestones are inputs to the replay, verified with [scripts/sim-pov-paths.mjs](../scripts/sim-pov-paths.mjs) (`--trials 100 --seed 20260000`, modeling persistent inventories, conserved crafting materials, junk consumption and 48-hour 2× Capacity events on a 35-day cycle). All three paths target average luck—coupled medians finish ahead of the published day budgets.

**General** (`21, 51, 80, 104, 121, 170, 220, 260, 330, 490 TE`) carries 140T Resilience from each preceding run’s final Resilience stop into every Henerprise run (133 shifts, down from 137), sending 21, 21, 14, 14, 7, 7 and 7 extended Henerprises (91 total). With level 20–25 crafting (modeled at CL23 / 75 prior crafts), selective Curiosity research from Tier 10 onward, and 2× Capacity events on late runs, target a T4E Totem, T4L Necklace, T3L Ankh and T4E Cube with T4 Lunar Stones by 220 TE, and T4E Metronome, Compass and Gusset with a three-slot legendary by 260 TE (76% reach or beat the final delivery loadout; coupled median 1,435.2d vs 1,462.4d on the prior 137-shift route, −27.2d).

**Fast** (`20, 51, 80, 103, 127, 146, 180, 220, 265, 305, 335, 490 TE`) starts with every ship at max stars, level 30 crafting and high prior craft counts (modeled at CL30 / 350 prior crafts). Assume an autoclicker and immediate relaunches (eight 3-hour silo windows cover 24 hours on one silo, skipping silo-only Resilience stops). Send 45 Cube-targeted short Corvettes at 20 TE and 30 extended Defihents at 51 TE. Carrying 140T Resilience into every Henerprise run from 80 TE onward cuts ten shifts (166 total vs 176) while sending 28, 21, 14, 14, 7, 7, 7, 7 and 7 extended Henerprises (112 total). Selective Curiosity spending unlocks 9-car trains at 220 TE and 10-car trains at 305 TE. Target T4L earnings by 220 TE and full T4L delivery by 305 TE (80% reach or beat the final 4×T4L delivery set vs 32% on the prior route; coupled median 1,162.4d vs 1,180.0d, −17.6d, P75 1,191.9d vs 1,216.0d). At 335 TE, the final rebuild plus seven carried Henerprises and remaining deliveries fit inside the 378-day budget.

**Low-shift** (`54, 80, 125, 180, 250, 330, 490 TE`) pushes straight to 54 TE on the first ascent in 11 shifts by sending 24 short Chicken Heavies mid-run to equip a T3 Totem, T2 Necklace, T1 Ankh and T2 Cube, then 45 Cube-targeted short Corvettes at the end. Carrying 140T Resilience into every Henerprise run from 80 TE onward and skipping the extra Resilience silo stop at 54 TE bring the route to 88 shifts (down from 91). Going straight to Chicken Universes at 180 TE saves three shifts. Send 49 extended Henerprises across five runs, launching six per tank during 2× Capacity events on long Humility stays, cutting coupled median time by 54.6 days (1,675.3d vs 1,729.9d on the prior route; 65% reach or beat the 10.74q/h epic delivery set).

The [offline checks](../test/test-pov-paths.mjs) share `replayRow` in [scripts/pov-model.mjs](../scripts/pov-model.mjs) with the coupled simulator. They carry one continuous calendar clock and persistent per-egg lifetime delivery totals from a Thursday opening (so General’s 0 → 20 TE opening spends on Friday’s 70% research sale; starting Saturday adds ~1–2 days). Every shift resets both flock population and gems to zero, while flock and cash persist within each visit and every egg credits deliveries during setup, sale waits, and ship flights. Funding lookups and clock advances share the exact same income integration and assert wallet solvency before every purchase debit. Multi-tank Humility runs execute each 7-ship batch as its own visit separated by CKR refills. Research, habs and vehicles price against explicit sale clocks (7-day Friday 70% research, 21-day 80% hab, 21-day 75% vehicle), waiting for a sale only when wait plus sale funding beats full price. From Tier 10 onward (`ceiling >= 33`), Curiosity buys laying, shipping, hab capacity, fleet unlocks and big egg-value multipliers up to the ceiling while capping non-delivery research at 1% of the ceiling (plus cheapest prerequisites to unlock tiers); the route steps list those target upgrades explicitly.

The model uses a Pro Permit, max epic research and colleggtibles, doubled earnings, three silo windows for General and Low-shift and eight for Fast, with three active hours on General and one on Low-shift at half catches, and 20 hours on Fast at full catches plus one gift per active hour. Away earnings apply whenever they beat active drones.

Start with 24 short Chicken Heavies fueled directly on Humility (~98% chance of enough Totem ingredients for T3). Fast budgets two days for 0 → 20 TE regardless of day of week. Bank 225B Integrity for 45 **Cube-targeted** short Corvettes: targeting Cubes lifts T2E Cube odds from ~81% untargeted (61% direct) to 97.5% at CL23 / 98.8% at CL30 (93% direct) while still dropping ~87 T2 Totem equivalents (2.4× the 36 needed for a T4 Totem). At 50 TE, bank 90T Curiosity and 90T Kindness for 30 extended Defihents (8.0 days in 10 waves at max FTL, no Integrity fuel). From 80 TE every fill supports seven extended Henerprises (175T C, 175T K, 140T R; 4.8 days in three waves). Each listed CKRH refill costs four shifts.

From 50 TE, check every same-tier Quantum/Tachyon split at the listed research and fleet. General uses 97% delivery uptime, Fast 100% and Low-shift 92%. Row day budgets cover worst-case hab and vehicle sale phase alignment across all nine mid-cycle offset combinations tested. Reproduce the coupled drop, craft and calendar comparison with `node scripts/sim-pov-paths.mjs --trials 100 --seed 20260000`.

#### How much does gear matter?

Run `node scripts/plan-pov.mjs` for a controlled comparison. Hold the original opening through 80 TE at 51 days, then search five-TE intervals, quarter-power research ceilings and all delivery stone splits. The first five ship groups total 70 ExHens. The rapid scenarios use a one-day rebuild minimum. They overlap up to one egg’s delivery time with flights, assuming the target gear for the whole egg. The guide’s stop-by-stop check above uses the previous gear until landing.

| Scenario                                 | Runs | Shifts | Days to 490 TE | Starting 1s SE left |
| ---------------------------------------- | ---: | -----: | -------------: | ------------------: |
| Original checkpoints, retuned builds     |   12 |    152 |          1,506 |              39.12% |
| Retimed checkpoints, same run count      |   12 |    158 |          1,452 |              33.42% |
| Weekly rebuilds                          |   14 |    181 |          1,430 |              15.07% |
| Rapid with epic delivery pieces          |   19 |    237 |          1,401 |               0.35% |
| Rapid with both T4L sets after 70 ExHens |   19 |    237 |          1,155 |               0.35% |
| Rapid with both T4L sets at 80 TE        |   16 |    178 |          1,085 |              17.04% |

The two 19-run scenarios differ by **246 days**, about eight months. The last scenario goes below three years by granting both sets at 80 TE and skipping all later ship farming. These are conditional times. For scale, Bock’s [loot model](../src/domain/guide-loot.js) gives a 2.9% chance of a T4L Metronome from 69 untargeted eight-star ExHens at max Zero-G, or 5.7% if all target Metronomes. That excludes crafting and Double Capacity. The guide treats the gear as milestones, with no guaranteed drop schedule.

#### How much do extra ascensions and shifts buy?

Run `node scripts/explore-pov.mjs` to regroup the original ship batches freely, keeping the epic endgame fixed and searching from 50 TE. A train detour buys available cars before the last research purchase. The search charges both shifts. The first rebuild has a seven-day minimum in every scenario.

| Rebuild minimum thereafter | Early trains | Runs | Shifts |  Days | Starting 1s SE left |
| -------------------------- | ------------ | ---: | -----: | ----: | ------------------: |
| 7 days                     | No           |   12 |    163 | 1,406 |              28.88% |
| 7 days                     | Yes          |   12 |    181 | 1,384 |              15.07% |
| 1 day                      | No           |   18 |    232 | 1,383 |               0.56% |
| 1 day                      | Yes          |   12 |    184 | 1,364 |              13.23% |
| 1 day                      | Yes          |   18 |    262 | 1,361 |               0.02% |

With early trains and rapid rebuilds, six more ascensions save about four days for 78 more shifts. The published Fast route keeps 12 runs and puts the emphasis on better gear.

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
