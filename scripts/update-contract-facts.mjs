// Usage: node scripts/update-contract-facts.mjs /path/to/egg YYYY-MM-DD
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { decodeContract } from "../src/server/protocol.js";

export function releasedContracts(rows, previous, cutoff) {
  const contracts = rows
    .map((row) => {
      const contract = decodeContract(Buffer.from(row.proto, "base64"));
      if (
        !contract.identifier ||
        contract.identifier !== row.id ||
        !contract.name ||
        !Number.isFinite(contract.startTime)
      )
        throw Error("Invalid contract record");
      return contract;
    })
    .filter((c) => c.startTime <= cutoff);
  // Reruns can share an identifier and old records can lack a start date.
  const counts = new Map();
  const key = (c) => JSON.stringify([c.identifier, c.startTime]);
  for (const c of contracts) counts.set(key(c), (counts.get(key(c)) ?? 0) + 1);
  for (const c of previous) {
    const n = counts.get(key(c));
    if (!n) throw Error("Archive would drop previously released contracts");
    counts.set(key(c), n - 1);
  }
  if (!contracts.length) throw Error("No released contracts");
  return contracts;
}

export function updateContracts(rows, revision, cutoff) {
  const file = "src/data/contract-facts.json";
  const before = JSON.parse(readFileSync(file, "utf8"));
  const contracts = releasedContracts(rows, before, cutoff);
  if (JSON.stringify(before) === JSON.stringify(contracts)) return;
  const verifiedAt = new Date(cutoff * 1000).toISOString().slice(0, 10);
  writeFileSync(file, JSON.stringify(contracts) + "\n");
  writeFileSync(
    "src/data/contract-facts-source.json",
    JSON.stringify(
      { source: "https://github.com/wasmegg-carpet/egg", revision, verifiedAt },
      null,
      2,
    ) + "\n",
  );
  console.log(`Contracts: ${before.length} → ${contracts.length}`);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [sourceRoot, verifiedAt] = process.argv.slice(2);
  if (!sourceRoot || !/^\d{4}-\d{2}-\d{2}$/.test(verifiedAt || ""))
    throw Error(
      "Provide an archive checkout and verification date (YYYY-MM-DD).",
    );
  const cutoff = Date.parse(verifiedAt + "T23:59:59Z") / 1000;
  const revision = execFileSync(
    "git",
    ["-C", sourceRoot, "rev-parse", "HEAD"],
    { encoding: "utf8" },
  ).trim();
  const rows = JSON.parse(
    readFileSync(
      path.join(sourceRoot, "periodicals/data/contracts.json"),
      "utf8",
    ),
  );
  updateContracts(rows, revision, cutoff);
}
