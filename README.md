# Backlog & Dragons

**Your epics were always legendary. Now they have foil.**

Every team has an epic that has outlived two reorgs, three roadmaps and one VP.
It deserves better than a status column. Backlog & Dragons turns Jira and Linear issues
into fantasy trading cards. The never-ending epic summons another child every turn.
The rollback task can bring a fallen ally back with 1 HP.

![Eight fictional cards from the QUEST deck](docs/sheet.png)

## Open a pack

With Node.js 22 or newer, run this from the checkout. No dependencies, account
or server required.

```sh
node deck.mjs preview example.json editions/demo
```

Open `editions/demo/index.html`. Click a card to flip it, filter by rarity,
save individual SVGs, or print the visible faces. Flip all to print backs.
Print at 100% with headers and footers off for 63 mm cards, nine to a page on
A4 or US Letter. Keep the default margins. Print a test page before lining up
double-sided stock. Each run needs a fresh directory.

To skip the checkout, run it from GitHub with npx on your own export. Every
`node deck.mjs` command below works this way too.

```sh
npx github:bad-llc/backlog-and-dragons preview my-export.json editions/mine
```

| Ticket | Card | Power |
| --- | --- | --- |
| Epic | The Epic That Would Not Close | Scope Creep summons a child |
| Story about estimates | Story Point Oracle | Fibonacci Sight looks ahead three cards |
| Rollback task | Hourglass of Undo | Rollback revives an ally |
| Duplicate bug | Echo of the Queue | Echo copies a power |
| Approval | Blocked by Legal | Pending Review freezes attackers |

The local rules use issue type and keywords in summaries and descriptions.
Keywords match whole words and their usual endings.
The issue key, type and text seed the illustration, stats and rarity roll.
Direct children add HP. A high enough child count or critical priority raises
the rarity floor. Epics always get legendary foil. This is a collectible set
with powers for house rules.

### Age and Done

Two more signals come from `fields.created` and `fields.status`. Both are
optional.

| Signal | Effect |
| --- | --- |
| 180 days old | At least Uncommon |
| 365 days old | At least Rare |
| Done against the odds | One rarity higher, and foil unless foil is `none` |

Against the odds means finished despite being 365 days old, having three or
more direct children, or carrying a Highest, Critical or Blocker priority. Age
is the time since the ticket was created, including any time after it was
finished.

Done comes from the status category, so a column called Shipped counts. The
status name is used only when there is no category, and to leave out work that
was cancelled, rejected or closed as a duplicate.

Ages are measured from the newest `created` date in the deck, never from
today, so the same input gives the same cards next year. Pick another date
with `--as-of`. The gallery shows the date and a sealed manifest signs it.

```sh
node deck.mjs preview example.json editions/aged --as-of=2026-06-01
```

## Bring a backlog

Use a JSON object with an `issues` array like [the example](example.json).
Each issue needs `key`, `fields.summary` and `fields.issuetype.name`. Include
`fields.parent.key` for child counts. The file should contain just your set.

For Jira Cloud, supply `JIRA_URL` (HTTPS site base URL), `JIRA_EMAIL` and
`JIRA_TOKEN` (API token) through your secret manager. Use an account with
read access to the intended project. The CLI reads the root, pages through
parent searches and follows visible children down to subtasks.

```sh
node deck.mjs preview jira:QUEST-1 editions/team --redact
```

For Linear, supply `LINEAR_API_KEY` (a personal API key) and use `linear:`
instead. It reads the issue and every sub-issue below it, archived ones
included, and skips sub-issues in the trash.

```sh
node deck.mjs preview linear:QUEST-1 editions/team --redact
```

Linear has no issue types, so a label picks the type. The first row that
matches wins, ignoring case. Without one of these labels, the issue's place in
the tree decides.

| Linear issue | Card type |
| --- | --- |
| Label `epic` | Epic |
| Label `bug` or `defect` | Bug |
| Label `task` or `chore` | Task |
| Label `story` or `feature` | Story |
| The issue you asked for, with sub-issues | Epic |
| The issue you asked for, without sub-issues | Story |
| Direct sub-issue | Story |
| Anything deeper | Sub-task |

Urgent counts as Highest priority. Completed states count as Done. Canceled
and duplicate states do not.

**Before sharing**, use `--redact` and choose a neutral output folder name.
Ordinary sets contain issue keys and derived seeds. Redaction uses numbered
IDs and position-based seeds, drops summaries and omits seeds from the card
list. Themes, counts, priorities, ages, Done and custom images can still give clues.
The as-of date stays visible. By default it is the day the newest ticket was
created, so set `--as-of` to hide that day.
Inspect the result and follow your team's data policy. Keep exports, private
workflows and local settings in the ignored `.local/` directory. Use synthetic
inputs for examples and contributions.

## Play a guild deck

![Three cards from one synthetic epic](docs/guild.png)

Run `node deck.mjs preview example.json editions/guilds guild.example.json`
and open the resulting index. The classic frame is still the default.
Choose `"frame": "guild"` to connect the cards through their parent epic.
A guild shares a name, crest and palette. Its keeper discounts the first
other guild card you cast each turn. Read the ability and italic flavor
line for the story's role. Quotes are original fiction.

For Jira, set `JIRA_POINTS_FIELD` to your site's numeric estimate field ID
(for example, `customfield_12345`). For offline input, put a nonnegative
number in `fields.storyPoints`. The card face displays the estimate even
in a redacted set. Review estimates and guild relationships before sharing.

| Story points, rounded up to the next tier | Mana |
| --- | --- |
| 0 to 1 | 1 |
| Up to 2 | 2 |
| Up to 3 | 3 |
| Up to 5 | 4 |
| Up to 8 | 5 |
| Above 8 | 6 |
| Unestimated | 2 |

Epic mana starts at 4. Add one per 15 points across estimated descendants
in the input, capped at 8 mana. Each estimate counts once, including
subtasks. If no descendants have estimates, use the epic's own points
when present. A creature's attack is one below its mana cost (minimum 1)
and health is one above it. Keepers get an extra point in both stats.
Artifacts have no combat stats.

### First duel

Each player starts at 20 life with a 30-card deck and five cards in hand.
Start your turn by drawing one card, increasing your mana limit by one
(from zero, up to eight) and refilling it. Spend the number in the gem
to cast a card. Creatures and artifacts stay on the table.

Attack once per creature you controlled at the start of your turn.
The defender may assign one different creature to block each attacker.
Blocked pairs deal their attack to one another simultaneously.
Unblocked attackers deal their attack to the defending player.
Discard creatures that take damage equal to or greater than their health.
Clear damage from survivors at the end of the turn. Lose at zero life
or when you cannot draw. These are tabletop playtest rules.

## Seal a team edition

```sh
node deck.mjs mint example.json editions/sprint-07 --redact
```

Keep the printed SHA-256 receipt somewhere trusted and separate from the
folder. Share the folder intact. Before opening a received deck, replace
RECEIPT with the saved value and verify it with your own copy of the CLI.

```sh
node deck.mjs verify editions/sprint-07 RECEIPT
```

The manifest records file hashes and an Ed25519 signature. Mint generates
a one-use key in memory by default. For a recurring issuer, inject an Ed25519
private PEM via `DECK_SIGNING_KEY` and pass the corresponding independently
trusted public PEM as an extra argument after RECEIPT. For the same signer,
edition name, input, settings, generator and offline art, the seal repeats.

A swapped deck and receipt can fool someone who trusts both from the same
source. Pin the issuer or exchange receipts separately. A seal detects edits.
It cannot prevent copying, prove ownership or enforce global scarcity.
No blockchain. Just SHA-256 and a little self-respect.

## Art direction

Pass [settings.example.json](settings.example.json) as the last positional
argument to preview, mint or prompts. Paths resolve from the working directory.

```sh
node deck.mjs preview example.json editions/night settings.example.json
```

- Set `front` and `back` independently to `midnight`, `forest` or `parchment`.
- Set `foil` to `auto`, `all` or `none`. Foil has a printable rim and hover sheen.
- Set `showSummary` to true to reveal ticket summaries in the gallery. Redaction wins.
- Set `provider` using the table. The default SVG illustrator runs offline.
  Mint and preview each request fresh art. Network providers send a generated
  fantasy prompt per card and may incur charges. Prompts use a fixed vocabulary,
  with no raw ticket text or keys. ComfyUI also receives the workflow and seed.

| Provider | Inputs |
| --- | --- |
| `svg` | Built-in illustration. No keys. |
| `openai` | Set `model` to a GPT Image model supporting 1536x1024 and supply `OPENAI_API_KEY`. |
| `gemini` | Set `model` to an image-capable Gemini model ID and supply `GEMINI_API_KEY`. |
| `comfyui` | Set `workflow` to a local API-format JSON file and supply `COMFY_URL`. Optional `COMFY_TOKEN` for a bearer-auth proxy. |
| `files` | Set `directory` to your art folder. Use one PNG per card, e.g. `QUEST-1.png` or `CARD-1.png` when redacted. |

For ComfyUI export a trusted workflow in API format. Replace the positive
prompt text value with the exact string `"__PROMPT__"` and optionally the
sampler seed with `"__SEED__"`. Include a Save Image node. Set `output` to
its node ID to select it when multiple nodes save images. Use a trusted local
server or HTTPS. Keep machine-specific node graphs and paths private.

```json
{"provider":"comfyui","workflow":".local/workflow.json","output":"9"}
```

For Midjourney or a custom renderer, export prompts and bring back the images
manually. The CLI does not automate Midjourney.

```sh
node deck.mjs prompts example.json editions/briefs --redact
```

Use the filenames in `editions/briefs/prompts.json`, save the images under
`.local/art/`, then preview with the same input, order and redaction setting
and this configuration.

```json
{"provider":"files","directory":".local/art"}
```

Run `npm test` for offline checks. The tests use simulated service responses.

A bad.llc project. Naming, opening copy and card lore by Cassandra.

Open a pack. Meet your backlog. Try not to cry on the foil.
