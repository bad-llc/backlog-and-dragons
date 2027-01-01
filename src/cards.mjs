import { createHash } from "node:crypto";
import { key } from "./jira.mjs";
import { referenceDate, signals } from "./signals.mjs";
import { words } from "./words.mjs";
export const digest = (data) => createHash("sha256").update(data).digest("hex");
function prose(node) {
  if (typeof node === "string") return node;
  return node?.text ?? node?.content?.map(prose).join(" ") ?? "";
}
// Only this vocabulary crosses the illustration boundary.
const themes = [
  [
    words("legal, approval, signoff"),
    "Curse",
    "Blocked by Legal",
    "Pending Review",
    "Freeze all attackers until a rival discards a card.",
    "We will circle back.",
  ],
  [
    words("duplicat*, deduplicat*, retry, replay"),
    "Spirit",
    "Echo of the Queue",
    "Echo",
    "Copy the last power played. Ignore its cost.",
    "It has been filed before. It will be filed again.",
  ],
  [
    words("tech debt, legacy, refactor"),
    "Wyrm",
    "Ancient Tech Debt",
    "Do Not Wake",
    "When this moves, deal 3 damage to every card.",
    "Written in 2011. Commented once. Temp.",
  ],
  [
    words("estimat*, story point, planning"),
    "Seer",
    "Story Point Oracle",
    "Fibonacci Sight",
    "Peek at the top 3 cards. Keep one and bury the rest.",
    "It is a 5. It has always been a 13.",
  ],
  [
    words("rollback, restore, backup"),
    "Artifact",
    "Hourglass of Undo",
    "Rollback",
    "Return a fallen ally to play with 1 HP.",
    "Time heals all wounds except schema changes.",
  ],
  [
    words(
      "auth, authn, authz, oauth, authenticat*, authoriz*, authoris*, unauth*, login, permission*, access, security",
    ),
    "Hero",
    "Keeper of the Gate",
    "Access Denied",
    "Block one attack and gain 2 HP.",
    "The password expired during the siege.",
  ],
  [
    words("timeout, slow*, latency, performance"),
    "Monster",
    "The Latency Lurker",
    "Timeout",
    "An enemy skips its next attack. Draw a card.",
    "Your call is very important to us.",
  ],
  [
    words("alert, notif*, email, message"),
    "Artifact",
    "Bell of Many Pings",
    "On Call",
    "Wake all allies. Each gets +1 ATK this turn.",
    "It only rings at dinner.",
  ],
  [
    words("test, triage, defect"),
    "Hero",
    "Won't Fix, Paladin of Triage",
    "Close as Intended",
    "Banish a Monster without a fight.",
    "It is not a defect. It is a lifestyle.",
  ],
  [
    words("search, searchable, index, indices, reindex, filter"),
    "Seer",
    "Archivist of Lost Things",
    "Lookup",
    "Search your deck for an Artifact, then shuffle.",
    "The second page was a myth.",
  ],
  [
    words("deploy*, redeploy*, release, launch"),
    "Hero",
    "Knight of the Last Build",
    "Ship It",
    "All allies may attack again this turn.",
    "It was a quiet Friday until it was not.",
  ],
];
const epic = [
  "Wyrm",
  "The Epic That Would Not Close",
  "Scope Creep",
  "Summon a child card from your deck each turn.",
  "It was due in Q2. Nobody said which year.",
];
const sub = [
  "Construct",
  "Subtask of Infinite Regress",
  "Break It Down",
  "Split into two 1 HP copies when defeated.",
  "Step one. Define step one.",
];
const defaults = {
  bug: [
    "Monster",
    "Regression",
    "Resurface",
    "Return to your hand when defeated.",
    "Nobody touched that part.",
  ],
  task: [
    "Artifact",
    "Runestone",
    "Automation",
    "Give an ally +2 ATK for this turn.",
    "Once by hand was enough.",
  ],
  story: [
    "Hero",
    "Ranger",
    "Acceptance",
    "Heal an ally for 3 HP when this enters play.",
    "The map kept changing.",
  ],
};
export function forge({ issues }, config = {}) {
  if (!Array.isArray(issues) || !issues.length)
    throw Error("Supply a nonempty issues array");
  const seen = new Set(),
    names = new Set(),
    counts = new Map();
  for (const { fields } of issues) {
    const p = fields.parent?.key;
    counts.set(p, (counts.get(p) || 0) + 1);
  }
  const asOf = referenceDate({ issues }, config.asOf);
  return issues.map((issue, i) => {
    const { key: id, fields: f } = issue;
    key(id);
    if (seen.has(id) || !f.summary?.trim())
      throw Error("Duplicate key or empty summary at " + id);
    seen.add(id);
    const type = f.issuetype.name.toLowerCase();
    const text = (f.summary + " " + prose(f.description)).toLowerCase();
    const hash = digest(
      config.redact
        ? "public-card-" + (i + 1)
        : JSON.stringify([id, type, text]),
    );
    const seed = parseInt(hash.slice(0, 8), 16);
    const base = Object.hasOwn(defaults, type)
      ? defaults[type]
      : defaults.story;
    const match = themes.find(([rx]) => rx.test(text));
    const prefix = [
      "Cinder",
      "Thorn",
      "Frost",
      "Ash",
      "Moon",
      "Vale",
      "Gale",
      "Dusk",
    ][seed % 8];
    let [kind, name, power, effect, lore] =
      type === "epic"
        ? epic
        : /sub.?task/.test(type)
          ? sub
          : match
            ? match.slice(1)
            : [base[0], prefix + " " + base[1], ...base.slice(2)];
    if (names.has(name)) name = prefix + " " + name + " " + (i + 1);
    names.add(name);
    const scope = counts.get(id) || 0;
    const hard =
      scope >= 3 || /highest|critical|blocker/i.test(f.priority?.name);
    const { floor, triumph } = signals(issue, { asOf, hard, i });
    const rank =
      type === "epic"
        ? 3
        : Math.min(
            3,
            Math.max(
              hard ? 2 : 0,
              floor,
              seed % 10 < 2 ? 2 : seed % 10 < 6 ? 1 : 0,
            ) + (triumph ? 1 : 0),
          );
    const rarity = ["Common", "Uncommon", "Rare", "Legendary"][rank];
    const foil =
      config.foil === "all" ||
      (config.foil !== "none" && (rank === 3 || triumph || seed % 7 === 0));
    const card = {
      id,
      number: i + 1,
      kind,
      name,
      power,
      effect,
      lore,
      rarity,
      foil,
      attack: 1 + ((seed >>> 8) % 5) + rank,
      hp: 3 + ((seed >>> 16) % 6) + rank * 2 + Math.min(scope, 5),
      seed,
    };
    if (config.showSummary === true) card.summary = f.summary;
    return card;
  });
}
