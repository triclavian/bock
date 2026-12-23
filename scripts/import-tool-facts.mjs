// Run against a public wasmegg-carpet/egg checkout. No account inputs.
import { readFileSync, writeFileSync } from "node:fs";
import { wire, str, first } from "../src/server/protocol.js";
const read = (path) =>
  JSON.parse(readFileSync(process.argv[2] + "/" + path, "utf8"));
const save = (name, value) =>
  writeFileSync("src/data/" + name + ".json", JSON.stringify(value) + "\n");
const seasons = read("periodicals/data/contractseasons.json")
  .filter((x) => x.id)
  .map(({ proto }) => {
    const m = wire(Buffer.from(proto, "base64"));
    return {
      id: str(m, 1),
      name: str(m, 3),
      start: first(m, 4),
      grades: Object.fromEntries(
        m[2].map((bytes) => {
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
      ),
    };
  });
save("season-facts", seasons);
const key = (x) => [x.afx_id, x.afx_level, x.afx_rarity].join(":");
const amounts = (entries) =>
  Object.fromEntries(entries.map((x) => [x.reward_type, x.reward_amount]));
save(
  "consumption-facts",
  Object.fromEntries(
    read("wasmegg/_common/consumption/consumption-data.json").map((x) => [
      key(x.item),
      {
        ...(x.demotion_gold != null && { demote: x.demotion_gold }),
        ...(x.full_consumption.length && {
          direct: amounts(x.raw_rewards),
          full: amounts(x.full_consumption),
          products: Object.fromEntries(
            x.product_rewards.map((p) => [key(p), p.expected_count]),
          ),
        }),
      },
    ]),
  ),
);
