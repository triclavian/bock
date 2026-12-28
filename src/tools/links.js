import { $, esc } from "../ui/display.js";

const WASMEGG_TOOLS = [
  {
    name: "CoopTracker",
    url: "https://eicoop-carpet.netlify.app/",
    desc: "Live co-op status, projections, and contract master list.",
  },
  {
    name: "Smart Assistant",
    url: "https://wasmegg-carpet.netlify.app/smart-assistant/",
    desc: "Personalized prestige loadout optimizer and earnings bonus planner.",
  },
  {
    name: "Rockets Tracker",
    url: "https://wasmegg-carpet.netlify.app/rockets-tracker/",
    desc: "Active missions, ship history, and artifact collection progress.",
  },
  {
    name: "Artifact Explorer",
    url: "https://wasmegg-carpet.netlify.app/artifact-explorer/",
    desc: "Drop rates, crafting recipes, and mission loot tables.",
  },
  {
    name: "Artifact Sandbox",
    url: "https://wasmegg-carpet.netlify.app/artifact-sandbox/",
    desc: "Experiment with and share custom artifact and boost loadouts.",
  },
  {
    name: "Past Contracts",
    url: "https://wasmegg-carpet.netlify.app/past-contracts/",
    desc: "Contract history and Prophecy Egg completion tracker.",
  },
  {
    name: "Inventory Visualizer",
    url: "https://wasmegg-carpet.netlify.app/inventory-visualizer/",
    desc: "Shareable visual overview of your entire artifact inventory.",
  },
  {
    name: "Enlightenment Companion",
    url: "https://wasmegg-carpet.netlify.app/enlightenment/",
    desc: "Live progress and completion dates for Enlightenment Diamond.",
  },
  {
    name: "Enlightenment Planner",
    url: "https://wasmegg-carpet.netlify.app/enl-planner/",
    desc: "Route planner for the fastest path to Enlightenment trophies.",
  },
  {
    name: "Virtue Companion",
    url: "https://wasmegg-carpet.netlify.app/virtue-companion/",
    desc: "Track Path of Virtue progress and Truth Eggs.",
  },
  {
    name: "Ascension Planner",
    url: "https://wasmegg-carpet.netlify.app/ascension-planner/",
    desc: "Plan Path of Virtue shifts and ascensions.",
  },
  {
    name: "Events Calendar",
    url: "https://wasmegg-carpet.netlify.app/events/",
    desc: "Filterable history of special events, sales, and prestige days.",
  },
  {
    name: "Consumption Sheet",
    url: "https://wasmegg-carpet.netlify.app/consumption-sheet/",
    desc: "Artifact and stone consumption and demotion yields.",
  },
  {
    name: "Legendary Study",
    url: "https://wasmegg-carpet.netlify.app/legendary-study/",
    desc: "Community legendary artifact counts and odds report.",
  },
  {
    name: "Mission Planner",
    url: "https://wasmegg-carpet.netlify.app/mission-planner/",
    desc: "Spaceship fuel, capacity, duration, and launch point tables.",
  },
  {
    name: "Shell Company",
    url: "https://wasmegg-carpet.netlify.app/shell-company/",
    desc: "Catalog of cosmetic shells, sets, chickens, and hats.",
  },
  {
    name: "Eggs Laid",
    url: "https://wasmegg-carpet.netlify.app/eggs-laid/",
    desc: "Lifetime eggs laid across every egg type.",
  },
];

const COMMUNITIES = [
  {
    name: "r/EggsInc",
    badge: "Reddit",
    url: "https://www.reddit.com/r/EggsInc/",
    desc: "The main Egg, Inc. subreddit for guides, Q&A, milestones, and game news.",
  },
  {
    name: "Egg, Inc. Discord",
    badge: "Discord",
    url: "https://discord.gg/egginc",
    desc: "The largest Egg, Inc. Discord server with bots, strategy channels, and co-op recruiting.",
  },
  {
    name: "Cluckingham Palace",
    badge: "Discord",
    url: "https://discord.gg/cluckinghampalace",
    desc: "The largest co-op-focused Discord, using an automated sorting bot for >99% contract completion.",
  },
];

const RESOURCES = [
  {
    name: "Egg, Inc. Wiki",
    badge: "Fandom",
    url: "https://egg-inc.fandom.com/wiki/Egg,_Inc.",
    desc: "Comprehensive reference for game mechanics, research, prestige strategies, and formulas.",
  },
  {
    name: "Laser’s Path of Virtue Guide",
    badge: "Guide",
    url: "https://www.reddit.com/r/EggsInc/comments/1wjxcax/knowledge_transfer_lasers_virtue_guide_to_50/",
    desc: "Community-standard shift-by-shift guide to 50 Truth Eggs in 11 shifts (by @lasercatto).",
  },
  {
    name: "Multistige Calculator",
    badge: "Calculator",
    url: "https://inicio-multi.netlify.app/",
    desc: "Calculates optimal multistige leg counts and timings from your farm stats (by inici0).",
  },
  {
    name: "Golden Egg Costs Calculator",
    badge: "Calculator",
    url: "https://royalphysique.net/eggs/",
    desc: "Total Golden Egg costs for Epic Research, Hyperloop, and Fuel Tank upgrades (by RoyalPhysique).",
  },
  {
    name: "Drone Farming Calculator",
    badge: "Calculator",
    url: "https://hashtru.netlify.app/dronefarm/",
    desc: "Estimates GE/hr for artifact-boosted drone farming setups (by Hashtru).",
  },
  {
    name: "Boost Combos Tool",
    badge: "Calculator",
    url: "https://davidarthurcole.github.io/egg-inc-tools/",
    desc: "Compares boost combinations for farm growth and earnings (by Fork / Daveed).",
  },
  {
    name: "eiadhoc",
    badge: "Utilities",
    url: "https://eiadhoc.netlify.app/",
    desc: "Smaller mk2 utilities including crafting cost curves and fueling time calculators.",
  },
];

function linkCard(item) {
  return (
    `<a class="link-card" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">` +
    `<div class="link-card-head"><strong>${esc(item.name)}</strong>` +
    (item.badge ? `<span class="link-badge">${esc(item.badge)}</span>` : "") +
    `<span class="link-arrow" aria-hidden="true">↗</span></div>` +
    `<p>${esc(item.desc)}</p></a>`
  );
}

export function linksView() {
  $("report").innerHTML =
    `<section class="links-section">` +
    `<div class="bar"><h2>Wasmegg (CarpetSage)</h2>` +
    `<a class="inventory-link" href="https://wasmegg-carpet.netlify.app/" target="_blank" rel="noopener noreferrer">Open Wasmegg index ↗</a></div>` +
    `<p class="links-intro">Originally built by <strong>mk2</strong>, Wasmegg became the foundational suite of Egg, Inc. community tools. After mk2 stepped back and game updates broke the original site, <strong>CarpetSage</strong> forked and revived the project—keeping it up to date with new ships, contracts, and Path of Virtue tools.</p>` +
    `<div class="links-grid links-grid-wasmegg">${WASMEGG_TOOLS.map(linkCard).join("")}</div>` +
    `</section>` +
    `<section class="links-section">` +
    `<div class="bar"><h2>Communities</h2></div>` +
    `<div class="links-grid">${COMMUNITIES.map(linkCard).join("")}</div>` +
    `</section>` +
    `<section class="links-section">` +
    `<div class="bar"><h2>Wiki &amp; resources</h2></div>` +
    `<div class="links-grid">${RESOURCES.map(linkCard).join("")}</div>` +
    `</section>`;
}
