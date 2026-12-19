// Small viewBoxes keep labels readable when the grid wraps on phones.
// All labels and paths are fixed guide content.
function figure(width, height, label, drawing) {
  return `<svg width="100%" style="max-width:${width}px" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}" font-family="system-ui, sans-serif" text-anchor="middle" font-size="12" fill="#0f172a">${drawing}</svg>`;
}

function card(title, value, note, color = "var(--ink)", graphic = "") {
  const h = graphic ? 112 : 80;
  return figure(
    180,
    h,
    [title, value, note].join(". "),
    `<rect x="1" y="1" width="178" height="${h - 2}" rx="9" fill="#f8fafc" stroke="#dbe3ee"/>
    <text x="90" y="22" font-weight="650">${title}</text>
    ${graphic}
    <text x="90" y="${h - 33}" font-size="14" font-weight="750" fill="${color}">${value}</text>
    <text x="90" y="${h - 13}" fill="#475569">${note}</text>`,
  );
}

function sockets(count) {
  return [66, 90, 114]
    .map((x, i) =>
      i < count
        ? `<path transform="translate(${x} 45)" d="M0 -10L8 0 0 10 -8 0Z" fill="#67e8f9" stroke="#155e75" stroke-width="1.5"/>`
        : `<circle cx="${x}" cy="45" r="8" fill="none" stroke="#64748b" stroke-dasharray="3 2"/>`,
    )
    .join("");
}

const active = "var(--green)";
const partial = "var(--gold)";
const blocked = "var(--red)";

function strip(label, content) {
  return figure(336, 68, label, content);
}

export const diagrams = {
  rules: [
    card("Egg value", "$0.0000001", "EB matters most"),
    card("Boosts", "Disabled", "Rely on hatcheries", blocked),
    card("Artifacts", "Need Clarity", "Light of Eggendil works"),
  ],
  clarity: [
    card("No Clarity", "0% · Off", "Empty sockets", blocked, sockets(0)),
    card("1 × T3", "50%", "Half strength", partial, sockets(1)),
    card("2 × T3", "100%", "Normal strength", active, sockets(2)),
    card("3 × T3", "150%", "Above normal", active, sockets(3)),
  ],
  mixed: [
    card("1 T3 Clarity + 2 Life", "50% strength", "Chalice + Life", partial),
    card("3 Life alone", "0% · Off", "No Clarity in Chalice", blocked),
  ],
  runs: [
    card("1 · Platinum", "1B chickens", "1–2 weeks · +11 PE"),
    card("2 · Diamond", "10B chickens", "50–70 days · +10 PE"),
  ],
  capacity: [
    strip(
      "Four Chicken Universes start at 7.56B before P.E.G.G., a Gusset and Wormhole Dampening. The gap to 10B is 2.44B.",
      `<text x="127" y="16">4 Chicken Universes</text>
      <text x="294" y="16">Gap to 10B</text>
      <rect y="24" width="336" height="34" rx="6" fill="#fde68a"/>
      <path d="M254 24V58H6Q0 58 0 52V30Q0 24 6 24Z" fill="#cbd5e1"/>
      <text x="127" y="46" font-weight="700">7.56B</text>
      <text x="295" y="46" font-weight="700">2.44B</text>`,
    ),
  ],
  phases: [
    strip(
      "Grow with Chalice and Life Stones. Buy research on sale. Add the Gusset near capacity.",
      `<rect y="6" width="336" height="29" rx="6" fill="var(--green-tint)"/>
      <rect y="6" width="263" height="29" rx="6" fill="var(--soft)"/>
      <text x="131" y="25" font-weight="650">Chalice + Life Stones</text>
      <text x="300" y="25" font-weight="650">Gusset</text>
      <path d="M45 31v12M130 31v12M215 31v12" stroke="var(--ink-soft)" stroke-width="3"/>
      <text x="131" y="59">Friday sales · Buy WD</text>
      <text x="300" y="59" fill="var(--green)">→ 10B</text>`,
    ),
  ],
  earnings: [
    card("Soul Eggs", "Linear", "2× SE = 2× EB", "var(--soul)"),
    card("Prophecy Eggs", "1.10ⁿ", "10 ≈ 2.6× · 50 ≈ 117×", "var(--gold)"),
    card("Truth Eggs", "1.01ⁿ at home", "EB + IHR", "var(--truth)"),
  ],
  anatomy: [
    strip(
      "T4L means tier four and legendary rarity. Tier sets base power. Rarity improves stats and adds sockets.",
      `<rect x="122" y="6" width="92" height="56" rx="10" fill="#f1f5f9"/>
      <path d="M94 31H130M206 31H244" stroke="#64748b" stroke-width="1.5"/>
      <text x="168" y="43" font-size="26" font-weight="800" fill="var(--ink)">T4<tspan fill="#92400e">L</tspan></text>
      <text x="48" y="22" font-weight="700">Tier 1–4</text><text x="48" y="50">Base power</text>
      <text x="288" y="22" font-weight="700">Rarity</text><text x="288" y="50">Stats + slots</text>`,
    ),
    strip(
      "Typical sockets by rarity. Common zero, rare one, epic two, legendary up to three. Check the actual artifact.",
      `<text x="42" y="19">Common</text><text x="125" y="19">Rare</text><text x="209" y="19">Epic</text><text x="292" y="19">Legendary</text>
      <text x="42" y="44">0</text><circle cx="125" cy="39" r="6" fill="#2563eb"/>
      <path d="M200 39h.1m18 0h.1" stroke="#7c3aed" stroke-width="12" stroke-linecap="round"/>
      <path d="M274 39h.1m18 0h.1m18 0h.1" stroke="#b45309" stroke-width="12" stroke-linecap="round"/>
      <text x="168" y="64" fill="#475569">Typical sockets · Check each artifact</text>`,
    ),
  ],
  stones: [
    card("Dilithium · Timer", "Equip → Start", "Then swap gear"),
    card("Life · Hatch rate", "Keep equipped", "Swap out → bonus ends"),
  ],
  sync: [
    card("Open contract", "Sync eggs", "Updates team total", active),
    card("Silos empty", "Farm pauses", "Refill before empty", partial),
    card("24h offline", "Zzz", "You can be kicked", blocked),
    card("Yellow scroll", "12h to sync", "Open for final credit", partial),
  ],
  virtue: [
    card("Shift · Change egg", "Keep farm", "Pay Soul Eggs"),
    card("Prestige · Restart", "Claim Truth Eggs", "Keep shift count"),
  ],
  lunar: [
    strip(
      "Lunar multistige. Close the app for 65–70 seconds, open, prestige and return to Universe. Opening early ends away earnings.",
      `<rect width="336" height="35" rx="6" fill="var(--accent-tint)"/>
      <rect width="180" height="35" rx="6" fill="var(--accent-hover)"/>
      <text x="90" y="22" fill="white" font-weight="650">Offline · 65–70s</text>
      <text x="258" y="22">Prestige → Universe</text>
      <text x="168" y="57"><tspan fill="var(--red)">●</tspan> Opening ends the away bonus</text>`,
    ),
  ],
  trophies: [
    strip(
      "Choose targets from Universe down to Edible. During a single boost, start low and move up after each Diamond.",
      `<rect width="336" height="30" rx="6" fill="var(--soft)"/>
      <text x="168" y="20" fill="var(--ink-soft)" font-weight="650">Pick targets · Universe → … → Edible</text>
      <rect x="1" y="37" width="334" height="30" rx="6" fill="var(--accent-tint)" stroke="var(--accent-hover)" stroke-dasharray="4 3"/>
      <text x="168" y="57" fill="var(--accent-hover)" font-weight="650">One Prism · Edible 10B → Superfood 10B → …</text>`,
    ),
  ],
};
