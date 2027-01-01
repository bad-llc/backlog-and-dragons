import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, check } from "../deck.mjs";
import { forge } from "../src/cards.mjs";
import { guildCards } from "../src/guild.mjs";
import { front, gallery } from "../src/render.mjs";
import { words } from "../src/words.mjs";

const input = JSON.parse(
  await readFile(new URL("../example.json", import.meta.url)),
);
const faces = (frame) => {
  const config = { front: "midnight", foil: "all", frame };
  const cards = forge(input, config);
  return (frame === "guild" ? guildCards(input, cards) : cards).map((c) =>
    front(c, config),
  );
};
const ids = (svg) => [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
const refs = (svg) => [...svg.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]);

test("cards inlined on one page never share a definition id", () => {
  const page = [...faces("classic"), ...faces("guild")];
  const all = page.flatMap(ids);
  assert.equal(new Set(all).size, all.length);
  for (const svg of page) {
    assert.ok(ids(svg).length >= 2);
    assert.deepEqual(new Set(refs(svg)), new Set(ids(svg)));
  }
  assert.deepEqual([...faces("classic"), ...faces("guild")], page);
});
test("repeat builds match and sealed editions verify in both frames", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "dragons-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const frame of ["classic", "guild"]) {
    const dir = join(root, frame);
    const receipt = await build("mint", input, dir, { frame, foil: "all" });
    assert.equal(await check(dir, receipt), "Verified " + frame);
    const svg = await readFile(join(dir, "QUEST-3.svg"), "utf8");
    assert.equal(svg, faces(frame)[2]);
  }
});
test("three rows and columns of real size cards fit A4 and US Letter", () => {
  const html = gallery([], "print", false);
  const margin = Number(html.match(/@page\{margin:([\d.]+)mm\}/)[1]);
  const [, columns, width] = html
    .match(/@media print\{.*repeat\((\d+),(\d+)mm\);gap:0;padding:0/)
    .map(Number);
  assert.deepEqual([columns, width], [3, 63]);
  const height = (width * 672) / 480;
  for (const [w, h] of [
    [210, 297],
    [215.9, 279.4],
  ]) {
    assert.ok(columns * width + 2 * margin <= w);
    // Half a millimeter spare, so rounding never pushes a row off the page.
    assert.ok(3 * height + 2 * margin + 0.5 <= h);
  }
});
test("keywords match whole words with their usual endings", () => {
  for (const [list, hits, misses] of [
    ["auth, authoriz*", "auth|AUTH_v2|re-auth|authorized", "author|authority"],
    ["log", "log|logs|logged|logging", "catalog|backlog|login|logic"],
    ["release", "release|releases|released|releasing", "prerelease"],
    ["retry", "retry|retries|retried|retrying", "entry"],
    ["tech debt", "tech debt|tech-debt|tech debts", "biotech debt"],
    ["migrat*", "migrate|migration|migrating", "immigration"],
  ]) {
    for (const text of hits.split("|"))
      assert.match("the " + text + ".", words(list));
    for (const text of misses.split("|"))
      assert.doesNotMatch("the " + text + ".", words(list));
  }
});
test("both frames pick themes from whole words", () => {
  const deck = (summary) => {
    const one = {
      issues: [
        { key: "QUEST-1", fields: { summary, issuetype: { name: "Task" } } },
      ],
    };
    const cards = forge(one);
    return [cards[0].power, guildCards(one, cards)[0].power];
  };
  const plain = deck("Plain words");
  assert.deepEqual(plain, ["Automation", "Rally"]);
  for (const summary of [
    "Thank the author",
    "Pick the latest prefix",
    "Update the catalog",
  ])
    assert.deepEqual(deck(summary), plain, summary);
  for (const [summary, classic, guild] of [
    ["Authentication tokens", "Access Denied", "Attest"],
    ["Unauthorized requests", "Access Denied", "Guard"],
    ["Notifications arrive twice", "On Call", "Sound the Watch"],
    ["Failing tests", "Close as Intended", "Trial"],
    ["Slower queries", "Timeout", "Seek"],
    ["Retries pile up", "Echo", "Repeat"],
  ])
    assert.deepEqual(deck(summary), [classic, guild], summary);
});
test("Blocker counts as top priority like Highest and Critical", () => {
  const ranks = (name) =>
    forge({
      issues: Array.from({ length: 60 }, (_, i) => ({
        key: "QUEST-" + (i + 1),
        fields: {
          summary: "Polish it",
          issuetype: { name: "Task" },
          ...(name && { priority: { name } }),
        },
      })),
    }).map((c) => c.rarity);
  assert.ok(ranks().includes("Common"));
  assert.deepEqual(ranks("Blocker"), ranks("Highest"));
  assert.deepEqual(ranks("Blocker"), ranks("Critical"));
  assert.deepEqual(ranks("Major"), ranks());
});
