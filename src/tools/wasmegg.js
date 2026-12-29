import { catalogMap, gearCode } from "../domain/catalog.js";
import {
  wasmeggProgress,
  fedTarget,
  legacyNAH,
  nahTarget,
} from "../domain/wasmegg.js";
import { assetUrl } from "../ui/asset-url.js";
import { esc, displayNumber } from "../ui/display.js";
import { eggIcon } from "../ui/eggs.js";
import { shipImage } from "../ui/ship-flights.js";
import { eggName, showDetails } from "./details.js";
import { number } from "./grid.js";
import { icon } from "./inventory.js";

const image = (file) =>
  `<img alt="" width="40" height="40" src="${assetUrl("/assets/" + file + ".png")}">`;
const billions = (n) =>
  (n / 1e9).toLocaleString(undefined, { maximumFractionDigits: 6 }) + "B";
const unknown = "No record";

// Dates refer to tracker changes, never to when a player earned a badge.
// wasmegg-carpet/egg changes: 11be2a1e, 4d9b7a7d, fb2b9a17, f204ec3c,
// c717398e and 87683125.
function history() {
  const milestones = [
    [
      "2021",
      "The first clubs",
      "icon_afx_chest_3",
      "mk2 created Wasmegg and introduced Zero Legendary Club, All Legendaries Club, and All Star Club for a maxed fleet.",
    ],
    [
      "Mar 2023",
      "Beyond Diamond",
      "egg_enlightenment",
      `CarpetSage added the Nobel Prize in Animal Husbandry (NAH) on wasmegg-carpet for reaching ${billions(legacyNAH)} chickens on Enlightenment with a legendary gusset and three T4 Clarity Stones.`,
    ],
    [
      "Mar 2024",
      "Every egg gets a turn",
      "ei_hab_icon_chicken_universe",
      "Full Egg Dedication arrived on wasmegg-carpet (contributed by David Cole), sending players back to Edible to fill the habs on all 19 main eggs.",
    ],
    [
      "Jun 2025",
      "Good Job",
      "afx_gold_meteorite_3",
      "CarpetSage added a gold anvil for crafting level 30. The entire message? “Good Job.”",
    ],
    [
      "Jul 2026",
      "Why Legacy exists",
      "egg_pegg",
      `CarpetSage updated the tracker for the 5% P.E.G.G. bonus, raising targets to ${billions(nahTarget)} on Enlightenment and ${billions(fedTarget)} on the other eggs. The original ${billions(legacyNAH)} still earns Legacy NAH.`,
    ],
  ];
  showDetails(
    "Unofficial trophy history",
    "Wasmegg · mk2 & CarpetSage",
    `<div class="badge-story">
      <p>What’s left after all 95 in-game trophies? Wasmegg—created by mk2 and maintained as wasmegg-carpet by CarpetSage—tracks player-invented milestones for bragging rights, with no extra Prophecy Eggs.</p>
      <ol>${milestones.map(([date, title, file, body]) => `<li>${image(file)}<div><small>${date}</small><h3>${title}</h3><p>${body}</p></div></li>`).join("")}</ol>
      <small>These dates mark changes to Wasmegg. Your save shows which badges you qualify for today, but doesn’t record when you earned them.</small>
    </div>`,
  );
}

function listRow(picture, label, value) {
  return `<div class="badge-row">${picture || "<span></span>"}<span>${esc(label)}</span><b>${esc(value)}</b></div>`;
}

// Remember only a verified completion, scoped to this browser and farm.
export async function rememberAcre(acre, eid) {
  if (!acre) return acre;
  try {
    const hash = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode("bock-acre:" + eid),
    );
    const key =
      "bock-acre-" +
      Array.from(new Uint8Array(hash), (n) =>
        n.toString(16).padStart(2, "0"),
      ).join("");
    if (acre.purchased === acre.total && acre.total > 0)
      localStorage.setItem(key, "1");
    return { ...acre, remembered: localStorage.getItem(key) === "1" };
  } catch {
    return acre;
  }
}

function trophies(data) {
  const acre = data.progress.acre;
  const completed = acre?.total > 0 && acre.purchased === acre.total;
  const earnedAcre = completed || !!acre?.remembered;
  const {
    eggs,
    enlightenment,
    legacy,
    full,
    level,
    xpLeft,
    diamond,
    distinct,
    missing,
    total,
    zero,
    variant,
    last,
  } = wasmeggProgress(data);
  const { rockets } = data;
  const { peak, met } = enlightenment;
  const flights = rockets.extendedHenerprises;
  return [
    {
      code: "NAH",
      title: "Animal Husbandry",
      name: "Nobel Prize in Animal Husbandry",
      earned: met || legacy,
      legacy,
      status: legacy
        ? "Legacy earned"
        : peak == null
          ? unknown
          : met
            ? "Earned"
            : displayNumber(peak) + " peak",
      description: `Fill four Chicken Universes on Enlightenment with maxed hab research, a T4 legendary gusset, three T4 Clarity Stones and the highest hab capacity bonus.`,
      details: () =>
        [
          listRow(
            image("icon_trophy_diamond"),
            "Official Diamond",
            diamond == null ? unknown : diamond ? "Earned" : "Unclaimed",
          ),
          listRow(image("egg_enlightenment"), "Your best", number(peak)),
          listRow(
            image("afx_ornate_gusset_4"),
            "Legacy NAH",
            number(legacyNAH),
          ),
          listRow(image("egg_pegg"), "Current NAH", number(nahTarget)),
          peak != null && !met
            ? listRow("", "Still needed", number(nahTarget - peak))
            : "",
        ].join(""),
    },
    {
      code: "ACRE",
      title: "ACRE · Enlightenment Research",
      name: "All Common Research on Enlightenment",
      earned: earnedAcre,
      status: earnedAcre
        ? "Earned"
        : acre?.purchased == null
          ? "Unverified"
          : number(acre.purchased) + " / " + number(acre.total) + " levels",
      description:
        "Buy every level of common research on Enlightenment. " +
        (acre?.remembered
          ? "This browser recorded your completion."
          : completed
            ? "Your current farm qualifies."
            : "Open Profile after finishing and before prestiging so this browser can remember your trophy. Past runs aren’t in the save."),
      details: () =>
        acre?.purchased == null
          ? ""
          : listRow(
              image("egg_enlightenment"),
              "Current run",
              number(acre.purchased) + " / " + number(acre.total),
            ),
    },
    {
      code: "FED",
      title: "Full Egg Dedication",
      earned: full === eggs.length,
      status: eggs.every((e) => e.peak == null)
        ? unknown
        : `${full} / ${eggs.length} eggs`,
      description: `Reach ${number(fedTarget)} chickens on each of the first 18 eggs and ${number(nahTarget)} on Enlightenment. Each farm’s best population counts across prestiges.`,
      details: () =>
        eggs
          .toSorted((a, b) => Number(a.met) - Number(b.met))
          .map((e) =>
            listRow(
              `<img alt="" src="${eggIcon(e.egg)}">`,
              eggName(e.egg),
              e.met
                ? "✓ Full"
                : e.peak == null
                  ? unknown
                  : number(e.target - e.peak) + " left",
            ),
          )
          .join(""),
    },
    {
      code: "ASC",
      title: "All Star Club",
      earned:
        data.artifactsRecorded &&
        rockets.stars === rockets.max &&
        rockets.max > 0,
      status: data.artifactsRecorded
        ? `${rockets.stars} / ${rockets.max} stars`
        : unknown,
      description:
        "Max out every ship that can earn stars, from Chicken Nine through the Atreggies Henliner. Both Home and Virtue launches count.",
      details: () =>
        data.artifactsRecorded
          ? rockets.shipStars
              .map((s) =>
                listRow(
                  shipImage(s.name, 28),
                  s.name,
                  `${s.stars} / ${s.max} ★`,
                ),
              )
              .join("")
          : "",
    },
    {
      code: "ALC",
      title: "All Legendaries Club",
      earned: distinct === total,
      status: distinct == null ? unknown : `${distinct} / ${total} types`,
      description:
        "Own every distinct legendary tier on Home. The T3 and T4 Ankhs count separately. Duplicate copies count once.",
      details: () =>
        (distinct != null && missing.length
          ? "<h3>Still missing</h3>" +
            missing
              .map((key) => {
                const a = catalogMap.get(key);
                return listRow(icon(a, 28), a.name, gearCode(a));
              })
              .join("")
          : "") +
        '<div class="badge-link"><a class="inventory-link" href="/guides/legendary-luck">Check your legendary luck ›</a></div>',
    },
    {
      code: "CL",
      title: "Crafting Legend",
      earned: level >= 30,
      status: level == null ? unknown : `Level ${level} / 30`,
      description:
        "Reach crafting level 30 to earn the tracker’s “Good Job” anvil. Crafting XP counts regardless of the rarity you roll.",
      details: () =>
        listRow(
          image("afx_gold_meteorite_3"),
          "Crafting XP",
          number(data.crafting.xp),
        ) +
        (xpLeft != null ? listRow("", "XP to level 30", number(xpLeft)) : ""),
    },
    {
      code: "ZLC",
      title: "Zero Legendary Club",
      earned: zero,
      status: zero
        ? "Member" + (variant ? " · " + variant : "")
        : distinct == null
          ? unknown
          : "Has legendaries",
      description:
        "This club is for farms with no legendaries on Home. After 100 completed extended Henerprise missions, the badge reads 100. It changes to 7★ when your highest launched ship has all its stars. The name stuck when the cap rose to eight stars.",
      details: () =>
        (distinct == null
          ? ""
          : listRow(
              image("afx_ship_henerprise"),
              "Extended Henerprises",
              number(flights),
            ) +
            (last
              ? listRow(
                  shipImage(last.name, 28),
                  last.name,
                  `${last.stars} / ${last.max} ★`,
                )
              : "")) +
        '<div class="badge-link"><a class="inventory-link" href="/guides/legendary-luck">Check your legendary luck ›</a></div>',
    },
  ];
}

const trophyArt = ({ code, earned }) =>
  `<img class="badge-art${earned ? "" : " locked"}" alt="${code}" width="90" height="144" src="${assetUrl("/assets/trophy_" + code + ".webp")}">`;

export function mountTrophies(root, data) {
  const badges = trophies(data).sort(
    (a, b) => Number(b.earned) - Number(a.earned),
  );
  const earned = badges.filter((b) => b.earned).length;
  root.innerHTML = `<div class="bar"><h2>Wasmegg trophies</h2><span class="trophy-count">${earned}/${badges.length}</span><button class="text-button" aria-haspopup="dialog" id="badge-history" aria-label="Trophy history"><span class="wide-label">Trophy </span>history ›</button></div>
    <div class="badge-grid">${badges
      .map(
        (
          b,
        ) => `<button aria-haspopup="dialog" data-badge="${b.code}" class="${b.earned ? (b.legacy ? "held legacy" : "held") : ""}">
    ${trophyArt(b)}
    <span><strong>${b.title}</strong><small>${b.earned ? "✓ " : ""}${b.status}</small></span></button>`,
      )
      .join("")}</div>`;
  root.querySelector("#badge-history").onclick = history;
  for (const b of badges) {
    root.querySelector(`[data-badge="${b.code}"]`).onclick = () =>
      showDetails(
        b.name || b.title,
        `${b.code} · ${b.status}`,
        `<div class="badge-info">${trophyArt(b)}<p>${b.description}</p>${b.details()}</div>`,
      );
  }
}
