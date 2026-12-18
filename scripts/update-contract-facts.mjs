// Rebuild contract metadata from a local wasmegg-carpet/egg archive checkout.
// Usage: node scripts/update-contract-facts.mjs /path/to/egg YYYY-MM-DD
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { decodeContract } from "../src/server/protocol.js";
const [sourceRoot, verifiedAt] = process.argv.slice(2);
if (!sourceRoot || !/^\d{4}-\d{2}-\d{2}$/.test(verifiedAt || ""))
  throw Error(
    "Provide an archive checkout and verification date (YYYY-MM-DD).",
  );
const cutoff = Date.parse(verifiedAt + "T23:59:59Z") / 1000;
const revision = execFileSync("git", ["-C", sourceRoot, "rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
const rows = JSON.parse(
  readFileSync(
    path.join(sourceRoot, "periodicals/data/contracts.json"),
    "utf8",
  ),
);
const contracts = rows
  .map((row) =>
    decodeContract(Uint8Array.from(Buffer.from(row.proto, "base64"))),
  )
  .filter((c) => c.identifier && (!c.startTime || c.startTime <= cutoff))
  .sort(
    (a, b) =>
      a.identifier.localeCompare(b.identifier) || a.startTime - b.startTime,
  );
if (!contracts.length)
  throw Error(
    "The archive yielded no released contracts; existing facts were preserved.",
  );
writeFileSync(
  "src/data/contract-facts.json",
  JSON.stringify(contracts, null, 2) + "\n",
);
writeFileSync(
  "src/data/contract-facts-source.json",
  JSON.stringify(
    { source: "https://github.com/wasmegg-carpet/egg", revision, verifiedAt },
    null,
    2,
  ) + "\n",
);
console.log(`Wrote ${contracts.length} contract definitions from ${revision}.`);
