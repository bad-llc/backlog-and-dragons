import test from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { guildCards, cost } from "./src/guild.mjs";
import { forge } from "./src/cards.mjs";
import { jira } from "./src/jira.mjs";
import { prompt } from "./src/providers.mjs";
import { build, check } from "./deck.mjs";
const example = JSON.parse(await readFile("example.json"));
function deck(input) {
  return guildCards(input, forge(input, { redact: true }));
}
test("estimates drive cost and combat stats without treating missing points as zero", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 8, 13, null].map((n) => cost(n)),
    [1, 1, 2, 3, 4, 4, 5, 6, 2],
  );
  assert.deepEqual(
    [null, 14, 15, 45, 60, 100].map((n) => cost(n, true)),
    [4, 4, 5, 7, 8, 8],
  );
  const src = structuredClone(example);
  const low = deck(src);
  src.issues[1].fields.storyPoints = 8;
  const high = deck(src);
  assert.equal(high[1].mana, 5);
  assert.ok(high[1].hp > low[1].hp);
  assert.equal(high[0].points - low[0].points, 5);
  assert.equal(high[6].points, null);
});
test("nested stories inherit the epic, standalone cards are separate and cycles fail", () => {
  const src = structuredClone(example);
  src.issues.push({
    key: "QUEST-9",
    fields: { summary: "A separate board", issuetype: { name: "Epic" } },
  });
  const cards = deck(src);
  assert.equal(cards[0].points, 24);
  assert.equal(cards[0].measured, 6);
  assert.equal(cards[0].members, 7);
  assert.equal(cards[5].guild, cards[0].guild);
  assert.notEqual(cards.at(-1).guild, cards[0].guild);
  src.issues[1].fields.parent.key = "QUEST-6";
  assert.throws(() => deck(src), /Cycle/);
});
test("custom field is requested on Jira root and all child searches", async () => {
  const seen = [];
  const mock = async (url, o) => {
    seen.push(o.body ? JSON.parse(o.body).fields : url);
    return Response.json(
      seen.length === 1
        ? { key: "LAB-1", fields: { customfield_123: null } }
        : {
            issues:
              seen.length === 2
                ? [
                    {
                      key: "LAB-2",
                      fields: {
                        customfield_123: 5,
                        issuetype: { name: "Story" },
                      },
                    },
                  ]
                : [],
          },
    );
  };
  const env = {
    JIRA_URL: "https://tracker.invalid",
    JIRA_EMAIL: "tester",
    JIRA_TOKEN: "synthetic",
    JIRA_POINTS_FIELD: "customfield_123",
  };
  const { issues } = await jira("LAB-1", env, mock);
  assert.deepEqual(
    issues.map((x) => x.fields.storyPoints),
    [null, 5],
  );
  assert.equal(seen.length, 3);
  assert.ok(seen.every((v) => v.includes("customfield_123")));
  await assert.rejects(
    jira("LAB-1", { ...env, JIRA_POINTS_FIELD: "bad,field" }, mock),
    /custom field/,
  );
});
test("a sealed guild edition hides private text and keys even in art prompts", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "guild-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const target = join(dir, "demo");
  const src = structuredClone(example);
  src.issues[1].fields.summary = "Private Canary <test>";
  const receipt = await build("mint", src, target, {
    frame: "guild",
    redact: true,
  });
  assert.equal(await check(target, receipt), "Verified demo");
  const face = await readFile(join(target, "CARD-2.svg"), "utf8");
  assert.match(face, /3 SP/);
  assert.doesNotMatch(
    face + prompt(deck(src)[1]),
    /QUEST-|Private Canary|undefined/,
  );
});
