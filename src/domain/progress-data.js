import { COMPLETION_FACTS } from "./completion.js";
import { CATALOG } from "./catalog.js";
import { progressChanged, meaningfulChange } from "./comparison.js";
// Shared projection and timeline math for the Progress tab. Values are save-time
// observations; missing historical fields remain unknown instead of becoming zero.
const ProgressData = (() => {
  const virtueNames = [
    "Curiosity",
    "Integrity",
    "Humility",
    "Resilience",
    "Kindness",
  ];
  const prefixes = [
    "Farmer",
    "Kilofarmer",
    "Megafarmer",
    "Gigafarmer",
    "Terafarmer",
    "Petafarmer",
    "Exafarmer",
    "Zettafarmer",
    "Yottafarmer",
    "Xennafarmer",
    "Weccafarmer",
    "Vendafarmer",
    "Uadafarmer",
    "Treidafarmer",
    "Quadafarmer",
    "Pendafarmer",
    "Exedafarmer",
  ];
  // Wasmegg's role exponents use an EB multiplier; our saved EB is a percent.
  // https://github.com/wasmegg-carpet/egg/blob/main/lib/earning_bonus.ts
  // Farmer includes the initial range; Farmer II starts at 1,000%.
  const roleThresholds = Array.from({ length: 52 }, (_, i) =>
    i === 0 ? 0 : 10 ** (i + 2),
  );
  function roleOf(eb) {
    const power = Math.max(0, Math.log10(Math.max(100, eb || 0)) - 2);
    // Compare actual thresholds so log10 rounding cannot promote a value just
    // below a boundary. Wasmegg omits "I" on the first role in each group.
    let index = 0;
    while (index < 51 && eb >= roleThresholds[index + 1]) index++;
    return {
      index,
      nextEb: roleThresholds[index + 1] ?? null,
      name:
        index >= 51
          ? "Infinifarmer"
          : prefixes[Math.floor(index / 3)] + ["", " II", " III"][index % 3],
      progress: index >= 51 ? 1 : Math.min(1, Math.max(0, power - index)),
    };
  }
  const number = (v) =>
    v == null || !Number.isFinite(Number(v)) ? null : Number(v);
  const shipsById = new Map(
    COMPLETION_FACTS.ships.map((fact) => {
      let total = 0;
      return [
        fact.id,
        {
          name: fact.name,
          thresholds: fact.requirements.map((amount) => (total += amount)),
        },
      ];
    }),
  );
  function shipStars(row) {
    const fact = shipsById.get(Number(row.ship));
    let stars = 0;
    for (const threshold of fact?.thresholds ?? []) {
      if (row.points + 1e-8 >= threshold) stars++;
    }
    return Math.max(stars, row.level || 0);
  }
  function fromSnapshot(s) {
    const home = s.inventory?.normal,
      counts = home?.rarities || [];
    const te = Array.from(
      { length: 5 },
      (_, i) => number(s.virtue?.lockedByEgg?.[i]) ?? (s.te === 0 ? 0 : null),
    );
    const legends =
      s.legendaryMap ||
      (home?.byTier
        ? Object.fromEntries(
            Object.entries(home.byTier)
              .filter(([key]) => key.endsWith(":3"))
              .map(([key, count]) => [
                key.split(":").slice(0, 2).join(":"),
                count,
              ]),
          )
        : null);
    const ships = s.ships ? {} : null;
    if (s.ships) {
      for (const row of s.ships) {
        const fact = shipsById.get(Number(row.ship));
        ships[fact?.name || String(row.ship)] = shipStars(row);
      }
    }
    return {
      t: number(s.savedAt),
      se: number(s.se),
      eb: number(s.baseEb),
      pe: number(s.pe),
      te,
      teTotal: number(s.te),
      ge: number(s.gold),
      geEarned: number(s.geEarned),
      geSpent: number(s.geSpent),
      prestiges: number(s.prestiges),
      povShifts: number(s.virtue?.shiftCount),
      common: number(counts[0]),
      rare: number(counts[1]),
      epic: number(counts[2]),
      legendary: number(counts[3]),
      artifacts: number(home?.total),
      completion: number(s.completion?.score),
      ships,
      legendaryMap: legends,
      t4l: number(home?.uniqueT4Legendary),
      events: [],
    };
  }
  const stable = (value) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? JSON.stringify(
          Object.entries(value).sort(([a], [b]) => a.localeCompare(b)),
        )
      : JSON.stringify(value);
  const tracked = [
    "se",
    "eb",
    "pe",
    "te",
    "teTotal",
    "ge",
    "prestiges",
    "povShifts",
    "common",
    "rare",
    "epic",
    "legendary",
    "ships",
    "legendaryMap",
    "completion",
  ];
  const same = (a, b) =>
    tracked.every((key) =>
      typeof a[key] === "number" && typeof b[key] === "number"
        ? !progressChanged(key, a[key], b[key])
        : stable(a[key]) === stable(b[key]),
    );
  function derive(list) {
    const sorted = list
        .filter((s) => s.t > 0)
        .slice()
        .sort((a, b) => a.t - b.t),
      result = [];
    for (const raw of sorted) {
      if (result.at(-1)?.t === raw.t) continue;
      const s = { ...raw, events: [] },
        p = result.at(-1);
      const add = (type, label, big = false) =>
        s.events.push({ type, label, big });
      if (p) {
        if (s.eb > 0 && p.eb > 0 && roleOf(s.eb).index > roleOf(p.eb).index)
          add("role", "Became " + roleOf(s.eb).name, true);
        if (s.legendaryMap && p.legendaryMap)
          for (const [key, count] of Object.entries(s.legendaryMap)) {
            const old = p.legendaryMap[key] || 0;
            if (count <= old) continue;
            const [id, level] = key.split(":").map(Number),
              tier = level + 1;
            const family =
              CATALOG.find((a) => a.id === id)?.family || "artifact";
            const first = tier === 4 && !old;
            add(
              "legendary",
              (first ? "First " : "") +
                "T" +
                tier +
                " Legendary " +
                family +
                (count - old > 1 ? " ×" + (count - old) : ""),
              first,
            );
          }
        if (s.ships && p.ships)
          for (const [name, stars] of Object.entries(s.ships)) {
            if (!(name in p.ships)) add("ship", "Unlocked " + name);
            else if (stars > p.ships[name])
              add(
                "ship",
                name + " reached " + stars + (stars === 1 ? " star" : " stars"),
              );
          }
        s.te.forEach((n, i) => {
          const gain = n - p.te[i];
          if (n != null && p.te[i] != null && gain > 0)
            add(
              "te",
              "Claimed " +
                gain +
                " Truth Egg" +
                (gain === 1 ? "" : "s") +
                " · " +
                virtueNames[i],
            );
        });
        if (s.pe != null && p.pe != null && s.pe > p.pe)
          add(
            "pe",
            "+" +
              (s.pe - p.pe) +
              " Prophecy Egg" +
              (s.pe - p.pe === 1 ? "" : "s"),
          );
        if (s.prestiges > p.prestiges)
          add(
            "prestige",
            "Prestige" +
              (s.se > 0 && p.se > 0 && meaningfulChange(p.se, s.se)
                ? " · " +
                  (s.se >= p.se ? "+" : "") +
                  Number(((s.se / p.se - 1) * 100).toPrecision(3)) +
                  "% SE"
                : ""),
          );
        if (
          s.artifacts != null &&
          p.artifacts != null &&
          s.artifacts < p.artifacts
        )
          add(
            "cleanup",
            "Consumed " + (p.artifacts - s.artifacts) + " artifacts",
          );
      }
      result.push(s);
    }
    return result;
  }
  // Monday boundaries use local calendar arithmetic so DST weeks stay aligned.
  function weekly(
    list,
    from,
    to,
    get,
    percent = false,
    key = percent ? "se" : "count",
  ) {
    if (!list.length) return [];
    const at = (t) => {
      let lo = 0,
        hi = list.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (list[mid].t <= t) lo = mid;
        else hi = mid - 1;
      }
      return list[lo].t <= t ? list[lo] : null;
    };
    const d = new Date(from * 1000);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const weeks = [];
    while (d.getTime() / 1000 < to) {
      const ws = d.getTime() / 1000;
      d.setDate(d.getDate() + 7);
      const we = d.getTime() / 1000;
      const start = Math.max(ws, from, list[0].t),
        end = Math.min(we, to);
      if (end < start) continue;
      const a = at(start),
        z = at(end),
        va = a && get(a),
        vz = z && get(z);
      weeks.push({
        start,
        end,
        value:
          va == null || vz == null || (percent && va <= 0)
            ? null
            : !progressChanged(key, va, vz)
              ? 0
              : percent
                ? (vz / va - 1) * 100
                : vz - va,
      });
    }
    return weeks;
  }
  function thin(list, limit = 3000) {
    if (list.length <= limit) return list;
    const kept = new Map();
    list.forEach((s, i) => {
      if (i === 0 || i === list.length - 1 || s.events.length) kept.set(s.t, s);
    });
    for (const s of list)
      kept.set("day:" + new Date(s.t * 1000).toISOString().slice(0, 10), s);
    return [...new Map([...kept.values()].map((s) => [s.t, s])).values()].sort(
      (a, b) => a.t - b.t,
    );
  }
  function sparseHistory(snapshots) {
    return (
      snapshots.length < 10 || snapshots.at(-1).t - snapshots[0].t < 14 * 86400
    );
  }
  return {
    fromSnapshot,
    shipStars,
    derive,
    same,
    roleOf,
    weekly,
    thin,
    virtueNames,
    sparseHistory,
  };
})();

export { ProgressData };
