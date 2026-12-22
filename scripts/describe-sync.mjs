import { execFileSync } from "node:child_process";
import { readFileSync, appendFileSync } from "node:fs";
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
  };
}

// Keep archive labels on a single line and out of Markdown links and mentions.
const label = (s) =>
  s
    .replace(/[^\p{L}\p{N} '&!.,:()‐–—’-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 90);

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
  // Match exact releases first. Several legacy runs can share an ID and date.
  const key = (c) => JSON.stringify([c.identifier, c.startTime]);
  const releases = new Map();
  for (const c of before.contracts) {
    if (!releases.has(key(c))) releases.set(key(c), []);
    releases.get(key(c)).push(c);
  }
  const pending = after.contracts.filter((c) => {
    const group = releases.get(key(c));
    const i = group?.findIndex((old) => isDeepStrictEqual(old, c)) ?? -1;
    if (i < 0) return true;
    group.splice(i, 1);
    return false;
  });
  for (const c of pending) {
    const action = releases.get(key(c))?.pop() ? "Update" : "Add";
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
      : "No egg or contract values changed.",
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { title, body } = describeSync(snapshot("HEAD"), snapshot());
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    "title=" + title + "\nbody<<END_CHANGES\n" + body + "\nEND_CHANGES\n",
  );
}
