import { CATALOG } from "./catalog.js";
import { ProgressData } from "./progress-data.js";
const progressDemo = (() => {
  function mulberry32(a) {
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const VIRTUE = [
    { key: "curiosity", name: "Curiosity" },
    { key: "integrity", name: "Integrity" },
    { key: "humility", name: "Humility" },
    { key: "resilience", name: "Resilience" },
    { key: "kindness", name: "Kindness" },
  ];
  const FAMILIES = [
    "Tachyon deflector",
    "Quantum metronome",
    "Interstellar compass",
    "Ornate gusset",
    "Dilithium monocle",
    "Lunar totem",
    "Phoenix feather",
    "Demeters necklace",
    "Tungsten ankh",
    "Book of Basan",
    "Vial of Martian dust",
    "Puzzle cube",
    "The chalice",
    "Aurelian brooch",
    "Mercury’s lens",
    "Neodymium medallion",
    "Beak of Midas",
    "Light of Eggendil",
    "Titanium actuator",
    "Ship in a bottle",
    "Carved rainstick",
  ];
  const SOUL_BASE = 1.5,
    PROPHECY_BASE = 0.1;
  const ebOf = (s) =>
    s.se *
    SOUL_BASE *
    (1 + PROPHECY_BASE) ** s.pe *
    1.01 ** s.te.reduce((a, b) => a + b, 0) *
    100;

  function generate() {
    const rand = mulberry32(20261026),
      DAY = 86400;
    const start = Math.floor(Date.now() / 86400000) * DAY - 240 * DAY,
      days = 241;
    const vacation = [start + 129 * DAY, start + 138 * DAY];
    const povBursts = [
      [12, 16],
      [41, 45],
      [70, 74],
      [103, 107],
      [139, 143],
      [176, 180],
      [208, 212],
      [232, 236],
    ];
    // Ship unlocks and star levels (demo schedule, by day index).
    const shipPlan = {
      20: ["Henerprise", 6],
      75: ["Henerprise", 7],
      100: ["Atreggies Henliner", 0],
      140: ["Henerprise", 8],
      152: ["Atreggies Henliner", 1],
      199: ["Atreggies Henliner", 2],
      231: ["Atreggies Henliner", 3],
    };
    const st = {
      shipStars: 52,
      se: 1.5e14,
      pe: 118,
      te: [5, 4, 5, 4, 4],
      ge: 2.1e6,
      geEarned: 48.2e6,
      geSpent: 46.1e6,
      prestiges: 1782,
      povShifts: 8,
      common: 1104,
      rare: 198,
      epic: 87,
      legendary: 31,
      t4l: 4,
      research: 0,
    };
    const owned = new Set([
      "Phoenix feather",
      "Demeters necklace",
      "Book of Basan",
      "Lunar totem",
    ]);
    const snaps = [];
    const ships = { Henerprise: 5 },
      legendaryMap = {};
    for (const family of owned) {
      const a = CATALOG.find(
        (artifact) =>
          artifact.family === family &&
          artifact.tier === 4 &&
          artifact.rarity === 3,
      );
      if (a) legendaryMap[a.id + ":3"] = 1;
    }
    const completion = (s) =>
      22.6 +
      20 * (s.t4l / 21) * 0.55 +
      (20 * s.te.reduce((a, b) => a + b, 0)) / 490 +
      (10 * s.pe) / 235 +
      s.research;
    for (let d = 0; d < days; d++) {
      const day0 = start + d * DAY;
      const onVacation = day0 >= vacation[0] && day0 < vacation[1];
      const pov = povBursts.some(([a, b]) => d >= a && d <= b);
      const active = !onVacation && rand() > 0.13;
      const n = active
        ? 1 + (rand() < 0.5 ? 1 + Math.floor(rand() * 3) : 0)
        : 1;
      const times = Array.from({ length: n }, (_, k) =>
        k === 0 ? 3600 * (1 + rand()) : 3600 * (3 + rand() * 12),
      ).sort((a, b) => a - b);
      for (let k = 0; k < n; k++) {
        const events = [];
        if (active && !(k === 0 && n > 1 && rand() < 0.5)) {
          const share = 1 / n;
          // Prestiges and soul eggs
          if (
            rand() <
            0.36 * (n > 1 ? 1.4 : 1) * share * (pov ? 0.3 : 1) +
              (n === 1 ? 0 : 0.02)
          ) {
            const big = rand() < 0.08,
              gain = big ? 0.22 + rand() * 0.1 : 0.04 + rand() * 0.07;
            st.se *= 1 + gain;
            st.prestiges += 1;
            events.push({
              type: "prestige",
              label: big
                ? "Preload prestige · +" + Math.round(gain * 100) + "% SE"
                : "Prestige · +" + Math.round(gain * 100) + "% SE",
            });
          }
          // Truth Eggs count only once claimed (they lock in on a Path of Virtue prestige).
          if (pov && rand() < 0.5 * share) {
            const e = Math.floor(rand() * 5),
              add = 1 + Math.floor(rand() * 3);
            st.te[e] += add;
            events.push({
              type: "te",
              label:
                "Claimed " +
                add +
                " Truth Egg" +
                (add > 1 ? "s" : "") +
                " · " +
                VIRTUE[e].name,
            });
          }
          // Prophecy eggs from contracts
          if (rand() < 0.12 * share) {
            st.pe += 1;
            events.push({ type: "pe", label: "+1 Prophecy Egg" });
          }
          // Ships returning
          const drops = Math.floor(rand() * 34 * share * (pov ? 0.4 : 1));
          for (let i = 0; i < drops; i++) {
            const r = rand();
            if (r < 0.0065) {
              st.legendary++;
              const fam = FAMILIES[Math.floor(rand() * FAMILIES.length)];
              const candidates = CATALOG.filter(
                (a) => a.family === fam && a.rarity === 3,
              );
              const a = candidates[Math.floor(rand() * candidates.length)];
              if (!a) {
                st.legendary--;
                st.epic++;
                continue;
              }
              const t4 = a.tier === 4;
              legendaryMap[a.id + ":" + a.level] =
                (legendaryMap[a.id + ":" + a.level] || 0) + 1;
              if (t4 && !owned.has(fam) && rand() < 0.5) {
                owned.add(fam);
                st.t4l = owned.size;
                events.push({
                  type: "legendary",
                  tier: 4,
                  label: "First T4 Legendary " + fam,
                  big: true,
                });
              } else
                events.push({
                  type: "legendary",
                  tier: t4 ? 4 : 3,
                  label: "T" + (t4 ? 4 : 3) + " Legendary " + fam,
                });
            } else if (r < 0.06) st.epic++;
            else if (r < 0.2) st.rare++;
            else st.common++;
          }
          // Clearing out commons
          if (rand() < 0.06 * share) {
            const c = Math.min(st.common - 400, 50 + Math.floor(rand() * 140)),
              r2 = Math.floor(c * 0.12);
            st.common -= c;
            st.rare -= r2;
            events.push({
              type: "cleanup",
              label: "Consumed " + (c + r2) + " artifacts",
            });
          }
          // Golden eggs: drones and contracts in, boosts and research out
          const earned = Math.round(
            (18000 + rand() * 42000) * share +
              (rand() < 0.05 ? 150000 + rand() * 200000 : 0),
          );
          st.geEarned += earned;
          st.ge += earned;
          if (rand() < 0.22 * share && st.ge > 600000) {
            const spent = Math.round(
              80000 + rand() * Math.min(520000, st.ge - 400000),
            );
            st.ge -= spent;
            st.geSpent += spent;
          }
          st.research = Math.min(9, st.research + 0.0125 * share);
        }
        if (k === n - 1 && shipPlan[d]) {
          const [ship, stars] = shipPlan[d];
          ships[ship] = stars;
          st.shipStars += 1;
          events.push({
            type: "ship",
            label: stars
              ? ship + " reached " + stars + (stars === 1 ? " star" : " stars")
              : "Unlocked " + ship,
          });
        }
        if (pov && active && k === n - 1) st.povShifts++;
        const t = Math.round(day0 + times[k]);
        const s = {
          t,
          shipStars: st.shipStars,
          se: st.se,
          pe: st.pe,
          te: st.te.slice(),
          ge: st.ge,
          geEarned: st.geEarned,
          geSpent: st.geSpent,
          prestiges: st.prestiges,
          povShifts: st.povShifts,
          common: st.common,
          rare: st.rare,
          epic: st.epic,
          legendary: st.legendary,
          t4l: st.t4l,
          events,
        };
        s.ships = { ...ships };
        s.legendaryMap = { ...legendaryMap };
        s.artifacts = s.common + s.rare + s.epic + s.legendary;
        s.teTotal = s.te.reduce((a, b) => a + b, 0);
        s.eb = ebOf(s);
        s.completion = Math.round(completion(st) * 10) / 10;
        const prev = snaps[snaps.length - 1];
        if (
          prev &&
          ProgressData.roleOf(s.eb).index > ProgressData.roleOf(prev.eb).index
        )
          s.events.push({
            type: "role",
            label: "Became " + ProgressData.roleOf(s.eb).name,
            big: true,
          });
        snaps.push(s);
      }
    }
    return ProgressData.derive(snaps);
  }

  return generate;
})();

export { progressDemo };
