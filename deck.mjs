#!/usr/bin/env node
import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign,
  verify,
} from "node:crypto";
import { realpathSync } from "node:fs";
import {
  mkdir,
  readFile,
  writeFile,
  readdir,
  lstat,
  rm,
  rmdir,
} from "node:fs/promises";
import { join, dirname, basename } from "node:path";
import { pathToFileURL } from "node:url";
import { jira } from "./src/jira.mjs";
import { linear } from "./src/linear.mjs";
import { referenceDate } from "./src/signals.mjs";
import { guildCards } from "./src/guild.mjs";
import { forge, digest } from "./src/cards.mjs";
import { front, back, gallery } from "./src/render.mjs";
import { paint, prompt } from "./src/providers.mjs";

const json = (x) => JSON.stringify(x, null, 2) + "\n";
const load = async (file) => JSON.parse(await readFile(file, "utf8"));
const usage = `node deck.mjs preview|mint|prompts example.json|jira:LAB-1|linear:LAB-1 OUTPUT [settings.json] [--redact] [--as-of=YYYY-MM-DD]
node deck.mjs verify OUTPUT RECEIPT [trusted-public.pem]`;

export async function check(dir, receipt, trusted) {
  const raw = await readFile(join(dir, "manifest.json"));
  if (digest(raw) !== receipt) throw Error("Receipt mismatch");
  const { edition, asOf, files, publicKey, signature } = JSON.parse(raw);
  const key = createPublicKey(publicKey);
  if (trusted && !key.equals(createPublicKey(await readFile(trusted))))
    throw Error("Untrusted signer");
  if (
    key.asymmetricKeyType !== "ed25519" ||
    !verify(
      null,
      Buffer.from(json({ edition, asOf, files, publicKey })),
      key,
      Buffer.from(signature, "base64"),
    )
  )
    throw Error("Invalid signature");
  const names = (await readdir(dir)).filter((n) => n !== ".DS_Store");
  if (names.length !== Object.keys(files).length + 1)
    throw Error("Unexpected file count");
  for (const [name, hash] of Object.entries(files)) {
    const file = join(dir, name);
    if (
      !names.includes(name) ||
      !(await lstat(file)).isFile() ||
      digest(await readFile(file)) !== hash
    )
      throw Error("Changed or missing file: " + name);
  }
  return "Verified " + edition;
}
export async function build(mode, input, dir, settings) {
  const config = {
    front: "midnight",
    back: "forest",
    foil: "auto",
    provider: "svg",
    ...settings,
  };
  for (const side of ["front", "back"])
    if (!["midnight", "forest", "parchment"].includes(config[side]))
      throw Error("Unknown " + side + " theme");
  if (!["auto", "none", "all"].includes(config.foil))
    throw Error("Invalid foil setting");
  const edition = basename(dir);
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(edition))
    throw Error("Use a simple edition name");
  if (config.frame && !["classic", "guild"].includes(config.frame))
    throw Error("Unknown frame");
  const base = forge(input, config);
  const cards = config.frame === "guild" ? guildCards(input, base) : base;
  const asOf = referenceDate(input, config.asOf);
  if (config.redact) {
    for (const c of cards) {
      c.id = "CARD-" + c.number;
      delete c.summary;
    }
  }
  const sealed = mode === "mint";
  const signingKey = sealed
    ? process.env.DECK_SIGNING_KEY
      ? createPrivateKey(process.env.DECK_SIGNING_KEY)
      : generateKeyPairSync("ed25519").privateKey
    : null;
  if (sealed && signingKey.asymmetricKeyType !== "ed25519")
    throw Error("Expected an Ed25519 private key");
  await mkdir(dirname(dir), { recursive: true });
  await mkdir(dir, { mode: 0o700 });
  const files = {};
  async function save(name, data) {
    await writeFile(join(dir, name), data, { flag: "wx" });
    files[name] = digest(data);
  }
  try {
    if (mode === "prompts") {
      await save(
        "prompts.json",
        json(cards.map((c) => ({ file: c.id + ".png", prompt: prompt(c) }))),
      );
      return "Wrote prompts to " + dir;
    }
    for (const card of cards)
      await save(
        card.id + ".svg",
        front(card, config, await paint(card, config)),
      );
    await save("back.svg", back(config));
    await save(
      "cards.json",
      json(
        config.redact
          ? cards.map(({ seed, ...publicCard }) => publicCard)
          : cards,
      ),
    );
    await save("index.html", gallery(cards, edition, sealed, asOf));
    if (!sealed) return "Preview: " + join(dir, "index.html");
    const publicKey = createPublicKey(signingKey).export({
      type: "spki",
      format: "pem",
    });
    const payload = { edition, asOf, files, publicKey };
    const signature = sign(
      null,
      Buffer.from(json(payload)),
      signingKey,
    ).toString("base64");
    const raw = json({ ...payload, signature });
    await save("manifest.json", raw);
    return digest(raw);
  } catch (err) {
    for (const name of Object.keys(files))
      await rm(join(dir, name), { force: true });

    await rmdir(dir).catch(() => {});
    throw err;
  }
}
async function main(args) {
  const redact = args.includes("--redact");
  const asOf = args.find((x) => x.startsWith("--as-of="))?.slice(8);
  const [mode, source, dir, file, ...extra] = args.filter(
    (x) => x !== "--redact" && !x.startsWith("--as-of="),
  );
  if (mode === "--help") return usage;
  if (mode === "verify" && source && dir && !extra.length)
    return check(source, dir, file);
  if (
    !source ||
    !dir ||
    extra.length ||
    !["preview", "mint", "prompts"].includes(mode)
  )
    throw Error(usage);
  const config = file ? await load(file) : {};
  const input = source.startsWith("jira:")
    ? await jira(source.slice(5))
    : source.startsWith("linear:")
      ? await linear(source.slice(7))
      : await load(source);
  return build(mode, input, dir, {
    ...config,
    redact: redact || config.redact,
    asOf: asOf ?? config.asOf,
  });
}
if (
  process.argv[1] &&
  // npx starts the command through a symlink
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  main(process.argv.slice(2))
    .then(console.log)
    .catch((err) => {
      console.error(err instanceof SyntaxError ? "Invalid JSON" : err.message);
      process.exitCode = 1;
    });
}
