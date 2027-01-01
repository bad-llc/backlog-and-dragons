import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, check } from "../deck.mjs";
import { forge } from "../src/cards.mjs";
import { width } from "../src/frame.mjs";
import { cost, guildCards } from "../src/guild.mjs";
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
test("guild text stays on the card in fonts wider than Georgia", () => {
  // Widths Chromium measured in DejaVu Serif, in em.
  for (const [text, bold, measured] of [
    ["Guild bond.", true, 6.52],
    [" The first other card of this", false, 13.71],
    ["Awaken.", true, 4.64],
    [" When this falls, deal 1 damage", false, 15.92],
    ["Magistrate of Dawnfell", true, 12.85],
    ["Keeper of Dawnfell Crossing", true, 15.97],
  ])
    assert.ok(width(text, bold) >= measured, text);
  const summaries =
    "Estimate|Retry|Legal|Timeout|Legacy|Search|Privacy|Login|Role|Forum|Alert|Test|Audit|Risk|Scan|Backup|Page|Build|Log|Import|Customer|Data|Bug|Other".split(
      "|",
    );
  // Every motif as an epic and as a story, with enough cards for long names.
  const issues = [0, 1].flatMap((round) =>
    summaries.flatMap((summary, i) => {
      const epic = "QUEST-" + (1000 * (round + 1) + i);
      return [
        { key: epic, fields: { summary, issuetype: { name: "Epic" } } },
        ...summaries.map((text, j) => ({
          key: "QUEST-" + (10000 * (round + 1) + 100 * i + j),
          fields: {
            summary: text,
            issuetype: { name: "Story" },
            parent: { key: epic },
          },
        })),
      ];
    }),
  );
  const config = { frame: "guild" };
  for (const card of guildCards({ issues }, forge({ issues }, config))) {
    const svg = front(card, config);
    const found = [
      ...svg.matchAll(
        /<text x="(5\d|6\d)" y="([\d.]+)" font-size="([\d.]+)"([^>]*)>(.*?)<\/text>/g,
      ),
    ];
    assert.ok(found.length >= 5);
    for (const [, x, y, size, attrs, body] of found) {
      const [, lead = "", rest] = body
        .replaceAll("&quot;", '"')
        .match(/^(?:<tspan font-weight="bold">(.*?)<\/tspan>)?(.*)$/);
      const em = width(lead, true) + width(rest, attrs.includes("bold"));
      // The gem starts at 611, the crest at 629 and the parchment ends at 708.
      const edge = y < 100 ? 611 : y < 600 ? 629 : 700;
      assert.ok(Number(x) + em * size <= edge, card.name + ": " + body);
      assert.ok(y <= 921);
    }
  }
});
test("fractional points show clean totals", () => {
  const src = structuredClone(input);
  for (const { fields } of src.issues) delete fields.storyPoints;
  src.issues[1].fields.storyPoints = 0.1;
  src.issues[2].fields.storyPoints = 0.2;
  const config = { frame: "guild" };
  const cards = guildCards(src, forge(src, config));
  assert.deepEqual(
    cards.slice(0, 4).map((c) => c.points),
    [0.3, 0.1, 0.2, null],
  );
  assert.match(front(cards[0], config), />0\.3 SP TOTAL</);
  // 4.35 + 10.65 must reach the 15 point tier whatever the order.
  src.issues[1].fields.storyPoints = 4.35;
  src.issues[2].fields.storyPoints = 10.65;
  assert.equal(guildCards(src, forge(src, config))[0].mana, cost(15, true));
});
