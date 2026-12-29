// ============================================
// OMAgeddon — Figuren und Waffen als Vektorgrafik
// ============================================
// Alles ist hier als SVG gezeichnet und wird beim Start einmal in Texturen umgerechnet (renderer.ts).
// Es gibt keine Bilddateien: nichts zu laden, scharf auf jedem Bildschirm. Die Waffen-SVGs dienen auch als
// Symbole im Laden (weaponIcon).

import type { HeroId, WeaponId } from "@/lib/omageddon/data";
import { BOSS_PARTS, BOSS_SPRITES, STORY_BOSS, STORY_BOSS_SPRITES, TRIP_BOSS } from "./bosses";
import { FOUNDER_DEFS, FOUNDERS } from "./founders";
import { DEER_IN_PARK, FRIEND_SPRITES } from "./friends";
import { CREW, KIT_DEFS, SOUP_ART, TURRET_ART } from "./heroes";
import { HOUSE_SPRITES } from "./house";
import { LAN_FLASH, LAN_SPRITES } from "./lan";
import { TRIP_SPRITES } from "./trip";
import { COACH_SPRITES } from "./coach";
import { HOUSE_DECOR, TRIP_DECOR } from "./decor";
import { circle, anim, blur, fill, GOLD, INK, ink, LENSES, line, linear, mirror, radial, range, RED, sprite, TEAL, type SpriteDef } from "./svg";

export type Mood = keyof typeof LENSES;

const DEFS =
  linear("sc", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#d0303f"], [1, "#7d1a27"]])
  + linear("hair", 'x1="0" y1="0" x2="1" y2="1"', [[0, "#f4f6fc"], [0.5, "#bcc1d2"], [1, "#777c94"]])
  + linear("skin", 'x1="0" y1="0" x2="1" y2="0"', [[0, "#f0bd9f"], [0.6, "#d79c80"], [1, "#a96a5d"]])
  + radial("kn", 'cx=".35" cy=".3" r=".8"', [[0, "#ff8a96"], [0.45, "#e32c40"], [1, "#6d0f1c"]]);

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
/** Die anderen Figuren haben Zubehör, das weiter absteht als bei der Altmeisterin */
const hero = (mood: Mood, id: HeroId = "oma", still = false) => sprite(
  id === "oma" ? heroBody(mood) : id in FOUNDERS ? FOUNDERS[id as keyof typeof FOUNDERS](mood, still) : CREW[id as keyof typeof CREW](mood, still),
  id === "oma" ? [-245, -410, 490, 640] : id in FOUNDERS ? [-335, -370, 670, 680] : [-365, -430, 730, 670],
  HERO_SCALE, (id === "oma" ? DEFS : id in FOUNDERS ? FOUNDER_DEFS : KIT_DEFS) + radial("lens", 'cx=".5" cy=".5" r=".6"', LENSES[mood]),
);
const shoe = (c: string) => sprite(
  fill("M-46 -46H46L54 22H-54Z", "#55557a", O) + line("M-22 -8H22M-24 8H20", "#ededf5", 7) + fill("M-62 20H62V54H-58Q-68 38 -62 20Z", c, O),
  [-80, -65, 160, 135], HERO_SCALE,
);
/** Schalende: Ankerpunkt an der Schulter, damit es im Lauf schwingen kann */
const tail = (from: string, to: string, edge: string) => sprite(
  `<g transform="translate(-120 -140)">${fill("M120 120C200 90 240 160 320 118C350 102 372 96 398 66C392 130 360 162 318 174C344 178 364 172 384 164C350 214 280 222 220 196C180 180 150 186 110 172Z", "url(#sc)", O)}${line("M150 128C215 112 250 178 325 140", edge, 7)}</g>`,
  [-25, -90, 320, 180], HERO_SCALE, linear("sc", 'x1="0" y1="0" x2="1" y2="1"', [[0, from], [1, to]]),
);
// ── Waffen (rund 200 breit, zeigen nach rechts) ──
// Jede Stufe sieht deutlich stärker aus: Stahl → türkis geladen → golden glühend.

const X = ink(10);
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
export const heroIcon = (mood: Mood, id: HeroId = "oma"): string => `data:image/svg+xml,${encodeURIComponent(hero(mood, id, true).svg)}`;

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

/** Schnecke: gemütlich, mit Häuschen, die Fühler wippen */
const SHELL = "M" + range(34).map((i) => { const a = i * 0.42 + 2.2, r = 33 - i * 0.93; return `${(16 + Math.cos(a) * r).toFixed(1)} ${(-6 + Math.sin(a) * r).toFixed(1)}`; }).join("L");
function snailFrame(f: number): string {
  const s = Math.sin((f / 8) * Math.PI * 2) * 2.5;
  const stalk = (x: number, tx: number, ty: number) => line(`M${x} 6Q${x - 2} -14 ${tx} ${ty}`, INK, 16) + line(`M${x} 6Q${x - 2} -14 ${tx} ${ty}`, "#c9d68a", 8)
    + `<circle cx="${tx}" cy="${ty}" r="11" fill="#fffdf2" ${ink(5)}/><circle cx="${tx - 3}" cy="${ty + 2}" r="4.6" fill="#24140a"/><circle cx="${tx - 5}" cy="${ty}" r="1.8" fill="#fff"/>` + fill(`M${tx - 11} ${ty - 1}A11 11 0 0 1 ${tx + 11} ${ty - 1}Z`, "#a9ba62", ink(3));
  const body = `M-60 40Q-62 -2 -38 -2Q-20 -2 -16 18H${42 + s}Q58 22 ${66 + s} 40Q0 48 -60 40Z`;
  return stalk(-38, -50, -34 + s) + stalk(-26, -24, -38 - s) + fill(body, "url(#gel)", E) + line("M-52 20Q-54 4 -40 4", "#f8ffd8", 5, 'opacity=".8"') + line("M-50 24Q-42 31 -31 26", "#4d5a1c", 5) + circle(-29, 19, 4.5, "#ff9a7a", 'opacity=".6"')
    + `<circle cx="16" cy="-6" r="38" fill="url(#shell)" ${E}/>` + line(SHELL, "#7a3d14", 7) + line(SHELL, "#ffe0a8", 2.5, 'opacity=".55"') + `<ellipse cx="2" cy="-30" rx="12" ry="5.5" transform="rotate(-35 2 -30)" fill="#fff" opacity=".6"/>`;
}
const SNAIL_DEFS = linear("gel", 'x1="0" y1="0" x2="0" y2="1"', [[0, "#e4edaa"], [0.5, "#b3c268"], [1, "#66752c"]]) + radial("shell", 'cx=".35" cy=".28" r=".85"', [[0, "#ffcf8a"], [0.5, "#d9853a"], [1, "#7a3512"]]);

// ── Effekt-Formen: weiß, werden in der Farbe des Effekts getönt ──

const SOFT = blur("f2", 2) + blur("f5", 5) + blur("f9", 9);
const shape = (body: string, box: SpriteDef["box"], defs = SOFT) => sprite(body, box, 0.01, defs);

const SPRITES = {
  omaNormal: hero("normal"), omaLow: hero("low"), omaLevel: hero("level"),
  hildeNormal: hero("normal", "hilde"), hildeLow: hero("low", "hilde"), hildeLevel: hero("level", "hilde"),
  rosiNormal: hero("normal", "rosi"), rosiLow: hero("low", "rosi"), rosiLevel: hero("level", "rosi"),
  gerdaNormal: hero("normal", "gerda"), gerdaLow: hero("low", "gerda"), gerdaLevel: hero("level", "gerda"),
  erleNormal: hero("normal", "erle"), erleLow: hero("low", "erle"), erleLevel: hero("level", "erle"),
  siltstormNormal: hero("normal", "siltstorm"), siltstormLow: hero("low", "siltstorm"), siltstormLevel: hero("level", "siltstorm"),
  kleinholzNormal: hero("normal", "kleinholz"), kleinholzLow: hero("low", "kleinholz"), kleinholzLevel: hero("level", "kleinholz"),
  omaShoeL: shoe(TEAL), omaShoeR: shoe(RED), hildeShoe: shoe("#2f74e0"), rosiShoe: shoe("#e42f86"), gerdaShoe: shoe("#6b35c0"), erleShoe: shoe("#b6f03a"), siltstormShoe: shoe("#3a63d8"), kleinholzShoe: shoe("#a0673c"),
  omaTail: tail("#d0303f", "#7d1a27", RED), hildeTail: tail("#f4a0a0", "#c53a3a", "#ffffff"), rosiTail: tail("#ffe27a", "#c07a10", "#fff6cf"),
  gerdaTail: tail("#a676f2", "#371670", "#d9c2ff"), erleTail: tail("#ffb03a", "#a8380a", "#eaffb0"), siltstormTail: tail("#4b7cf0", "#142a72", "#9db8ff"), kleinholzTail: tail("#d2333f", "#5c1420", "#ffd9a0"),
  soup: sprite(SOUP_ART, [-120, -170, 240, 270], 0.26, KIT_DEFS), turret: sprite(TURRET_ART, [-110, -170, 280, 310], 0.3, KIT_DEFS + radial("lens", 'cx=".5" cy=".5" r=".6"', LENSES.normal)),
  needles1: weapon("needles", 1, 0.4), needles2: weapon("needles", 2, 0.44), needles3: weapon("needles", 3, 0.49),
  cane1: weapon("cane", 1, 0.42), cane2: weapon("cane", 2, 0.46), cane3: weapon("cane", 3, 0.51),
  yarn1: weapon("yarn", 1, 0.32), yarn2: weapon("yarn", 2, 0.36), yarn3: weapon("yarn", 3, 0.41),
  pan1: weapon("pan", 1, 0.44), pan2: weapon("pan", 2, 0.48), pan3: weapon("pan", 3, 0.53),
  teeth1: weapon("teeth", 1, 0.33), teeth2: weapon("teeth", 2, 0.37), teeth3: weapon("teeth", 3, 0.42),
  spray1: weapon("spray", 1, 0.36), spray2: weapon("spray", 2, 0.4), spray3: weapon("spray", 3, 0.44),
  bug: anim(range(4).map(bugFrame), [-76, -60, 152, 122], 0.62, BUG_DEFS),
  glitch: anim(range(4).map(glitchFrame), [-76, -58, 152, 116], 0.62, GLITCH_DEFS),
  snail: anim(range(8).map(snailFrame), [-76, -60, 152, 112], 0.72, SNAIL_DEFS),
  ...HOUSE_SPRITES, ...LAN_SPRITES,
  ...TRIP_SPRITES, ...COACH_SPRITES, ...TRIP_DECOR, ...HOUSE_DECOR, ...FRIEND_SPRITES, deer: DEER_IN_PARK, ...BOSS_SPRITES, ...BOSS_PARTS, ...STORY_BOSS_SPRITES,
  coin: sprite(`<circle r="31" fill="url(#c)" ${ink(8)}/><circle r="21" fill="none" stroke="#9a5c06" stroke-width="4" opacity=".8"/><circle r="9" fill="none" stroke="#9a5c06" stroke-width="6"/><path d="M-22 -10A25 25 0 0 1 -4 -24" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round"/>`,
    [-38, -38, 76, 76], 0.3, radial("c", 'cx=".35" cy=".3" r=".8"', [[0, "#fff3b0"], [0.5, "#ffc02e"], [1, "#c26a05"]])),
  shot: sprite(`<rect x="-22" y="-22" width="44" height="44" rx="9" fill="url(#o)" ${ink(7)}/><rect x="-9" y="-9" width="18" height="18" rx="4" fill="#fff"/>`, [-34, -34, 68, 68], 0.46, radial("o", 'cx=".5" cy=".5" r=".7"', [[0, "#ffd0e4"], [0.5, "#ff3d86"], [1, "#a00a4c"]])),
  mark: sprite(`<ellipse rx="44" ry="25" fill="#ff2d55" opacity=".22" filter="url(#f5)"/><ellipse rx="36" ry="20" fill="none" stroke="#ff5c7a" stroke-width="5" stroke-dasharray="22 12"/><ellipse rx="22" ry="12" fill="none" stroke="#ffb3c1" stroke-width="3"/>`, [-64, -44, 128, 88], 0.8, SOFT),
  puddle: sprite(`<path d="M-88 4C-92 -34 -40 -52 -6 -44C30 -56 88 -36 88 0C92 34 44 52 6 44C-34 54 -84 40 -88 4Z" fill="url(#p)" filter="url(#f5)"/><ellipse cx="-20" cy="-14" rx="13" ry="4" fill="#fff" opacity=".35"/><circle cx="30" cy="12" r="6" fill="#f4ffd0" opacity=".4"/>`,
    [-100, -60, 200, 120], 0.46, SOFT + radial("p", 'cx=".5" cy=".5" r=".55"', [[0, "#dff08c78"], [0.6, "#a9c04a68"], [1, "#8aa03020"]])),
  tangle: sprite(line("M-46 -14Q0 10 46 -18M-48 4Q-4 28 48 2M-44 20Q4 -14 46 18M-30 -30Q0 -6 34 -32", "#1c0c46", 9, 'opacity=".7"') + line("M-46 -14Q0 10 46 -18M-48 4Q-4 28 48 2M-44 20Q4 -14 46 18M-30 -30Q0 -6 34 -32", "#c9b4ff", 5), [-56, -44, 112, 88], 0.6),
  shadow: sprite(`<ellipse rx="46" ry="16" fill="#02030a" opacity=".62" filter="url(#f5)"/>`, [-70, -36, 140, 72], 1, SOFT),
  ring: shape(`<circle r="84" fill="url(#r)"/><circle r="84" fill="none" stroke="#fff" stroke-width="7" filter="url(#f2)"/>`, [-100, -100, 200, 200], SOFT + radial("r", 'cx=".5" cy=".5" r=".5"', [[0, "#ffffff00"], [0.6, "#ffffff00"], [1, "#ffffff88"]])),
  glow: shape(`<circle r="98" fill="url(#g)"/>`, [-100, -100, 200, 200], radial("g", 'cx=".5" cy=".5" r=".5"', [[0, "#ffffffff"], [0.2, "#ffffffb0"], [0.5, "#ffffff40"], [1, "#ffffff00"]])),
  smoke: shape(`<g filter="url(#f9)"><circle cx="-18" cy="6" r="38" fill="#fff" opacity=".6"/><circle cx="22" cy="-10" r="34" fill="#fff" opacity=".6"/><circle cx="12" cy="24" r="30" fill="#fff" opacity=".5"/></g>`, [-90, -80, 180, 160]),
  flare: shape(`<path d="M0 -96L9 -9L96 0L9 9L0 96L-9 9L-96 0L-9 -9Z" fill="#fff"/><path d="M0 -50L22 -22L50 0L22 22L0 50L-22 22L-50 0L-22 -22Z" fill="#fff" opacity=".5" filter="url(#f5)"/>`, [-100, -100, 200, 200]),
  streak: shape(`<path d="M-90 0Q20 -13 88 0Q20 13 -90 0Z" fill="#fff"/>`, [-100, -20, 200, 40]),
  shard: shape(`<path d="M-34 -20L6 -38L38 -4L14 34L-24 26Z" fill="#fff"/><path d="M6 -38L38 -4L2 2Z" fill="#000" opacity=".18"/><path d="M-24 26L14 34L2 2Z" fill="#000" opacity=".35"/>`, [-50, -50, 100, 100]),
  /** Pfeilspitze nach unten */
  chevron: shape(line("M-70 -26L0 26L70 -26", "#fff", 26), [-90, -60, 180, 120]),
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

export type SpriteName = keyof typeof SPRITES | keyof typeof BOSS_PARTS;
export const SPRITE_DEFS = SPRITES as unknown as Record<SpriteName, SpriteDef>;
export const spriteIcon = (name: SpriteName): string => `data:image/svg+xml,${encodeURIComponent(SPRITE_DEFS[name].svg)}`;
/** Nur für die Kaffeefahrt: Wer im Haus spielt, lädt sie nicht */
export const TRIP_ONLY = new Set([...Object.keys(TRIP_SPRITES), ...Object.keys(COACH_SPRITES), ...Object.keys(TRIP_DECOR), ...Object.keys(FRIEND_SPRITES), "deer", ...Object.keys(BOSS_PARTS).filter((n) => TRIP_BOSS.test(n))]);
/** Nur für Geschichten aus der Werkstatt */
export const STORY_ONLY = new Set([...Object.keys(LAN_SPRITES), ...Object.keys(STORY_BOSS_SPRITES), ...Object.keys(BOSS_PARTS).filter((n) => STORY_BOSS.test(n))]);
/** Nur als Bild in den Menüs; im Spiel stehen die Endgegner aus ihren Einzelteilen da */
export const MENU_ONLY = new Set(Object.keys(BOSS_SPRITES));
/** Diese Figuren brauchen zusätzlich eine weiße Fassung zum Aufblitzen bei Treffern */
export const FLASH_SPRITES: SpriteName[] = ["bug", "glitch", "snail", "vacuum", "toaster", "phone", "speaker", "washer", "sock", "blanket", "suitcase", "gift", "guide", "guideCall", ...LAN_FLASH, "wormpart", ...(Object.keys(BOSS_PARTS) as SpriteName[])];
