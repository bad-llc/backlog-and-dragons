import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtemp,
  readFile,
  writeFile,
  readdir,
  rm,
  symlink,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build, check } from "../deck.mjs";
import { forge, digest } from "../src/cards.mjs";
import { jira } from "../src/jira.mjs";
import { ageInDays, isDone, referenceDate } from "../src/signals.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const input = JSON.parse(await readFile(join(root, "example.json")));
const ranks = ["Common", "Uncommon", "Rare", "Legendary"];
const done = { name: "Shipped", statusCategory: { key: "done" } };
const issue = (fields, number = 9) => ({
  key: "QUEST-" + number,
  fields: { issuetype: { name: "Task" }, summary: "Polish it", ...fields },
});
// Every seed roll must obey the rules, so try many issue keys.
const many = (fields, config) =>
  forge(
    { issues: Array.from({ length: 60 }, (_, i) => issue(fields, i + 1)) },
    { asOf: "2026-01-01", ...config },
  );
async function temp(t) {
  const dir = await mkdtemp(join(tmpdir(), "dragons-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}
const run = (script, ...args) =>
  execFileSync(process.execPath, [script, ...args], {
    cwd: root,
    encoding: "utf8",
    stdio: "pipe",
  });

test("age raises the rarity floor at 180 and 365 days", () => {
  const plain = many({}).map((c) => ranks.indexOf(c.rarity));
  for (const [created, floor] of [
    ["2025-07-06", 0], // 179 days
    ["2025-07-05", 1], // 180
    ["2025-01-02", 1], // 364
    ["2025-01-01", 2], // 365
    ["2026-05-01", 0], // after the as-of date
  ])
    assert.deepEqual(
      many({ created }).map((c) => ranks.indexOf(c.rarity)),
      plain.map((rank) => Math.max(rank, floor)),
      created,
    );
  assert.ok(plain.includes(0));
});
test("Done lifts a card only against the odds", () => {
  const shape = (c) => [c.rarity, c.foil];
  assert.deepEqual(many({ status: done }).map(shape), many({}).map(shape));
  for (const odds of [
    { created: "2024-12-01" },
    { priority: { name: "Highest" } },
  ]) {
    assert.ok(many(odds).every((c) => c.rarity === "Rare"));
    assert.ok(
      many({ ...odds, status: done }).every(
        (c) => c.rarity === "Legendary" && c.foil,
      ),
    );
    assert.ok(
      many({ ...odds, status: done }, { foil: "none" }).every((c) => !c.foil),
    );
  }
});
test("Done comes from the category, then the name", () => {
  for (const [name, key, expected] of [
    ["Shipped", "done", true],
    ["Done", "indeterminate", false],
    ["Won't Do", "done", false],
    ["Cancelled", "done", false],
    ["Closed", undefined, true],
    ["Not done", undefined, false],
  ])
    assert.equal(
      isDone({ name, ...(key && { statusCategory: { key } }) }),
      expected,
      name,
    );
  assert.equal(isDone(undefined), false);
});
test("the default date comes from the input and bad dates are refused", () => {
  assert.equal(referenceDate(input), "2026-01-12");
  assert.equal(referenceDate(input, "2027-02-03"), "2027-02-03");
  assert.equal(referenceDate({ issues: [issue({})] }), undefined);
  for (const bad of ["2026-02-30", "2026-1-1", "", "today", null, 5])
    assert.throws(() => referenceDate(input, bad), /as-of date/);
  for (const created of ["soon", "2026-02-30", "2026-01-01T99:00Z", 7])
    assert.throws(
      () => forge({ issues: [issue({ created })] }),
      /^Error: Invalid created date on issue number 1$/,
    );
});
test("offsets are honoured and the local time zone is not", () => {
  const age = (created) => ageInDays(issue({ created }), "2026-01-10");
  assert.equal(age("2026-01-01T23:30:00.000-0500"), 8);
  assert.equal(age("2026-01-01T23:30:00.000+00:00"), 9);
  const script = `import { referenceDate } from "./src/signals.mjs";
    console.log(referenceDate({ issues: [{ fields: { created: "2026-01-01T23:30:00" } }] }))`;
  for (const TZ of ["America/Los_Angeles", "Pacific/Auckland"])
    assert.equal(
      execFileSync(process.execPath, ["--input-type=module", "-e", script], {
        cwd: root,
        env: { ...process.env, TZ },
        encoding: "utf8",
      }).trim(),
      "2026-01-01",
    );
});
test("the clock never changes a deck", (t) => {
  const before = forge(input);
  t.mock.timers.enable({ apis: ["Date"], now: Date.UTC(2040, 0, 1) });
  assert.deepEqual(forge(input), before);
});
test("the manifest signs the date and verify catches a changed one", async (t) => {
  const dir = join(await temp(t), "alpha");
  const receipt = await build("mint", input, dir, { asOf: "2026-06-01" });
  assert.equal(await check(dir, receipt), "Verified alpha");
  const file = join(dir, "manifest.json");
  const manifest = JSON.parse(await readFile(file));
  assert.equal(manifest.asOf, "2026-06-01");
  assert.match(
    await readFile(join(dir, "index.html"), "utf8"),
    /AGES AS OF 2026-06-01/,
  );
  for (const asOf of ["2026-06-02", undefined]) {
    const changed = JSON.stringify({ ...manifest, asOf });
    await writeFile(file, changed);
    await assert.rejects(check(dir, digest(changed)), /signature/);
  }
});
test("an undated deck still seals, with no date recorded", async (t) => {
  const dir = join(await temp(t), "undated");
  const receipt = await build("mint", { issues: [issue({})] }, dir, {});
  assert.equal(await check(dir, receipt), "Verified undated");
  const manifest = JSON.parse(await readFile(join(dir, "manifest.json")));
  assert.ok(!("asOf" in manifest));
});
test("redaction hides created dates and status names", async (t) => {
  const dir = join(await temp(t), "hidden");
  const secret = structuredClone(input);
  secret.issues[2].fields.status.name = "Private Column";
  const receipt = await build("mint", secret, dir, {
    redact: true,
    asOf: "2026-06-01",
  });
  assert.equal(await check(dir, receipt), "Verified hidden");
  for (const name of await readdir(dir)) {
    const text = name + (await readFile(join(dir, name), "utf8"));
    assert.ok(!text.includes("Private Column"));
    for (const { key, fields } of secret.issues)
      for (const value of [key, fields.summary, fields.created.slice(0, 10)])
        assert.ok(!text.includes(value), name + " shows " + value);
  }
});
test("the command runs through a linked bin and takes --as-of", async (t) => {
  const dir = await temp(t);
  const { bin } = JSON.parse(await readFile(join(root, "package.json")));
  const link = join(dir, "backlog-and-dragons");
  await symlink(join(root, bin["backlog-and-dragons"]), link);
  const out = join(dir, "cli");
  const receipt = run(link, "mint", "example.json", out, "--as-of=2026-03-04");
  assert.match(run(link, "verify", out, receipt.trim()), /Verified cli/);
  const manifest = JSON.parse(await readFile(join(out, "manifest.json")));
  assert.equal(manifest.asOf, "2026-03-04");
  assert.throws(
    () => run(link, "preview", "example.json", out + "2", "--as-of=nope"),
    /as-of date/,
  );
});
test("Jira is asked for created and status on the root and children", async () => {
  const asked = [];
  await jira(
    "QUEST-1",
    {
      JIRA_URL: "https://tracker.invalid",
      JIRA_EMAIL: "user@example.org",
      JIRA_TOKEN: "test",
    },
    async (url, { body }) => {
      asked.push(
        body
          ? JSON.parse(body).fields
          : new URL(url).searchParams.get("fields").split(","),
      );
      return Response.json(body ? { issues: [] } : input.issues[0]);
    },
  );
  assert.equal(asked.length, 2);
  for (const fields of asked)
    assert.ok(fields.includes("created") && fields.includes("status"));
});
