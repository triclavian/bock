import { execFileSync } from "node:child_process";
import { readFileSync, appendFileSync, statSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

export function snapshot(ref) {
  const load = (name) => {
    const path = "src/data/" + name + ".json";
    return JSON.parse(
      ref
        ? execFileSync("git", ["show", ref + ":" + path], {
            maxBuffer: 16000000,
          })
        : readFileSync(path),
    );
  };
  return {
    contracts: load("contract-facts"),
    eggs: load("farm-facts").customEggs,
    assets: load("assets"),
    seasons: load("season-facts"),
    prophecy: load("completion-facts").prophecy,
  };
}

// Keep archive labels on a single line and out of Markdown links and mentions.
const label = (s) =>
  s
    .replace(/[^\p{L}\p{N} '&!.,:()‐–—’-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 90);

function diffContracts(beforeContracts, afterContracts) {
  // Match exact releases first. Several legacy runs can share an ID and date.
  const key = (c) => JSON.stringify([c.identifier, c.startTime]);
  const releases = new Map();
  for (const c of beforeContracts) {
    if (!releases.has(key(c))) releases.set(key(c), []);
    releases.get(key(c)).push(c);
  }
  const added = [];
  const updated = [];
  const pending = afterContracts.filter((c) => {
    const group = releases.get(key(c));
    const i = group?.findIndex((old) => isDeepStrictEqual(old, c)) ?? -1;
    if (i < 0) return true;
    group.splice(i, 1);
    return false;
  });
  for (const c of pending) {
    if (releases.get(key(c))?.pop()) updated.push(c);
    else added.push(c);
  }
  const dropped = [...releases.values()].flat();
  return { added, updated, dropped };
}

export function describeSync(before, after) {
  const changes = [];
  const add = (title, details = "") => changes.push({ title, details });
  const oldEggs = new Map(before.eggs.map((e) => [e.id, e]));
  const names = new Map();
  for (const egg of after.eggs) {
    const name = label(egg.name) || label(egg.id);
    names.set(egg.id, name);
    const old = oldEggs.get(egg.id);
    const icon = "egg_" + egg.id.replaceAll(/[-_]/g, "") + ".png";
    if (!old) add("Add " + name + " egg");
    else {
      if (!isDeepStrictEqual(old.buffs, egg.buffs))
        add("Update " + name + " buffs");
      if (before.assets[icon] !== after.assets[icon])
        add("Update " + name + " icon");
    }
  }
  const { added, updated } = diffContracts(before.contracts, after.contracts);
  for (const [action, list] of [
    ["Add", added],
    ["Update", updated],
  ]) {
    for (const c of list) {
      const egg = names.get(c.customEggId) || label(c.customEggId || "");
      const title =
        action +
        " " +
        (label(c.name) || label(c.identifier)) +
        " contract" +
        (egg ? " (" + egg + ")" : "");
      const date = c.startTime
        ? new Date(c.startTime * 1000).toISOString().slice(0, 10)
        : "";
      const details = [
        date,
        c.gradeSpecs.length
          ? c.gradeSpecs.length +
            (c.gradeSpecs.length === 1 ? " grade" : " grades")
          : "shared goals",
      ].filter(Boolean);
      add(title, details.join(", "));
    }
  }
  const oldSeasons = new Map((before.seasons || []).map((s) => [s.id, s]));
  for (const s of after.seasons || []) {
    const old = oldSeasons.get(s.id);
    const name = label(s.name) || label(s.id);
    if (!old) add("Add " + name + " season");
    else if (!isDeepStrictEqual(old, s)) add("Update " + name + " season");
  }
  if (
    before.prophecy &&
    after.prophecy &&
    (!isDeepStrictEqual(before.prophecy.contracts, after.prophecy.contracts) ||
      !isDeepStrictEqual(before.prophecy.seasons, after.prophecy.seasons))
  ) {
    const sum = (p) =>
      (p.contracts || []).reduce((n, c) => n + c.amount, 0) +
      (p.seasons || []).reduce((n, s) => n + s.amount, 0);
    const delta = sum(after.prophecy) - sum(before.prophecy);
    add(
      "Update prophecy target" +
        (delta > 0
          ? " (+" + delta + " PE)"
          : delta < 0
            ? " (" + delta + " PE)"
            : ""),
    );
  }
  const lines = changes.map((c) =>
    c.details ? c.title + " — " + c.details : c.title,
  );
  const first = changes[0]?.title;
  return {
    title: first
      ? first +
        (changes.length > 1 ? " and " + (changes.length - 1) + " more" : "")
      : "Refresh game data formatting",
    body: lines.length
      ? lines.map((line) => "- " + line).join("\n")
      : "No egg, contract, or season values changed.",
  };
}

export function assessAutoMerge(
  before,
  after,
  {
    bundleBytes = null,
    maxBundleBytes = 9_500_000,
    maxIconBase64 = 25_000,
    maxAddedContracts = 5,
    maxAddedEggs = 2,
    maxAddedSeasons = 1,
  } = {},
) {
  const reasons = [];
  const oldEggs = new Map(before.eggs.map((e) => [e.id, e]));
  const newEggs = new Map(after.eggs.map((e) => [e.id, e]));
  for (const [id, old] of oldEggs) {
    const cur = newEggs.get(id);
    if (!cur) reasons.push("Dropped custom egg " + label(id));
    else if (!isDeepStrictEqual(old, cur))
      reasons.push("Modified existing custom egg " + label(old.name || id));
  }
  const addedEggs = after.eggs.filter((e) => !oldEggs.has(e.id));
  if (addedEggs.length > maxAddedEggs)
    reasons.push(
      `Added ${addedEggs.length} custom eggs (limit ${maxAddedEggs})`,
    );
  for (const [key, value] of Object.entries(before.assets)) {
    if (after.assets[key] !== value)
      reasons.push("Modified or dropped existing asset " + label(key));
  }
  for (const [key, value] of Object.entries(after.assets)) {
    if (!(key in before.assets) && String(value).length > maxIconBase64)
      reasons.push("New asset exceeds size cap: " + label(key));
  }
  const { added, updated, dropped } = diffContracts(
    before.contracts,
    after.contracts,
  );
  if (updated.length)
    reasons.push(`Modified ${updated.length} existing contract release(s)`);
  if (dropped.length)
    reasons.push(`Dropped ${dropped.length} existing contract release(s)`);
  if (added.length > maxAddedContracts)
    reasons.push(
      `Added ${added.length} contracts (limit ${maxAddedContracts})`,
    );
  const oldSeasons = new Map((before.seasons || []).map((s) => [s.id, s]));
  const newSeasons = new Map((after.seasons || []).map((s) => [s.id, s]));
  for (const [id, old] of oldSeasons) {
    const cur = newSeasons.get(id);
    if (!cur || !isDeepStrictEqual(old, cur))
      reasons.push("Modified or dropped existing season " + label(id));
  }
  const addedSeasons = (after.seasons || []).filter(
    (s) => !oldSeasons.has(s.id),
  );
  if (addedSeasons.length > maxAddedSeasons)
    reasons.push(
      `Added ${addedSeasons.length} seasons (limit ${maxAddedSeasons})`,
    );
  if (before.prophecy && after.prophecy) {
    if (
      before.prophecy.trophies !== after.prophecy.trophies ||
      before.prophecy.calendar !== after.prophecy.calendar
    )
      reasons.push("Modified static prophecy egg counts");
    for (const [kind, limit] of [
      ["contracts", maxAddedContracts],
      ["seasons", maxAddedSeasons],
    ]) {
      const oldMap = new Map(
        (before.prophecy[kind] || []).map((x) => [x.id, x]),
      );
      const newMap = new Map(
        (after.prophecy[kind] || []).map((x) => [x.id, x]),
      );
      for (const [id, old] of oldMap) {
        const cur = newMap.get(id);
        if (!cur || !isDeepStrictEqual(old, cur))
          reasons.push(
            `Modified or dropped prophecy ${kind} entry ${label(id)}`,
          );
      }
      const addedCount = (after.prophecy[kind] || []).filter(
        (x) => !oldMap.has(x.id),
      ).length;
      if (addedCount > limit)
        reasons.push(
          `Added ${addedCount} prophecy ${kind} entries (limit ${limit})`,
        );
    }
  }
  if (bundleBytes != null && bundleBytes > maxBundleBytes)
    reasons.push(
      `Worker bundle size ${bundleBytes} exceeds cap ${maxBundleBytes}`,
    );
  return { safe: reasons.length === 0, reasons };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const before = snapshot("HEAD");
  const after = snapshot();
  const { title, body } = describeSync(before, after);
  let bundleBytes = null;
  try {
    bundleBytes = statSync("dist/server/index.js").size;
  } catch {
    // Bundle may not be built when run standalone.
  }
  const { safe, reasons } = assessAutoMerge(before, after, { bundleBytes });
  const reviewNote = safe
    ? ""
    : "\n\nManual review required:\n" + reasons.map((r) => "- " + r).join("\n");
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    "title=" +
      title +
      "\nauto_merge=" +
      safe +
      "\nbody<<END_CHANGES\n" +
      body +
      reviewNote +
      "\nEND_CHANGES\n",
  );
}
