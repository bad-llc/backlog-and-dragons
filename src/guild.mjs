import { words } from "./words.mjs";
// Guild rules use only a closed fantasy vocabulary. Issue text stays in the reader.
const realms =
  "Dawnfell Skyreach Moonwell Duskmere Briarhold Windfall Highrock Emberfall Icevale Greyhaven Stormkeep Foxglove Goldleaf Starfall Verdant Ironwood Whitecliff Thornwall".split(
    " ",
  );
const names =
  "Arden Brin Cael Dara Elian Finn Gwyn Hera Iona Juno Kest Lune Merrin Nox Orin Perrin Quill Rook Soren Tamsin Una Vale Wren Xanthe Yara Zinn".split(
    " ",
  );
const motifs = [
  // Specific actions take precedence over broader themes.
  [
    words("estimat*, story point, sizing"),
    "Oracle",
    "Seer",
    "Augur",
    "Forecast",
    "Name a mana cost, then reveal the top card of your deck. If you guessed right, draw it.",
    "Five by sunset, thirteen by dawn.",
  ],
  [
    words("duplicat*, deduplicat*, replay, retry"),
    "Echo",
    "Spirit",
    "Echo",
    "Repeat",
    "When this enters play, return a card with the same mana cost from your discard to your hand.",
    "The second knock came before the first had faded.",
  ],
  [
    words("legal, signoff"),
    "Accord",
    "Hero",
    "Magistrate",
    "Injunction",
    "When this enters play, choose a rival Artifact. Its abilities are suspended until your next turn.",
    "The ink must dry before the fleet can sail.",
  ],
  [
    words("timeout, latency, delay"),
    "Hour",
    "Monster",
    "Hour Eater",
    "Delay",
    "When this enters play, choose a rival creature. It cannot attack on its next turn.",
    "A minute passed. Then the tower was old.",
  ],
  [
    words("legacy, tech debt, refactor"),
    "Ruins",
    "Monster",
    "Sleeper",
    "Awaken",
    "When this falls, deal 1 damage to every creature still in play.",
    "The foundations were never meant to wake.",
  ],
  [
    words("search, searchable, lookup, query, filter, index, indices, reindex"),
    "Archive",
    "Seer",
    "Archivist",
    "Seek",
    "Look at the top three cards of your deck. Take one into hand and put the rest on the bottom.",
    "Every lost thing leaves a thread.",
  ],
  [
    words("redact*, privacy, mask, anonym*"),
    "Veil",
    "Spirit",
    "Veilweaver",
    "Conceal",
    "When this enters play, choose another ally. Rivals cannot target it until your next turn.",
    "The record kept the deed and forgot the name.",
  ],
  [
    words("identity, authenticat*, sign in, login, credential"),
    "Seal",
    "Artifact",
    "Signet",
    "Attest",
    "When this enters play, draw a card if you control a creature of this guild.",
    "A name is easy to borrow. A shadow is not.",
  ],
  [
    words(
      "role, permission*, access, moderation, authoriz*, authoris*, unauthori*",
    ),
    "Gate",
    "Hero",
    "Warden",
    "Guard",
    "Once each turn, prevent 2 damage to another ally of this guild.",
    "The gate opens only to a voice it knows.",
  ],
  [
    words("forum, collaborat*, message, discussion, thread"),
    "Council",
    "Seer",
    "Speaker",
    "Convene",
    "The first time each turn you cast another card of this guild, draw a card.",
    "One voice spoke. A hundred answered.",
  ],
  [
    words("notif*, alert, mail*, email, check in, alarm"),
    "Beacon",
    "Artifact",
    "Bell",
    "Sound the Watch",
    "At the start of your turn, look at the top card of your deck. You may put it on the bottom.",
    "The bell knows who needs to hear it.",
  ],
  [
    words("test, validat*, coverage, checklist"),
    "Trials",
    "Hero",
    "Justiciar",
    "Trial",
    "When this enters play, deal 2 damage to a creature with greater attack.",
    "Every oath is tested before the crossing.",
  ],
  [
    words("audit, review, approval, policy, change request"),
    "Tribunal",
    "Seer",
    "Arbiter",
    "Judgment",
    "When this enters play, choose a rival creature. It cannot attack on its next turn.",
    "All changes wait for the keeper of the seal.",
  ],
  [
    words("risk, risky, vulnerab*, threat, attack, incident"),
    "Hunt",
    "Monster",
    "Hunter",
    "Ambush",
    "When this enters play, deal 2 damage to a rival creature.",
    "Tracks end where the hunter takes wing.",
  ],
  [
    words("scan, monitor, detect*, inspect*, watch*"),
    "Vigil",
    "Seer",
    "Lookout",
    "Vigil",
    "When this enters play, reveal the top card of your deck. Take it if it is a creature.",
    "The night has eyes along every ridge.",
  ],
  [
    words("backup, recover*, restore, rollback, failover"),
    "Haven",
    "Spirit",
    "Restorer",
    "Recall",
    "When this enters play, return a creature costing 3 or less from your discard to your hand.",
    "The river remembers its old course.",
  ],
  [
    words(
      "dashboard, visual*, interface, page, homepage, webpage, widget, view",
    ),
    "Mirror",
    "Artifact",
    "Astrolabe",
    "Reflect",
    "Once on your turn, spend 1 mana to look at the top card of either deck.",
    "A whole kingdom fits in this glass.",
  ],
  [
    words(
      "workflow, automat*, pipeline, deploy*, redeploy*, build, rebuild, release",
    ),
    "Forge",
    "Construct",
    "Artificer",
    "Assemble",
    "The first Artifact you cast each turn costs 1 less mana, to a minimum of 1.",
    "Set the gears once. Let the forge do the rest.",
  ],
  [
    words(
      "log, changelog, event, histor*, record, report, knowledge, library, document*",
    ),
    "Annals",
    "Spirit",
    "Chronicler",
    "Recount",
    "When this enters play, return an Artifact from your discard to your hand.",
    "The ink remembers every footstep.",
  ],
  [
    words(
      "migrat*, connect*, disconnect*, reconnect*, integrat*, api, sync, synchroni*, resync, import, export, transfer, relay, collect*",
    ),
    "Crossing",
    "Construct",
    "Ferryman",
    "Exchange",
    "When this enters play, you may discard a card to draw two cards.",
    "The river runs in both directions.",
  ],
  [
    words("customer, tenant, account, user"),
    "Embassy",
    "Hero",
    "Envoy",
    "Parley",
    "When this enters play, heal your player for 2 life for each allied guild in play, up to 6.",
    "They came as strangers and left as kin.",
  ],
  [
    words("data*, metadata, schema*, storage, model, graph, graphql"),
    "Vault",
    "Artifact",
    "Keystone",
    "Store",
    "Once on your turn, spend 2 mana to draw a card, then discard a card.",
    "Even stone must learn what to remember.",
  ],
  [
    words("bug, debug, bugfix, error, failure, cleanup, fix, hotfix"),
    "Hollow",
    "Monster",
    "Revenant",
    "Recur",
    "When this falls, you may spend 2 mana to return it to your hand.",
    "The same crack opened in a different wall.",
  ],
  [
    /.*/,
    "Reach",
    "Hero",
    "Ranger",
    "Rally",
    "When this enters play, another ally gains +2 attack this turn.",
    "The road is shorter with a second pair of boots.",
  ],
];
const isEpic = (f) => f.issuetype.name.toLowerCase() === "epic";
function description(node) {
  if (typeof node === "string") return node;
  return node?.text ?? node?.content?.map(description).join(" ") ?? "";
}
function motif(f) {
  const match = (text) => motifs.slice(0, -1).find(([rx]) => rx.test(text));
  return match(f.summary) || match(description(f.description)) || motifs.at(-1);
}
export function cost(points, epic = false) {
  if (epic) return Math.min(8, 4 + Math.floor((points ?? 0) / 15));
  if (points == null) return 2;
  return [1, 2, 3, 5, 8, Infinity].findIndex((n) => points <= n) + 1;
}
// Two decimals at most, so 0.1 and 0.2 add up to 0.3.
const tidy = (points) => points && Number(points.toFixed(2));
export function guildCards(input, cards, field = "storyPoints") {
  const byKey = new Map(input.issues.map(({ key, fields }) => [key, fields]));
  const houses = new Map(),
    used = new Set();
  function house(id) {
    if (houses.has(id)) return houses.get(id);
    const root = byKey.get(id);
    const base = root ? motif(root)[1] : "Outlands";
    let n = houses.size % realms.length;
    const houseName = (x) =>
      realms[x % realms.length] +
      " " +
      base +
      (x >= realms.length ? " " + (Math.floor(x / realms.length) + 1) : "");
    while (used.has(houseName(n))) n++;
    const name = houseName(n);
    used.add(name);
    const result = {
      name,
      index: houses.size,
      points: 0,
      measured: 0,
      count: 0,
    };
    houses.set(id, result);
    return result;
  }
  function parent(id) {
    const path = new Set();
    while (byKey.has(id)) {
      if (path.has(id)) throw Error("Cycle in issue parents");
      path.add(id);
      const f = byKey.get(id);
      if (isEpic(f)) return id;
      if (!f.parent?.key) return null;
      id = f.parent.key;
    }
    return id;
  }
  const people = input.issues.map(({ key, fields: f }, i) => {
    const guild = house(parent(key));
    const points = f[field] ?? null;
    if (points !== null && (!Number.isFinite(points) || points < 0))
      throw Error("Invalid points on card " + (i + 1));
    if (!isEpic(f)) {
      guild.count++;
      if (points !== null) {
        guild.points += points;
        guild.measured++;
      }
    }
    return { guild, points };
  });
  const titles = new Set();
  return cards.map((card, i) => {
    const f = input.issues[i].fields;
    const { guild, points } = people[i];
    const epic = isEpic(f);
    const [, school, kind, role, power, effect, lore] = motif(f);
    const estimate = tidy(epic && guild.measured ? guild.points : points);
    const mana = cost(estimate, epic);
    const title = epic
      ? "Keeper of " + guild.name
      : role + " of " + guild.name.split(" ")[0];
    let name = title,
      n = card.seed % names.length;
    while (titles.has(name)) {
      name =
        names[n % names.length] +
        ", " +
        title +
        (n >= names.length ? " " + (Math.floor(n / names.length) + 1) : "");
      n++;
    }
    titles.add(name);
    const creature = epic || kind !== "Artifact";
    const strength = mana + Number(epic);
    return {
      ...card,
      name,
      kind: epic ? "Wyrm" : kind,
      power,
      effect,
      lore,
      school,
      guild: guild.name,
      crest: guild.index,
      ...(epic
        ? {
            power: "Guild bond",
            effect:
              "The first other card of this guild you cast each turn costs 1 less mana, to a minimum of 1.",
          }
        : {}),
      epic,
      points: estimate,
      measured: epic ? guild.measured : undefined,
      members: epic ? guild.count : undefined,
      mana,
      attack: creature ? Math.max(1, strength - 1) : null,
      hp: creature ? strength + 1 : null,
    };
  });
}
