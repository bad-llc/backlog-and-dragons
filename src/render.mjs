import { guildFront } from "./frame.mjs";
import { illustration } from "./art.mjs";
import { digest } from "./cards.mjs";
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const faces = {
  midnight: ["#111324", "#e6bf76", "#fff5dd"],
  parchment: ["#f4e3bc", "#853d21", "#261c20"],
  forest: ["#062c2b", "#a9e8c1", "#fff4ce"],
};
function layout(theme) {
  const [bg, gold, fg] = faces[theme];
  const text = (x, y, s, size = 18, color = fg, attrs = "") =>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" ${attrs}>${escape(s)}</text>`;
  const label = (x, y, s, size = 13) =>
    text(
      x,
      y,
      s.toUpperCase(),
      size,
      gold,
      'font-family="monospace" font-weight="bold" letter-spacing="1.6"',
    );
  const box = (x, y, w, h, r = 0) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" stroke="${gold}" fill="none"/>`;
  const wrap = (
    contents,
    foil = false,
  ) => `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="672" viewBox="0 0 480 672" text-anchor="middle" font-family="Georgia,serif">
 <rect width="480" height="672" rx="24" fill="${bg}"/>${box(10, 10, 460, 652, 17)}${box(14, 14, 452, 644, 14)}${contents}
 ${foil ? `<defs><linearGradient id="foil" x1="0" y1="0" x2="1" y2=".35"><stop stop-color="#e88afa"/><stop offset=".25" stop-color="#8bffff"/><stop offset=".55" stop-color="#fff29d"/><stop offset=".8" stop-color="#ff82d0"/><stop offset="1" stop-color="#93d4ff"/></linearGradient></defs><rect x="7" y="7" width="466" height="658" rx="19" fill="none" stroke="url(#foil)" stroke-width="6"/><path d="M20 320L220 72H320L80 372H20ZM300 372L460 170V250L366 372Z" fill="url(#foil)" opacity=".18"/>` : ""}</svg>`;
  return { text, label, box, wrap, gold, bg };
}
// Cards inlined on one page share one id namespace. The suffix is a hash of the
// card's own drawing, so two cards can share ids only when they look the same.
function ownIds(svg) {
  const suffix = "-" + digest(svg).slice(0, 12);
  return svg
    .replace(/ id="([a-z]+)"/g, ` id="$1${suffix}"`)
    .replace(/url\(#([a-z]+)\)/g, `url(#$1${suffix})`);
}
export function front(c, config, image) {
  return ownIds(
    config.frame === "guild"
      ? guildFront(c, image)
      : classicFront(c, config, image),
  );
}
function classicFront(c, config, image) {
  const { text, label, box, wrap, gold } = layout(config.front);
  const art = image
    ? `<image href="${image}" width="440" height="300" preserveAspectRatio="xMidYMid slice"/>`
    : illustration(c);
  const lines = (str, n) =>
    str.match(new RegExp(".{1," + n + "}(?: +|$)", "g")) || [];
  return wrap(
    text(
      240,
      53,
      c.name,
      Math.min(30, 730 / c.name.length),
      undefined,
      'font-weight="bold"',
    ) +
      `<svg x="20" y="72" width="440" height="300" overflow="hidden">${art}</svg>` +
      box(20, 72, 440, 300) +
      label(
        240,
        401,
        c.rarity + "  /  " + c.kind + (c.foil ? "  /  FOIL" : ""),
        16,
      ) +
      text(240, 448, c.power, 30, gold, 'font-weight="bold"') +
      lines(c.effect, 41)
        .map((line, i) => text(240, 482 + i * 24, line.trim(), 20))
        .join("") +
      lines(c.lore, 45)
        .map((line, i) =>
          text(
            240,
            542 + i * 21,
            line.trim(),
            17,
            undefined,
            'font-style="italic"',
          ),
        )
        .join("") +
      box(30, 585, 99, 55, 14) +
      box(351, 585, 99, 55, 14) +
      label(56, 618, "ATK") +
      text(101, 623, c.attack, 30) +
      label(377, 618, "HP") +
      text(419, 623, c.hp, 30) +
      label(240, 606, c.id, Math.min(15, 165 / c.id.length)) +
      label(240, 628, "No. " + String(c.number).padStart(3, "0")),
    c.foil,
  );
}
export function back(config) {
  const { wrap, label, text, box, gold } = layout(config.back);
  const rays = Array.from(
    { length: 36 },
    (_, i) =>
      `<path transform="rotate(${i * 10} 240 330)" d="M240 124L247 210 240 197 233 210Z" fill="${gold}"/>`,
  ).join("");
  return wrap(
    box(27, 27, 426, 618, 7) +
      label(240, 78, "bad.llc", 19) +
      rays +
      `<circle cx="240" cy="330" r="118" stroke="${gold}" fill="none"/><path d="M130 330Q240 202 350 330Q240 458 130 330M240 268Q192 330 240 392Q288 330 240 268" fill-rule="evenodd" fill="${gold}"/>` +
      text(240, 575, "Backlog & Dragons", 36) +
      label(240, 611, "Verify before you brag"),
  );
}
export function gallery(cards, edition, sealed, asOf) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 <title>Backlog &amp; Dragons | ${escape(edition)}</title><style>
 *{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at top,#242441,#0b0b14 65%);color:#fff3db;font:18px Georgia,serif;min-height:100vh;text-align:center}
 header{padding:50px 16px 30px}small,button,select,a{font: bold 13px monospace;letter-spacing:1px;color:#edc77c}
 h1{font-size:clamp(35px,6vw,76px);margin:14px 0;letter-spacing:-.04em}p{margin:10px auto 25px;font-style:italic}
 main{max-width:1400px;margin:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,305px),1fr));padding:12px 3vw 60px;gap:32px 22px}
 button,select{border:1px solid #756344;border-radius:8px;background:#161625;padding:12px;cursor:pointer}
 .card{width:100%;display:block;border:0;padding:0;position:relative;background:none;box-shadow:0 16px 35px #0008;border-radius:5%;overflow:hidden}
 article{width:100%;max-width:430px;margin:auto}img{display:block;width:100%}
 .foil:after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 38%,#7affff44,#fff7,#ff92ff55,transparent 62%) 0% 0/300% 100%;transition:background-position .85s;pointer-events:none}
 .foil:hover:after,.foil:focus-visible:after{background-position:100% 0}
 .reverse,.flipped .face{display:none}.flipped .reverse{display:block}
 a{display:inline-block;margin-top:15px}summary{cursor:pointer}details{overflow-wrap:anywhere}
 @media(prefers-reduced-motion:reduce){.foil:after{transition:none}}
 @media print{@page{margin:7mm}body{background:white}header,a,details,.foil:after{display:none}main{display:grid;grid-template-columns:repeat(3,63mm);gap:0;padding:0}article{break-inside:avoid}.card{box-shadow:none}}
 </style><header><small>BAD.LLC &nbsp; / &nbsp; ${sealed ? "SEALED LOCAL EDITION" : "PREVIEW"} &nbsp; / &nbsp; ${escape(edition)} &nbsp; / &nbsp; ${cards.length} CARDS${asOf ? ` &nbsp; / &nbsp; AGES AS OF ${escape(asOf)}` : ""}</small>
 <h1>Backlog &amp; Dragons</h1><p>Your epics were always legendary. Now they have foil.</p>
 <button id="flip">Flip all</button> <select aria-label="Filter rarity"><option value="">All rarities</option><option>Legendary</option><option>Rare</option><option>Uncommon</option><option>Common</option></select> <button onclick="print()">Print</button></header>
 <main>${cards
   .map(
     (
       c,
     ) => `<article data-rarity="${c.rarity}"><button class="card ${c.foil ? "foil" : ""}" aria-label="Flip ${escape(c.name)}"><img class="face" src="${c.id}.svg" alt="${escape(c.name + " " + c.power + " " + c.effect)}"><img class="reverse" src="back.svg" alt="Back"></button>
 <a download href="${c.id}.svg">Save ${c.id}</a>${c.summary ? `<details><summary>Source</summary>${escape(c.summary)}</details>` : ""}</article>`,
   )
   .join("")}</main>
 <script>const cards=[...document.querySelectorAll('.card')];for(const b of cards)b.onclick=()=>b.classList.toggle('flipped');
 document.querySelector('#flip').onclick=()=>{const next=!cards.every(b=>b.classList.contains('flipped'));cards.forEach(b=>b.classList.toggle('flipped',next))};
 document.querySelector('select').onchange=e=>cards.forEach(b=>b.parentNode.hidden=!!e.target.value&&b.parentNode.dataset.rarity!==e.target.value)</script></html>`;
}
