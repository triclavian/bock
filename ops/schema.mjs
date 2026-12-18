import { readdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { database } from "./cloudflare.mjs";
const { query } = await database(true);
await query(
  "CREATE TABLE IF NOT EXISTS bock_migrations (name TEXT PRIMARY KEY, checksum TEXT NOT NULL)",
);
const applied = new Map(
  (await query("SELECT * FROM bock_migrations")).map((x) => [
    x.name,
    x.checksum,
  ]),
);
for (const name of readdirSync("drizzle")
  .filter((n) => n.endsWith(".sql"))
  .sort()) {
  if (!/^\d+_[a-z0-9_]+\.sql$/.test(name))
    throw Error("Unexpected migration name");
  const sql = readFileSync("drizzle/" + name, "utf8");
  const checksum = createHash("sha256").update(sql).digest("hex");
  if (applied.has(name)) {
    if (applied.get(name) !== checksum)
      throw Error("Changed migration " + name);
    continue;
  }
  console.log("Applying", name);
  await query(
    sql.replaceAll("--> statement-breakpoint", "").trim().replace(/;?$/, ";") +
      "\nINSERT INTO bock_migrations VALUES ('" +
      name +
      "','" +
      checksum +
      "');",
  );
}
if ((await query("PRAGMA foreign_key_check")).length)
  throw Error("Check D1 foreign keys");
console.log("Schema ready");
