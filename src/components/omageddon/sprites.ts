// ============================================
// OMAgeddon — Figuren und Waffen als Vektorgrafik
// ============================================
// Alles ist hier als SVG gezeichnet und wird beim Start einmal in Texturen umgerechnet (renderer.ts).
// Es gibt keine Bilddateien: nichts zu laden, scharf auf jedem Bildschirm. Die Waffen-SVGs dienen auch als
// Symbole im Laden (weaponIcon).

import type { HeroId, WeaponId } from "@/lib/omageddon/data";

const INK = "#07070d", TEAL = "#2dd4bf", RED = "#ff5c6c", GOLD = "#fbbf24";
const fill = (d: string, f: string, x = "") => `<path d="${d}" fill="${f}" ${x}/>`;
const line = (d: string, c: string, w: number, x = "") =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const ink = (w: number) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"`;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const mirror = (s: string) => `<g transform="scale(-1 1)">${s}</g>`;

const linear = (id: string, attrs: string, stops: [number, string][]) =>
  `<linearGradient id="${id}" ${attrs}>${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`;
const radial = (id: string, attrs: string, stops: [number, string][]) => linear(id, attrs, stops).replaceAll("linearGradient", "radialGradient");

const LENSES = {
  normal: [[0, "#d8fffa"], [0.5, "#5eead4"], [1, "#12998a"]],
  low: [[0, "#ffe0e3"], [0.5, "#ff5c6c"], [1, "#a3101f"]],
  level: [[0, "#fffbe0"], [0.5, GOLD], [1, "#b87708"]],
} satisfies Record<string, [number, string][]>;
export type Mood = keyof typeof LENSES;

const DEFS =
  linear("sc", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#d0303f"], [1, "#7d1a27"]])
  + linear("hair", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#f4f6fc"], [0.5, "#bcc1d2"], [1, "#777c94"]])
  + linear("skin", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#f0bd9f"], [0.6, "#d79c80"], [1, "#a96a5d"]])
  + radial("kn", 'cx=".35" cy=".3" r=".8"', [[0, "#ff8a96"], [0.45, "#e32c40"], [1, "#6d0f1c"]]);

export interface SpriteDef {
  svg: string;
  /** Sichtfenster der Zeichnung: x, y, Breite, Höhe — 0/0 ist der Ankerpunkt */
  box: [number, number, number, number];
  /** Zeichnungs-Einheiten → Welt-Einheiten */
  scale: number;
  /** Einzelbilder der Bewegung (das erste entspricht `svg`) */
  frames?: string[];
}
const sprite = (body: string, box: SpriteDef["box"], scale: number, defs = DEFS): SpriteDef => ({
  svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(" ")}" width="${box[2]}" height="${box[3]}"><defs>${defs}</defs>${body}</svg>`,
  box, scale,
});

// ── Figuren (Kugelradius 200) ──

const O = ink(13);
const HERO_SCALE = 0.21;

function heroBody(mood: Mood): string {
  const pin = (c: string) => line("M-110 -190L170 -345", INK, 38) + line("M-110 -190L170 -345", "#b9bdcc", 16)
    + `<circle cx="185" cy="-353" r="44" fill="${c}" ${O}/><ellipse cx="171" cy="-368" rx="12" ry="8" fill="#fff" opacity=".85"/>`;
  const thin = ink(8);
  const brow = mood === "low" ? fill("M-150 -108L-28 -66L-32 -42L-154 -80Z", "#f4f6fc", thin)
    : mood === "level" ? fill("M-150 -104Q-90 -146 -30 -112L-34 -90Q-90 -118 -146 -80Z", "#f4f6fc", thin)
      : fill("M-152 -86Q-90 -106 -26 -78L-30 -55Q-90 -80 -150 -62Z", "#f4f6fc", thin);
  const mouth = mood === "low" ? fill("M-42 92H42V116H-42Z", "#fff", thin) + line("M-20 92V116M0 92V116M20 92V116", INK, 5)
    : mood === "level" ? fill("M-48 84Q0 98 48 84Q34 122 0 122Q-34 122 -48 84Z", "#8f3a40", thin)
      : line("M-40 98Q8 106 46 86", INK, 11);
  const eye = (x: number) => `<circle cx="${x}" cy="2" r="66" fill="url(#lens)" stroke="${INK}" stroke-width="24"/><circle cx="${x}" cy="2" r="67" fill="none" stroke="#ededf5" stroke-width="9"/>`
    + fill(`M${x - 48} -6A50 50 0 0 1 ${x - 6} -47L${x - 22} -26A36 36 0 0 0 ${x - 36} 0Z`, "#fff", 'opacity=".9"')
    + `<path d="M${x - 36} 10Q${x} -20 ${x + 36} 10Q${x} 32 ${x - 36} 10Z" fill="#07201e" opacity=".8"/><circle cx="${x}" cy="7" r="12" fill="#fff"/>`;
  return pin(TEAL) + mirror(pin(RED))
    + `<ellipse cx="0" cy="-222" rx="98" ry="78" fill="url(#hair)" ${O}/>`
    + line("M-70 -206C-54 -272 40 -286 66 -234M-46 -186C-14 -238 44 -238 66 -200", "#7d8299", 9) + line("M-78 -236C-66 -262 -44 -278 -14 -282", "#fff", 8)
    + `<ellipse cx="0" cy="0" rx="204" ry="186" fill="url(#skin)" ${O}/>` + fill("M60 178C130 130 160 60 150 -40L196 -30C204 60 160 150 60 178Z", "#7a3f42", 'opacity=".4"')
    + fill("M-203 14C-206 -110 -110 -186 0 -186C110 -186 206 -110 203 14C180 -60 110 -112 0 -128C-110 -112 -180 -60 -203 14Z", "url(#hair)", O)
    + line("M-178 -46C-140 -112 -80 -150 -14 -166M178 -46C140 -112 80 -150 14 -166", "#7d8299", 8) + line("M-184 -66C-164 -114 -126 -146 -88 -160", "#fff", 8)
    + [-201, 201].map((x) => `<circle cx="${x}" cy="52" r="15" fill="${GOLD}" ${thin}/>`).join("")
    + line("M-150 78L-128 72M-148 94L-124 86M150 78L128 72M148 94L124 86M-62 80Q-74 96 -66 114M66 80Q78 96 70 114", "#96584d", 6) + line("M-14 58Q0 70 14 58", "#6e3f38", 8)
    + eye(-80) + eye(80) + line("M-14 -4Q0 -14 14 -4", "#ededf5", 10) + brow + mirror(brow) + mouth
    + fill("M-172 112C-110 160 110 160 172 112C184 136 180 158 160 172C90 214 -90 214 -160 172C-180 158 -184 136 -172 112Z", "url(#sc)", O)
    + line("M-158 150C-90 188 90 188 158 150", "#5c101c", 9) + line("M-164 126C-100 168 100 168 164 126", RED, 6);
}
/** Leuchtfarbe der Augen, für alle Figuren gleich: Türkis, bei wenig Leben Rot, beim Levelaufstieg Gold */
const EYES: Record<Mood, string> = { normal: "#5eead4", low: "#ff5c6c", level: GOLD };

/** Wächter: Helm mit Geweih und Sehschlitzen */
function guardBody(mood: Mood): string {
  const c = EYES[mood], thin = ink(8);
  const antler = (glow: string) => {
    const d = "M70 -165C84 -230 120 -250 128 -330M96 -226C140 -236 168 -270 176 -318M84 -196C140 -200 196 -214 226 -262";
    return line(d, INK, 46) + line(d, "#e2c79c", 24) + line(d, glow, 6, 'opacity=".85"');
  };
  const slit = "M-150 -28L-34 8L-40 44L-128 26Z";
  return antler(RED) + mirror(antler(TEAL))
    + `<ellipse cx="0" cy="0" rx="204" ry="186" fill="url(#steel)" ${O}/>`
    + fill("M0 -186C110 -186 206 -110 203 14C200 90 160 150 100 170L60 60L74 -40Z", "#0b0c1a", 'opacity=".35"')
    + line("M-186 -40C-164 -112 -112 -156 -46 -168", TEAL, 9) + line("M186 -40C164 -112 112 -156 46 -168", RED, 9)
    + fill("M-168 -40Q0 -4 168 -40L150 62Q0 96 -150 62Z", "#0a0b16", thin)
    + `<g filter="url(#gl)" opacity=".9">${fill(slit, c)}${mirror(fill(slit, c))}</g>` + fill(slit, c) + mirror(fill(slit, c)) + fill("M-120 -6L-52 14L-56 30L-114 16Z", "#fff") + mirror(fill("M-120 -6L-52 14L-56 30L-114 16Z", "#fff"))
    + fill("M-26 -206H26L34 -60L0 34L-34 -60Z", "url(#ridge)", O) + line("M0 60V166", INK, 9)
    + line("M-112 92L-58 104M-100 122L-54 132M112 92L58 104M100 122L54 132", INK, 13) + (mood === "level" ? line("M-34 148Q0 164 34 148", c, 9) : "")
    + fill("M-172 116C-110 166 110 166 172 116C186 140 180 162 160 176C90 216 -90 216 -160 176C-180 162 -186 140 -172 116Z", "url(#cape)", O) + line("M-160 132C-96 172 96 172 160 132", "#8ff5e6", 6);
}

/** Blocky: Würfel aus Spielsteinen mit Bildschirmgesicht */
function blockyBody(mood: Mood): string {
  const c = EYES[mood], s = 88;
  const block = (x: number, y: number, col: string) => `<g transform="translate(${x} ${y})"><rect width="${s}" height="${s}" fill="${col}" ${ink(9)}/>`
    + fill(`M5 5H${s - 5}L${s - 18} 18H18Z`, "#fff", 'opacity=".42"') + fill(`M${s - 5} 5V${s - 5}L${s - 18} ${s - 18}V18Z`, "#1c0a4a", 'opacity=".4"') + fill(`M5 ${s - 5}H${s - 5}L${s - 18} ${s - 18}H18Z`, "#1c0a4a", 'opacity=".55"') + line("M26 38V26H38", "#fff", 6, 'opacity=".9"') + "</g>";
  const colors = ["#a78bfa", "#8b6cf0", "#7450d8", "#9a7cf6"];
  let body = "";
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) body += block(-2 * s + x * s, -2 * s + y * s, colors[(x * 3 + y * 5) % 4]);
  const pix = (list: number[][], ox: number) => list.map(([x, y]) => `<rect x="${ox + x * 16}" y="${-62 + y * 16}" width="15.5" height="15.5" fill="${c}"/>`).join("");
  const eyeL = mood === "low" ? [[0, 2], [1, 2], [2, 3], [3, 3], [1, 3], [2, 4], [1, 4], [0, 3]] : [[0, 0], [0, 1], [1, 1], [0, 2], [1, 2], [2, 2], [3, 2], [0, 3], [1, 3], [2, 3], [3, 3], [1, 4], [2, 4]];
  const eyes = pix(eyeL, -112) + pix(eyeL.map(([x, y]) => [-x, y]), 96);
  const mouth = mood === "low" ? [[0, 8], [1, 7], [2, 8], [3, 7], [4, 8], [5, 7], [6, 8]] : mood === "level" ? [[0, 6], [6, 6], [0, 7], [1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8]] : [[0, 6], [6, 6], [1, 7], [2, 7], [3, 7], [4, 7], [5, 7]];
  const face = eyes + pix(mouth, -56);
  return block(-2 * s, -3 * s, "#a78bfa") + block(s, -3 * s, "#8b6cf0") + body
    + `<rect x="-150" y="-92" width="300" height="190" rx="34" fill="#07141c" ${O}/><rect x="-140" y="-82" width="280" height="170" rx="26" fill="none" stroke="#33435e" stroke-width="7"/>` + fill("M-128 -72H-40L-84 76H-128Z", "#fff", 'opacity=".06"')
    + `<g filter="url(#gl)" opacity=".85">${face}</g>${face}<rect x="-98" y="-12" width="15" height="15" fill="#fff"/><rect x="82" y="-12" width="15" height="15" fill="#fff"/>`;
}

const HERO_ART: Record<HeroId, (mood: Mood) => string> = { oma: heroBody, guard: guardBody, blocky: blockyBody };
const HERO_DEFS = `<filter id="gl" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="12"/></filter>`
  + radial("steel", 'cx=".34" cy=".25" r=".9"', [[0, "#7c86b4"], [0.4, "#3d4368"], [1, "#15172b"]]) + linear("ridge", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#8a92bd"], [1, "#2c3052"]]) + linear("cape", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#1fae9c"], [1, "#0b4f4a"]]);
const hero = (mood: Mood, id: HeroId = "oma") => sprite(HERO_ART[id](mood), [-245, -410, 490, 640], HERO_SCALE, DEFS + HERO_DEFS + radial("lens", 'cx=".5" cy=".5" r=".6"', LENSES[mood]));
const shoe = (c: string) => sprite(
  fill("M-46 -46H46L54 22H-54Z", "#55557a", O) + line("M-22 -8H22M-24 8H20", "#ededf5", 7) + fill("M-62 20H62V54H-58Q-68 38 -62 20Z", c, O),
  [-80, -65, 160, 135], HERO_SCALE,
);
/** Schalende: Ankerpunkt an der Schulter, damit es im Lauf schwingen kann */
const tail = (from: string, to: string, edge: string) => sprite(
  `<g transform="translate(-120 -140)">${fill("M120 120C200 90 240 160 320 118C350 102 372 96 398 66C392 130 360 162 318 174C344 178 364 172 384 164C350 214 280 222 220 196C180 180 150 186 110 172Z", "url(#sc)", O)}${line("M150 128C215 112 250 178 325 140", edge, 7)}</g>`,
  [-25, -90, 320, 180], HERO_SCALE, linear("sc", 'x1="0" y1="0" x2="1" y2="1"', [[0, from], [1, to]]),
);
/** Blocky zieht lose Steine hinter sich her */
const stones = sprite(
  [[60, -30, 62, "#2dd4bf"], [142, 6, 52, "#fbbf24"], [214, -34, 42, "#ff5c6c"]].map(([x, y, w, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${w}" fill="${c}" ${ink(9)}/><rect x="${Number(x) + 9}" y="${Number(y) + 9}" width="${Number(w) - 18}" height="8" fill="#fff" opacity=".6"/>`).join(""),
  [-25, -90, 320, 180], HERO_SCALE,
);

// ── Waffen (rund 200 breit, zeigen nach rechts) ──
// Jede Stufe sieht deutlich stärker aus: Stahl → türkis geladen → golden glühend.

const X = ink(10);
const blur = (id: string, d: number) => `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${d}"/></filter>`;
const TIER = [
  { glow: "", edge: "#aab2c8", light: "#ffffff", a: "#ff8a96", b: "#c21d33", c: "#5c0b17" },
  { glow: "#2dd4bf", edge: "#39c7b6", light: "#d8fffa", a: "#a6fff2", b: "#14a796", c: "#064e48" },
  { glow: "#ffb020", edge: "#e79a1a", light: "#fff6cf", a: "#fff0a8", b: "#f0a012", c: "#7a4302" },
];
const WEAPON_DEFS = (t: number) => blur("b", 7) + blur("s", 3)
  + linear("steel", 'x1="0" y1="0" x2="0" y2="1"', [[0, TIER[t].light], [0.45, TIER[t].edge], [0.55, "#5d6680"], [1, "#2c3247"]])
  + linear("wood", 'gradientUnits="userSpaceOnUse" x1="0" y1="-12" x2="0" y2="12"', [[0, "#c98a55"], [0.45, "#8a4f2a"], [1, "#3d1f12"]])
  + linear("brass", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#fff3c0"], [0.4, "#eab03a"], [1, "#7a4a0c"]])
  + radial("knob", 'cx=".35" cy=".3" r=".8"', [[0, TIER[t].a], [0.45, TIER[t].b], [1, TIER[t].c]])
  + linear("can", 'x1="0" y1="0" x2="0" y2="1"', t === 0 ? [[0, "#ffb3dc"], [0.5, "#e8479f"], [1, "#7a1254"]] : t === 1 ? [[0, "#b4fff3"], [0.5, "#17a898"], [1, "#07403f"]] : [[0, "#fff2b0"], [0.5, "#f2a01e"], [1, "#7d3205"]])
  + radial("lens", 'cx=".5" cy=".5" r=".6"', [[0, "#ffffff"], [0.45, t === 2 ? "#ffe07a" : "#7dfff0"], [1, t === 2 ? "#d97706" : "#0d9488"]])
  + radial("wool", 'cx=".34" cy=".28" r=".85"', t === 0 ? [[0, "#c9b4ff"], [0.45, "#7c4fe0"], [1, "#2c1470"]] : t === 1 ? [[0, "#b4fff3"], [0.45, "#17a898"], [1, "#07403f"]] : [[0, "#fff2b0"], [0.45, "#f2a01e"], [1, "#7d3205"]]);

function weaponArt(id: WeaponId, tier: number): string {
  const t = tier - 1, k = TIER[t];
  if (id === "needles") {
    const one = (knob: string) => (k.glow ? line("M-60 0H92", k.glow, 26, 'opacity=".75" filter="url(#b)"') : "")
      + fill("M-84 -8L66 -8Q92 -5 108 0Q92 5 66 8L-84 8Z", "url(#steel)", ink(8)) + line("M-70 -3H70", "#fff", 3, 'opacity=".9"')
      + line("M-58 -8L-50 8M-46 -8L-38 8M-34 -8L-26 8", knob === "knob" ? "#ff5c6c" : "#8ff5e6", 5)
      + `<circle cx="-90" r="20" fill="url(#knob)" ${ink(8)}/><ellipse cx="-97" cy="-8" rx="7" ry="4.5" fill="#fff" opacity=".9"/>`;
    return `<g transform="translate(0 -21) rotate(8)">${one("knob")}</g><g transform="translate(0 21) rotate(-8)">${one("teal")}</g>`;
  }
  if (id === "cane") {
    const hook = "M50 8H-60C-100 8 -108 -44 -76 -52C-58 -56 -46 -42 -52 -26";
    return (k.glow ? line("M0 8H104", k.glow, 34, 'opacity=".7" filter="url(#b)"') : "")
      + line(hook, INK, 35) + line(hook, "url(#wood)", 19) + line("M46 3H-60C-90 3 -98 -40 -76 -46", "#f0bd88", 4, 'opacity=".75"')
      + [-44, 0].map((x) => `<rect x="${x}" y="-7" width="13" height="30" rx="4" fill="url(#brass)" ${ink(6)}/>`).join("")
      + fill("M34 -14H78L92 -8V24L78 30H34Z", "url(#steel)", X) + line("M42 8H74", t === 2 ? "#ffd75e" : "#5eead4", 6) + (t > 0 ? fill("M44 -14L52 -30H66L74 -14Z", "url(#brass)", ink(7)) : "")
      + `<ellipse cx="96" cy="8" rx="11" ry="17" fill="url(#lens)" ${ink(7)}/><ellipse cx="96" cy="8" rx="17" ry="24" fill="${t === 2 ? "#ffcf4a" : "#5eead4"}" opacity=".45" filter="url(#s)"/>`;
  }
  if (id === "pan") {
    return (k.glow ? `<circle cx="44" r="64" fill="${k.glow}" opacity=".6" filter="url(#b)"/>` : "")
      + line("M-104 0H-6", INK, 32) + line("M-104 0H-6", "url(#wood)", 18) + line("M-98 -4H-16", "#f0bd88", 3.5, 'opacity=".75"') + fill("M-22 -12H0V12H-22Z", "url(#steel)", ink(7))
      + `<circle cx="44" r="58" fill="url(#steel)" ${X}/><circle cx="44" r="46" fill="#191c2c"/><circle cx="44" r="46" fill="none" stroke="${k.glow || "#59617f"}" stroke-width="5"/>` + line("M10 -26A44 44 0 0 1 44 -44", "#fff", 5, 'opacity=".55"')
      + fill("M22 -14C30 -34 54 -26 62 -18C82 -14 78 8 66 14C62 32 38 30 32 20C12 20 10 -4 22 -14Z", "#fdfaf0", ink(3)) + `<circle cx="46" cy="-1" r="12" fill="#ffb81f"/><circle cx="42" cy="-5" r="4" fill="#fff3b0"/>`;
  }
  if (id === "teeth") {
    const gum = t === 1 ? "#17a898" : t === 2 ? "#d97a10" : "#f0627a", tooth = t === 2 ? "#ffd75e" : "#fdfbf2";
    const row = [-58, -36, -13, 11, 34].map((x, i) => `<rect x="${x}" y="${-24 + Math.abs(i - 2) * -2}" width="22" height="30" rx="7" fill="${tooth}" ${ink(5)}/><rect x="${x + 5}" y="${-19 + Math.abs(i - 2) * -2}" width="4" height="15" rx="2" fill="#fff"/>`).join("");
    const half = row + fill("M-76 -12C-80 -76 80 -76 76 -12C60 -34 30 -26 0 -24C-30 -26 -60 -34 -76 -12Z", gum, X) + line("M-54 -42C-30 -58 20 -60 42 -48", "#fff", 6, 'opacity=".55"');
    return (k.glow ? `<ellipse rx="86" ry="66" fill="${k.glow}" opacity=".6" filter="url(#b)"/>` : "") + `<ellipse rx="60" ry="30" fill="#3a0a1c"/><g transform="translate(0 -9)">${half}</g><g transform="translate(0 13) scale(1 -1)">${half}</g>`;
  }
  if (id === "spray") {
    return (k.glow ? line("M-60 0H70", k.glow, 70, 'opacity=".5" filter="url(#b)"') : "")
      + `<rect x="-88" y="-34" width="122" height="68" rx="13" fill="url(#can)" ${X}/><rect x="-88" y="-34" width="14" height="68" rx="6" fill="url(#steel)" ${ink(6)}/>` + fill("M34 -28Q58 -24 60 -10V10Q58 24 34 28Z", "url(#steel)", ink(8))
      + `<rect x="58" y="-14" width="26" height="28" rx="6" fill="#fdfbf2" ${ink(8)}/><circle cx="86" r="6" fill="${INK}"/><rect x="-60" y="-25" width="78" height="9" rx="4" fill="#fff" opacity=".6"/>`
      + range(5).map((i) => `<circle cx="${(-22 + Math.cos(i * 1.2566) * 12).toFixed(1)}" cy="${(5 + Math.sin(i * 1.2566) * 12).toFixed(1)}" r="8.5" fill="#fff"/>`).join("") + '<circle cx="-22" cy="5" r="7" fill="#ffc02e"/>';
  }
  const strands = "M-56 -30Q0 -70 54 -34M-62 -8Q-4 -46 62 -10M-60 16Q0 -20 60 18M-46 42Q0 10 46 44M-30 -56Q-58 0 -30 56M-8 -64Q-30 0 -8 64M18 -62Q50 -4 20 60";
  return (k.glow ? `<circle r="70" fill="${k.glow}" opacity=".6" filter="url(#b)"/>` : "")
    + `<clipPath id="ball"><circle r="62"/></clipPath><circle r="64" fill="url(#wool)" ${X}/><g clip-path="url(#ball)">${line(strands, "#12062e", 10, 'opacity=".4"')}${line(strands, k.glow ? k.light : "#dccdff", 5, 'opacity=".8" transform="translate(-1 -2)"')}<circle cx="16" cy="18" r="74" fill="none" stroke="#0a0420" stroke-width="30" opacity=".35"/></g>`
    + `<ellipse cx="-24" cy="-32" rx="17" ry="10" transform="rotate(-35 -24 -32)" fill="#fff" opacity=".6"/>`
    + line("M34 -50Q52 -90 82 -76", INK, 16) + line("M34 -50Q52 -90 82 -76", "#d9b98a", 7)
    + `<circle cx="86" cy="-74" r="22" fill="#ff9a2e" opacity=".8" filter="url(#b)"/>` + fill("M86 -96L92 -80L108 -74L92 -68L86 -52L80 -68L64 -74L80 -80Z", "#ffd75e") + `<circle cx="86" cy="-74" r="7" fill="#fff"/>`;
}
const WEAPON_BOX: SpriteDef["box"] = [-125, -110, 250, 220];
const weapon = (id: WeaponId, tier: number, scale: number) => sprite(weaponArt(id, tier), WEAPON_BOX, scale, WEAPON_DEFS(tier - 1));
export const weaponIcon = (id: WeaponId, tier = 1): string => `data:image/svg+xml,${encodeURIComponent(weapon(id, tier, 1).svg)}`;
export const heroIcon = (mood: Mood, id: HeroId = "oma"): string => `data:image/svg+xml,${encodeURIComponent(hero(mood, id).svg)}`;

// ── Gegner (rund 100 breit), jeweils mehrere Bilder für die Bewegung ──

const E = ink(8);

function bugFrame(f: number): string {
  const swing = [0, 1, 0, -1][f];
  const leg = (y: number, knee: number, foot: number, s: number) => {
    const d = `M24 ${y}L${46 + s * 2} ${knee - s * 5}L${60 + s * 3} ${foot + s * 7}`;
    return line(d, INK, 13) + line(d, "#a33c14", 5);
  };
  const legs = (s: number) => leg(-16, -34, -20, s) + leg(2, -6, 14, -s) + leg(18, 20, 42, s);
  const eye = (x: number) => `<circle cx="${x}" cy="17" r="12" fill="url(#eye)" ${ink(5)}/><circle cx="${x * 0.86}" cy="20" r="5" fill="#1a0610"/><circle cx="${x * 0.86 - 3}" cy="16" r="2.6" fill="#fff"/>`;
  const lid = fill("M2 11L26 2L28 10L4 20Z", "#451322", ink(3));
  return legs(swing) + mirror(legs(-swing))
    + `<ellipse cy="-10" rx="42" ry="38" fill="url(#shell)" ${E}/>`
    + fill("M-34 -26A40 36 0 0 1 34 -26Q0 -40 -34 -26Z", "#ffe0a3", 'opacity=".35"') + line("M0 -46V16", "#5f1606", 5)
    + [[-20, -16, 7], [20, -16, 7], [-24, 4, 5], [24, 4, 5], [-12, -34, 4.5], [12, -34, 4.5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#6b1a08" opacity=".8"/>`).join("")
    + line("M34 6A38 34 0 0 1 12 24", "#ffc27a", 4, 'opacity=".8"') + `<ellipse cx="-19" cy="-31" rx="13" ry="6" transform="rotate(-32 -19 -31)" fill="#fff" opacity=".7"/>`
    + line("M-12 32Q-24 44 -34 38M12 32Q24 44 34 38", INK, 6)
    + `<ellipse cy="20" rx="29" ry="20" fill="url(#head)" ${E}/>` + fill("M5 34Q18 42 7 52Q2 46 1 38Z", "#ffe9c4", ink(4)) + mirror(fill("M5 34Q18 42 7 52Q2 46 1 38Z", "#ffe9c4", ink(4)))
    + eye(-13) + eye(13) + lid + mirror(lid);
}
const BUG_DEFS = radial("shell", 'cx=".36" cy=".22" r=".9"', [[0, "#ffc667"], [0.35, "#ff7a2e"], [0.75, "#c23a12"], [1, "#6d1507"]])
  + radial("head", 'cx=".4" cy=".2" r=".9"', [[0, "#8a3550"], [0.5, "#4a1730"], [1, "#1e0716"]]) + radial("eye", 'cx=".4" cy=".35" r=".7"', [[0, "#ffffff"], [0.6, "#ffe98a"], [1, "#e39b1c"]]);

const GLITCH = "M-36 -44H20V-36H36V-24H46V30H34V44H16V32H6V46H-10V32H-20V44H-36V28H-46V-30H-36Z";
function glitchFrame(f: number): string {
  // Drei waagerechte Scheiben verrutschen gegeneinander, dazu Farbsäume wie bei einem Bildfehler
  const shift = [[0, 0, 0], [6, -5, 2], [-2, 3, -6], [0, -7, 4]][f];
  const rects = [[-60, 40], [-20, 26], [6, 54]];
  const face = `<rect x="-32" y="-24" width="66" height="34" rx="5" fill="#1a0930" ${ink(5)}/>`
    + fill("M-24 -16H-6V-6H-14V2H-24Z", "#8ffff2") + fill("M26 -16H8V-6H16V2H26Z", "#8ffff2") + `<g opacity=".6" filter="url(#s)">${fill("M-24 -16H-6V2H-24ZM8 -16H26V2H8Z", "#2dd4bf")}</g>`
    + line("M-16 22H-8V16H0V22H8V16H16V22H22", "#2b0838", 6);
  const body = fill(GLITCH, "#2ef0e0", 'transform="translate(-7 1)" opacity=".85"') + fill(GLITCH, "#ff3355", 'transform="translate(7 -1)" opacity=".85"')
    + fill(GLITCH, "url(#gl)", E) + fill("M-32 -40H16V-34H-32ZM-42 -26H-36V10H-42Z", "#ffe1f3", 'opacity=".75"') + line("M-42 -14H42M-42 14H42M-34 28H32", "#1a0930", 2.5, 'opacity=".25"') + face;
  return blur("s", 3) + rects.map(([y, h], i) => `<clipPath id="c${i}"><rect x="-80" y="${y}" width="160" height="${h}"/></clipPath><g transform="translate(${shift[i]} 0)"><g clip-path="url(#c${i})">${body}</g></g>`).join("")
    + [[-60, -34, 9], [52, -10, 8], [-58, 20, 7], [50, 34, 9]].map(([x, y, s], i) => (i % 4 === f ? "" : `<rect x="${x + f * 2}" y="${y - f * 3}" width="${s}" height="${s}" fill="${i % 2 ? "#ff7ac8" : "#5eead4"}"/>`)).join("");
}
const GLITCH_DEFS = linear("gl", 'x1=".2" y1="0" x2=".8" y2="1"', [[0, "#ff9ad8"], [0.4, "#e83a9c"], [1, "#5a1a9c"]]);

function snailFrame(f: number): string {
  const s = Math.sin((f / 8) * Math.PI * 2) * 2.5;
  const stalk = (x: number, tx: number, ty: number) => line(`M${x} 6Q${x - 2} -14 ${tx} ${ty}`, INK, 16) + line(`M${x} 6Q${x - 2} -14 ${tx} ${ty}`, "#8fb0ff", 8)
    + `<circle cx="${tx}" cy="${ty}" r="11" fill="#f4f8ff" ${ink(5)}/><circle cx="${tx - 3}" cy="${ty + 2}" r="4.6" fill="#150a28"/><circle cx="${tx - 5}" cy="${ty - 2}" r="2.2" fill="#fff"/>` + line(`M${tx - 10} ${ty - 5}L${tx + 8} ${ty - 9}`, INK, 6);
  const body = `M-60 40Q-62 -2 -38 -2Q-20 -2 -16 18H${42 + s}Q58 22 ${66 + s} 40Q0 48 -60 40Z`;
  // Der Panzer ist ein Ladekreis, der nie fertig wird
  const spin = range(8).map((i) => {
    const a = (i / 8) * Math.PI * 2, o = ((i - f + 8) % 8) / 8;
    return `<circle cx="${(16 + Math.cos(a) * 21).toFixed(1)}" cy="${(-6 + Math.sin(a) * 21).toFixed(1)}" r="${(3 + o * 3).toFixed(1)}" fill="#a9f5ff" opacity="${(0.15 + o * 0.85).toFixed(2)}"/>`;
  }).join("");
  return blur("s", 4) + stalk(-38, -50, -34 + s) + stalk(-26, -24, -38 - s) + fill(body, "url(#gel)", E) + line("M-52 20Q-54 4 -40 4", "#eaf2ff", 5, 'opacity=".8"') + line("M-48 26Q-40 32 -30 26", "#1d2a66", 5)
    + `<circle cx="16" cy="-6" r="38" fill="url(#shell)" ${E}/><circle cx="16" cy="-6" r="32" fill="none" stroke="#8aa4ff" stroke-width="3" opacity=".5"/>`
    + `<g filter="url(#s)" opacity=".8">${spin}</g>${spin}` + `<ellipse cx="2" cy="-28" rx="13" ry="6" transform="rotate(-35 2 -28)" fill="#fff" opacity=".6"/>`;
}
const SNAIL_DEFS = linear("gel", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#c6d8ff"], [0.5, "#7e9cf0"], [1, "#3a4fae"]]) + radial("shell", 'cx=".35" cy=".28" r=".85"', [[0, "#6f86e8"], [0.45, "#2d3c92"], [1, "#0f1440"]]);

/** Endgegner: ein abgestürzter Röhrenbildschirm auf Kabelbeinen */
function bossFrame(f: number, angry: boolean): string {
  const w = Math.sin((f / 4) * Math.PI * 2) * 7;
  const plug = (x: number, y: number) => `<rect x="${x - 9}" y="${y - 8}" width="18" height="17" rx="4" fill="#4a5478" ${ink(6)}/>` + line(`M${x - 4} ${y + 10}V${y + 18}M${x + 4} ${y + 10}V${y + 18}`, "#ffd98a", 4);
  const cable = (d: string, c: string) => line(d, INK, 19) + line(d, c, 9) + line(d, "#fff", 2, 'opacity=".35" transform="translate(-2 -2)"');
  const legs = cable(`M-46 52Q-62 72 ${-70 + w} 84`, "#3f4a72") + cable(`M46 52Q62 72 ${70 + w} 84`, "#3f4a72") + cable(`M-16 56Q-22 78 ${-26 - w} 90`, "#5a3a7a") + cable(`M16 56Q22 78 ${26 - w} 90`, "#5a3a7a")
    + plug(-70 + w, 88) + plug(70 + w, 88) + plug(-26 - w, 94) + plug(26 - w, 94);
  const arm = (s: number) => cable(`M88 -16Q${124 + s} -22 ${122 + s} 14`, "#8a2f4a") + fill(`M${108 + s} 12H${136 + s}L${142 + s} 30L${130 + s} 26L${122 + s} 38L${114 + s} 26L${102 + s} 30Z`, "url(#metal)", ink(6));
  const eye = fill("M-58 -44L-14 -26L-18 0Q-40 8 -54 -8Z", "#fff") + `<circle cx="-32" cy="-14" r="8" fill="${angry ? "#7a0018" : "#0b2f9c"}"/>`;
  const mouth = "M-44 20L-32 10L-20 20L-8 10L4 20L16 10L28 20L44 9V24L28 34L16 24L4 34L-8 24L-20 34L-32 24L-44 32Z";
  return legs + arm(w) + mirror(arm(-w))
    + `<rect x="-92" y="-88" width="184" height="146" rx="26" fill="url(#metal)" ${ink(11)}/>` + line("M-74 -78H60", "#c9d3f5", 5, 'opacity=".7"') + line("M82 -50V36Q80 48 66 48", "#6fd8ff", 4, 'opacity=".5"')
    + `<rect x="-78" y="-74" width="156" height="112" rx="17" fill="#080a16"/><rect x="-72" y="-68" width="144" height="100" rx="13" fill="url(#screen)"/>`
    + `<clipPath id="sc2"><rect x="-72" y="-68" width="144" height="100" rx="13"/></clipPath><g clip-path="url(#sc2)">`
    + `<g opacity=".7" filter="url(#g)">${eye}${mirror(eye)}${fill(mouth, "#fff")}</g>${eye}${mirror(eye)}${fill(mouth, "#fff")}`
    + line(range(9).map((i) => `M-74 ${-60 + i * 11}H74`).join(""), "#000", 3, 'opacity=".14"') + fill("M-72 -68H-10L-52 32H-72Z", "#fff", 'opacity=".1"')
    + line("M72 -58L48 -50L56 -36L34 -34M48 -50L38 -62M56 -36L72 -24", "#fff", 3.5, 'opacity=".9"') + (angry ? line("M-72 12L-54 6L-58 -4M-54 6L-46 18", "#fff", 3.5) : "") + "</g>"
    + `<circle cx="66" cy="48" r="4.5" fill="${angry ? "#ff4d5e" : "#5eead4"}"/>` + line("M-66 48H-36M-28 48H-14", "#0b0d1c", 5)
    + fill("M-70 -88L-84 -108L-52 -88ZM70 -88L84 -108L52 -88Z", "url(#metal)", ink(7));
}
const BOSS_DEFS = (angry: boolean) => blur("g", 6) + linear("metal", 'x1="0" y1="0" x2=".6" y2="1"', [[0, "#8b96bf"], [0.35, "#4a5378"], [1, "#191d33"]])
  + radial("screen", 'cx=".45" cy=".35" r=".85"', angry ? [[0, "#ff9d7a"], [0.45, "#e02a3c"], [1, "#5c0620"]] : [[0, "#8ad0ff"], [0.45, "#2b6df0"], [1, "#0c1f86"]]);

const anim = (frames: string[], box: SpriteDef["box"], scale: number, defs: string): SpriteDef => {
  const all = frames.map((b) => sprite(b, box, scale, defs));
  return { ...all[0], frames: all.map((s) => s.svg) };
};

// ── Effekt-Formen: weiß, werden in der Farbe des Effekts getönt ──

const SOFT = blur("f2", 2) + blur("f5", 5) + blur("f9", 9);
const shape = (body: string, box: SpriteDef["box"], defs = SOFT) => sprite(body, box, 0.01, defs);

const SPRITES = {
  omaNormal: hero("normal"), omaLow: hero("low"), omaLevel: hero("level"),
  guardNormal: hero("normal", "guard"), guardLow: hero("low", "guard"), guardLevel: hero("level", "guard"),
  blockyNormal: hero("normal", "blocky"), blockyLow: hero("low", "blocky"), blockyLevel: hero("level", "blocky"),
  shoeL: shoe(TEAL), shoeR: shoe(RED), omaTail: tail("#d0303f", "#7d1a27", RED), guardTail: tail("#1fae9c", "#0b4f4a", TEAL), blockyTail: stones,
  needles1: weapon("needles", 1, 0.4), needles2: weapon("needles", 2, 0.44), needles3: weapon("needles", 3, 0.49),
  cane1: weapon("cane", 1, 0.42), cane2: weapon("cane", 2, 0.46), cane3: weapon("cane", 3, 0.51),
  yarn1: weapon("yarn", 1, 0.32), yarn2: weapon("yarn", 2, 0.36), yarn3: weapon("yarn", 3, 0.41),
  pan1: weapon("pan", 1, 0.44), pan2: weapon("pan", 2, 0.48), pan3: weapon("pan", 3, 0.53),
  teeth1: weapon("teeth", 1, 0.33), teeth2: weapon("teeth", 2, 0.37), teeth3: weapon("teeth", 3, 0.42),
  spray1: weapon("spray", 1, 0.36), spray2: weapon("spray", 2, 0.4), spray3: weapon("spray", 3, 0.44),
  bug: anim(range(4).map(bugFrame), [-76, -60, 152, 122], 0.62, BUG_DEFS),
  glitch: anim(range(4).map(glitchFrame), [-76, -58, 152, 116], 0.62, GLITCH_DEFS),
  snail: anim(range(8).map(snailFrame), [-76, -60, 152, 112], 0.72, SNAIL_DEFS),
  boss: anim(range(4).map((f) => bossFrame(f, false)), [-160, -120, 320, 246], 0.95, BOSS_DEFS(false)),
  bossAngry: anim(range(4).map((f) => bossFrame(f, true)), [-160, -120, 320, 246], 0.95, BOSS_DEFS(true)),
  coin: sprite(`<circle r="31" fill="url(#c)" ${ink(8)}/><circle r="21" fill="none" stroke="#9a5c06" stroke-width="4" opacity=".8"/><circle r="9" fill="none" stroke="#9a5c06" stroke-width="6"/><path d="M-22 -10A25 25 0 0 1 -4 -24" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round"/>`,
    [-38, -38, 76, 76], 0.3, radial("c", 'cx=".35" cy=".3" r=".8"', [[0, "#fff3b0"], [0.5, "#ffc02e"], [1, "#c26a05"]])),
  shot: sprite(`<rect x="-22" y="-22" width="44" height="44" rx="9" fill="url(#o)" ${ink(7)}/><rect x="-9" y="-9" width="18" height="18" rx="4" fill="#fff"/>`, [-34, -34, 68, 68], 0.46, radial("o", 'cx=".5" cy=".5" r=".7"', [[0, "#ffd0e4"], [0.5, "#ff3d86"], [1, "#a00a4c"]])),
  mark: sprite(`<ellipse rx="44" ry="25" fill="#ff2d55" opacity=".22" filter="url(#f5)"/><ellipse rx="36" ry="20" fill="none" stroke="#ff5c7a" stroke-width="5" stroke-dasharray="22 12"/><ellipse rx="22" ry="12" fill="none" stroke="#ffb3c1" stroke-width="3"/>`, [-64, -44, 128, 88], 0.8, SOFT),
  puddle: sprite(`<path d="M-88 4C-92 -34 -40 -52 -6 -44C30 -56 88 -36 88 0C92 34 44 52 6 44C-34 54 -84 40 -88 4Z" fill="url(#p)" filter="url(#f5)"/><ellipse cx="-20" cy="-14" rx="13" ry="4" fill="#fff" opacity=".35"/><circle cx="30" cy="12" r="6" fill="#cfe0ff" opacity=".35"/>`,
    [-100, -60, 200, 120], 0.46, SOFT + radial("p", 'cx=".5" cy=".5" r=".55"', [[0, "#8fb4ff70"], [0.6, "#5f80ee60"], [1, "#5f80ee20"]])),
  tangle: sprite(line("M-46 -14Q0 10 46 -18M-48 4Q-4 28 48 2M-44 20Q4 -14 46 18M-30 -30Q0 -6 34 -32", "#1c0c46", 9, 'opacity=".7"') + line("M-46 -14Q0 10 46 -18M-48 4Q-4 28 48 2M-44 20Q4 -14 46 18M-30 -30Q0 -6 34 -32", "#c9b4ff", 5), [-56, -44, 112, 88], 0.6),
  shadow: sprite(`<ellipse rx="46" ry="16" fill="#02030a" opacity=".62" filter="url(#f5)"/>`, [-70, -36, 140, 72], 1, SOFT),
  ring: shape(`<circle r="84" fill="url(#r)"/><circle r="84" fill="none" stroke="#fff" stroke-width="7" filter="url(#f2)"/>`, [-100, -100, 200, 200], SOFT + radial("r", 'cx=".5" cy=".5" r=".5"', [[0, "#ffffff00"], [0.6, "#ffffff00"], [1, "#ffffff88"]])),
  glow: shape(`<circle r="98" fill="url(#g)"/>`, [-100, -100, 200, 200], radial("g", 'cx=".5" cy=".5" r=".5"', [[0, "#ffffffff"], [0.2, "#ffffffb0"], [0.5, "#ffffff40"], [1, "#ffffff00"]])),
  smoke: shape(`<g filter="url(#f9)"><circle cx="-18" cy="6" r="38" fill="#fff" opacity=".6"/><circle cx="22" cy="-10" r="34" fill="#fff" opacity=".6"/><circle cx="12" cy="24" r="30" fill="#fff" opacity=".5"/></g>`, [-90, -80, 180, 160]),
  flare: shape(`<path d="M0 -96L9 -9L96 0L9 9L0 96L-9 9L-96 0L-9 -9Z" fill="#fff"/><path d="M0 -50L22 -22L50 0L22 22L0 50L-22 22L-50 0L-22 -22Z" fill="#fff" opacity=".5" filter="url(#f5)"/>`, [-100, -100, 200, 200]),
  streak: shape(`<path d="M-90 0Q20 -13 88 0Q20 13 -90 0Z" fill="#fff"/>`, [-100, -20, 200, 40]),
  shard: shape(`<path d="M-34 -20L6 -38L38 -4L14 34L-24 26Z" fill="#fff"/><path d="M6 -38L38 -4L2 2Z" fill="#000" opacity=".18"/><path d="M-24 26L14 34L2 2Z" fill="#000" opacity=".35"/>`, [-50, -50, 100, 100]),
  spark: shape(`<rect x="-40" y="-40" width="80" height="80" rx="6" fill="#fff"/>`, [-50, -50, 100, 100]),
  dot: shape(`<circle r="44" fill="#fff"/>`, [-50, -50, 100, 100]),
  strand: shape(line("M-70 12C-50 -46 -18 -30 -22 0C-26 28 4 34 12 4C20 -30 46 -30 68 -8", "#fff", 12), [-90, -60, 180, 120]),
  splat: shape(`<path d="M-60 6C-84 -10 -58 -34 -38 -26C-30 -52 8 -46 14 -30C42 -50 76 -22 56 -2C86 14 50 40 30 28C16 50 -20 46 -24 30C-50 40 -78 26 -60 6Z" fill="#fff"/><circle cx="82" cy="24" r="8" fill="#fff"/><circle cx="-80" cy="-32" r="7" fill="#fff"/><circle cx="6" cy="58" r="6" fill="#fff"/>`, [-100, -70, 200, 140]),
  scorch: shape(`<circle r="86" fill="url(#k)"/>`, [-100, -100, 200, 200], radial("k", 'cx=".5" cy=".5" r=".5"', [[0, "#000000cc"], [0.55, "#00000088"], [1, "#00000000"]])),
  /** Ankerpunkt links in der Mitte, wird auf die Strahllänge gezogen */
  beam: shape(`<rect y="-32" width="100" height="64" fill="url(#h)"/>`, [0, -32, 100, 64], linear("h", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#ffffff00"], [0.32, "#ffffff55"], [0.44, "#ffffffff"], [0.56, "#ffffffff"], [0.68, "#ffffff55"], [1, "#ffffff00"]])),
  stab: shape(`<path d="M0 -3Q60 -30 100 0Q60 30 0 3Z" fill="url(#t)"/><path d="M30 -2Q74 -12 98 0Q74 12 30 2Z" fill="#fff"/>`, [0, -32, 100, 64], linear("t", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#ffffff00"], [0.6, "#ffffff70"], [1, "#ffffffee"]])),
  /** Halbmond nach rechts, Radius 100 */
  slash: shape(`<path d="M10 -98A100 100 0 0 1 10 98A118 118 0 0 0 10 -98Z" fill="#fff" opacity=".5" filter="url(#f5)"/><path d="M24 -90A96 96 0 0 1 24 90A130 130 0 0 0 24 -90Z" fill="#fff"/>`, [-110, -110, 220, 220]),
  /** Roter Rand bei Schaden und wenig Leben */
  danger: shape(`<rect x="-100" y="-100" width="200" height="200" fill="url(#v)"/>`, [-100, -100, 200, 200], radial("v", 'cx=".5" cy=".5" r=".72"', [[0, "#ff2d4500"], [0.5, "#ff2d4500"], [1, "#ff2d45ff"]])),
  /** Dunkler Rand über dem ganzen Bild */
  shade: shape(`<rect x="-100" y="-100" width="200" height="200" fill="url(#v)"/>`, [-100, -100, 200, 200], radial("v", 'cx=".5" cy=".5" r=".72"', [[0, "#04030c00"], [0.55, "#04030c00"], [1, "#04030cc8"]])),
} satisfies Record<string, SpriteDef>;

export type SpriteName = keyof typeof SPRITES;
export const SPRITE_DEFS = SPRITES as Record<SpriteName, SpriteDef>;
/** Diese Figuren brauchen zusätzlich eine weiße Fassung zum Aufblitzen bei Treffern */
export const FLASH_SPRITES: SpriteName[] = ["bug", "glitch", "snail", "boss", "bossAngry"];

// ── Boden: Omas Wohnzimmer auf einer Platine ──

export const GROUND_MARGIN = 130;

export function groundSvg(w: number, h: number): string {
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const cell = 100;
  let tiles = "", traces = "", lights = "";
  for (let y = 0; y < h / cell; y++) for (let x = 0; x < w / cell; x++) {
    tiles += `<rect x="${x * cell + 2}" y="${y * cell + 2}" width="${cell - 4}" height="${cell - 4}" rx="9" fill="url(#tile)" opacity="${(0.62 + rnd() * 0.38).toFixed(2)}"/>`
      + `<path d="M${x * cell + 10} ${y * cell + 4.5}H${x * cell + 90}" stroke="#5a6a98" stroke-width="1.6" opacity=".35"/>`;
    if (rnd() < 0.12) for (const [a, b] of [[14, 14], [86, 14], [14, 86], [86, 86]]) tiles += `<circle cx="${x * cell + a}" cy="${y * cell + b}" r="3.4" fill="#0d1120"/><circle cx="${x * cell + a - 0.8}" cy="${y * cell + b - 0.8}" r="1.6" fill="#5a6a98"/>`;
  }
  for (let i = 0; i < 34; i++) {
    const x = 40 + rnd() * (w - 240), y = 60 + rnd() * (h - 120), len = 40 + rnd() * 90, b = rnd() < 0.5 ? -26 : 26, end = 20 + rnd() * 60;
    traces += `M${x.toFixed()} ${y.toFixed()}h${len.toFixed()}l26 ${b}h${end.toFixed()}`;
    const c = rnd() < 0.5 ? "#2dd4bf" : "#7c6cf0";
    lights += `<circle cx="${x.toFixed()}" cy="${y.toFixed()}" r="5" fill="${c}" opacity=".55"/><circle cx="${x.toFixed()}" cy="${y.toFixed()}" r="13" fill="${c}" opacity=".22" filter="url(#f5)"/>`;
  }
  // Gehäkelter Teppich in der Mitte
  const cx = w / 2, cy = h / 2;
  const petals = (r: number, n: number, size: number, c: string) => range(n).map((i) => {
    const a = (i / n) * Math.PI * 2;
    return `<circle cx="${(cx + Math.cos(a) * r).toFixed(1)}" cy="${(cy + Math.sin(a) * r).toFixed(1)}" r="${size}" fill="${c}" stroke="#141729" stroke-width="3"/>`;
  }).join("");
  const rug = `<circle cx="${cx}" cy="${cy + 6}" r="252" fill="#05060e" opacity=".5" filter="url(#f9)"/>` + petals(228, 36, 21, "#4b2c46")
    + `<circle cx="${cx}" cy="${cy}" r="226" fill="#33233f"/>` + petals(192, 32, 13, "#5d3450") + `<circle cx="${cx}" cy="${cy}" r="172" fill="#1f3a48"/>` + petals(144, 26, 12, "#2a5560")
    + `<circle cx="${cx}" cy="${cy}" r="122" fill="#3d2740"/>` + petals(92, 18, 12, "#6b3b50") + `<circle cx="${cx}" cy="${cy}" r="70" fill="#22404c"/>` + petals(40, 10, 11, "#2f6068") + `<circle cx="${cx}" cy="${cy}" r="22" fill="#6b3b50"/>`
    + [226, 172, 122, 70].map((r) => `<circle cx="${cx}" cy="${cy}" r="${r - 5}" fill="none" stroke="#d6c3e0" stroke-width="2.5" stroke-dasharray="7 7" opacity=".22"/>`).join("");
  const m = GROUND_MARGIN;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-m} ${-m} ${w + 2 * m} ${h + 2 * m}" width="${w + 2 * m}" height="${h + 2 * m}"><defs>${SOFT}`
    + linear("tile", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#2f3859"], [1, "#1d2340"]]) + radial("light", 'cx=".5" cy=".5" r=".72"', [[0, "#8fa4ff1c"], [0.5, "#0a0c1a00"], [1, "#04050dc0"]])
    + linear("wall", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#39426a"], [1, "#171b30"]]) + `</defs>`
    + `<rect x="${-m}" y="${-m}" width="${w + 2 * m}" height="${h + 2 * m}" fill="#06070f"/><rect x="-34" y="-34" width="${w + 68}" height="${h + 68}" rx="44" fill="url(#wall)" stroke="#05060d" stroke-width="8"/>`
    + `<rect x="-8" y="-8" width="${w + 16}" height="${h + 16}" rx="26" fill="none" stroke="#2dd4bf" stroke-width="12" opacity=".5" filter="url(#f9)"/><rect width="${w}" height="${h}" rx="22" fill="#12162a"/>`
    + `<clipPath id="in"><rect width="${w}" height="${h}" rx="22"/></clipPath><g clip-path="url(#in)">${tiles}<path d="${traces}" fill="none" stroke="#0f1328" stroke-width="7" stroke-linejoin="round"/><path d="${traces}" fill="none" stroke="#3f4f80" stroke-width="2.6" stroke-linejoin="round" opacity=".8"/>${lights}<g opacity=".5" transform="translate(${cx * 0.18} ${cy * 0.18}) scale(.82)">${rug}</g><rect width="${w}" height="${h}" fill="url(#light)"/></g>`
    + `<rect x="-4" y="-4" width="${w + 8}" height="${h + 8}" rx="25" fill="none" stroke="#7ff5e6" stroke-width="3.5" opacity=".85"/></svg>`;
}
