// Rebuild the released PE target from wasmegg-carpet/egg's public protobuf archive.
// Usage: node scripts/update-prophecy-target.mjs /absolute/path/to/egg 2026-10-24
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { wire, first, str } from "../src/server/protocol.js";

const decode = (proto) => wire(new Uint8Array(Buffer.from(proto, "base64")));
const reward = (goals) =>
  goals.reduce((n, bytes) => {
    const g = wire(bytes);
    return n + (first(g, 3) === 4 ? Math.max(0, Math.round(first(g, 5))) : 0);
  }, 0);

export function buildProphecyTarget(
  contractRows,
  seasonRows,
  previous,
  cutoff,
) {
  const contracts = new Map();
  for (const entry of contractRows) {
    const m = decode(entry.proto),
      id = str(m, 1),
      start = first(m, 17);
    if (!id || start > cutoff) continue;
    const amount = Math.max(
      reward(m[3] || []),
      ...(m[16] || []).map((z) => reward(wire(z)[1] || [])),
      ...(m[20] || []).map((z) => reward(wire(z)[2] || [])),
    );
    const prev = contracts.get(id),
      released = Math.min(
        prev?.released ?? Infinity,
        amount ? start : Infinity,
      );
    if (!prev || start >= prev.latest)
      contracts.set(id, { id, released, latest: start, amount });
    else prev.released = released;
  }
  const seasons = new Map();
  for (const entry of seasonRows) {
    if (!entry?.proto) continue;
    const m = decode(entry.proto),
      id = str(m, 1),
      released = first(m, 4),
      amount = Math.max(
        0,
        ...(m[2] || []).map((z) => reward(wire(z)[2] || [])),
      );
    if (id && amount && released <= cutoff)
      seasons.set(id, { id, released, amount });
  }
  const nextContracts = [...contracts.values()]
    .filter((c) => c.amount > 0)
    .map(({ id, released, amount }) => ({ id, released, amount }));
  const nextSeasons = [...seasons.values()];
  if (previous) {
    const contractIds = new Set(nextContracts.map((c) => c.id));
    const seasonIds = new Set(nextSeasons.map((s) => s.id));
    if (
      (previous.contracts || []).some((c) => !contractIds.has(c.id)) ||
      (previous.seasons || []).some((s) => !seasonIds.has(s.id))
    )
      throw Error("Archive would drop previously released prophecy targets");
  }
  if (!nextContracts.length) throw Error("No prophecy contracts");
  return { contracts: nextContracts, seasons: nextSeasons };
}

export function updateProphecyTarget(contractRows, seasonRows, cutoff) {
  const file = "src/data/completion-facts.json",
    facts = JSON.parse(fs.readFileSync(file, "utf8")),
    before = facts.prophecy || {};
  const next = buildProphecyTarget(contractRows, seasonRows, before, cutoff);
  if (
    JSON.stringify(before.contracts) === JSON.stringify(next.contracts) &&
    JSON.stringify(before.seasons) === JSON.stringify(next.seasons)
  )
    return false;
  const verifiedAt = new Date(cutoff * 1000).toISOString().slice(0, 10);
  facts.version = 2;
  facts.prophecy = {
    verifiedAt,
    trophies: before.trophies ?? 40,
    calendar: before.calendar ?? 24,
    contracts: next.contracts,
    seasons: next.seasons,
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
      trophies: facts.prophecy.trophies,
      calendar: facts.prophecy.calendar,
      seasons: seasonPE,
      total:
        contractPE +
        seasonPE +
        facts.prophecy.trophies +
        facts.prophecy.calendar,
    }),
  );
  return true;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [sourceRoot, verifiedAt] = process.argv.slice(2);
  if (!sourceRoot || !/^\d{4}-\d{2}-\d{2}$/.test(verifiedAt || ""))
    throw Error(
      "Provide the public source checkout and verification date (YYYY-MM-DD).",
    );
  const cutoff = Date.parse(verifiedAt + "T23:59:59Z") / 1000;
  const contractRows = JSON.parse(
    fs.readFileSync(path.join(sourceRoot, "periodicals/data/contracts.json")),
  );
  const seasonRows = JSON.parse(
    fs.readFileSync(
      path.join(sourceRoot, "periodicals/data/contractseasons.json"),
    ),
  );
  updateProphecyTarget(contractRows, seasonRows, cutoff);
}
