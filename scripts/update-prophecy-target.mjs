// Rebuild the released PE target from wasmegg-carpet/egg's public protobuf archive.
// Usage: node scripts/update-prophecy-target.mjs /absolute/path/to/egg 2026-10-24
import fs from "node:fs";
import path from "node:path";
import { wire, first, str } from "../src/server/protocol.js";
const [sourceRoot, verifiedAt] = process.argv.slice(2);
if (!sourceRoot || !/^\d{4}-\d{2}-\d{2}$/.test(verifiedAt || ""))
  throw Error(
    "Provide the public source checkout and verification date (YYYY-MM-DD).",
  );
const cutoff = Date.parse(verifiedAt + "T23:59:59Z") / 1000;
const decode = (proto) => wire(new Uint8Array(Buffer.from(proto, "base64")));
const reward = (goals) =>
  goals.reduce((n, bytes) => {
    const g = wire(bytes);
    return n + (first(g, 3) === 4 ? Math.max(0, Math.round(first(g, 5))) : 0);
  }, 0);
const contracts = new Map();
for (const entry of JSON.parse(
  fs.readFileSync(path.join(sourceRoot, "periodicals/data/contracts.json")),
)) {
  const m = decode(entry.proto),
    id = str(m, 1),
    start = first(m, 17);
  if (!id || start > cutoff) continue;
  const amount = Math.max(
    reward(m[3] || []),
    ...(m[16] || []).map((z) => reward(wire(z)[1] || [])),
    ...(m[20] || []).map((z) => reward(wire(z)[2] || [])),
  );
  const previous = contracts.get(id),
    released = Math.min(
      previous?.released ?? Infinity,
      amount ? start : Infinity,
    );
  if (!previous || start >= previous.latest)
    contracts.set(id, { id, released, latest: start, amount });
  else previous.released = released;
}
const seasons = new Map();
for (const entry of JSON.parse(
  fs.readFileSync(
    path.join(sourceRoot, "periodicals/data/contractseasons.json"),
  ),
)) {
  const m = decode(entry.proto),
    id = str(m, 1),
    released = first(m, 4),
    amount = Math.max(0, ...(m[2] || []).map((z) => reward(wire(z)[2] || [])));
  if (id && amount) seasons.set(id, { id, released, amount });
}
const file = "src/data/completion-facts.json",
  facts = JSON.parse(fs.readFileSync(file, "utf8"));
facts.version = 2;
facts.prophecy = {
  verifiedAt,
  trophies: 40,
  calendar: 24,
  contracts: [...contracts.values()]
    .filter((c) => c.amount > 0)
    .map(({ id, released, amount }) => ({ id, released, amount })),
  seasons: [...seasons.values()],
};
fs.writeFileSync(file, JSON.stringify(facts, null, 2) + "\n");
const contractPE = facts.prophecy.contracts
    .filter((c) => c.released <= cutoff)
    .reduce((n, c) => n + c.amount, 0),
  seasonPE = facts.prophecy.seasons
    .filter((c) => c.released <= cutoff)
    .reduce((n, c) => n + c.amount, 0);
console.log(
  JSON.stringify({
    verifiedAt,
    contracts: contractPE,
    trophies: 40,
    calendar: 24,
    seasons: seasonPE,
    total: contractPE + seasonPE + 64,
  }),
);
