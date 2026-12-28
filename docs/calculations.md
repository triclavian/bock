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

| Guide     | Runs | Shifts |  Days | Starting 1s SE left | Final delivery |
| --------- | ---: | -----: | ----: | ------------------: | -------------: |
| General   |   10 |    137 | 1,576 |               53.8% |       10.74q/h |
| Fast      |   12 |    175 | 1,148 |               19.2% |       12.00q/h |
| Low-shift |    7 |     91 | 1,753 |               88.4% |       10.74q/h |

The examples assume high-star ships unlocked through Henerprise at home. Ship stars, crafting level and prior crafts carry over. The PoV inventory starts empty. Artifact milestones are inputs to the replay, tuned against Monte Carlo drop-and-craft simulations (including junk consumption and 2× Capacity events on long Humility stays) rather than guaranteed drop dates.

**General** sends 21, 21, 14 and 14 extended Henerprises, then carries fuel for seven each at 210, 265 and 340 TE (91 total, zero extra shifts for the three carried batches). With level 20–25 crafting and 2× Capacity events on late runs, target a T4E Totem, T4L Necklace, T3L Ankh and T4E Cube with T4 Lunar Stones by 210 TE, and T4E Metronome, Compass and Gusset with a three-slot legendary by 265 TE.

**Fast** starts with every ship at max stars, level 30 crafting and high prior craft counts. Assume an autoclicker and immediate relaunches. Send 45 short Corvettes at 20 TE and 30 extended Defihents at 50 TE for starter T4 earnings and T3 stones. From 80 TE, send 28, 21, 14 and 14 extended Henerprises, then carry fuel for seven each at 180, 220 and 255 TE (98 total, zero extra shifts for the carried runs). Target T4L Totem, Necklace and Cube plus T3L Ankh with 12 T4 Lunar Stones by 145 TE, and full T4L delivery by 220 TE. Rebalance the 11 delivery slots for each fleet, ending with one Quantum and ten Tachyons.

At 325 TE, the final Fast rebuild takes 5.6 days to fund on sale (starting from zero flock and gems on each shift). Delivering the remaining eggs takes 395.2 days. The 401-day budget covers the full 325 → 490 TE run.

**Low-shift** pushes straight to 50 TE on the first ascent in 11 shifts by sending 24 short Chicken Heavies mid-run to equip a T3 Totem, T2 Necklace, T1 Ankh and T2 Cube, then 45 short Corvettes at the end for a T4 Totem and T2E Cube. Skipping the extra Resilience silo stop at 50 TE saves another shift (25 shifts to 80 TE, 91 total). Going straight to Chicken Universes at 180 TE saves three shifts. Send 35 extended Henerprises through 250 TE and carry fuel for seven each at 250 and 330 TE (49 total). Timing six launches per tank during 48-hour Double Capacity events on those 30–80 day Humility stays nearly doubles loot per tank without extra shifts, funding epic delivery pieces (10.74q/h) and T4 stones at the same 91 shifts.

The [offline checks](../test/test-pov-paths.mjs) replay each stop using the previous run’s artifacts and claimed TE (plus any mid-run equip after its ship wave returns). Every shift resets both flock population and gems to zero—no cash carries across shifts. They charge every research band, hab, fleet, silo, launch and fueling step before crediting the upgrade. Research buys unlocked levels up to a base price of 10 raised to the listed ceiling in gems, in quarter-power increments. The guide shows completed tiers and the last upgrade reached. Check fleet slots and car limits at purchase time.

The model uses a Pro Permit, max epic research and colleggtibles, doubled earnings, Friday 70% research sales on runs of three days or more, and 80% hab / 75% vehicle sales only on runs of 30 days or more. Compare away income with a mix of away time and active drones, using three silo windows for General and Low-shift and eight for Fast. Model three active hours on General and one on Low-shift at half catches, and 20 hours on Fast at full catches, with one gift per active hour. These are funding assumptions for the early farm. The model uses away earnings whenever they pay better.

Start with 24 short Chicken Heavies fueled directly on Humility. At max stars and Zero-G, the loot model estimates a 98% chance of enough Totem ingredients for T3 (18 T1 equivalents). Fast budgets two days for the first ascent with no sales assumed. Bank 225B Integrity for 45 short Corvettes (at 20 TE on General and Fast, or mid-run on Low-shift) to hit a T4 Totem and T2E Cube (~92–97% odds). At 50 TE, bank 90T Curiosity and 90T Kindness for 30 extended Defihents (8.0 days in 10 waves at max FTL, no Integrity fuel). From 80 TE every fill supports seven extended Henerprises. Tests check the fuel recipe, tank capacity, launch cost, fueling time and flight time for each visit.

For a carry-over batch, bank 140T Resilience on the previous run’s last stop. During the next rebuild, bank 175T each on Curiosity and Kindness. This uses 490T without an extra shift. Charge all seven launches. Each listed CKRH refill costs four shifts.

From 50 TE, check every same-tier Quantum/Tachyon split at the listed research and fleet. Start each egg with a fresh population curve. On Humility, count only deliveries possible with the previous artifacts while ships fly. If the goal finishes first, wait for the returns. Otherwise carry the flock forward and finish the balance with the new set. Seven extended Henerprises take 4.8 days in three waves. Fast’s first 28 extended Henerprises take 19.2 days. Shifting later batches to longer runs reduces time spent waiting on Humility.

Use the greater of funding plus fueling time and the setup minimum. General uses 97% delivery uptime and 15 setup days, Low-shift 92% and 25 days. Fast uses 100% and seven days, falling to four at 165 TE. Row budgets include rounding and slack. Drop dates, extra ingredient flights and exact sale calendars are not simulated.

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
