// Prefer canonical topic pages, article IDs and Reddit permalinks over
// temporary charts, search results, or player-specific tool URLs.
const wasmegg = (tool, name) => [
  "wasmegg · " + name,
  `https://wasmegg-carpet.netlify.app/${tool}/`,
];
const wiki = (slug, name) => [
  "Wiki · " + name,
  `https://egg-inc.fandom.com/wiki/${slug}`,
];
const thread = (id, name) => [
  "r/EggsInc · " + name,
  `https://www.reddit.com/r/EggsInc/comments/${id}/`,
];
const article = (slug, name) => [
  "Auxbrain · " + name,
  `https://medium.com/@kevin_67107/${slug}`,
];
const help = (slug, name) => [
  "Auxbrain · " + name,
  `https://auxbrain.freshdesk.com/support/solutions/articles/${slug}`,
];

const beginners = thread("yibdpf", "Early farm strategy");
const prestige = wiki("Prestige", "Prestige");
const methods = thread("1lnkxgz", "Prestige methods compared");
const assistant = wasmegg("smart-assistant", "Smart Assistant");
const sandbox = wasmegg("artifact-sandbox", "Artifact Sandbox");
const artifacts = wasmegg("artifact-explorer", "Artifact Explorer");
const missions = wasmegg("mission-list", "Mission stats");
const rockets = wasmegg("rockets-tracker", "Rockets Tracker");
const virtue = wasmegg("virtue-companion", "Virtue Companion");
export const ascension = wasmegg("ascension-planner", "Ascension Planner");
const coop = ["wasmegg · Co-op Tracker", "https://eicoop-carpet.netlify.app/"];
const enlightenment = wiki("Enlightenment_Egg", "Enlightenment Egg");
const ge = [
  "Royal Physique · Golden Egg costs",
  "https://royalphysique.net/eggs/",
];
const prestigeEvents = help(
  "47001170221-why-didn-t-i-get-my-2x-3x-prestige-",
  "Prestige event timing",
);
const teamwork = article(
  "changes-to-cs-4ff41a7ed1e4",
  "AA and AAA scoring changes",
);

export const reading = {
  "progression-roadmap": [beginners, prestige, wiki("Trophies", "Trophies")],
  "home-farm": [
    beginners,
    help(
      "47001170230-my-farm-is-fully-maxed-and-i-can-t-upgrade-my-egg-what-should-i-do-",
      "When progress stalls",
    ),
  ],
  "epic-research": [ge, wasmegg("researches", "Research data")],
  "golden-eggs": [wiki("Golden_Eggs", "Golden Eggs"), ge],
  events: [wasmegg("events", "Events calendar"), prestigeEvents],
  "earnings-bonus": [assistant, wiki("Egg_of_Prophecy", "Eggs of Prophecy")],
  "soul-eggs": [
    help("47001170231-my-soul-egg-counter-is-frozen-", "Soul Egg growth"),
    prestige,
  ],
  "when-to-prestige": [prestige, methods],
  "prestige-preload": [methods, assistant],
  "prestige-multistige": [methods, prestige],
  "prestige-lunarstige": [methods, assistant],
  ships: [rockets, wiki("Spaceships", "Spaceships")],
  "ship-loot": [artifacts, missions],
  "fuel-tank": [wasmegg("mission-planner", "Mission Planner"), missions],
  artifacts: [artifacts, sandbox],
  "legendary-luck": [artifacts, missions],
  stones: [sandbox, wiki("Stones", "Stones")],
  crafting: [
    article(
      "how-artifact-rarity-is-determined-6e9c1c772a08",
      "Artifact rarity",
    ),
    wasmegg("consumption-sheet", "Consumption outcomes"),
  ],
  colleggtibles: [sandbox, wasmegg("past-contracts", "Past contracts")],
  "contracts-basics": [wiki("Contracts", "Contracts"), coop],
  "coop-etiquette": [
    help(
      "47001170228-how-do-i-report-my-final-totals-on-a-contract-farm-",
      "Final check-ins",
    ),
    thread("1ehb7p1", "Co-op etiquette"),
  ],
  "contracts-score": [
    article(
      "how-contract-points-cs-are-calculated-20ccadf1635e",
      "How CS works",
    ),
    teamwork,
  ],
  "contract-delivery": [coop, teamwork],
  "pov-basics": [
    article("eggs-of-virtue-2823d4ee7014", "Eggs of Virtue"),
    thread("1nk3wu6", "Virtue starter guide"),
  ],
  "pov-shifts": [ascension, wiki("Path_of_Virtue", "Path of Virtue")],
  "pov-routes": [
    thread("1o1eu4d", "Squid’s seven-shift opening"),
    thread("1qu4zju", "Squid’s second ascent"),
    thread("1wjxcax", "Laser’s 50 TE route"),
    ascension,
    virtue,
    sandbox,
  ],
  trophies: [
    wiki("Trophies", "Trophy requirements"),
    thread("1m8e72x", "Diamond trophy order and boosts"),
  ],
  "enlightenment-basics": [
    enlightenment,
    wasmegg("enlightenment", "Enlightenment Companion"),
  ],
  "enlightenment-diamond": [
    wasmegg("enl-planner", "Enlightenment Planner"),
    thread("1rhaofm", "EB and artifact chart"),
    enlightenment,
  ],
  "common-mistakes": [
    beginners,
    [
      "Auxbrain · Game FAQs",
      "https://auxbrain.freshdesk.com/support/solutions",
    ],
  ],
  glossary: [
    wiki("Order_of_Magnitude", "Number suffixes"),
    thread("1mgqcxj", "Community acronyms"),
  ],
};
