import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { mkdtemp, readFile, writeFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, check } from "./deck.mjs";
import { forge, digest } from "./src/cards.mjs";
import { jira, key } from "./src/jira.mjs";
import { paint } from "./src/providers.mjs";
const input = JSON.parse(await readFile("example.json"));
async function temp(t) {
  const dir = await mkdtemp(join(tmpdir(), "dragons-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}
test("deterministic deck, unique keys, readable powers", () => {
  const cards = forge(input);
  assert.deepEqual(cards, forge(input));
  assert.equal(cards[0].foil, true);
  assert.equal(cards[2].power, "Rollback");
  assert.equal(new Set(cards.map((c) => c.name)).size, 8);
  assert.throws(() => forge({ issues: [input.issues[0], input.issues[0]] }));
  for (const id of ["../LAB-1", "LAB-2 OR x", "abc-1", ["LAB-1"]])
    assert.throws(() => key(id));
});
test("pagination, nested parents and duplicate issues", async () => {
  const calls = [];
  const [root, a, b, , , child] = input.issues;
  const responses = [
    root,
    { issues: [a], nextPageToken: "two" },
    { issues: [a, b] },
    { issues: [child] },
    { issues: [] },
  ];
  const got = await jira(
    "QUEST-1",
    {
      JIRA_URL: "https://tracker.invalid",
      JIRA_TOKEN: "test",
      JIRA_EMAIL: "user@example.org",
    },
    async (url, opts) => {
      calls.push(opts.body && JSON.parse(opts.body));
      return Response.json(responses.shift());
    },
  );
  assert.deepEqual(got.issues, [root, a, b, child]);
  assert.equal(calls[2].nextPageToken, "two");
  assert.match(calls[3].jql, /QUEST-2,QUEST-3/);
});
test("mint refuses overwrites and detects changes, untrusted issuers and extra files", async (t) => {
  const root = await temp(t),
    dir = join(root, "alpha");
  const receipt = await build("mint", input, dir, {});
  await assert.rejects(build("mint", input, dir, {}), /EEXIST/);
  const manifest = join(dir, "manifest.json");
  const m = JSON.parse(await readFile(manifest));
  const trust = join(root, "trust.pem");
  await writeFile(trust, m.publicKey);
  assert.equal(await check(dir, receipt, trust), "Verified alpha");
  await writeFile(
    trust,
    generateKeyPairSync("ed25519").publicKey.export({
      type: "spki",
      format: "pem",
    }),
  );
  await assert.rejects(check(dir, receipt, trust), /Untrusted/);
  await writeFile(join(dir, "extra"), "x");
  await assert.rejects(check(dir, receipt), /count/);
  await rm(join(dir, "extra"));
  await writeFile(join(dir, "back.svg"), "x");
  await assert.rejects(check(dir, receipt), /Changed/);
  m.edition = "other";
  const changed = JSON.stringify(m);
  await writeFile(manifest, changed);
  await assert.rejects(check(dir, receipt), /Receipt/);
  await assert.rejects(check(dir, digest(changed)), /signature/);
});
test("redaction removes issue keys, summaries and private seeds across the edition", async (t) => {
  const dir = join(await temp(t), "test");
  await build("mint", input, dir, { redact: true, showSummary: true });
  for (const file of await readdir(dir)) {
    assert.doesNotMatch(
      file + (await readFile(join(dir, file), "utf8")),
      /QUEST-|never-ending|"seed"/,
    );
  }
  const changed = structuredClone(input);
  changed.issues[0].fields.summary = "Different private words";
  assert.deepEqual(
    forge(input, { redact: true }),
    forge(changed, { redact: true }),
  );
});
test("provider requests use fantasy text only and decode image responses", async (t) => {
  const card = forge(input)[0],
    bytes =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  const dir = await temp(t),
    workflow = join(dir, "workflow.json");
  await writeFile(
    workflow,
    JSON.stringify({ text: "__PROMPT__", seed: "__SEED__" }),
  );
  const env = {
    COMFY_URL: "http://localhost:8188",
    GEMINI_API_KEY: "test",
    OPENAI_API_KEY: "test",
  };
  const responses = [
    { data: [{ b64_json: bytes }] },
    { candidates: [{ content: { parts: [{ inlineData: { data: bytes } }] } }] },
    { prompt_id: "art" },
    {
      art: {
        outputs: { 1: { images: [{ filename: "art.png", type: "output" }] } },
      },
    },
  ];
  const mock = async (url, opts) => {
    assert.doesNotMatch(url + (opts.body || ""), /QUEST|migration/);
    if (opts.body) assert.match(opts.body, /Wyrm/);
    if (url.includes("/view?"))
      return new Response(Buffer.from(bytes, "base64"));
    return Response.json(responses.shift());
  };
  await writeFile(join(dir, card.id + ".png"), Buffer.from(bytes, "base64"));
  for (const provider of ["openai", "gemini", "comfyui", "files"])
    assert.equal(
      await paint(
        card,
        { provider, model: "test", workflow, directory: dir },
        env,
        mock,
      ),
      "data:image/png;base64," + bytes,
    );
});
test("sample gallery matches the generator", async (t) => {
  const dir = join(await temp(t), "cards");
  await build("preview", input, dir, {});
  for (const name of await readdir(dir))
    assert.deepEqual(
      await readFile(join(dir, name)),
      await readFile(join("docs/cards", name)),
      name,
    );
});
