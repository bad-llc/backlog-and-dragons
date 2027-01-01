const palettes = [
  ["#15122e", "#833945", "#f36439", "#ffe299"],
  ["#101832", "#3a4a90", "#61cad7", "#fff6cf"],
  ["#21112f", "#803472", "#fb8796", "#ffe5b5"],
  ["#0b222d", "#096264", "#43bb92", "#fff1ad"],
  ["#23142d", "#57369c", "#b591ff", "#ffdfa3"],
  ["#171931", "#a14028", "#f9a539", "#fff4c6"],
];
const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
export function illustration({ kind, seed, number, power, crest }) {
  const [ink, mid, light, sun] =
    palettes[
      crest == null
        ? (seed + number + (seed % 2 === 0 ? 2 : 0)) % 6
        : [1, 2, 3, 0, 4, 5][crest % 6]
    ];
  let state = seed;
  const rnd = (n) =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) % n;
  const path = (d, fill = ink, extra = "") =>
    `<path fill="${fill}" d="${d}" ${extra}/>`;
  const circle = (x, y, r, fill) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const twin = (shape) =>
    shape + '<g transform="translate(440 0) scale(-1 1)">' + shape + "</g>";
  const star = (x, y, s) =>
    path(
      `M${x} ${y - s}l2 ${s - 2} 5 2-5 2-2 ${s - 2}-2 -${s - 2}-5 -2 5 -2Z`,
      sun,
    );
  const eye = (x, y, r) =>
    circle(x, y, r, ink) +
    circle(x, y, r * 0.78, sun) +
    circle(x, y, r * 0.51, light) +
    path(
      `M${x} ${y - r * 0.65}q${r * 0.51} ${r * 0.65} 0 ${r * 1.3}q-${r * 0.51} -${r * 0.65} 0 -${r * 1.3}`,
    ) +
    circle(x + r * 0.21, y - r * 0.3, r * 0.12, "white");
  const sky =
    `<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${ink}"/><stop offset=".56" stop-color="${mid}"/><stop offset="1" stop-color="${light}"/></linearGradient></defs><rect width="440" height="300" fill="url(#sky)"/>` +
    repeat(72, () => circle(rnd(440), rnd(180), rnd(3) * 0.55 + 0.3, sun)) +
    repeat(6, () => star(rnd(420) + 10, rnd(125) + 20, 6 + rnd(7))) +
    repeat(
      3,
      (i) =>
        `<circle cx="220" cy="148" r="${111 + i * 9}" stroke="${sun}" stroke-opacity=".5" fill="none"/>`,
    ) +
    circle(220, 148, 105, sun) +
    repeat(13, () =>
      path(
        `M${rnd(440) - 60} ${100 + rnd(120)}l${50 + rnd(110)} -3 -23 4 45 2Z`,
        light,
      ),
    ) +
    repeat(3, (i) =>
      path(
        "M0 300 " +
          repeat(19, (j) => `L${j * 25} ${125 + 36 * i + rnd(64)} `) +
          "V300Z",
        [mid, light, mid][i],
      ),
    );
  const dragon =
    path(
      "M70 301Q50 247 112 178L55 192 155 111 102 115 220 48 206 83 329 24 281 96 310 116 305 135 384 163 355 200 266 181 231 208 335 214 301 238 221 231Q261 256 277 301Z",
    ) +
    path(
      "M93 280L133 193 104 204 205 121 160 127 272 83 231 118 279 107 303 140 269 131 227 150 254 158 177 189 213 186 156 255 171 206Z",
      mid,
    ) +
    path(
      "M129 160L225 97 191 106 316 36 271 88 263 85 293 57 219 105 252 99Z M217 150L300 122 282 138 252 149Z M306 141L379 163 347 169Z",
      light,
    ) +
    path(
      "M252 149L289 140 274 154Z M350 178l10 -9 7 4Z M265 180l13 1 -4 19Z M286 183l10 2 -5 11Z M334 193l14 3 -12 14Z M247 213l7 -11 7 11Z",
      sun,
    ) +
    repeat(6, (i) =>
      path(`M${182 - i * 12} ${162 + i * 19}l-23 20 17 -8Z`, light),
    ) +
    path(
      "M227 237Q307 272 323 300H277Z M111 290L55 214 70 262 5 218 43 300Z",
      ink,
    );
  const robe =
    path(
      "M66 300L100 244 152 215 132 174 168 82 220 35 272 82 308 174 288 215 340 244 374 300Z",
    ) +
    twin(
      path(
        "M86 300L124 246 180 220 151 171 184 89 220 46 203 100 172 163 216 230Z",
        mid,
      ) +
        path(
          "M121 248L198 219 113 274 153 243Z M141 300L206 238 169 300Z M158 155L178 89 207 59Z",
          light,
        ),
    ) +
    path("M167 160L220 96 273 160 220 213Z") +
    twin(path("M182 151L213 161 206 170 190 166Z", sun)) +
    path("M220 225l21 24-21 35-21 -35Z", light) +
    star(220, 250, 16);
  const armor = twin(
    path("M220 212L164 173 115 46 175 102 220 78Z", ink) +
      path("M215 94L215 196 203 169 203 154 145 98 183 113Z", light) +
      path("M145 98L215 139 178 128Z", sun),
  );
  const machine =
    twin(
      path(
        "M220 282L145 229 145 86 111 63V48H220V68H165V93L213 150 163 215 220 250Z",
      ) +
        path("M220 70H169Q170 117 220 145Z M220 161L170 222H220Z", mid) +
        path("M220 115L184 103 220 144Z M220 188L171 221H220Z", light) +
        path("M124 54H220V60H124Z M155 100L196 151 155 204Z", light) +
        path("M220 232H133L119 248H220Z") +
        path("M220 237H143L136 242H220Z", sun),
    ) + star(220, 154, 22);
  const beast =
    twin(
      path("M220 300H81L121 240 52 149 127 169 70 34 181 111 220 80Z") +
        path(
          "M84 54L178 130 133 132Z M83 168L181 201 122 201Z M112 292L160 238 148 291Z",
          mid,
        ) +
        path("M129 141L198 165 185 184 145 169Z", sun) +
        path("M147 215L205 237 177 264Z", light),
    ) + eye(220, 126, 24);
  const subject = {
    Wyrm: dragon,
    Hero: robe + armor,
    Seer: robe + eye(220, 150, 34),
    Artifact:
      power === "Rollback"
        ? machine
        : twin(
            path("M220 34L135 147 220 273Z") +
              path("M215 61L157 147 215 239Z", light),
          ) + eye(220, 147, 47),
    Monster: beast,
    Spirit: robe,
    Curse:
      twin(path("M220 194L117 170 57 79 152 132 112 58 220 119Z")) +
      eye(220, 147, 61),
    Construct: robe + path("M157 111H283V193H157Z", mid) + eye(220, 152, 36),
  }[kind];
  const portrait =
    seed % 2
      ? subject
      : '<g transform="translate(440 0) scale(-1 1)">' + subject + "</g>";
  return (
    sky +
    portrait +
    twin(
      repeat(16, () => {
        const x = rnd(122),
          h = 24 + rnd(80);
        return path(`M${x - 18} 300l18 -${h} 18 ${h}Z`);
      }),
    ) +
    repeat(26, () => circle(rnd(440), 190 + rnd(110), 1 + rnd(2), sun))
  );
}
