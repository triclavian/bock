// Single-purchase boost prices verified against EggSharp boost-catalog.json (v1.37.2).
export const BOOST_CATALOG = [
  // Bird Feed
  {
    id: "jimbos_blue_v2",
    category: "Bird Feed",
    name: "3× Bird Feed · 20m",
    price: 50,
    symbol: "3×",
  },
  {
    id: "jimbos_purple_v2",
    category: "Bird Feed",
    name: "10× Bird Feed · 15m",
    price: 150,
  },
  {
    id: "jimbos_purple_big",
    category: "Bird Feed",
    name: "10× Bird Feed · 3h",
    price: 750,
  },
  {
    id: "jimbos_orange",
    category: "Bird Feed",
    name: "50× Bird Feed · 10m",
    price: 2500,
  },
  {
    id: "jimbos_orange_big",
    category: "Bird Feed",
    name: "50× Bird Feed · 2h",
    price: 7500,
  },
  {
    id: "jimbos_blue",
    category: "Bird Feed",
    name: "2× Bird Feed · 1h",
    price: 50,
    symbol: "2×",
  },
  {
    id: "jimbos_blue_big",
    category: "Bird Feed",
    name: "3× Bird Feed · 4h",
    price: 100,
    symbol: "3×",
  },
  {
    id: "jimbos_purple",
    category: "Bird Feed",
    name: "10× Bird Feed · 30m",
    price: 250,
  },
  // Tachyon Prisms
  {
    id: "tachyon_prism_blue_v2",
    category: "Tachyon Prisms",
    name: "10× Tachyon Prism · 10m",
    price: 50,
  },
  {
    id: "tachyon_prism_blue_big",
    category: "Tachyon Prisms",
    name: "10× Tachyon Prism · 4h",
    price: 500,
  },
  {
    id: "tachyon_prism_purple_v2",
    category: "Tachyon Prisms",
    name: "100× Tachyon Prism · 10m",
    price: 1000,
  },
  {
    id: "tachyon_prism_purple_big",
    category: "Tachyon Prisms",
    name: "100× Tachyon Prism · 2h",
    price: 5000,
  },
  {
    id: "tachyon_prism_orange",
    category: "Tachyon Prisms",
    name: "1000× Tachyon Prism · 10m",
    price: 12000,
  },
  {
    id: "tachyon_prism_orange_big",
    category: "Tachyon Prisms",
    name: "1000× Tachyon Prism · 1h",
    price: 25000,
  },
  {
    id: "tachyon_prism_blue",
    category: "Tachyon Prisms",
    name: "10× Tachyon Prism · 30m",
    price: 200,
  },
  {
    id: "tachyon_prism_purple",
    category: "Tachyon Prisms",
    name: "100× Tachyon Prism · 20m",
    price: 1000,
  },
  // Soul Beacons
  {
    id: "soul_beacon_blue_v2",
    category: "Soul Beacons",
    name: "5× Soul Beacon · 30m",
    price: 200,
    symbol: "5×",
  },
  {
    id: "soul_beacon_purple_v2",
    category: "Soul Beacons",
    name: "50× Soul Beacon · 20m",
    price: 1000,
  },
  {
    id: "soul_beacon_orange",
    category: "Soul Beacons",
    name: "500× Soul Beacon · 10m",
    price: 10000,
  },
  {
    id: "soul_beacon_blue",
    category: "Soul Beacons",
    name: "5× Soul Beacon · 1h",
    price: 200,
    symbol: "5×",
  },
  {
    id: "soul_beacon_purple",
    category: "Soul Beacons",
    name: "50× Soul Beacon · 30m",
    price: 1000,
  },
  // Boost Beacons
  {
    id: "boost_beacon_blue",
    category: "Boost Beacons",
    name: "2× Boost Beacon · 30m",
    price: 1000,
  },
  {
    id: "boost_beacon_purple",
    category: "Boost Beacons",
    name: "10× Boost Beacon · 10m",
    price: 8000,
  },
  {
    id: "boost_beacon_blue_big",
    category: "Boost Beacons",
    name: "5× Boost Beacon · 1h",
    price: 15000,
  },
  {
    id: "boost_beacon_orange",
    category: "Boost Beacons",
    name: "50× Boost Beacon · 10m",
    price: 50000,
  },
  // Soul Mirrors
  {
    id: "soul_mirror_blue",
    category: "Soul Mirrors",
    name: "Soul Mirror · 10m",
    price: 100,
  },
  {
    id: "soul_mirror_purple",
    category: "Soul Mirrors",
    name: "Soul Mirror · 1h",
    price: 500,
  },
  {
    id: "soul_mirror_orange",
    category: "Soul Mirrors",
    name: "Soul Mirror · 1d",
    price: 2000,
  },
  // Instant Cash
  {
    id: "subsidy_application",
    category: "Instant Cash",
    name: "Subsidy Application · +10%",
    price: 200,
    symbol: "+10%",
  },
  {
    id: "blank_check",
    category: "Instant Cash",
    name: "Blank Check · +100%",
    price: 750,
  },
  {
    id: "money_printer",
    category: "Instant Cash",
    name: "Money Printer · +500%",
    price: 2500,
  },
  // Warming Bulbs
  {
    id: "quantum_bulb",
    category: "Warming Bulbs",
    name: "Quantum Warming Bulb",
    price: 10,
    symbol: "∞",
  },
  {
    id: "dilithium_bulb",
    category: "Warming Bulbs",
    name: "Dilithium Warming Bulb",
    price: 1000,
  },
];

export const BOOST_MAP = new Map(BOOST_CATALOG.map((b) => [b.id, b]));
const BOOST_ORDER = new Map(BOOST_CATALOG.map((b, i) => [b.id, i]));

export function orderedBoosts(boosts = []) {
  const items = boosts
    .filter((b) => b.level > 0)
    .map((b) => {
      const meta = BOOST_MAP.get(b.id) ?? null;
      return {
        ...b,
        meta,
        ge: meta ? meta.price * b.level : null,
      };
    })
    .sort((a, b) => {
      const ai = BOOST_ORDER.get(a.id);
      const bi = BOOST_ORDER.get(b.id);
      if (ai != null && bi != null) return ai - bi;
      if (ai != null) return -1;
      if (bi != null) return 1;
      return a.id.localeCompare(b.id);
    });

  const groupMap = new Map();
  let totalCount = 0;
  let totalGe = 0;
  let hasPrice = false;
  for (const item of items) {
    const category = item.meta?.category ?? "Other";
    if (!groupMap.has(category))
      groupMap.set(category, { category, items: [], count: 0, ge: 0 });
    const group = groupMap.get(category);
    group.items.push(item);
    group.count += item.level;
    totalCount += item.level;
    if (item.ge != null) {
      group.ge += item.ge;
      totalGe += item.ge;
      hasPrice = true;
    }
  }
  const groups = [...groupMap.values()].map((g) => ({
    ...g,
    ge: g.items.some((item) => item.ge != null) ? g.ge : null,
  }));
  return { items, groups, totalCount, totalGe: hasPrice ? totalGe : null };
}
