import { illustration } from "./art.mjs";
const xml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const colors = [
  ["#081b2d", "#18516a", "#a7eafa"],
  ["#231526", "#703752", "#ffd2bb"],
  ["#0a211b", "#246047", "#bbefd3"],
  ["#311713", "#993f25", "#ffdc89"],
  ["#231a38", "#503d76", "#e2cbfe"],
  ["#1b222c", "#49596c", "#c2e2e8"],
];
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const metal = "url(#metal)";
function text(x, y, label, size, fill, extra = "") {
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${xml(label)}</text>`;
}
// Georgia is missing on many machines and its stand-ins are wider. These are the
// widest advances of Gelasio (the same widths as Georgia), DejaVu Serif and Noto
// Serif, in hundredths of an em from space to tilde. The fonts installed here
// are never measured, so a sealed card comes out the same everywhere.
const [regular, heavy] = [
  "32 41 46 84 64 96 90 28 40 40 50 84 32 38 32 47 64 64 64 64 64 64 64 64 64 64 39 39 84 84 84 54 100 73 74 77 81 73 70 80 88 40 52 75 67 103 88 82 68 82 76 69 67 85 73 105 72 67 70 40 47 40 84 65 50 60 65 56 65 60 38 65 65 32 31 61 32 95 65 61 65 65 48 52 41 65 58 87 58 57 53 64 56 64 84",
  "35 44 53 84 70 96 91 31 48 48 53 84 35 42 35 48 71 70 70 70 70 70 70 70 70 70 37 37 84 84 84 59 100 78 85 80 87 77 71 86 95 47 60 87 71 111 92 88 76 88 84 73 75 88 78 113 81 74 73 48 48 48 84 71 50 65 70 61 70 64 44 70 73 38 37 70 38 106 73 67 70 70 53 57 47 73 61 87 65 59 57 65 57 65 84",
].map((list) => list.split(" ").map(Number));
export function width(s, bold = false) {
  const table = bold ? heavy : regular;
  return [...s].reduce(
    (sum, ch) => sum + (table[ch.charCodeAt(0) - 32] ?? 100) / 100,
    0,
  );
}
// The first line starts with a bold lead, which is part of s.
function lines(s, size, max, lead = "") {
  const out = [];
  let current = "";
  let extra = width(lead, true) - width(lead);
  for (const word of s.split(/ +/)) {
    const next = current ? current + " " + word : word;
    if (current && (width(next) + extra) * size > max) {
      out.push(current);
      current = word;
      extra = 0;
    } else current = next;
  }
  return [...out, current];
}
function crest(c, x, y, scale = 1) {
  const n = 4 + (c.crest % 5);
  const star = repeat(
    n,
    (i) =>
      `<path transform="rotate(${(360 * i) / n})" d="M0 -22L6 -7 0 -3 -6 -7Z"/>`,
  );
  const owl =
    '<path d="M-24 -17L-6 -11 0 -6 6 -11 24 -17 19 1 0 22 -19 1Z" fill="none" stroke="currentColor" stroke-width="3"/><path d="M-17 -6L-4 -1 -9 4ZM17 -6L4 -1 9 4ZM-4 5H4L0 14Z"/>';
  return `<g transform="translate(${x} ${y}) scale(${scale})" fill="currentColor" color="#ffe5aa">${c.guild.includes("Council") ? owl : star}</g>`;
}
function gradient(id, stops, horizontal = false) {
  return `<linearGradient id="${id}" x2="${horizontal ? 1 : 0}" y2="${horizontal ? 0 : 1}">${stops.map((s, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${s}"/>`).join("")}</linearGradient>`;
}
export function guildFront(c, image, scene) {
  const [ink, body, light] = colors[c.crest % colors.length];
  const type =
    (c.epic ? "Legendary " : "") +
    (c.typeLine ||
      (c.kind === "Artifact"
        ? "Artifact - " + c.school
        : "Creature - " + c.kind));
  const art = image
    ? `<image width="750" height="456" href="${image}" preserveAspectRatio="xMidYMid slice"/>`
    : `<svg width="750" height="456" viewBox="0 0 440 300" preserveAspectRatio="xMidYMid slice">${scene || illustration(c)}</svg>`;
  const cost = c.mana;
  const gold = "#fcdf9d",
    center = 'text-anchor="middle"',
    bold = 'font-weight="bold"';
  const pointLabel =
    c.points == null
      ? "UNESTIMATED"
      : c.points + (c.epic && c.measured ? " SP TOTAL" : " SP");
  const stats =
    c.attack == null
      ? ""
      : `<path d="M550 935H700L714 952V997L700 1011H550L535 995V952Z" fill="${ink}" stroke="${metal}" stroke-width="5"/><path d="M552 942H697L707 954V993L697 1004H552L542 993V954Z" fill="url(#bar)" stroke="#ae9266" stroke-width="1.5"/>${text(624, 989, c.attack + " / " + c.hp, 49, "#fff3d3", center + " " + bold)}`;
  const titleSize = Math.min(46, 540 / width(c.name, true));
  const rule = c.power + ". " + c.effect;
  let size = 33,
    ruleLines,
    quoteLines;
  const quote = '"' + c.lore + '"';
  for (; size >= 20; size--) {
    ruleLines = lines(rule, size, 628, c.power + ".");
    quoteLines = lines(quote, size - 2, 628);
    if (
      ruleLines.length * size * 1.13 + quoteLines.length * (size - 2) * 1.12 <=
      247
    )
      break;
  }
  const start = 639 + size;
  const divider = start + (ruleLines.length - 1) * size * 1.13 + 26;
  const words = ruleLines
    .map((s, i) => text(61, start + i * size * 1.13, s, size, "#22190f"))
    .join("")
    .replace(
      ">" + xml(c.power) + ". ",
      '><tspan font-weight="bold">' + xml(c.power) + ".</tspan> ",
    );
  const flavor = quoteLines
    .map((s, i) =>
      text(
        61,
        divider + size + 10 + i * (size - 2) * 1.12,
        s,
        size - 2,
        "#493628",
        'font-style="italic"',
      ),
    )
    .join("");
  const corners = repeat(
    2,
    (
      i,
    ) => `<g transform="${i ? "translate(750 0) scale(-1 1)" : ""}" fill="none" stroke="${metal}" stroke-width="2">
 <path d="M18 148V55L53 18H194M25 122L55 92M20 145L49 113H161M21 517L60 548M18 493L51 528H130M18 649L50 616H147M21 880L46 905"/>
 <path d="M20 102L60 22 156 20 90 30 44 56Z" fill="${body}"/>
 <path d="M31 114L40 132 31 150 22 132Z M31 491L40 509 31 527 22 509Z" fill="${gold}"/>
 </g>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="750" height="1050" viewBox="0 0 750 1050" font-family="Georgia,serif">
 <defs>
 ${gradient("metal", c.foil ? ["#936338", "#fff6bd", "#9eddd6", "#fff0ac", "#bf8950", "#f7d6aa", "#b5e3da", "#ffe8a6", "#96602b"] : ["#8b5d32", "#efca89", "#fff1c2", "#b18b53", "#fff2b4", "#947149"], true)}
 ${gradient("bar", [body, ink, ink, body])}
 ${gradient("paper", ["#ebd6b0", "#fff3d8", "#f4e5c9", "#e4cda9"])}
 ${gradient("gem", [light, body, ink])}
 <pattern id="weave" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M0 15L15 0 30 15 15 30Z" fill="none" stroke="${light}" stroke-width="1.3" opacity=".18"/></pattern>
 <clipPath id="frame"><rect x="15" y="15" width="720" height="1020" rx="28"/></clipPath>
 </defs>
 <rect width="750" height="1050" rx="44" fill="#090b0e"/>
 <g clip-path="url(#frame)">
 <rect width="750" height="1050" fill="${ink}"/><rect width="750" height="1050" fill="url(#weave)"/>
 <g transform="translate(0 90)">${art}</g>
 <path d="M15 95H735V544H15Z" fill="none" stroke="${metal}" stroke-width="4"/>
 <path d="M15 521L61 569V945L15 974ZM735 521L689 569V945L735 974Z" fill="url(#bar)"/>
 <path d="M34 596H716V915L691 946H59L34 915Z" fill="url(#paper)" stroke="${metal}" stroke-width="6"/>
 <path d="M42 607V911L63 938H685L708 911V607" fill="none" stroke="#856743" stroke-width="2"/>
 <rect y="952" width="750" height="95" fill="#090b0e"/>
 ${corners}
 <g stroke="${metal}" stroke-width="5" fill="url(#bar)">
 <path d="M56 30H686L719 65 686 103H55L31 67Z"/>
 <path d="M49 532H700L723 571 700 610H49L25 571Z"/>
 </g>
 ${text(62, 82, c.name, titleSize, "#fff5d9", bold)}
 <g transform="translate(661 67)">
 <circle r="48" fill="${ink}" stroke="${metal}" stroke-width="4"/>
 <path d="M0 -42L34 -20 36 18 0 42 -36 18 -34 -20Z" fill="url(#gem)" stroke="${light}" stroke-width="2"/>
 <path d="M-34 -20L-19 -15 0 -42 21 -15 34 -20 0 -42Z M-36 18L-19 15 0 42Z M36 18L19 15 0 42Z" fill="${light}" opacity=".65"/>
 ${text(0, 17, cost, 51, "white", center + " " + bold + ' stroke="#081421" stroke-width="3" paint-order="stroke"')}</g>
 ${text(57, 583, type, Math.min(34, 560 / width(type, true)), "#fff3cd", bold)}
 <path d="M665 529L699 549V590L665 611 631 590V549Z" fill="${ink}" stroke="${metal}" stroke-width="3"/>
 ${crest(c, 665, 570, 1.19)}
 ${words}
 <path d="M60 ${divider}H360l15 -5 15 5H689" fill="none" stroke="#997b51" stroke-width="1.7"/>
 ${flavor}
 ${text(62, 921, c.guild.toUpperCase(), 18, ink, bold + ' letter-spacing="2"')}
 ${text(688, 921, pointLabel, 17, ink, 'text-anchor="end" font-weight="bold" letter-spacing="1"')}
 ${text(42, 985, c.rarity.toUpperCase() + "   /   " + String(c.number).padStart(3, "0") + (c.foil ? "   /   FOIL" : ""), 19, gold, bold + ' letter-spacing="2"')}
 ${text(42, 1013, "BACKLOG & DRAGONS", 17, "#ded5bf", 'letter-spacing="3"')}
 ${stats}</g>
 <rect x="15" y="15" width="720" height="1020" rx="28" fill="none" stroke="${metal}" stroke-width="3"/>
 </svg>`;
}
