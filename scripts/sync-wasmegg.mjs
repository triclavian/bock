import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { decodeCustomEgg, wire, first, str } from "../src/server/protocol.js";
import { updateContracts } from "./update-contract-facts.mjs";
import { updateProphecyTarget } from "./update-prophecy-target.mjs";

const read = (file) => JSON.parse(readFileSync(file, "utf8"));

export function iconSource(bytes) {
  const source = wire(bytes)[7]?.[0];
  if (!(source instanceof Uint8Array))
    throw Error("Invalid Auxbrain icon source");
  const icon = wire(source);
  const url = str(icon, 4),
    digest = str(icon, 5);
  if (
    !/^https:\/\/www\.auxbrain\.com\/dlc\/eggs\/[a-zA-Z0-9_-]+\.png$/.test(
      url,
    ) ||
    !/^[a-f0-9]{64}$/.test(digest)
  )
    throw Error("Invalid Auxbrain icon source");
  return { url, digest };
}

export function resizeIcon(data, digest) {
  if (
    createHash("sha256").update(data).digest("hex") !== digest ||
    data.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a"
  )
    throw Error("Invalid PNG or checksum");
  return execFileSync(
    "convert",
    ["png:-", "-resize", "256x256>", "-strip", "-quality", "85", "webp:-"],
    { input: data, timeout: 15000 },
  ).toString("base64");
}

async function downloadIcon({ url, digest }) {
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Error("Icon download failed");
  return resizeIcon(Buffer.from(await response.arrayBuffer()), digest);
}

export async function mergeEggs(
  rows,
  existing,
  assets,
  download = downloadIcon,
) {
  const eggs = new Map(existing.map((e) => [e.id, e]));
  const icons = { ...assets };
  const seen = new Set();
  for (const row of rows) {
    const bytes = Buffer.from(row, "base64");
    const { identifier: id, name, buffs } = decodeCustomEgg(bytes);
    if (
      !/^[a-z0-9_-]+$/.test(id) ||
      !name.trim() ||
      seen.has(id) ||
      buffs.length !== 4 ||
      !buffs.every(
        (b) =>
          Number.isInteger(b.dimension) &&
          b.dimension >= 1 &&
          b.dimension <= 9 &&
          Number.isFinite(b.value) &&
          b.value > 0,
      )
    )
      throw Error("Invalid or duplicate custom egg");
    seen.add(id);
    const key = "egg_" + id.replaceAll(/[-_]/g, "") + ".webp";
    if (!eggs.has(id) && icons[key]) throw Error("Duplicate icon name");
    if (!icons[key]) icons[key] = await download(iconSource(bytes));
    const label =
      eggs.get(id)?.name ??
      name.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
    eggs.set(id, { id, name: label, buffs });
  }
  if (!rows.length || existing.some((e) => !seen.has(e.id)))
    throw Error("Incomplete custom egg archive");
  return { eggs: [...eggs.values()], icons };
}

export function seasonGrades(entries) {
  return Object.fromEntries(
    entries.map((bytes) => {
      const grade = wire(bytes);
      return [
        first(grade, 1),
        (grade[2] || []).map((entry) => {
          const g = wire(entry);
          return {
            score: first(g, 1),
            rewardType: first(g, 3),
            rewardAmount: first(g, 5),
            rewardSubType: str(g, 4),
          };
        }),
      ];
    }),
  );
}

export function mergeSeasons(rows, existing, cutoff) {
  const seasons = [];
  const seen = new Set();
  for (const row of rows) {
    if (!row?.id) continue;
    const m = wire(Buffer.from(row.proto, "base64"));
    const id = str(m, 1);
    const name = str(m, 3);
    const start = first(m, 4);
    if (
      !id ||
      id !== row.id ||
      !/^[a-z0-9_-]+$/.test(id) ||
      !name.trim() ||
      !Number.isFinite(start) ||
      seen.has(id)
    )
      throw Error("Invalid or duplicate contract season");
    if (start > cutoff) continue;
    seen.add(id);
    const grades = seasonGrades(m[2] || []);
    seasons.push({ id, name, start, grades });
  }
  if (!seasons.length || existing.some((s) => !seen.has(s.id)))
    throw Error("Incomplete contract season archive");
  return seasons;
}

async function syncArchive(directory, revision, cutoff = Date.now() / 1000) {
  const farm = "src/data/farm-facts.json",
    assets = "src/data/assets.json",
    seasonFile = "src/data/season-facts.json";
  const facts = read(farm);
  const { eggs, icons } = await mergeEggs(
    read(directory + "/customeggs.json"),
    facts.customEggs,
    read(assets),
  );
  const contractRows = read(directory + "/contracts.json");
  const seasonRows = read(directory + "/contractseasons.json");
  updateContracts(contractRows, revision, cutoff);
  const seasons = mergeSeasons(seasonRows, read(seasonFile), cutoff);
  updateProphecyTarget(contractRows, seasonRows, cutoff);
  facts.customEggs = eggs;
  for (const [file, data] of [
    [farm, facts],
    [assets, icons],
    [seasonFile, seasons],
  ]) {
    const original = readFileSync(file, "utf8");
    if (JSON.stringify(data) !== original.trim())
      writeFileSync(
        file,
        JSON.stringify(data) + (original.endsWith("\n") ? "\n" : ""),
      );
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await syncArchive(...process.argv.slice(2, 4));
