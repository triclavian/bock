# Bock trophies · offline preview

[Issue 116](https://github.com/triclavian/bock/issues/116) is waiting for a manual review of at least **1,000 distinct farms**. These thresholds are provisional. The sample size never enables the feature. Profile continues to show only the existing Wasmegg case.

| Trophy and measure | Bronze | Silver | Gold |
| --- | --- | --- | --- |
| **Drone Hunter** · regular drone takedowns | 25k | 75k | 150k |
| **Phoenix Rising** · lifetime prestiges | 250 | 750 | 1,500 |
| **Soul Harvester** · peak observed raw SE | 100Q | 1s | 10s |
| **The Full Omelette** · minimum laid across 19 home eggs | 500q | 2Q | 5Q |
| **Four Seasons** · best four consecutive seasonal CXP totals combined | 2M | 2.5M | 3M |
| **Truth Seeker** · banked TE, any shift count | 160 | 250 | 400 |

## Manual calibration

Use one observation per farm. Report coverage separately for each metric and exclude missing records from its denominator. Check each tier against the intended one-, two- and three-year milestones where farm age is known. Compare percentiles for drones because automated farming can skew the mean. A high count alone cannot establish how someone plays.

[Scoring](../../../src/domain/bock-trophies.js) uses the existing Profile and Contracts calculations. Call `bockTrophyProgress(report, backup.stats.eggTotals, seasons, peakSE)` with an account report, the Profile decoder's raw totals and the output of `seasonReport`. Supply an observed raw SE peak when available. Otherwise only the current balance is verifiable. No pending SE or TE, elite drone counter, reserved egg slot or Virtue production is added. Each season in a qualifying window must have positive credited CXP. A current season counts immediately. The scoring function performs no requests or writes.

The [preview renderer](../../../src/tools/bock-trophies.js) uses the existing badge styles and detail dialog. Matching the [Wasmegg trophies](../README.md), each standalone 320 × 512 SVG (`<id>-<tier>.svg`) embeds a transparent illustrated mount aligned to the shared pedestal baseline, with 256 × 256 game artwork from `src/data/assets.json` in separate `<image data-item="...">` layers:

- **Soul Harvester** embeds `egg_soul` with a purple halo and a glint over the crystal.
- **Truth Seeker** embeds `egg_truth` between golden rays and the foreground lotus petals.
- **The Full Omelette** embeds five home eggs (`egg_edible`, `egg_tachyon`, `egg_dilithium`, `egg_antimatter`, `egg_enlightenment`) with contact shadows behind the woven front rim of the nest.
- **Drone Hunter**, **Phoenix Rising**, and **Four Seasons** use sculpted metallic mounts in Bronze, Silver, and Gold with 1-, 2-, and 3-star plaques.

Each transparent 224 × 358 WebP (`<id>-<tier>.webp`) is exported from its matching SVG. The [offline tests](../../../test/test-bock-trophies.mjs) exercise the case, verify every SVG and WebP asset, and guard against public inclusion. After review, update thresholds in the scoring module, register the artwork in the tool asset bundle and connect the renderer to Profile in a separate change. There is no URL or browser setting to reveal it.

## Artwork

Trophy | Bronze | Silver | Gold
--- | --- | --- | ---
Drone Hunter | <img alt="Bronze" width="92" src="drone-hunter-bronze.webp"> | <img alt="Silver" width="92" src="drone-hunter-silver.webp"> | <img alt="Gold" width="92" src="drone-hunter-gold.webp">
Phoenix Rising | <img alt="Bronze" width="92" src="phoenix-rising-bronze.webp"> | <img alt="Silver" width="92" src="phoenix-rising-silver.webp"> | <img alt="Gold" width="92" src="phoenix-rising-gold.webp">
Soul Harvester | <img alt="Bronze" width="92" src="soul-harvester-bronze.webp"> | <img alt="Silver" width="92" src="soul-harvester-silver.webp"> | <img alt="Gold" width="92" src="soul-harvester-gold.webp">
The Full Omelette | <img alt="Bronze" width="92" src="the-full-omelette-bronze.webp"> | <img alt="Silver" width="92" src="the-full-omelette-silver.webp"> | <img alt="Gold" width="92" src="the-full-omelette-gold.webp">
Four Seasons | <img alt="Bronze" width="92" src="four-seasons-bronze.webp"> | <img alt="Silver" width="92" src="four-seasons-silver.webp"> | <img alt="Gold" width="92" src="four-seasons-gold.webp">
Truth Seeker | <img alt="Bronze" width="92" src="truth-seeker-bronze.webp"> | <img alt="Silver" width="92" src="truth-seeker-silver.webp"> | <img alt="Gold" width="92" src="truth-seeker-gold.webp">
